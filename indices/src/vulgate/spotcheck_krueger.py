#!/usr/bin/env python3
"""Spot-check Donahue's vulgate Codex numbering against the parentheticals in Krueger's title headings.

Krueger, Corpus iuris civilis II (Codex), 5th stereotype ed. (Berlin 1892), prints a heading like
"XI (XII). DE CAUSIS ..." when the vulgate number of a title differs. Input: the archive.org OCR of
corpusiuriscivil02krueuoft (djvu.xml, one <OBJECT> per leaf; printed page = leaf - 36, checked on
Cod. 7.3 'De lege Fufia Caninia tollenda', leaf 330 = p. 294). Output: krueger-spotcheck.tsv.

    python3 spotcheck_krueger.py PATH/corpusiuriscivil02krueuoft_djvu.xml
"""
import json, re, sys
from collections import defaultdict
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_vulgate import fold, places, HERE

ROM = {"I": 1, "V": 5, "X": 10, "L": 50, "C": 100}


def rom(s):
    t = 0
    for i, ch in enumerate(s):
        if ch not in ROM: return None
        t += -ROM[ch] if i + 1 < len(s) and ROM.get(s[i + 1], 0) > ROM[ch] else ROM[ch]
    return t


def predicted(book, k):
    """Donahue's vulgate number for modern Cod. book.k, or None when Donahue states nothing / no shift."""
    if book == 8 and k >= 11: return k + 1
    if book == 10 and 32 <= k <= 56: return k - 1
    if book == 12 and k >= 21: return k + 1
    return k if book in (2,) else None   # Book 2: Donahue note 17 says Lyon 1604 follows the modern numbering


def main(xml):
    src = Path(xml).read_text("utf-8", errors="replace")
    pages = []
    for p in src.split("<OBJECT")[1:]:
        pages.append([" ".join(re.findall(r"<WORD[^>]*>([^<]*)</WORD>", ln)) for ln in re.findall(r"<LINE>(.*?)</LINE>", p, flags=re.S)])
    cod = defaultdict(list)
    for code, (gt, p) in places().items():
        if code.startswith("Cod."): cod[fold(gt)].append(code)
    res = []
    for leaf, lines in enumerate(pages, 1):
        for i, l in enumerate(lines):
            m = re.match(r"^([IVXL]+)\.? *\(([IVXL]+)\)", l.strip())
            if not m: continue
            h = []
            for x in lines[i + 1:i + 5]:
                x = x.strip()
                if not x or re.match(r"^(\d|Imp|Impp|\*)", x): break
                h.append(x)
            ht = fold(" ".join(h))
            hit = [v for k, v in cod.items() if k == ht or (len(ht) > 12 and (k.startswith(ht) or ht.startswith(k)))]
            if len(hit) != 1 or len(hit[0]) != 1: continue
            b, t = [int(x) for x in hit[0][0][5:].split(".")]
            if rom(m.group(1)) is None or abs(rom(m.group(1)) - t) > 1: continue   # heading matched to the wrong title
            vulg = rom(m.group(2))
            pr = predicted(b, t)
            status = "agrees" if pr == vulg else ("Donahue states no shift" if pr is None and vulg != t else "DISAGREES")
            res.append((b, t, m.group(1) + " (" + m.group(2) + ")", vulg, pr, leaf - 36, status, " ".join(h)[:60]))
    res.sort()
    with open(HERE / "krueger-spotcheck.tsv", "w", encoding="utf-8") as f:
        f.write("# Krueger, Corpus iuris civilis II (Codex), 5th stereotype ed. 1892: title headings printed with a vulgate number in parentheses (OCR of archive.org corpusiuriscivil02krueuoft; printed page = leaf - 36).\n")
        f.write("# Only headings whose text matches exactly one index Codex title are listed. predicted = Donahue's vulgate number (Books 8, 10, 12 from his notes; Book 2 = unchanged per his note 17; blank = Donahue states nothing).\n")
        f.write("book\ttitle\tkrueger_printed\tkrueger_vulgate\tdonahue_predicted\tpage\tstatus\theading\n")
        for r in res: f.write("\t".join("" if x is None else str(x) for x in r) + "\n")
    from collections import Counter
    c = Counter((r[0], r[6]) for r in res)
    print(len(res)); [print(k, v) for k, v in sorted(c.items())]


if __name__ == "__main__":
    main(sys.argv[1])
