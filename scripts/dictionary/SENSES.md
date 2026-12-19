# Showing a meaning in the pocket dictionary

The app keeps the original entries and reverse indexes. `lib/entry-senses.ts`
prepares a display copy for the result, candidate list, saved list, and history.
A packed Chinese row can be a short equivalent followed by a qualification.
Keep that row together. Chinese and Spanish arrays have independent ordering.

## Rebuilding the display links

After publishing new search packs with [build_search.py](SEARCH_DATA.md), run

```sh
python3 -B scripts/dictionary/build_sense_links.py
node --test tests/entry-senses.test.ts
```

The Python script only writes `lib/sense-links.json`. Its keys are normalized
Catalan lemmas, then matched terms, with arrays of original Chinese labels
as values. A link can move a label to the front only when the label still
exists in the loaded entry. Multiple senses can match the same term.

The script checks the pack hashes, Wordnet signature and published reviewed
batch hashes. For a Wordnet entry it follows the synsets in the entry's
provenance, rebuilds their display labels with the same exclusions, and
intersects Spanish lemmas with that entry's trusted Spanish reverse postings.
This also connects Chinese synonyms beyond the three shown per synset.
Reviewed batches supply their own per-sense Chinese aliases. Source attribution,
reference labels and [data licenses](../../DATA_SOURCES.md) still apply.

## Editing the short readings

`lib/common-senses.ts` contains model-assisted summaries and original short
Catalan examples for a selection of common words. Check a new reading against
the shipped core definitions and part of speech. Any aliases on a reading
only select it within a lookup. The full source translations remain available
under 词库原文. The summaries do not count as reviewed Chinese coverage.

`lib/lookup-preferences.ts` contains exact preferences for ambiguous reverse
terms and a small set of extra Chinese equivalents tied to English glosses in
the core pack. Changes to either should be checked with direct search,
suggestion selection, and a core-only offline lookup. A preferred posting
keeps other candidates available.

## Campus and Barcelona terms

`data/search/barcelona.json` is a small, bundled supplement. Each topic has
one row per reading. Columns are Catalan forms, Chinese search terms, Spanish
search terms, a short original Catalan phrase, word class and optionally
`"new"`. The first item in each language is the display form. The other
items are lookup aliases, which may include abbreviations and everyday
wording. Only use `"new"` for canonical lemmas absent from the complete
published lexicon. The asset test checks this against all lexical layers.
Order readings by everyday relevance. Put the preferred lemma first for a
shared reverse term. Keep genuine alternatives accessible.

These are machine-assisted educational glosses and examples. They do not
count toward human-reviewed translation coverage. They ship with the app
shell and work with the compact offline dictionary. Original translations,
source flags and provenance stay in the underlying records. No changes to
the upstream pack builder are needed. When modifying this layer, run
`node --test tests/barcelona.test.ts`, check ambiguity in automatic mode,
and update the shell version for release. If a preference changes, also
update lookup cache invalidation in `lib/storage.ts`.

Terminology references include [UPC internships](https://www.upc.edu/cce/ca/estudiantat/informacio-general/tipus-de-practiques),
[UPC assessment](https://etseib.upc.edu/ca/curs-actual/avaluacio-i-permanencia/avaluacio-i-permanencia-temp),
[UB assessment](https://web.ub.edu/ca/web/facultat-educacio/w/avaluaci%C3%B3-%C3%BAnica),
[UAB Bellaterra campus](https://webs.uab.cat/jornadesdcs/com-arribar-la-uab-0/),
[Barcelona resident register](https://www.barcelona.cat/internationalwelcome/es/tramite/volantes-de-convivencia-y-de-residencia-del-padron-de-barcelona),
[TIE](https://www.barcelona.cat/internationalwelcome/es/tramite/tarjeta-de-identidad-de-extranjero-tie),
[housing](https://habitatge.gencat.cat/ca/ambits/lloguer/contracte/),
[TMB](https://www.tmb.cat/es/atencion-al-cliente/guia-usuario/como-utilizar-t-mobilitat)
and [CatSalut](https://catsalut.gencat.cat/ca/coneix-catsalut/acces-sistema-salut/la-tsi/obtencio-tsi).
