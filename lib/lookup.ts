import { localCatalan, localReverse, localSuggestions, preferLocalSpanish } from "./barcelona.ts";
import { dictionaryRepository, isVerb } from "./dictionary-repository.ts";
import { FORM_INDEX } from "./dictionary.ts";
import { searchRepository } from "./search-repository.ts";
import { normalizeSearchInput } from "./search-normalization.ts";
import { lookupPreference } from "./lookup-preferences.ts";
import { extractChineseSearchIntent } from "./chinese-query.ts";
import type {
  DictionaryEntry,
  LemmaResult,
  LookupResponse,
  FoundLookup,
  SearchLanguage,
  SearchSuggestion,
  PartOfSpeech,
} from "./types.ts";

export function normalizeCatalanInput(value: string): string {
  return value
    .normalize("NFC")
    .trim()
    .toLocaleLowerCase("ca-ES")
    .replace(/[’‘ʼ＇`´]/g, "'")
    .replace(/[‐‑‒–—−]/g, "-")
    .replace(/\u0140l/g, "l·l")
    .replace(/l[•∙⋅‧]l/g, "l·l")
    .replace(/\s+/g, " ");
}

export function foldCatalanForFallback(value: string): string {
  return normalizeCatalanInput(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .normalize("NFC");
}

function isSearchable(value: string): boolean {
  return /[\p{L}\p{N}]/u.test(value);
}

function morphologyLabelPriority(label: string | undefined): number {
  const value = label?.toLowerCase() ?? "";
  if (
    value.includes("present") &&
    value.includes("indicative") &&
    value.includes("first person")
  ) {
    return 0;
  }
  if (value.includes("present") && value.includes("indicative")) return 1;
  if (value.includes("present") && value.includes("subjunctive")) return 2;
  if (value.includes("imperative")) return 3;
  return value ? 4 : 5;
}

async function hydrateCandidates(
  input: string,
  candidates: Array<[string, string?, string?]>,
): Promise<LemmaResult[]> {
  const deduplicated = new Map<string, LemmaResult>();
  const hydrated = await Promise.all(
    candidates.map(async ([lemma, morphology, partOfSpeech]) => {
      if (!lemma) return undefined;
      const entry = await dictionaryRepository.getEntry(
        normalizeCatalanInput(lemma),
      );
      if (!entry) return undefined;
      return {
        input,
        lemma: entry.lemma,
        morphology,
        partOfSpeech: partOfSpeech || entry.partOfSpeech?.[0],
        confidence: 0.98,
        entry,
      } satisfies LemmaResult;
    }),
  );
  for (const result of hydrated) {
    if (!result) continue;
    const key = result.entry!.normalizedLemma;
    const previous = deduplicated.get(key);
    if (
      !previous ||
      morphologyLabelPriority(result.morphology) <
        morphologyLabelPriority(previous.morphology)
    ) {
      deduplicated.set(key, result);
    }
  }

  return [...deduplicated.values()].sort((left, right) => {
    const leftRank = left.entry?.frequencyRank ?? Number.MAX_SAFE_INTEGER;
    const rightRank = right.entry?.frequencyRank ?? Number.MAX_SAFE_INTEGER;
    return leftRank - rightRank || left.lemma.localeCompare(right.lemma, "ca");
  }).map((candidate, index) => ({
    ...candidate,
    confidence: Math.max(0.9, 0.98 - index * 0.01),
  }));
}

const CLITIC_SUFFIXES = [
  "-me'n",
  "-te'n",
  "-se'n",
  "-m'ho",
  "-t'ho",
  "-n'hi",
  "-nos",
  "-vos",
  "-los",
  "-les",
  "-me",
  "-te",
  "-se",
  "-lo",
  "-la",
  "-li",
  "-ho",
  "-hi",
  "-ne",
  "'m",
  "'t",
  "'s",
  "'l",
  "'ls",
  "'n",
  "'ho",
  "'hi",
] as const;

async function resolveClitic(input: string): Promise<LemmaResult[]> {
  const suffix = CLITIC_SUFFIXES.find((item) => input.endsWith(item));
  if (!suffix) return [];
  const host = input.slice(0, -suffix.length);
  if (!host || !isSearchable(host)) return [];

  const exactHost = await dictionaryRepository.getEntry(host);
  if (isVerb(exactHost)) {
    const verbEntry = exactHost as DictionaryEntry;
    return [
      {
        input,
        lemma: verbEntry.lemma,
        partOfSpeech: "verb",
        morphology: `verb + clitic ${suffix.replace(/^[-']/u, "")}`,
        confidence: 0.95,
        entry: verbEntry,
      },
    ];
  }

  const hostCandidates = await hydrateCandidates(
    host,
    await dictionaryRepository.morphology(host),
  );
  const verbs = hostCandidates.filter((candidate) => isVerb(candidate.entry));
  return verbs.slice(0, 4).map((candidate) => ({
    ...candidate,
    input,
    morphology: `${candidate.morphology || "inflected verb"} + clitic ${suffix.replace(/^[-']/u, "")}`,
    confidence: Math.min(candidate.confidence ?? 0.94, 0.94),
  }));
}

const PROCLITIC_PREFIXES = ["l'", "d'", "m'", "t'", "s'", "n'"] as const;

async function resolveProclitic(input: string): Promise<LemmaResult[]> {
  const prefix = PROCLITIC_PREFIXES.find((item) => input.startsWith(item));
  if (!prefix) return [];
  const host = input.slice(prefix.length);
  if (!host || !isSearchable(host)) return [];

  // Articles and the elided preposition preserve the lexical host directly:
  // l'escola → escola, d'universitat → universitat.
  if (prefix === "l'" || prefix === "d'") {
    const entry = await dictionaryRepository.getEntry(host);
    if (entry) {
      return [
        {
          input,
          lemma: entry.lemma,
          partOfSpeech: entry.partOfSpeech?.[0],
          morphology: `elided ${prefix} + lemma`,
          confidence: 0.97,
          entry,
        },
      ];
    }
  }

  // Weak pronouns before a finite verb: m'agrada → agradar. Resolve the
  // visible host through the same morphology index rather than guessing a
  // suffix or manufacturing a combined lemma.
  const hostCandidates = await hydrateCandidates(
    host,
    await dictionaryRepository.morphology(host),
  );
  return hostCandidates
    .filter((candidate) => isVerb(candidate.entry))
    .slice(0, 4)
    .map((candidate) => ({
      ...candidate,
      input,
      morphology: `proclitic ${prefix} + ${candidate.morphology || "inflected verb"}`,
      confidence: Math.min(candidate.confidence ?? 0.94, 0.94),
    }));
}

const PERIPHRASTIC_AUXILIARIES: Record<string, string> = {
  vaig: "first person singular",
  vas: "second person singular",
  va: "third person singular",
  vam: "first person plural",
  vàrem: "first person plural",
  vau: "second person plural",
  vàreu: "second person plural",
  van: "third person plural",
};

async function resolvePeriphrasticPast(input: string): Promise<LemmaResult[]> {
  const [auxiliary, ...remainder] = input.split(" ");
  const person = PERIPHRASTIC_AUXILIARIES[auxiliary];
  if (!person || remainder.length !== 1) return [];
  const infinitive = remainder[0];
  const entry = await dictionaryRepository.getEntry(infinitive);
  if (!isVerb(entry)) return [];
  const verbEntry = entry as DictionaryEntry;
  return [
    {
      input,
      lemma: verbEntry.lemma,
      partOfSpeech: "verb",
      morphology: `passat perifràstic · ${person}`,
      confidence: 0.99,
      entry: verbEntry,
    },
  ];
}

export async function resolveLemma(word: string): Promise<LemmaResult[]> {
  const input = normalizeCatalanInput(word);
  if (!input || !isSearchable(input)) return [];

  const periphrastic = await resolvePeriphrasticPast(input);
  if (periphrastic.length) return periphrastic;

  const indexed = await hydrateCandidates(
    input,
    await dictionaryRepository.morphology(input),
  );
  if (indexed.length) return indexed;
  const postVerbal = await resolveClitic(input);
  if (postVerbal.length) return postVerbal;
  return resolveProclitic(input);
}

function preferredVerbAnalysis(
  exactEntry: DictionaryEntry,
  candidates: LemmaResult[],
): LemmaResult | undefined {
  const differentVerb = candidates.find(
    (candidate) =>
      candidate.entry?.normalizedLemma !== exactEntry.normalizedLemma &&
      isVerb(candidate.entry),
  );
  if (!differentVerb) return undefined;
  const morphology = differentVerb.morphology?.toLowerCase() ?? "";
  if (
    (differentVerb.entry?.frequencyRank ?? Number.MAX_SAFE_INTEGER) >=
    (exactEntry.frequencyRank ?? Number.MAX_SAFE_INTEGER)
  ) {
    return undefined;
  }
  if (
    (morphology.includes("first person") || morphology.includes("1st person")) &&
    morphology.includes("present")
  ) {
    return differentVerb;
  }
  if (
    morphology.includes("past participle") &&
    (differentVerb.entry?.frequencyRank ?? Number.MAX_SAFE_INTEGER) <= 500
  ) {
    return differentVerb;
  }
  return undefined;
}

function makeFound(
  searchedForm: string,
  normalizedQuery: string,
  entry: DictionaryEntry,
  candidates: LemmaResult[],
  resolutionSource: "exact" | "normalized-exact" | "morphology" | "clitic" | "accent-fallback",
  morphology?: string,
): LookupResponse {
  return {
    status: "found",
    searchedForm,
    normalizedQuery,
    lemma: entry.lemma,
    morphology,
    confidence: candidates[0]?.confidence ?? (resolutionSource === "exact" ? 1 : 0.98),
    resolutionSource,
    entry,
    candidates,
  };
}

async function lookupCatalan(query: string): Promise<LookupResponse> {
  const searchedForm = query.trim().normalize("NFC");
  const normalizedQuery = normalizeCatalanInput(query);

  if (!normalizedQuery || !isSearchable(normalizedQuery)) {
    return {
      status: "not-found",
      searchedForm,
      normalizedQuery,
      resolutionSource: "none",
      suggestions: [],
    };
  }

  const local = localCatalan(query);
  if (local && local.normalizedLemma !== normalizedQuery) {
    const entry = await dictionaryRepository.getEntry(local.normalizedLemma);
    if (entry) {
      const folded = normalizeCatalanInput(local.term) !== normalizedQuery;
      return makeFound(searchedForm, normalizedQuery, entry, [], folded ? "accent-fallback" : "normalized-exact");
    }
  }
  const exactEntry = await dictionaryRepository.getEntry(normalizedQuery);
  if (exactEntry) {
    // Genuine homographs such as `faig` (beech / I do) and `fem`
    // (manure / we do) need both readings. Prefer a high-confidence
    // first-person verb analysis for everyday lookup, but retain the lexical
    // headword as an explicit alternative instead of deleting it from the
    // lemma-centred dictionary.
    // This tiny reviewed list does not create lemma coverage; it only resolves
    // a few everyday homographs (`faig`, `fem`, `pot`, `vol`, …) without
    // downloading a morphology shard for every ordinary exact lookup. The
    // generated morphology packs independently contain and test these forms.
    const reviewedAnalyses = FORM_INDEX[normalizedQuery] ?? [];
    const inflectedCandidates = await hydrateCandidates(
      normalizedQuery,
      reviewedAnalyses.map((candidate) => [
        candidate.lemma,
        candidate.morphology,
        candidate.partOfSpeech,
      ]),
    );
    const preferredVerb = preferredVerbAnalysis(exactEntry, inflectedCandidates);
    if (preferredVerb) {
      const exactAlternative: LemmaResult = {
        input: normalizedQuery,
        lemma: exactEntry.lemma,
        partOfSpeech: exactEntry.partOfSpeech?.[0],
        morphology: "exact lexical homograph",
        confidence: 0.86,
        entry: exactEntry,
      };
      const orderedCandidates = [
        preferredVerb,
        ...inflectedCandidates.filter(
          (candidate) =>
            candidate.entry?.normalizedLemma !==
            preferredVerb.entry?.normalizedLemma,
        ),
        exactAlternative,
      ];
      return makeFound(
        searchedForm,
        normalizedQuery,
        preferredVerb.entry!,
        orderedCandidates,
        "morphology",
        preferredVerb.morphology,
      );
    }
    const source = searchedForm === normalizedQuery ? "exact" : "normalized-exact";
    return makeFound(searchedForm, normalizedQuery, exactEntry, [], source);
  }

  const candidates = await resolveLemma(normalizedQuery);
  const best = candidates[0];
  if (best?.entry) {
    return makeFound(
      searchedForm,
      normalizedQuery,
      best.entry,
      candidates,
      best.morphology?.match(/clitic|elided/u) ? "clitic" : "morphology",
      best.morphology,
    );
  }

  const prefixSuggestions = await dictionaryRepository.prefix(normalizedQuery, 8);
  if (prefixSuggestions.length) {
    const foldedQuery = foldCatalanForFallback(normalizedQuery);
    const accentEquivalent = prefixSuggestions.find(
      (suggestion) =>
        normalizeCatalanInput(suggestion) !== normalizedQuery &&
        foldCatalanForFallback(suggestion) === foldedQuery,
    );
    const suggestions = accentEquivalent
      ? [
          accentEquivalent,
          ...prefixSuggestions.filter((item) => item !== accentEquivalent),
        ]
      : prefixSuggestions;
    return {
      status: "not-found",
      searchedForm,
      normalizedQuery,
      resolutionSource: accentEquivalent ? "fuzzy" : "prefix",
      suggestions,
    };
  }

  const fuzzy = await fuzzyCoreSuggestions(normalizedQuery, 8);
  if (fuzzy.length) {
    return {
      status: "not-found",
      searchedForm,
      normalizedQuery,
      resolutionSource: "fuzzy",
      suggestions: fuzzy,
    };
  }

  return {
    status: "not-found",
    searchedForm,
    normalizedQuery,
    resolutionSource: "none",
    suggestions: [],
  };
}

function catalanMatch(result: FoundLookup, mode: SearchLanguage): FoundLookup {
  const matchKind = result.resolutionSource === "morphology" || result.resolutionSource === "clitic"
    ? "morphology" : "lemma";
  return {
    ...result, searchLanguage: mode, matchedLanguage: "ca", matchedTerm: result.searchedForm, matchKind,
    candidates: result.candidates.map((candidate) => ({
      ...candidate, matchedLanguage: "ca", matchedTerm: result.searchedForm,
      matchKind: candidate.morphology ? "morphology" : "lemma",
    })),
  };
}

async function reverseCandidates(query: string, language: "es" | "zh"): Promise<LemmaResult[]> {
  const manifest = await dictionaryRepository.manifest();
  let hits: Awaited<ReturnType<typeof searchRepository.reverse>> = [];
  let reverseFailure: unknown;
  try { hits = await searchRepository.reverse(query, language, manifest.dataVersion); }
  catch (error) { reverseFailure = error; }
  const local = localReverse(query, language);
  if (local.length) hits = [...local, ...hits.filter((hit) =>
    !local.some((item) => item.normalizedLemma === hit.normalizedLemma))];
  if (language === "zh") {
    try { hits = [...hits, ...await searchRepository.semantic(query, manifest.dataVersion)]; }
    catch (error) { if (!hits.length) throw error; }
  }
  if (!hits.length && reverseFailure) throw reverseFailure;
  const hydrated = await Promise.all(hits.map(async (hit) => {
    const entry = await dictionaryRepository.getEntry(hit.normalizedLemma);
    return entry ? {
      input: query, lemma: entry.lemma, entry, partOfSpeech: hit.semanticMatch?.partOfSpeech ?? entry.partOfSpeech?.[0],
      matchedLanguage: language, matchedTerm: hit.matchedTerm, matchKind: hit.matchKind,
      confidence: hit.matchKind === "semantic" ? 0.87 : hit.exact ? 1 : 0.95,
      semanticMatch: hit.semanticMatch,
      searchPriority: hit.priority ?? 0,
    } satisfies LemmaResult : undefined;
  }));
  const byLemma = new Map<string, NonNullable<(typeof hydrated)[number]>>();
  for (const candidate of hydrated) {
    if (!candidate) continue;
    const previous = byLemma.get(candidate.entry.normalizedLemma);
    if (!previous) byLemma.set(candidate.entry.normalizedLemma, candidate);
    else if (candidate.semanticMatch) byLemma.set(candidate.entry.normalizedLemma,
      { ...previous, semanticMatch: candidate.semanticMatch,
        partOfSpeech: candidate.semanticMatch.partOfSpeech ?? previous.partOfSpeech });
  }
  const resolved = [...byLemma.values()].sort((a, b) => (b.confidence ?? 0) - (a.confidence ?? 0)
    || b.searchPriority - a.searchPriority
    || (a.entry.frequencyRank ?? Number.MAX_SAFE_INTEGER) - (b.entry.frequencyRank ?? Number.MAX_SAFE_INTEGER)
    || a.lemma.localeCompare(b.lemma, "ca"));
  if (hits.length && !resolved.length) throw reverseFailure ?? new Error("Matched dictionary entry is unavailable. Reconnect or install the full dictionary.");
  return resolved;
}

// Keep punctuation inside words and contractions. Only strip a leading
// article after the whole phrase has had a chance to match (La Meva Salut).
function latinInput(query: string, mode: SearchLanguage) {
  if (mode === "zh" || /\p{Script=Han}/u.test(query)) return query;
  return query.trim().replace(/^[¿¡«“"‘([\s]+|[»”"’).,!?:;\]…？！。，\s]+$/gu, "").trim() || query;
}

function withoutArticle(input: string, mode: SearchLanguage) {
  if (mode === "zh" || /\p{Script=Han}/u.test(input)) return;
  const match = input.match(/^(el|la|els|les|los|las|un|una|uns|unes|unos|unas)\s+(.{2,})$/iu);
  if (!match || !/\p{L}/u.test(match[2])) return;
  if (mode === "ca" && /^(los|las|unos|unas)$/iu.test(match[1])) return;
  if (mode === "es" && /^(els|les|uns|unes)$/iu.test(match[1])) return;
  return match[2].trim();
}

/** All input languages resolve to the same canonical Catalan dictionary entry. */
export async function lookupWord(query: string, mode: SearchLanguage = "auto"): Promise<LookupResponse> {
  const clean = latinInput(query, mode);
  const articleTerm = withoutArticle(clean, mode);
  const intent = mode === "zh" || mode === "auto" ? extractChineseSearchIntent(query) : undefined;
  const extractedQuery = intent?.term;
  let literal: LookupResponse;
  try { literal = await lookupLiteral(clean, mode); }
  catch (error) {
    if (articleTerm) return lookupExtracted(query, mode, articleTerm);
    if (!extractedQuery) throw error;
    // A question's full spelling can need an uncached shard even though its
    // complete payload is already available in the installed dictionary.
    return lookupExtracted(query, mode, extractedQuery, intent?.preferredPartOfSpeech);
  }
  if (literal.status !== "found" && articleTerm) {
    const stripped = await lookupExtracted(query, mode, articleTerm).catch(() => undefined);
    if (stripped?.status === "found") return stripped;
  }
  if (clean !== query.trim()) return { ...literal, searchedForm: query.trim().normalize("NFC"),
    normalizedQuery: normalizeSearchInput(query, mode), extractedQuery: clean };
  if (literal.status === "found" || !extractedQuery) return literal;
  return lookupExtracted(query, mode, extractedQuery, intent?.preferredPartOfSpeech);
}

/** Select only a candidate already bound to this lookup's dictionary evidence. */
export function selectLookupCandidate(result: FoundLookup, candidate: LemmaResult): FoundLookup {
  if (!candidate.entry || !result.candidates.includes(candidate)) return result;
  return { ...result, lemma: candidate.lemma, entry: candidate.entry,
    confidence: candidate.confidence ?? result.confidence, morphology: candidate.morphology,
    matchedLanguage: candidate.matchedLanguage, matchedTerm: candidate.matchedTerm,
    matchKind: candidate.matchKind, semanticMatch: candidate.semanticMatch,
    resolutionSource: candidate.matchedLanguage && candidate.matchedLanguage !== "ca"
      ? candidate.matchKind === "semantic" ? "semantic" : "translation"
      : candidate.matchKind === "morphology" ? "morphology" : "exact" };
}

function preferWordClass(result: FoundLookup, preference: PartOfSpeech): FoundLookup {
  const score = (candidate: LemmaResult) => matchesWordClass(candidate, preference)
    ? candidate.semanticMatch?.partOfSpeech === preference ? 2 : 1 : 0;
  const candidates = [...result.candidates].sort((a, b) => score(b) - score(a));
  const marked = { ...result, candidates, preferredPartOfSpeech: preference };
  const first = candidates[0];
  return first && matchesWordClass(first, preference) ? selectLookupCandidate(marked, first) : marked;
}

export function matchesWordClass(candidate: Pick<LemmaResult, "entry" | "semanticMatch">, preference: PartOfSpeech): boolean {
  if (candidate.semanticMatch?.partOfSpeech) return candidate.semanticMatch.partOfSpeech === preference;
  const classes = candidate.entry?.partOfSpeech ?? [];
  // Older packs and unannotated meanings must not borrow the word class of
  // another sense of a polysemous lemma.
  return classes.length === 1 && classes[0] === preference;
}

async function lookupExtracted(query: string, mode: SearchLanguage, extractedQuery: string, preference?: PartOfSpeech): Promise<LookupResponse> {
  let extracted = await lookupLiteral(extractedQuery, /\p{Script=Han}/u.test(extractedQuery) ? "zh" : mode);
  if (extracted.status === "found" && preference) extracted = preferWordClass(extracted, preference);
  return { ...extracted, searchedForm: query.trim().normalize("NFC"),
    normalizedQuery: normalizeSearchInput(query, mode), searchLanguage: mode, extractedQuery };
}

async function lookupLiteral(query: string, mode: SearchLanguage): Promise<LookupResponse> {
  const searchedForm = query.trim().normalize("NFC");
  const normalizedQuery = normalizeSearchInput(query, mode);
  if (!normalizedQuery || !isSearchable(normalizedQuery)) {
    return { status: "not-found", searchedForm, normalizedQuery, searchLanguage: mode,
      resolutionSource: "none", suggestions: [] };
  }
  const language = mode === "auto" ? (/\p{Script=Han}/u.test(query) ? "zh" : "es") : mode;
  if (mode === "ca") {
    const result = await lookupCatalan(query);
    return result.status === "found" ? catalanMatch(result, mode) : { ...result, searchLanguage: mode };
  }
  const [catalan, reverse] = await Promise.allSettled([
    mode === "auto" && language !== "zh" ? lookupCatalan(query) : Promise.resolve(undefined),
    reverseCandidates(query, language as "es" | "zh"),
  ]);
  const ca = catalan.status === "fulfilled" && catalan.value?.status === "found"
    ? catalanMatch(catalan.value, mode) : undefined;
  let candidates = reverse.status === "fulfilled" ? reverse.value : [];
  const searchManifest = await dictionaryRepository.searchManifest().catch(() => undefined);
  if (ca) {
    // Preserve both analyses when automatic mode prefers an exact Spanish
    // term over an unrelated Catalan inflection, or vice versa.
    const primary: LemmaResult = { input: query, lemma: ca.lemma, entry: ca.entry,
      morphology: ca.morphology, confidence: ca.confidence, partOfSpeech: ca.entry.partOfSpeech?.[0],
      matchedLanguage: "ca", matchedTerm: searchedForm, matchKind: ca.matchKind };
    const spanishFirst = candidates[0]?.entry && preferLocalSpanish(query);
    const ordered = spanishFirst ? [...candidates, primary, ...ca.candidates] : [primary, ...ca.candidates, ...candidates];
    const seen = new Set<string>();
    const combined = ordered.filter((candidate) => {
      const key = candidate.entry?.normalizedLemma;
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    if (!spanishFirst) return { ...ca, searchDataVersion: searchManifest?.dataVersion,
      candidates: combined.length > 1 ? combined : ca.candidates };
    candidates = combined;
  }
  const first = candidates[0];
  if (first?.entry) {
    return { status: "found", searchedForm, normalizedQuery, searchLanguage: mode,
      searchDataVersion: searchManifest?.dataVersion, lemma: first.lemma, entry: first.entry,
      confidence: first.confidence ?? 1, resolutionSource: first.matchKind === "semantic" ? "semantic" : "translation", candidates,
      matchedLanguage: first.matchedLanguage, matchedTerm: first.matchedTerm, matchKind: first.matchKind,
      semanticMatch: first.semanticMatch };
  }
  if (reverse.status === "rejected") throw reverse.reason;
  if (catalan.status === "rejected") throw catalan.reason;
  const offlineLimited = searchManifest ? await searchRepository.isOfflineLimited(searchManifest) : undefined;
  const missed = catalan.status === "fulfilled" ? catalan.value : undefined;
  const reverseSuggestions = await suggestWords(query, mode).catch(() => []);
  const catalanSuggestions: SearchSuggestion[] = missed?.status === "not-found"
    ? missed.suggestions.map((term) => ({ term, lemma: term, language: "ca",
      kind: missed.resolutionSource === "prefix" ? "prefix" : "fuzzy" })) : [];
  const seenSuggestions = new Set<string>();
  const relatedSuggestions = [...catalanSuggestions, ...reverseSuggestions].filter((item) => {
    const key = `${item.language}:${item.term}`;
    if (seenSuggestions.has(key)) return false;
    seenSuggestions.add(key);
    return true;
  }).slice(0, 8);
  if (relatedSuggestions.length) {
    return { status: "not-found", searchedForm, normalizedQuery, searchLanguage: mode, offlineLimited,
      resolutionSource: missed?.status === "not-found" && catalanSuggestions.length ? missed.resolutionSource
        : relatedSuggestions.some((item) => item.kind !== "fuzzy") ? "prefix" : "fuzzy",
      suggestions: relatedSuggestions.map((item) => item.term), relatedSuggestions };
  }
  return missed?.status === "not-found" ? { ...missed, searchLanguage: mode, offlineLimited }
    : { status: "not-found", searchedForm, normalizedQuery, searchLanguage: mode, offlineLimited,
      resolutionSource: "none", suggestions: [] };
}

/** Bundled matches can be painted while a larger catalogue is loading. */
export function quickSuggestions(query: string, mode: SearchLanguage, limit = 8): SearchSuggestion[] {
  const clean = latinInput(query, mode);
  if (!clean.trim() || clean.length > 64 || limit <= 0) return [];
  const intent = mode === "auto" || mode === "zh" ? extractChineseSearchIntent(clean) : undefined;
  if (intent?.preferredPartOfSpeech) return [];
  const direct = localSuggestions(intent?.term ?? clean, mode, limit);
  const term = withoutArticle(clean, mode);
  return term && !direct.some((s) => s.kind === "exact")
    ? [...localSuggestions(term, mode, limit), ...direct].slice(0, limit) : direct;
}

/** Input completions retain their language, so clicks never search a Spanish
 * or Chinese spelling as if it were a Catalan lemma. */
export async function suggestWords(query: string, mode: SearchLanguage = "auto", limit = 8, signal?: AbortSignal): Promise<SearchSuggestion[]> {
  const input = normalizeSearchInput(latinInput(query, mode), mode);
  if (!input || !isSearchable(input) || Array.from(input).length > 64 || signal?.aborted || limit <= 0) return [];
  const language = mode === "auto" ? (/\p{Script=Han}/u.test(input) ? "zh" : "es") : mode;
  const local = quickSuggestions(query, mode, limit);
  const base = await suggestBase(input, mode, language, limit, signal).catch((error) => {
    if (!local.length) throw error;
    return [];
  });
  if (signal?.aborted) return [];
  if (!local.length) return base;
  const exact = (item: SearchSuggestion) => item.kind === "exact";
  const seen = new Set<string>();
  return [...local.filter(exact), ...base.filter(exact), ...local.filter((s) => s.kind === "prefix").slice(0, 3),
    ...base.filter((s) => s.kind !== "fuzzy"), ...local.filter((s) => s.kind === "fuzzy"), ...base]
    .filter((item) => {
      const key = normalizeCatalanInput(item.lemma);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).slice(0, limit);
}

async function suggestBase(input: string, mode: SearchLanguage, language: Exclude<SearchLanguage, "auto">,
  limit: number, signal?: AbortSignal): Promise<SearchSuggestion[]> {
  if (language === "ca") {
    return (await fuzzySuggestions(input, limit)).map((term) => ({ term, lemma: term, language: "ca",
      kind: normalizeCatalanInput(term).startsWith(input) ? "prefix" : "fuzzy" }));
  }
  const base = await dictionaryRepository.manifest();
  const intent = language === "zh" ? extractChineseSearchIntent(input) : undefined;
  if (intent?.preferredPartOfSpeech) {
    const found = await lookupLiteral(intent.term, "zh");
    if (found.status !== "found" || signal?.aborted) return [];
    const preferred = preferWordClass(found, intent.preferredPartOfSpeech);
    if (!matchesWordClass(preferred, intent.preferredPartOfSpeech)) return [];
    // Semantic labels are source-bound canonical aliases. For a literal
    // candidate, keep the full request so selecting it applies the same class
    // preference instead of reopening a different part-of-speech homonym.
    return [{ term: preferred.matchKind === "semantic" && preferred.matchedTerm ? preferred.matchedTerm : input,
      lemma: preferred.lemma, language: "zh", kind: preferred.matchKind === "semantic" ? "semantic" : "related" }];
  }
  let reverse = await searchRepository.suggest(input, language, base.dataVersion, limit, signal);
  const extractedQuery = intent?.term;
  if (extractedQuery && !reverse.some((item) => item.kind === "exact") && !signal?.aborted) {
    reverse = await searchRepository.suggest(extractedQuery, "zh", base.dataVersion, limit, signal);
  }
  // Catalogue previews contain only one lemma per key. Resolve ambiguous
  // terms through the same bounded index as submission, including core-only mode.
  const term = extractedQuery ?? input;
  const preference = lookupPreference(term, language);
  if (preference && !signal?.aborted) {
    const [first] = await searchRepository.reverse(term, language, base.dataVersion, 1).catch(() => []);
    if (first?.exact && first.normalizedLemma === preference.lemma) {
      const display = reverse.find((item) => item.kind === "exact")?.term ?? preference.term;
      const hint: SearchSuggestion = { language, term: display, lemma: first.normalizedLemma, kind: "exact" };
      reverse = [hint, ...reverse.filter((item) => item.kind !== "exact" && item.lemma !== hint.lemma)].slice(0, limit);
    }
  }
  if (language === "zh" && !signal?.aborted) {
    const hits = await searchRepository.semantic(extractedQuery ?? input, base.dataVersion, limit).catch(() => []);
    if (hits.length && !signal?.aborted) {
      const meanings: SearchSuggestion[] = hits.map((hit) => ({ term: hit.matchedTerm,
        lemma: hit.normalizedLemma, language: "zh", kind: "semantic" }));
      const seen = new Set<string>();
      reverse = [...reverse.filter((item) => item.kind === "exact"), ...meanings,
        ...reverse.filter((item) => item.kind !== "exact" && item.kind !== "fuzzy")]
        .filter((item) => { if (seen.has(item.lemma)) return false; seen.add(item.lemma); return true; }).slice(0, limit);
    }
  }
  if (mode !== "auto" || language === "zh" || signal?.aborted || reverse.length >= limit) return reverse;
  const catalan = (await fuzzySuggestions(input, limit - reverse.length)).map((term) => ({
    term, lemma: term, language: "ca" as const,
    kind: normalizeCatalanInput(term).startsWith(input) ? "prefix" as const : "fuzzy" as const,
  }));
  return [...reverse, ...catalan].slice(0, limit);
}

function boundedEditDistance(left: string, right: string, maximum: number): number {
  if (Math.abs(left.length - right.length) > maximum) return maximum + 1;
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
    const current = [leftIndex];
    let rowMinimum = current[0];
    for (let rightIndex = 1; rightIndex <= right.length; rightIndex += 1) {
      const substitution =
        previous[rightIndex - 1] +
        (left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1);
      current[rightIndex] = Math.min(
        previous[rightIndex] + 1,
        current[rightIndex - 1] + 1,
        substitution,
      );
      rowMinimum = Math.min(rowMinimum, current[rightIndex]);
    }
    if (rowMinimum > maximum) return maximum + 1;
    previous = current;
  }
  return previous[right.length];
}

async function fuzzyCoreSuggestions(word: string, limit: number): Promise<string[]> {
  const foldedInput = foldCatalanForFallback(word);
  const maximum = foldedInput.length <= 4 ? 1 : foldedInput.length <= 8 ? 2 : 3;
  const entries = await dictionaryRepository.coreEntries().catch(() => []);
  return entries
    .map((entry) => ({
      lemma: entry.lemma,
      distance: boundedEditDistance(
        foldedInput,
        foldCatalanForFallback(entry.normalizedLemma),
        maximum,
      ),
      rank: entry.frequencyRank ?? Number.MAX_SAFE_INTEGER,
    }))
    .filter((candidate) => candidate.distance <= maximum)
    .sort(
      (left, right) =>
        left.distance - right.distance ||
        left.rank - right.rank ||
        left.lemma.localeCompare(right.lemma, "ca"),
    )
    .slice(0, limit)
    .map((candidate) => candidate.lemma);
}

export async function fuzzySuggestions(word: string, limit = 3): Promise<string[]> {
  const input = normalizeCatalanInput(word);
  if (!input || input.length < 2) return [];
  const direct = await dictionaryRepository.prefix(input, limit);
  if (direct.length) return direct;
  return fuzzyCoreSuggestions(input, limit);
}

