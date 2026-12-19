import { localEntries } from "./barcelona.ts";
import { chineseTerms } from "./chinese-display.ts";
import { chineseMatchingKey } from "./chinese-search.ts";
import { commonSenses } from "./common-senses.ts";
import { normalizeSearchInput } from "./search-normalization.ts";
import senseLinks from "./sense-links.json" with { type: "json" };
import type { DictionaryEntry, LemmaResult, PartOfSpeech, SearchSuggestion } from "./types.ts";

type Match = Pick<LemmaResult, "matchedTerm" | "matchedLanguage">;
export interface Sense {
  text: string;
  detail?: string;
  phrase?: string;
  spanish?: string;
  part?: PartOfSpeech;
  matched?: boolean;
}

const links: Record<string, Record<string, string[]>> = senseLinks;

function matchKey(match?: Match) {
  const { matchedLanguage: lang, matchedTerm: term } = match ?? {};
  if (!term || !lang || lang === "ca") return "";
  return lang === "zh" ? chineseMatchingKey(term) : normalizeSearchInput(term, "es");
}

// A packed row may include a short equivalent followed by an explanation.
// Preserve that boundary and don't promote arbitrary substrings of long prose.
function sourceSenses(entry: DictionaryEntry, key: string, language: Match["matchedLanguage"]) {
  const values = entry.chinese?.some((value) => value.trim()) ? entry.chinese : entry.definitions?.zh;
  const labels = links[entry.normalizedLemma]?.[key];
  const seen = new Set<string>();
  const senses: Sense[] = [];
  for (const value of values ?? []) {
    const terms = chineseTerms([value]);
    if (entry.chineseReference && terms.length === 1) {
      const synonyms = [...new Set(terms[0].split("、"))];
      const index = synonyms.findIndex((s) => chineseMatchingKey(s) === key);
      if (index > 0) synonyms.unshift(...synonyms.splice(index, 1));
      terms[0] = synonyms.join("、");
    }
    const linked = Array.isArray(labels) && labels.includes(value);
    const exact = language === "zh" && key
      ? terms.find((term) => chineseMatchingKey(term) === key ||
          (entry.chineseReference && term.split("、").some((t) => chineseMatchingKey(t) === key)))
      : undefined;
    // Keep a qualifier with its headword, even on a reverse hit.
    if (exact && terms.every((term) => term.length <= 6 && !/[（(]/u.test(term))) {
      terms.unshift(...terms.splice(terms.indexOf(exact), 1));
    }
    const text = terms.shift();
    if (!text) continue;
    const id = [text, ...terms].join("；");
    if (seen.has(id)) continue;
    seen.add(id);
    senses.push({ text, detail: terms.join("；"), matched: linked || !!exact });
  }
  return senses.sort((a, b) => Number(b.matched) - Number(a.matched));
}

export function entrySenses(entry: DictionaryEntry, match?: Match) {
  const key = matchKey(match);
  const local = localEntries.get(entry.normalizedLemma);
  const bundled = entry.source?.includes("barcelona");
  const source = bundled ? [] : sourceSenses(entry, key, match?.matchedLanguage);
  const readings = local?.readings.map(({ zh, es, phrase, part }): Sense => ({
    text: zh[0], spanish: es[0], phrase, part,
    matched: !!key && (match?.matchedLanguage === "zh"
      ? zh.some((s) => chineseMatchingKey(s) === key)
      : es.some((s) => normalizeSearchInput(s, "es") === key)),
  }));
  const common = commonSenses.get(entry.normalizedLemma);
  const senses = readings ?? common?.map(([text, spanish, phrase, part, aliases]): Sense => ({
    text, spanish, phrase, part,
    matched: !!key && (key === text || key === spanish || !!aliases?.includes(key)),
  })) ?? source;

  // If a rarer sense was requested, keep it ahead of the everyday readings.
  if ((local || common) && key) {
    if (senses.some((s) => s.matched)) {
      senses.sort((a, b) => Number(b.matched) - Number(a.matched));
    } else if (source[0]?.matched) {
      senses.unshift(source[0]);
    }
  }

  const spanish = [...new Set((entry.spanish?.length ? entry.spanish : entry.definitions?.es ?? [])
    .flatMap((value) => value.split(/\s*[;；/]\s*/u)).map((s) => s.trim()).filter(Boolean))];
  if (key && match?.matchedLanguage === "es") {
    const index = spanish.findIndex((s) => normalizeSearchInput(s, "es") === key);
    if (index > 0) spanish.unshift(...spanish.splice(index, 1));
  }
  return { senses, spanish, originals: local || common ? source : [], topic: local?.topic, bundled };
}

export function meaningPreview(entry: DictionaryEntry, match?: Match): string {
  const { senses, spanish } = entrySenses(entry, match);
  return senses[0]?.text || spanish[0] || entry.definitions?.ca?.[0] || entry.definitions?.en?.[0] || "";
}

// Preview only readings already bundled with the app, without a shard request per row.
export function suggestionMeaning(item: SearchSuggestion) {
  const lemma = normalizeSearchInput(item.lemma);
  const local = localEntries.get(lemma);
  if (!local && !commonSenses.has(lemma)) return "";
  const entry = local?.entry ?? { lemma: item.lemma, normalizedLemma: lemma };
  const sense = entrySenses(entry, { matchedLanguage: item.language, matchedTerm: item.term }).senses[0];
  return item.language === "ca" || sense?.matched ? sense?.text ?? "" : "";
}
