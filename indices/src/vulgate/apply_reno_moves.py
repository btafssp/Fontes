#!/usr/bin/env python3
"""Move four sets of Reno rubrics to the Novels they belong to (corrigenda: Reno).

Reno's Novellae sheet prints the rubric, abbreviation and Auth./coll. numbers of
Nov. 47, 76, 114 and 128 on the rows numbered 48, 71, 109 and 133.  Each case was read
on the page image of Schoell-Kroll, Corpus iuris civilis III (1895)
(archive.org corpusiuriscivil03krueuoft); see reno-moves.tsv.  This script rewrites
data/civil-titles.json so that the abbreviations (place field 2), Reno strings
(field 3) and rubric alternates (field 6) sit on the right Novel.  The Reno string
keeps Reno's own printed number.  Running it twice changes nothing.
"""
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "..", "data", "civil-titles.json")
TSV = os.path.join(HERE, "reno-moves.tsv")


def moves():
    rows = [l.rstrip("\n").split("\t") for l in open(TSV, encoding="utf8")]
    return [dict(zip(rows[0], r)) for r in rows[1:] if r and r[0]]


def main():
    raw = open(SRC, encoding="utf8").read()
    data = json.loads(raw)
    places = {p[1]: p for g in data for p in g[1]}
    changed = 0
    for m in moves():
        src, dst = places["Nov. " + m["reno_row"]], places["Nov. " + m["true_nov"]]
        if not src[3] and not src[6] and not src[2]:
            continue  # already moved
        assert not dst[3] and not dst[6] and not dst[2], dst[1]
        pre = re.compile(r"^Reno, Nov\. %s \(" % m["reno_row"])
        new3 = []
        for s in src[3]:
            if pre.match(s):
                s = pre.sub("Reno, printed as Nov. %s, here at Nov. %s (" % (m["reno_row"], m["true_nov"]), s)
            new3.append(s)
        dst[2], dst[3], dst[6] = src[2], new3, src[6]
        src[2], src[3], src[6] = [], [], []
        changed += 1
    out = "[\n" + ",\n".join(json.dumps(g, ensure_ascii=False, separators=(",", ":")) for g in data) + "\n]\n"
    if out != raw:
        open(SRC, "w", encoding="utf8").write(out)
    print("moved %d Reno rows" % changed)


if __name__ == "__main__":
    main()
