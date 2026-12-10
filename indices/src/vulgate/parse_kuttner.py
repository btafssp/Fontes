#!/usr/bin/env python3
"""Parse Stephan Kuttner, 'Index titulorum Authentici in novem collationes digesti', Seminar (The Jurist) 2 (1944), pp. 82-89,
from the PDF's OCR text layer into kuttner-index.tsv (Index titulorum, pp. 82-85) and kuttner-tabula.tsv (Tabula altera, pp. 86-88).

  python3 parse_kuttner.py kuttner.pdf

The text layer is OCR of a scan with errors. Systematic slips are normalised in FIX_NOV (SJ -> 8J, 13I -> 131); two Tabula rows whose
lines the text layer splits (Nov. 9, p. 86; Nov. 140, p. 88) are added in main(). The titles in kuttner-index.tsv are the OCR text as read
(not corrected); the rubric readings in dispute with Donahue were read on the page images (pp. 83-85) and are recorded in build_vulgate.py
(KUTTNER_OCR_VERIFIED); the asterisks and the Auth. Coll. figures in dispute were read on pp. 87-88.
"""
import re, subprocess, sys
from pathlib import Path
HERE = Path(__file__).resolve().parent

# (table, key) -> (value, page, why): readings fixed by eye on the page image (see kuttner-checked.md)
OVERRIDES = {}

def pages(pdf):
    t = subprocess.run(["pdftotext", "-layout", pdf, "-"], capture_output=True, text=True, check=True).stdout
    return t.split("\f")

def norm_ct(s):
    s = re.sub(r"\s+", "", s).replace(".", ",")
    return s

def index_entries(text):
    out = []
    for l in text.split("\n"):
        m = re.match(r"^(.*?)[\s.,'\"_:\-]*\s(\d{1,2})\s*[,.]\s*(\d{1,2})\s+[.\s]*(\d{1,3})\s*(?:\((J)\))?\s*$", l)
        if m and not l.startswith("Auth"):
            out.append((m.group(1).strip(" .,_'\""), m.group(2) + "," + m.group(3), m.group(4) + (m.group(5) or ""), l))
    return out

def tabula(text):
    out = []
    pat = re.compile(r"(?:(?<=\s)|^)([*•·]?)\s*(\d{1,3})(?:\s*=\s*\d+)?(?:\s+(?:Edictum|Notitia|Iusiur\.))?(?:\s+cf\.)?\s*\(\s*([^)]*?)\s*\)\s*(?:cf\.\s*)?(\d\s*[,.]\s*\d{1,2})?")
    for l in text.split("\n"):
        for m in pat.finditer(l):
            out.append((m.group(1), m.group(2), m.group(3), m.group(4) or "", l))
    return out

FIX_NOV = {"SJ": "8J", "13I": "131", "(J)": "J"}

def clean_ct(s):
    s = re.sub(r"\s+", "", s).replace(".", ",")
    return s

def main(pdf):
    pg = pages(pdf)
    # Index titulorum: printed pp. 82-85 = pdf pages 1-4
    idx = []
    for i, p in enumerate(pg[:4]):
        for t, ct, nov, l in index_entries(p):
            idx.append((ct, t, FIX_NOV.get(nov, nov), 82 + i))
    with open(HERE / "kuttner-index.tsv", "w", encoding="utf-8") as f:
        f.write("# Source: Stephan Kuttner, Index titulorum Authentici in novem collationes digesti, Seminar (The Jurist) 2 (1944), pp. 82-85 (Index Titulorum), from the OCR text layer; printed page in the last column.\n")
        f.write("# title is the OCR text as read (not corrected); coll = Auth. Coll. (collatio,titulus); nov = the modern Novella number printed in the right-hand column.\n")
        f.write("coll\ttitle\tnov\tpage\n")
        for r in sorted(idx, key=lambda r: tuple(int(x) for x in r[0].split(","))):
            f.write("\t".join(str(x) for x in r) + "\n")
    # Tabula altera: printed pp. 86-88 (pdf pages 5-7) and the note on p. 88-89
    rows = []
    for i in (4, 5, 6):
        started = False
        for l in pg[i].split("\n"):
            if "Tabula altera" in l: started = True
            if i == 4 and not started: continue
            if "Asterisco in hac tabula" in l: break
            for m in re.finditer(r"(?:(?<=\s)|^)([*\u2022\u00b7]?)\s*(\d{1,3})(?:\s*=\s*(\d+))?(?:\s+(Edictum|Notitia|Iusiur\.))?(?:\s+cf\.)?\s*\(\s*([^)]*?)\s*\)\s*(?:cf\.\s*)?(?:[.\s]*?(\d\s*[,.]\s*\d{1,2}))?", l):
                mark, nov, eq, sub, const, coll = m.groups()
                if nov == "8" and sub == "Edictum": nov = "8E"
                elif nov == "8" and sub == "Notitia": nov = "8N"
                elif nov == "8" and sub: nov = "8J"
                const = FIX_NOV.get(const, const).replace(" ", "")
                if not re.fullmatch(r"\d+[A-Z]?", const): const = ""
                coll = clean_ct(coll or "")
                rows.append((nov, const, coll, mark, eq or "", str(86 + (i - 4)), "cf." if "cf." in l[m.start():m.end() + 6] else ""))
    have = {r[0] for r in rows}
    # the text layer splits these two lines; read on the page images (p. 86 '9 (9) 2,4'; p. 88 '140 (...)' with no constitution)
    if "9" not in have: rows.append(("9", "9", "2,4", "\u2022", "", "86", ""))
    if "140" not in have: rows.append(("140", "", "", "", "", "88", ""))
    rows.sort(key=lambda r: (int(re.match(r"\d+", r[0]).group()), r[0]))
    with open(HERE / "kuttner-tabula.tsv", "w", encoding="utf-8") as f:
        f.write("# Source: Stephan Kuttner, Seminar (The Jurist) 2 (1944), pp. 86-88, Tabula altera (Nov. / Auth. Const. / Coll.), from the OCR text layer (page in the 'page' column).\n")
        f.write("# const empty = no Authenticum constitution printed (dots or blank); coll empty = not in a collatio; mark = asterisk/bullet printed before the Novella (Latin original); eq = 'Nov. 104=75' style equation; cf = printed 'cf.'.\n")
        f.write("nov\tconst\tcoll\tmark\teq\tpage\tcf\n")
        for r in rows: f.write("\t".join(r) + "\n")
    print("kuttner-index.tsv", len(idx), "rows; kuttner-tabula.tsv", len(rows), "rows")

if __name__ == "__main__":
    main(sys.argv[1])
