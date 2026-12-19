import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { gunzipSync } from "node:zlib";
import data from "../data/search/barcelona.json" with { type: "json" };
import { additionalLemmaCount, localCatalan, localEntries, localReverse } from "../lib/barcelona.ts";
import { entrySenses, meaningPreview, suggestionMeaning } from "../lib/entry-senses.ts";
import { lookupWord, quickSuggestions, suggestWords } from "../lib/lookup.ts";
import { searchCacheKey } from "../lib/search-normalization.ts";
import type { PackedDictionaryEntry } from "../lib/types.ts";

const assets = new URL("../public/", import.meta.url);

test("only count genuinely new Catalan headwords, never aliases, forms or extra senses", async () => {
  const base = JSON.parse(await readFile(new URL("dictionary/manifest.json", assets), "utf8"));
  const search = JSON.parse(await readFile(new URL("dictionary/search/manifest.json", assets), "utf8"));
  const lemmas = new Set<string>();
  for (const { path } of [...base.lex, ...base.enrichment.freedict, ...base.enrichment.wiktionary,
    ...base.enrichment.curated, search.core.entries]) {
    const rows: PackedDictionaryEntry[] = JSON.parse(gunzipSync(await readFile(new URL(path.slice(1), assets))).toString());
    for (const row of rows) lemmas.add(row.n);
  }
  assert.equal(lemmas.size, base.lemmaCount);
  for (const [key, local] of localEntries) {
    assert.equal(local.added, !lemmas.has(key), key);
    lemmas.add(key);
  }
  assert.equal(lemmas.size, base.lemmaCount + additionalLemmaCount);
});

test("every Barcelona spelling and reverse alias leads to its own sense", () => {
  for (const row of Object.values(data).flat()) {
    const [ca, zh, es] = row as [string[], string[], string[], ...string[]];
    const key = ca[0].toLowerCase();
    const local = localEntries.get(key)!;
    assert.ok(local.entry.chineseMachine && local.entry.provenance?.length, key);
    for (const term of ca) assert.equal(localCatalan(term)?.normalizedLemma, key, term);
    for (const language of ["zh", "es"] as const) {
      for (const term of language === "zh" ? zh : es) {
        const match = localReverse(term, language).find((m) => m.normalizedLemma === key);
        assert.ok(match, term);
        const { senses, originals } = entrySenses(local.entry, match);
        assert.ok(senses.some((s) => s.matched && s.text === zh[0] && s.phrase === row[3]), term);
        assert.deepEqual(originals, []);
      }
    }
  }
});

test("mobile queries resolve university, housing, transport and service terms with compact packs alone", async (t) => {
  t.mock.method(globalThis, "fetch", async (input: string) => {
    if (!input.endsWith("/manifest.json") && !input.includes("/core/")) throw new Error("offline");
    return new Response(await readFile(new URL(input.slice(1), assets)));
  });
  const original = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { onLine: false } });
  t.after(() => { if (original) Object.defineProperty(globalThis, "navigator", original); });
  assert.notEqual(searchCacheKey("CAP"), searchCacheKey("cap"));
  assert.notEqual(searchCacheKey("TRAM"), searchCacheKey("tram"));
  for (const [q, expected, meaning] of [
    ["【学费】", "preu de la matrícula", "学费"], ["¿Cuánto cuesta?", "quant costa", "多少钱"],
    ["«la matrícula»", "matrícula", "注册"], ["el alquiler", "lloguer", "租金"],
    ["La Meva Salut", "La Meva Salut", "医疗"], ["sollicitud", "sol·licitud", "申请"],
    ["lloguer.", "lloguer", "租金"], ["bona nit!", "bona nit", "晚安"],
    ["面试", "entrevista de feina", "面试"], ["兼职", "feina a temps parcial", "兼职"],
    ["快递柜", "taquilla de paqueteria", "快递柜"], ["找房", "buscar pis", "找房"],
    ["加课", "afegir una assignatura", "增选"], ["没关系", "no passa res", "没关系"],
    ["请假", "demanar permís per faltar a classe", "请假"], ["听不懂", "no ho entenc", "听懂"],
    ["despertar-se", "despertar-se", "睡醒"], ["llevar-se", "llevar-se", "起床"],
    ["Montjuic", "Montjuïc", "山"],
    ["asignaturas", "assignatura", "课程"], ["becas", "beca", "奖学金"], ["下课", "sortir de classe", "下课"],
    ["matricula", "matrícula", "注册"], ["选课", "matrícula", "注册"], ["車牌", "matrícula", "车牌"],
    ["退课", "baixa d'una assignatura", "退选"], ["學費", "preu de la matrícula", "学费"],
    ["成绩单", "certificat acadèmic personal", "成绩单"], ["补考", "reavaluació", "补考"],
    ["補考用加泰语怎么说", "reavaluació", "补考"], ["TFG", "treball de fi de grau", "本科"],
    ["calculeu", "calcular", "计算"], ["apuntes", "apunts", "笔记"], ["piso", "pis", "公寓"],
    ["fiança", "fiança", "押金"], ["保释金", "fiança", "保释金"], ["押金", "fiança", "押金"],
    ["住家证明", "volant de residència", "证明"], ["piso compartido", "pis compartit", "合租"],
    ["cita previa", "cita prèvia", "预约"], ["andén", "andana", "站台"], ["转车", "transbordament", "换乘"],
    ["T‑jove", "T-jove", "青年"], ["CAP", "centre d'atenció primària", "医疗"],
    ["cap", "cap", "头"], ["TRAM", "tramvia", "电车"], ["tram", "tram", "路"],
    ["NIE", "número d'identitat d'estranger", "号码"], ["TIE", "targeta d'identitat d'estranger", "居留卡"],
  ]) {
    const result = await lookupWord(q);
    assert.equal(result.status, "found", q);
    assert.equal(result.lemma, expected, q);
    assert.ok(meaningPreview(result.entry, result).includes(meaning), q);
  }
  for (const [q, expected] of [["选课", "matrícula"], ["piso", "pis"], ["TFG", "treball de fi de grau"],
    ["CAP", "centre d'atenció primària"], ["piso comp", "pis compartit"]]) {
    assert.equal((await suggestWords(q))[0]?.lemma, expected, q);
  }
});

test("fast suggestions preserve sense choices and never silently accept typos", async (t) => {
  t.mock.method(globalThis, "fetch", async (input: string) =>
    new Response(await readFile(new URL(input.replace(/^\//, ""), assets))));
  assert.notEqual(searchCacheKey("el CAP"), searchCacheKey("el cap"));
  const fast = quickSuggestions("补考", "auto");
  assert.deepEqual(fast.slice(0, 2).map((s) => s.lemma), ["reavaluació", "recuperació"]);
  assert.match(suggestionMeaning(fast[0]), /重新考核/);
  assert.match(suggestionMeaning(fast[1]), /补做/);
  assert.equal(quickSuggestions("la matrí", "ca")[0]?.lemma, "matrícula");
  assert.equal(quickSuggestions("piso comp", "es")[0]?.lemma, "pis compartit");
  assert.equal(quickSuggestions("piso comp", "ca").length, 0);
  assert.ok(quickSuggestions("matriclua", "ca").some((s) => s.kind === "fuzzy" && s.lemma === "matrícula"));
  assert.equal((await lookupWord("matriclua", "ca")).status, "not-found");
  const complete = await suggestWords("补考", "auto");
  assert.deepEqual(complete.slice(0, 2), fast.slice(0, 2));
  const result = await lookupWord("¿Cuánto cuesta?", "es");
  assert.equal(result.status, "found");
  assert.equal(result.searchedForm, "¿Cuánto cuesta?");
  assert.equal(result.matchedLanguage, "es");
  assert.equal(result.lemma, "quant costa");
});
