import { chineseMatchingKey } from "./chinese-search.ts";
import { normalizeSearchInput } from "./search-normalization.ts";

// Override frequency ordering between unrelated readings of the same reverse term.
// These preferences only apply to existing postings (including in offline mode).
const preferred = new Map(Object.entries({
  吃: "menjar", 给: "donar", 拿: "agafar", 开: "obrir", 好: "bo",
  要: "voler", 家: "casa", 打: "batre", 走: "caminar", 关心: "preocupar",
  车: "automòbil", coger: "agafar", bueno: "bo", llevar: "portar",
  derecha: "dreta", carta: "carta", prestar: "prestar",
}));

// Additional exact Chinese equivalents of core definitions. Each gloss is
// checked against the shipped entry and its display sense in the asset tests.
export const coreEquivalents = new Map<string, [string, string]>([
  ["看见", ["veure", "to see"]],
  ["快", ["ràpid", "rapid; quick; fast; speedy"]],
  ["带", ["portar", "to carry"]],
  ["天气", ["temps", "weather"]],
  ["上车", ["pujar", "to get in, get on (a vehicle)"]],
  ["下车", ["baixar", "to get off, to get down, to climb down, to step down, to get out (e.g., of/from a platform or vehicle)"]],
  ["上传", ["pujar", "to upload"]],
  ["经过", ["passar", "to pass, to pass by, to go by (to move past)"]],
  ["路过", ["passar", "to pass, to pass by, to go by (to move past)"]],
  ["吃东西", ["menjar", "to eat (something)"]],
  ["权力", ["poder", "power"]],
]);

export function lookupPreference(query: string, language: "zh" | "es") {
  const term = language === "zh" ? chineseMatchingKey(query) : normalizeSearchInput(query, "es");
  if ((language === "zh") !== /\p{Script=Han}/u.test(term)) return;
  const equivalent = coreEquivalents.get(term);
  const lemma = equivalent?.[0] ?? preferred.get(term);
  if (lemma) return { term, lemma, supplemental: !!equivalent };
}
