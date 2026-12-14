"""Build offline display hints from the published Chinese and Spanish indexes.

Only retain links that distinguish senses of a lemma. Never add search hits.
"""
from collections import defaultdict
import json

from build_search import ROOT, digest, normalize, read_pack
from wordnet import clean_chinese, load_sources


def build():
    public = ROOT / "public"
    manifest = json.loads((public / "dictionary/search/manifest.json").read_text())
    tables, exclusions, signature = load_sources(ROOT / "scripts/dictionary/vendor/omw")
    if signature != manifest["build"]["wordnet"]:
        raise ValueError("Wordnet sources differ from the published search data")
    held = {(x["synset"], x["term"]) for x in exclusions["terms"]}
    spanish = defaultdict(set)
    for shard in manifest["indexes"]["es"]:
        for _, postings in read_pack(public, shard):
            for lemma, term, *_ in postings:
                spanish[lemma].add(normalize(term))

    links = {}
    for shard in manifest["chinese"]:
        for row in read_pack(public, shard):
            if not row.get("zhReference") or len(row["zh"]) < 2:
                continue
            # Provenance and displayed equivalents are independently deduplicated.
            # Reconstruct each label from its own synset, never zip the arrays.
            lemma = row["n"]
            matches = defaultdict(set)
            for ref in row["pv"]:
                if ref["sourceId"] != "omw-mcr-cow":
                    continue
                synset = ref["sourceEntryId"].removeprefix("pwn-3.0:")
                terms = sorted({clean_chinese(t) for t in tables["cmn"][synset]
                                if (synset, t) not in held} - {None}, key=lambda t: (len(t), t))
                label = "、".join(terms[:3])
                if label not in row["zh"]:
                    raise ValueError(f"{lemma}: stale Chinese label for {synset}")
                for term in {normalize(t) for t in tables["spa"][synset]} & spanish[lemma]:
                    matches[term].add(label)
                for term in terms[3:]:
                    matches[term].add(label)
            distinct = {term: sorted(labels) for term, labels in matches.items()
                        if len(labels) < len(row["zh"])}
            if distinct:
                links[lemma] = distinct

    for batch in manifest["build"]["batches"]:
        path = ROOT / "data/translations/batches" / (batch["batchId"] + ".reviewed.json")
        raw = path.read_bytes()
        if digest(raw) != batch["reviewedSha256"]:
            raise ValueError(f"{path}: reviewed batch differs from the published search data")
        for record in json.loads(raw)["records"]:
            if record["status"] != "translated" or len(record["senses"]) < 2:
                continue
            for sense in record["senses"]:
                for term in sense["aliasesZh"]:
                    links.setdefault(record["normalizedLemma"], {}).setdefault(term, []).append(sense["translationZh"])
    return links


if __name__ == "__main__":
    data = build()
    output = ROOT / "lib/sense-links.json"
    output.write_text(json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(",", ":")) + "\n")
    print(f"{len(data)} entries, {output.stat().st_size} bytes")
