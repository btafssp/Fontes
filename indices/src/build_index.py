#!/usr/bin/env python3
"""Rebuild "Indices corporum iuris.html" from the plain sources in this folder.

Python 3 standard library only. Paths are resolved from this file's location.

    build_index.py                 write ../Indices corporum iuris.html (only if its bytes change)
    build_index.py --out FILE      write FILE instead
    build_index.py --check         build in memory, compare with the page, exit 1 on any difference
    build_index.py --sha256        print the byte count and sha256 of the build

Layout (see README.md):
    template/  page.html (skeleton), style.css, app.js (script, with @@D@@ etc. data slots)
    text/      about.html, sources.html, stats.html, corrigenda.html, contact.html (the five panels)
    data/      JSON, one record per line: titles, incipits, inscriptions, link maps, vulgate variants
    vulgate/   Donahue and Kuttner source tables, build_vulgate.py (writes data/vulgate.json)
"""
import argparse
import hashlib
import json
import os
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
INDICES = HERE.parent
PAGE_NAME = "Indices corporum iuris.html"

CIVIL_PARTS = ["inst", "dig", "cod", "nov", "edicta", "app"]  # order of the CIV array


def read_text(path):
    return Path(path).read_bytes().decode("utf-8")


def load(name):
    return json.loads(read_text(HERE / "data" / name))


def dumps(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"))


def merge_vulgate(groups):
    """Attach the vulgate variants (data/vulgate.json, built by vulgate/build_vulgate.py) to place[9]["v"]."""
    vp = load("vulgate.json")["p"]
    seen = set()
    for g in groups:
        for p in g[1]:
            if p[1] in vp:
                seen.add(p[1])
                if len(p) < 10 or not p[9]:
                    p[9:] = [{}]
                p[9]["v"] = vp[p[1]]
    if seen != set(vp):
        raise SystemExit("vulgate.json has places not in the index: %s" % ", ".join(sorted(set(vp) - seen)))
    return groups


def slots():
    civ = []
    for part in CIVIL_PARTS:
        civ.extend(load("civil-incipits-%s.json" % part))
    return {
        "D": merge_vulgate(load("canon-titles.json") + load("civil-titles.json")),
        "INC": load("canon-incipits.json"),
        "INS": load("civil-inscriptions.json"),
        "CIV": civ,
        "MG": load("mgh-links.json"),
        "IT": load("intratext-links.json"),
        "RX": load("reno-incipits.json"),
        "AU": load("authenticae.json"),
    }


def build():
    data = {k: dumps(v) for k, v in slots().items()}
    text = {
        "STATS": read_text(HERE / "text" / "stats.html"),
        "SOURCES": read_text(HERE / "text" / "sources.html"),
        "CORRIGENDA": read_text(HERE / "text" / "corrigenda.html"),
        "ABOUT": read_text(HERE / "text" / "about.html"),
        "CONTACT": read_text(HERE / "text" / "contact.html"),
    }
    app = fill(read_text(HERE / "template" / "app.js"), data)
    parts = dict(text)
    parts["CSS"] = read_text(HERE / "template" / "style.css")
    parts["APP"] = app
    page = fill(read_text(HERE / "template" / "page.html"), parts)
    return page.encode("utf-8")


def fill(template, values):
    """Replace each @@NAME@@ slot once; inserted text is never rescanned."""
    seen = set()

    def sub(m):
        name = m.group(1)
        if name not in values:
            raise SystemExit("unknown slot @@%s@@" % name)
        seen.add(name)
        return values[name]

    out = re.sub(r"@@([A-Z]+)@@", sub, template)
    missing = set(values) - seen
    if missing:
        raise SystemExit("slots never used: %s" % ", ".join(sorted(missing)))
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", help="output file (default: the page next to src/)")
    ap.add_argument("--check", action="store_true", help="compare the build with the page; write nothing")
    ap.add_argument("--sha256", action="store_true", help="print size and sha256 of the build")
    args = ap.parse_args(argv)

    page = INDICES / PAGE_NAME
    built = build()
    digest = hashlib.sha256(built).hexdigest()
    if args.sha256:
        print("%d bytes  sha256 %s" % (len(built), digest))
    if args.check:
        current = page.read_bytes() if page.exists() else b""
        same = current == built
        print("%s: %s (%d bytes built, %d bytes on disk, sha256 %s)"
              % (page.name, "identical" if same else "DIFFERENT", len(built), len(current), digest))
        return 0 if same else 1
    out = Path(args.out) if args.out else page
    if out.exists() and out.read_bytes() == built:
        print("unchanged: %s (%d bytes, sha256 %s)" % (out.name, len(built), digest))
        return 0
    tmp = out.with_name(out.name + ".tmp")
    tmp.write_bytes(built)
    os.replace(tmp, out)
    print("wrote %s (%d bytes, sha256 %s)" % (out, len(built), digest))
    return 0


if __name__ == "__main__":
    sys.exit(main())
