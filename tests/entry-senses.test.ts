import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { gunzipSync } from "node:zlib";
import { commonSenses } from "../lib/common-senses.ts";
import { entrySenses, meaningPreview } from "../lib/entry-senses.ts";
import { lookupWord, selectLookupCandidate, suggestWords } from "../lib/lookup.ts";
import { coreEquivalents } from "../lib/lookup-preferences.ts";
import { historyRecordForLookup } from "../lib/storage.ts";
import type { DictionaryEntry, PackedDictionaryEntry } from "../lib/types.ts";

const assets = new URL("../public/", import.meta.url);

test("preserves source senses, script variants, notes and incomplete evidence", () => {
  const entry: DictionaryEntry = {
    lemma: "mot", normalizedLemma: "mot", chinese: ["學校", "学校", "学院；教育机构（法国；旧称）"],
    spanish: ["escuela", "colegio", "escuela"], chineseMachine: true, chineseHeadword: true,
  };
  const original = structuredClone(entry);
  const { senses, spanish } = entrySenses(entry, { matchedLanguage: "es", matchedTerm: "colegio" });
  assert.deepEqual(spanish, ["colegio", "escuela"]);
  assert.deepEqual(senses.map((s) => s.text), ["学校", "学院"]);
  assert.equal(senses[1].detail, "教育机构（法国；旧称）");
  assert.ok(senses.every((s) => !s.matched), "array order does not imply bilingual alignment");
  assert.equal(meaningPreview(entry, { matchedLanguage: "zh", matchedTerm: "學院" }), "学院");
  assert.deepEqual(entry, original);
  assert.equal(meaningPreview({ lemma: "mot", normalizedLemma: "mot", definitions: { en: ["word"] } }), "word");
});

test("common phrases and additional reverse terms refer to shipped core senses", async () => {
  const m = JSON.parse(await readFile(new URL("dictionary/search/manifest.json", assets), "utf8"));
  const rows: PackedDictionaryEntry[] = JSON.parse(gunzipSync(await readFile(
    new URL(m.core.entries.path.slice(1), assets))).toString());
  const core = new Map(rows.map((entry) => [entry.n, entry]));
  for (const [lemma, readings] of commonSenses) {
    const row = core.get(lemma);
    assert.ok(row?.zh?.length, lemma);
    for (const [text, , phrase, part] of readings) {
      assert.ok(text && phrase, lemma);
      if (part) assert.ok(row.p?.includes(part), lemma + " " + part);
    }
  }
  for (const [term, [lemma, evidence]] of coreEquivalents) {
    assert.ok(core.get(lemma)?.d?.en?.includes(evidence), term);
    const { senses } = entrySenses({ lemma, normalizedLemma: lemma }, { matchedLanguage: "zh", matchedTerm: term });
    assert.ok(senses[0].matched, term);
  }
});

test("real queries, suggestions, alternative selections and history agree on the relevant sense", async (t) => {
  t.mock.method(globalThis, "fetch", async (input: string) =>
    new Response(await readFile(new URL(input.replace(/^\//, ""), assets))));
  for (const [language, query, lemma, text] of [
    ["ca", "pujant", "pujar", "上去"], ["ca", "cop", "cop", "次"],
    ["es", "comida", "menjar", "食物"], ["es", "comer", "menjar", "吃"],
    ["es", "llevar", "portar", "携带"], ["es", "coger", "agafar", "拿"],
    ["es", "suelo", "terra", "地面"], ["es", "nueve", "nou", "九"],
    ["es", "prestar", "prestar", "借出"], ["es", "bueno", "bo", "好"],
    ["zh", "穿", "portar", "穿"], ["zh", "吃", "menjar", "吃"],
    ["zh", "給", "donar", "给"], ["zh", "拿", "agafar", "拿"], ["zh", "开", "obrir", "开"],
    ["zh", "下車", "baixar", "下车"], ["zh", "上传", "pujar", "上传"],
    ["zh", "请问天气用加泰语怎么说", "temps", "天气"], ["zh", "長椅", "banc", "长椅"],
    ["zh", "祖国", "terra", "国家"],
  ] as const) {
    const result = await lookupWord(query, language);
    assert.equal(result.status, "found", query);
    const selected = result.lemma === lemma ? result : selectLookupCandidate(result,
      result.candidates.find((item) => item.lemma === lemma)!);
    assert.equal(selected.lemma, lemma, query);
    assert.ok(historyRecordForLookup(selected).meaning.includes(text), query);
    if (language !== "ca" && query !== "祖国") {
      assert.equal(result.lemma, lemma, query);
      assert.equal((await suggestWords(query, language))[0]?.lemma, lemma, query);
    }
  }
  const found = await lookupWord("abastar", "ca");
  assert.equal(found.status, "found");
  assert.ok(found.entry.chineseReference);
  assert.equal(meaningPreview(found.entry, { matchedLanguage: "es", matchedTerm: "abastecer" }), "分发、分配");
  assert.equal(meaningPreview(found.entry, { matchedLanguage: "es", matchedTerm: "alcanzar" }), "取得、完成、实现");
});
