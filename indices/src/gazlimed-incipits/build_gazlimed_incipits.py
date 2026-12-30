#!/usr/bin/env python3
"""gazlimed-incipits/gazlimed-decisions.tsv -> data/gazlimed-incipits.json (writes only on change).

Output: {"e": {entry index in data/canon-incipits.json: [shown form, Friedberg status]}}, one entry per line.
The shown form is the longer canon law incipit from the Gazlimed Repertorium. It is keyed by entry, not by locus,
so that where one locus has several Ochoa entries (vulgate (v), ult., superscripts) the extension stays on its own entry.
The build checks that each row still names the same Ochoa incipit and locus, and that the shown form is longer.
"""
import json
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
DATA = HERE.parent / "data"


def nwords(s):
    return len([w for w in s.split() if re.search(r"\w", w)])


def letters(s):
    return len(re.sub(r"\W", "", s))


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
    canon = json.loads((DATA / "canon-incipits.json").read_text(encoding="utf-8"))
    out = {}
    for r in read_rows(HERE / "gazlimed-decisions.tsv"):
        i = int(r["entry"])
        e = canon[i]
        if e[0] != r["ochoa"] or r["locus"] not in e[4]:
            raise SystemExit("gazlimed-decisions.tsv: entry %d is no longer %r at %s" % (i, r["ochoa"], r["locus"]))
        if r["shown"] == r["current"] or (nwords(r["shown"]) <= nwords(r["current"].split("/")[0]) and letters(r["shown"]) <= letters(r["current"].split("/")[0])):
            raise SystemExit("gazlimed-decisions.tsv: entry %d is not longer than the current form" % i)
        if r["friedberg"] not in ("friedberg-ok", "ocr-found"):
            raise SystemExit("gazlimed-decisions.tsv: entry %d has no confirmed Friedberg reading" % i)
        w = [re.sub(r"[^\w]", "", x.lower()) for x in r["shown"].replace(" etc. ", " ").split()]
        if any(w[k] == w[k + 1] for k in range(len(w) - 1)):
            raise SystemExit("gazlimed-decisions.tsv: entry %d has a doubled word" % i)
        if str(i) in out:
            raise SystemExit("gazlimed-decisions.tsv: entry %d listed twice" % i)
        out[str(i)] = [r["shown"], r["friedberg"]]
    return out


def main():
    out = build()
    body = "{\"e\":{\n" + ",\n".join(json.dumps(k) + ":" + json.dumps(v, ensure_ascii=False, separators=(",", ":"))
                                   for k, v in sorted(out.items(), key=lambda kv: int(kv[0]))) + "\n}}\n"
    target = DATA / "gazlimed-incipits.json"
    if not target.exists() or target.read_text(encoding="utf-8") != body:
        target.write_text(body, encoding="utf-8")
        print("wrote data/gazlimed-incipits.json (%d entries)" % len(out))
    else:
        print("unchanged: data/gazlimed-incipits.json (%d entries)" % len(out))


if __name__ == "__main__":
    main()
