import topics from "../data/search/barcelona.json" with { type: "json" };
import { chineseMatchingKey } from "./chinese-search.ts";
import { normalizeSearchInput, normalizeSearchKey } from "./search-normalization.ts";
import type { ReverseMatch } from "./search-repository.ts";
import type { DictionaryEntry, MatchLanguage, PartOfSpeech, SearchLanguage, SearchSuggestion } from "./types.ts";

type Row = [ca: string[], zh: string[], es: string[], phrase: string, part: PartOfSpeech, added?: "new"];
type Reading = { zh: string[]; es: string[]; phrase: string; part: PartOfSpeech };
type LocalEntry = { topic: string; entry: DictionaryEntry; readings: Reading[]; added: boolean };
type Term = { term: string; lemma: string; normalizedLemma: string };

export const localEntries = new Map<string, LocalEntry>();
const index: Record<MatchLanguage, Map<string, Term[]>> = { ca: new Map(), zh: new Map(), es: new Map() };

function keyFor(term: string, language: MatchLanguage) {
  if (language === "zh") return chineseMatchingKey(term);
  if (language === "es") return normalizeSearchKey(term, "es");
  return normalizeSearchInput(term, "ca").replaceAll("l·l", "ll").normalize("NFD").replace(/[\u0300-\u036f]/gu, "");
}

for (const [topic, rows] of Object.entries(topics)) {
  for (const [ca, zh, es, phrase, part, added] of rows as Row[]) {
    const lemma = ca[0];
    const normalizedLemma = normalizeSearchInput(lemma);
    const local: LocalEntry = localEntries.get(normalizedLemma) ?? {
      topic, added: !!added, readings: [],
      entry: { lemma, normalizedLemma, chinese: [], spanish: [], partOfSpeech: [],
        chineseMachine: true, source: ["barcelona"], provenance: [{ sourceId: "barcelona", sourceEntryId: normalizedLemma }] },
    };
    local.readings.push({ zh, es, phrase, part });
    local.entry.chinese!.push(zh[0]);
    if (!local.entry.spanish!.includes(es[0])) local.entry.spanish!.push(es[0]);
    if (!local.entry.partOfSpeech!.includes(part)) local.entry.partOfSpeech!.push(part);
    localEntries.set(normalizedLemma, local);
    for (const language of ["ca", "zh", "es"] as const) {
      for (const term of { ca, zh, es }[language]) {
        const key = keyFor(term, language);
        const terms = index[language].get(key) ?? [];
        if (!terms.some((item) => item.normalizedLemma === normalizedLemma)) {
          terms.push({ term, lemma, normalizedLemma });
          index[language].set(key, terms);
        }
      }
    }
  }
}

export const additionalLemmaCount = [...localEntries.values()].filter((row) => row.added).length;

// The service initials CAP and TRAM also spell ordinary Catalan nouns.
function usable(term: string, query: string) {
  return term !== "CAP" && term !== "TRAM" || query.trim() === term;
}

export function localCatalan(query: string) {
  const terms = index.ca.get(keyFor(query, "ca")) ?? [];
  return terms.find((item) => item.term === query.trim()) ?? terms.find((item) => usable(item.term, query));
}

export function localReverse(query: string, language: "zh" | "es"): ReverseMatch[] {
  const terms = index[language].get(keyFor(query, language)) ?? [];
  return terms.filter(({ term }) => usable(term, query)).map(({ normalizedLemma, term }, i) => ({
    normalizedLemma, matchedTerm: term, matchedLanguage: language, matchKind: "translation",
    exact: true, priority: i === 0 ? 2 : 1,
  }));
}

// Only offer a correction. Never open a misspelling as if it were an exact match.
function oneEdit(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length) {
    return a.length > b.length ? a.slice(i + 1) === b.slice(i) : b.slice(i + 1) === a.slice(i);
  }
  return a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

export function localSuggestions(query: string, mode: SearchLanguage, limit: number): SearchSuggestion[] {
  const languages: MatchLanguage[] = mode !== "auto" ? [mode] : /\p{Script=Han}/u.test(query) ? ["zh"] : ["ca", "es"];
  const matches: SearchSuggestion[] = [];
  for (const language of languages) {
    const key = keyFor(query, language);
    if (!key || (language !== "zh" && key.length < 2)) continue;
    for (const [candidate, terms] of index[language]) {
      const prefix = candidate.startsWith(key);
      if (!prefix && (language === "zh" || key.length < 5 || !oneEdit(key, candidate))) continue;
      const exact = candidate === key;
      const items = exact && language === "ca" ? [localCatalan(query)] : terms;
      for (const item of items) {
        if (!item || (exact && !usable(item.term, query))) continue;
        matches.push({ language, term: item.term, lemma: item.lemma,
          kind: exact ? "exact" : prefix ? "prefix" : "fuzzy" });
      }
    }
  }
  const rank = (s: SearchSuggestion) => s.kind === "exact" ? 0 : s.kind === "prefix" ? 1 : 2;
  const seen = new Set<string>();
  const spelling = normalizeSearchInput(query);
  const samePrefix = (item: SearchSuggestion) => Number(normalizeSearchInput(item.term).startsWith(spelling));
  return matches.sort((a, b) => rank(a) - rank(b) || samePrefix(b) - samePrefix(a) || a.term.length - b.term.length)
    .filter((item) => {
      if (seen.has(item.lemma)) return false;
      seen.add(item.lemma);
      return true;
    }).slice(0, limit);
}

// In automatic mode these common Spanish terms also have a Catalan analysis,
// often an inflection of an unrelated verb (piso → pisar). Keep both results.
const spanishFirst = new Set([
  "apuntes", "tarea", "entrega", "entregar", "colgar", "plagio", "averiguar", "clave",
  "aviso", "expediente", "domicilio", "resguardo", "renta", "alquilar", "piso", "inquilina",
  "casera", "preaviso", "tramo", "transbordo", "abono", "acera",
]);

export function preferLocalSpanish(query: string) {
  return spanishFirst.has(normalizeSearchKey(query, "es"));
}
