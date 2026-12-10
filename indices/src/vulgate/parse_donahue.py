#!/usr/bin/env python3
"""Parse Donahue's Vulgate Corpus Iuris Civilis metadata (Ames Foundation) into TSV source files.

  python3 parse_donahue.py [--fetch] [--html DIR]

Input: the three pages CJCivMetadataNov.html / Dig.html / Cod.html at
https://amesfoundation.law.harvard.edu/digital/CJCiv/ (page last updated 11/06/26), saved in DIR
(default ./raw, created by --fetch). Output (next to this script): donahue-nov.tsv, donahue-dig.tsv,
donahue-cod.tsv, each with a provenance header. Nothing is added to what the pages print: titles are
copied verbatim, footnote numerals are split off and the footnote text is kept in its own column.
"""
import html, re, sys, urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
BASE = "https://amesfoundation.law.harvard.edu/digital/CJCiv/CJCivMetadata%s.html"
UPDATED = "page last updated 11/06/26"

def cell(x): return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", x)).replace("\xa0", " ")).strip()

def tables(src):
    out = []
    for tb in re.findall(r"<table.*?</table>", src, flags=re.S):
        out.append([[cell(c) for c in re.findall(r"<t[dh].*?</t[dh]>", r, flags=re.S)] for r in re.findall(r"<tr.*?</tr>", tb, flags=re.S)])
    return out

def load(name, d):
    p = Path(d) / (name + ".html")
    return p.read_text("utf-8", errors="replace")

def title_rows(rows, pat):
    """[ (image, col, modcite, title, footnote_no, footnote_text) ] for a ModCite table."""
    data, last = [], None
    for c in rows:
        if len(c) == 4 and re.fullmatch(pat, c[2]):
            m = re.search(r" (\d+)$", c[3])
            data.append([c[0], c[1], c[2], c[3], m.group(1) if m else "", ""]); last = data[-1]
        elif len(c) == 4 and c[0].isdigit() and c[2] == "" and c[3]:  # a title with no modern citation (vulgate only)
            m = re.search(r" (\d+)$", c[3])
            data.append([c[0], c[1], "", c[3], m.group(1) if m else "", ""]); last = data[-1]
        elif not (len(c) == 4 and c[0].isdigit()):
            m = re.match(r"(\d+) (.*)", " ".join(x for x in c if x))
            if m:
                if data and data[-1][2] == "" and not data[-1][4] and "this title" in m.group(2) and len(data) > 1 and data[-2][4] == m.group(1):
                    # Donahue prints the numeral after the preceding row (CJ.8.10) but the note is about the vulgate-only title that follows
                    data[-2][3] = data[-2][3][: -len(m.group(1)) - 1]; data[-2][4] = ""
                    data[-1][4], data[-1][5] = m.group(1), m.group(2); continue
                for r in reversed(data[-8:]):
                    if r[4] == m.group(1) and not r[5]:
                        r[5] = m.group(2); break
    for r in data:
        if r[4] and r[5]:
            if r[3].endswith(" " + r[4]): r[3] = r[3][: -len(r[4]) - 1]
        elif r[4]: r[4] = ""
    return data

def write(path, header, cols, rows):
    with open(path, "w", encoding="utf-8") as f:
        for h in header: f.write("# " + h + "\n")
        f.write("\t".join(cols) + "\n")
        for r in rows: f.write("\t".join(x.replace("\t", " ") for x in r) + "\n")
    print("wrote", path.name, len(rows), "rows")

def main():
    d = HERE / "raw"
    a = sys.argv[1:]
    if "--html" in a: d = Path(a[a.index("--html") + 1])
    if "--fetch" in a:
        d.mkdir(exist_ok=True)
        for n in ("Nov", "Dig", "Cod"):
            req = urllib.request.Request(BASE % n, headers={"User-Agent": "Mozilla/5.0"})
            (d / ("CJCivMetadata" + n + ".html")).write_bytes(urllib.request.urlopen(req, timeout=60).read())
    prov = lambda n, t: ["Source: Charles Donahue, Jr., Vulgate Corpus Iuris Civilis \"metadata\" (Ames Foundation), " + BASE % n + " (" + UPDATED + ")",
                          "Table: " + t + ". Titles are those of the Lyon 1604 edition (Gothofredus), verbatim; the footnote numeral printed after a title is split off into 'fn' and its text into 'fn_text'."]
    dig = load("CJCivMetadataDig", d); cod = load("CJCivMetadataCod", d); nov = load("CJCivMetadataNov", d)
    # Digest
    rows = []
    for t in tables(dig):
        rows += title_rows([r for r in t], r"D\.\d+\.\d+")
    rows = [r for r in rows if r[2] or "inserts this title" in r[5]]
    write(HERE / "donahue-dig.tsv", prov("Dig", "Tomus I-III: titles corresponding to the modern edition (D.1-D.50)") , ["image", "col", "modcite", "title", "fn", "fn_text"], rows)
    # Codex 1-9 (Cod page) and 10-12 (Nov page, 'Tres libri')
    rows = []
    for t in tables(cod):
        rows += title_rows(t, r"CJ\.\d+\.\d+")
    rows = [r for r in rows if r[2] or "inserts this title" in r[5] or "joins the contents" in r[5]]
    for t in tables(nov):
        if t and t[0] and t[0][0] == "ImageNo" and t[0][2] == "ModCite" and any(len(c) == 4 and c[2] == "CJ.10.1" for c in t):
            rows += [r for r in title_rows(t, r"CJ\.\d+\.\d+") if r[2] or "inserts this title" in r[5]]
    write(HERE / "donahue-cod.tsv", prov("Cod", "Codex 1-9 (CJCivMetadataCod.html) and Codex 10-12 ('Tres Libri', on CJCivMetadataNov.html)"), ["image", "col", "modcite", "title", "fn", "fn_text"], rows)
    # Novels
    fnt, rows = {}, []
    for t in tables(nov):
        if t and t[0][:3] == ["Seq", "Colm", "No"]:
            for c in t[1:]:
                if len(c) == 9 and c[0]: rows.append(c)
                elif len(c) >= 3 and c[0] == "" and c[1] == "":
                    m = re.match(r"(\d+) (.*)", " ".join(x for x in c if x))
                    if m: fnt[m.group(1)] = m.group(2)
    out = []
    for c in rows:
        seq, colm, no, auth, l1604, coll, ctitle, l1604b, atitle = c
        out.append([seq, colm, no, auth, l1604, coll, ctitle, l1604b, atitle])
    notes = [[k, v] for k, v in sorted(fnt.items(), key=lambda kv: int(kv[0]))]
    write(HERE / "donahue-nov.tsv", prov("Nov", "Novellae: citations corresponding to the modern editions") + ["Columns are Donahue's: Seq = image number, Colm = column in Lyon 1604, No = modern novel (asterisk: Justinian's Latin version survives; a trailing numeral is a footnote), Auth = number in the Authentica, 1604 = novel number in Lyon 1604, Coll = collatio.title, Collatio Title (from Kuttner), 1604b = collatio.title in Lyon 1604, 1604 Authentic Title.",
                                                            "Footnotes: " + " | ".join(k + " " + v for k, v in notes)],
          ["seq", "colm", "no", "auth", "l1604", "coll", "collatio_title", "l1604_coll", "title_1604"], out)

if __name__ == "__main__": main()
