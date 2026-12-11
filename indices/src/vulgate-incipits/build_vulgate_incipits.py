#!/usr/bin/env python3
"""vulgate-incipits/vulgate-incipits.tsv -> data/vulgate-incipits.json (writes only on change).

Output: {"p": {Grenoble locus: [[kind, text, cite, tip], ...]}}, one locus per line.
kind "i" = vulgate incipit (searchable variant of the Grenoble incipit at that locus);
kind "d" = vulgate division inside the lex (shown as a note).
A locus that is not a Grenoble incipit locus is tried with " pr."; rows that still do not fit are listed on stderr and skipped.
"""
import json
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
DATA = HERE.parent / "data"
STATUS = {
    "eye-checked": "checked by eye on the page image",
    "re-read": "two readings of the page image agree",
    "sample-checked": "rests on the sample check",
}
DIV = {"in principio": "at the beginning", "in medio": "in the middle", "in fine": "at the end", "in c.": "in corpore"}


def civil_loci():
    loci = set()
    for part in ("inst", "dig", "cod", "nov"):
        for r in json.loads((DATA / ("civil-incipits-%s.json" % part)).read_text(encoding="utf-8")):
            loci.add(r[2])
    return loci


def read_rows(path):
    rows, head = [], None
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line or line.startswith("#"):
            continue
        cells = line.split("\t")
        if head is None:
            head = cells
            continue
        rows.append(dict(zip(head, cells)))
    return rows


def build():
    loci = civil_loci()
    out, skipped = {}, []
    for r in read_rows(HERE / "vulgate-incipits.tsv"):
        loc = r["loc"]
        if loc not in loci and loc + " pr." in loci:
            loc += " pr."
        if loc not in loci:
            skipped.append(r["src"] + " " + r["loc"])
            continue
        cite = "%s p. %s" % (r["src"], r["page"])
        tip = [cite]
        if r["kind"] == "d":
            tip.append("vulgate division inside the lex (%s)" % DIV.get(r["crit"], r["crit"]))
        if re.fullmatch(r"(D|C|Inst)\.,\d+(,\d+[a-g]?)+", r.get("vulgloc", "")):
            tip.append("vulgate locus " + r["vulgloc"])
        if r.get("note"):
            tip.append(r["note"])
        tip.append(STATUS[r["status"]])
        out.setdefault(loc, []).append([r["kind"], r["vul"], cite, "; ".join(tip)])
    return out, skipped


def main():
    p, skipped = build()
    body = "{\"p\":{\n" + ",\n".join(json.dumps(k, ensure_ascii=False) + ":" + json.dumps(v, ensure_ascii=False, separators=(",", ":"))
                                       for k, v in sorted(p.items())) + "\n}}\n"
    target = DATA / "vulgate-incipits.json"
    if not target.exists() or target.read_text(encoding="utf-8") != body:
        target.write_text(body, encoding="utf-8")
        print("wrote data/vulgate-incipits.json (%d loci)" % len(p))
    else:
        print("unchanged: data/vulgate-incipits.json (%d loci)" % len(p))
    if skipped:
        print("vulgate incipits skipped (locus not in the incipit index): %d" % len(skipped))


if __name__ == "__main__":
    main()
