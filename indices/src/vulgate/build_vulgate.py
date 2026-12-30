#!/usr/bin/env python3
"""Build ../data/vulgate.json (vulgate titles and numbering as search variants) from the source files here.

Sources (all in this folder, each with a provenance header):
  donahue-nov.tsv  donahue-dig.tsv  donahue-cod.tsv   Donahue, Vulgate CIC "metadata" (Ames Foundation), Lyon 1604 (Gothofredus)
  kuttner-index.tsv  kuttner-tabula.tsv                  Kuttner, Seminar 2 (1944) 82-89 (Index titulorum; Tabula altera)
  ../data/canon-titles.json, ../data/civil-titles.json   the places of the index (a variant is attached only to an existing place)

Writes:
  ../data/vulgate.json        {"p": {place: [[kind, text, cite], ...]}} kind "t" = title, "n" = numbering / placement note
  nov-check.tsv               every Donahue Novellae row compared with Kuttner (status per field)
  lyon-vs-kuttner-placement.tsv   Novels whose Lyon 1604 collatio.title differs from Kuttner's Auth. Coll.
  omitted.tsv                 everything that has a source line but is NOT added, with the reason
  spotcheck-ochoa.tsv         the 15 Ochoa-Diez 1965 vulgate titles already in the index vs Donahue
Nothing is invented: a title or number appears only if a source file prints it (or, for the +1/-1 shifts,
if Donahue states the insertion/loss that causes it; those rows say so).
"""
import csv, json, re, sys, unicodedata
from pathlib import Path

HERE = Path(__file__).resolve().parent
DATA = HERE.parent / "data"
sys.path.insert(0, str(HERE))


def rows(name):
    with open(HERE / name, encoding="utf-8") as f:
        lines = [l.rstrip("\n") for l in f]
    comments = [l for l in lines if l.startswith("#")]
    body = [l for l in lines if not l.startswith("#")]
    hdr = body[0].split("\t")
    return comments, [dict(zip(hdr, l.split("\t") + [""] * (len(hdr) - len(l.split("\t"))))) for l in body[1:]]


def fold(s):
    s = s.lower().replace("æ", "ae").replace("œ", "oe").replace("&c", "")
    s = unicodedata.normalize("NFD", s)
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    s = s.replace("ae", "e").replace("j", "i").replace("v", "u")
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def places():
    out = {}
    for fn in ("canon-titles.json", "civil-titles.json"):
        for g in json.loads((DATA / fn).read_text("utf-8")):
            for p in g[1]:
                out[p[1]] = (g[0], p)
    return out


# ---- documented corrections of Donahue's Novellae table (each is also listed in nov-check.tsv) ----
# (seq, "1604" column) -> modern Novella number. Donahue's row at image 309, col. 238 carries No "35" and Auth "33"
# for the Lyon 1604 Novella 33 (rubric 'ut nullus mutuans agricolae'); Kuttner p. 87 and p. 85 give Nov. 33, const. 35, Coll. 4,4.
NOV_OVERRIDES = {("309", "33"): "33"}
# Kuttner text-layer rubrics that are OCR misreads: the page image (pp. 83-85) agrees with Donahue.
KUTTNER_OCR_VERIFIED = {"4", "7", "8", "12", "44", "49", "53", "66", "72", "77", "99", "131"}

DON_NOV = "Donahue, Nov. table, Lyon 1604 col. %s"
DON_COD = "Donahue, Cod. table, Lyon 1604 %s"
DON_DIG = "Donahue, Dig. table, Lyon 1604 col. %s"
OMITTED = []


def omit(coll, ref, what, why):
    OMITTED.append((coll, ref, what, why))


def colref(c):
    return c if c.startswith("col") else "col. " + c


def build():
    pl = places()
    out = {}

    def add(code, kind, text, cite, tip=""):
        if code not in pl:
            raise SystemExit("no place %s for %r" % (code, text))
        out.setdefault(code, [])
        if [kind, text] not in [[v[0], v[1]] for v in out[code]]:
            out[code].append([kind, text, cite] + ([tip] if tip else []))

    # ================= Novels =================
    ncom, nov = rows("donahue-nov.tsv")
    fnl = [c for c in ncom if c.startswith("# Footnotes:")][0][len("# Footnotes:"):]
    FN = {}
    for part in fnl.split(" | "):
        m = re.match(r"\s*(\d+) (.*)", part)
        if m: FN[m.group(1)] = m.group(2).strip()
    _, ki = rows("kuttner-index.tsv")
    _, kt = rows("kuttner-tabula.tsv")
    KI = {r["coll"]: r for r in ki}
    KT = {r["nov"]: r for r in kt}
    check, lyon, tot_t = [], [], 0
    for r in nov:
        no = r["no"]
        star = no.startswith("*")
        no = no.lstrip("* ").strip()
        m = re.fullmatch(r"(\d+[A-Z]?)(?: (\d+))?", no)
        nnum, nfn = m.group(1), m.group(2)
        nnum = NOV_OVERRIDES.get((r["seq"], r["l1604"].split(" ")[0]), nnum)
        kkey = {"8I": "8J"}.get(nnum, nnum)
        k = KT[kkey]
        place = "Nov. " + re.match(r"\d+", nnum).group()
        col = r["colm"]
        issues = []
        # Auth
        auth = r["auth"].strip()
        a_fn = nfn is not None and auth == nfn
        if (r["seq"], r["l1604"].split(" ")[0]) in NOV_OVERRIDES:
            issues.append(("row", "No %s / Auth %s / Coll %s" % (r["no"], auth, r["coll"]),
                           "Nov. %s / const. %s / Coll. %s" % (nnum, k["const"], k["coll"].replace(",", ".")), "Kuttner p. 87 (Tabula altera), p. 85 (Index)"))
        elif a_fn:
            pass  # footnote numeral stands in the cell; footnote text gives the Authentic number (agrees with Kuttner)
        elif auth != k["const"]:
            issues.append(("auth", auth, k["const"], "Kuttner pp. 86-88 (Tabula altera)"))
        # Coll
        coll = r["coll"].strip()
        kcoll = k["coll"].replace(",", ".")
        if (r["seq"], r["l1604"].split(" ")[0]) not in NOV_OVERRIDES:
            if nfn is not None and coll == nfn: pass
            elif coll != kcoll:
                issues.append(("coll", coll, kcoll, "Kuttner pp. 86-88 (Tabula altera)"))
        # star
        if star != bool(k["mark"]):
            issues.append(("asterisk", "no asterisk" if not star else "asterisk", "asterisk" if k["mark"] else "no asterisk", "Kuttner pp. 86-88 (Tabula altera, p. 87 image checked)"))
        # collatio rubric
        ct = r["collatio_title"]
        if k["coll"] in KI and ct:
            kr = KI[k["coll"]]["title"]
            if fold(ct) != fold(kr) and nnum not in KUTTNER_OCR_VERIFIED:
                issues.append(("rubric", ct, kr, "Kuttner pp. 82-85 (Index titulorum), image checked"))
        # notation
        if nnum == "8I":
            issues.append(("notation", "8I (footnote 3: '8 Iusiurandum')", "8J", "Kuttner p. 86 (Index p. 83), printed 8(J)"))
        status = "agree" if not issues else "; ".join(i[0] for i in issues)
        check.append([nnum, r["seq"], col, r["no"], r["auth"], r["coll"], k["const"], kcoll, status,
                      " | ".join("%s: Donahue %r vs Kuttner %r (%s)" % i for i in issues)])
        # Lyon 1604 placement vs Kuttner
        lcoll = r["l1604_coll"]
        if kcoll and lcoll.strip("[] ") != kcoll and (r["seq"], r["l1604"].split(" ")[0]) not in NOV_OVERRIDES:
            lyon.append([nnum, kcoll, lcoll, k["page"]])
        # ---- variants ----
        title = r["title_1604"]
        l1604 = r["l1604"].split(" ")
        lno = l1604[0].lstrip("*")
        if lno == "8J": lno = "8 Iusiurandum"
        ifn = l1604[1] if len(l1604) > 1 else ""
        cite = DON_NOV % col
        if title in ("[None]", ""):
            omit("Nov.", nnum, "title (Lyon 1604 col. %s, Coll. %s)" % (col, lcoll), "Donahue prints [None]: no title to add")
        elif title.startswith("Incipit"):
            omit("Nov.", nnum, title, "heading 'Incipit : Scriptum est exemplar' (8 %s) is not a title; kept only as a numbering note on Nov. 8"
                 % ("Edictum" if nnum == "8E" else "Notitia"))
            add("Nov. 8", "n", "Lyon 1604: 8 %s (col. %s) headed “%s”, Coll. %s" % ("Edictum" if nnum == "8E" else "Notitia", col, title, lcoll), cite)
        else:
            add(place, "t", title, cite)
            tail = "Lyon 1604: no. %s%s" % (lno, (" [Donahue: i.e. %s]" % FN[ifn][5:].strip().rstrip(".") if ifn and FN.get(ifn, "").startswith("I.e.,") else ""))
            if lcoll: tail += ", Coll. %s" % lcoll
            tail += ", col. %s" % col
            add(place, "n", tail, cite)
        if title in ("[None]", "") and lcoll:
            add(place, "n", "Lyon 1604: no. %s, Coll. %s, no title printed (Donahue [None]), col. %s" % (lno, lcoll, col), cite)
    # ================= Digest =================
    _, dig = rows("donahue-dig.tsv")
    for r in dig:
        mc = r["modcite"]
        title = r["title"]
        if not mc:
            continue
        code = "Dig. " + mc[2:]
        if code not in pl:
            omit("Dig.", mc, title, "no place in the index"); continue
        if fold(title) != fold(pl[code][0]):
            add(code, "t", title, DON_DIG % r["col"])
    # Donahue's own notes (Dig. page notes 11-15)
    drows = {r["modcite"]: r for r in dig}
    ins = [(r["title"], r["col"], r["fn"]) for r in dig if not r["modcite"]]
    for (t, colx, fn), code, where in (
            (ins[0], "Dig. 38.6", "between D.38.6.1 and D.38.6.2"),
            (ins[1], "Dig. 41.3", "between D.41.3.45 and D.41.3.46"),
            (ins[2], "Dig. 42.5", "between D.42.5.15 and D.42.5.16")):
        add(code, "t", t, (DON_DIG % colx) + ", note " + fn)
        add(code, "n", "inserted title “%s” %s" % (t, where), "Donahue, Dig. page, note %s" % fn)
    books = {38: ("38.6", 6, "12"), 41: ("41.3", 3, "13"), 42: ("42.5", 5, "14")}
    for b, (tag, ti, fn) in books.items():
        for code in sorted(pl):
            m = re.fullmatch(r"Dig\. %d\.(\d+)" % b, code)
            if m and int(m.group(1)) > ti:
                add(code, "s", "Dig. %d.%d" % (b, int(m.group(1)) + 1), "Donahue, Dig. page, note " + fn,
                    "the vulgate inserts a title in D.%s, so later titles are numbered one higher" % tag)
    add("Dig. 37.8", "s", "Dig. 37.9", "Donahue, Dig. page, note 11", "this title and the following one are reversed in the vulgate (as in most manuscripts)")
    add("Dig. 37.9", "s", "Dig. 37.8", "Donahue, Dig. page, note 11", "this title and the preceding one are reversed in the vulgate (as in most manuscripts)")
    add("Dig. 43.20", "t", "De aqua quotidiana et aestiva", "Donahue, Dig. page, note 15 (“Vulgate has De aqua quotidiana”)")
    omit("Dig.", "D.6.3 etc.", "other Digest titles", "Donahue's Digest table prints the modern titles (423 of 424 equal the index titles after folding), so there are no further vulgate Digest titles to add")

    # ================= Codex =================
    _, cod = rows("donahue-cod.tsv")
    for r in cod:
        mc = r["modcite"]
        if not mc: continue
        code = "Cod. " + mc[3:]
        if code not in pl:
            omit("Cod.", mc, r["title"], "no place in the index"); continue
        if fold(r["title"]) != fold(pl[code][0]):
            add(code, "t", r["title"], DON_COD % colref(r["col"]))
    for r in cod:
        if r["modcite"]: continue
        if "novi operis" in r["title"]:
            add("Cod. 8.10", "n", "title “De novi operis nunciatione” follows (the modern edition joins its contents to 8.10 without a rubric)",
                (DON_COD % colref(r["col"])) + ", note " + r["fn"])
            add("Cod. 8.10", "t", r["title"], (DON_COD % colref(r["col"])) + ", note " + r["fn"])
        elif "praepositis agentium" in r["title"]:
            add("Cod. 12.20", "t", r["title"], (DON_COD % colref(r["col"])) + ", note " + r["fn"])
            add("Cod. 12.20", "n", "inserted title “%s” between C.12.20.4 and C.12.20.5" % r["title"], "Donahue, Nov. page (Tres Libri), note " + r["fn"])
    shifts = (  # book, first modern title shifted, last, delta, note text, cite
        (8, 11, 99, +1, "the vulgate has an extra title (De novi operis nunciatione) after 8.10; later titles are one higher",
         "Donahue, Cod. page, note 104"),
        (10, 32, 56, -1, "the modern edition posits a lost title 10.31; later titles of the vulgate are one lower",
         "Donahue, Nov. page (Tres Libri), note 4"),
        (12, 21, 99, +1, "the vulgate inserts De praepositis agentium in rebus in 12.20; later titles are one higher",
         "Donahue, Nov. page (Tres Libri), note 38"))
    for b, first, last, d, text, cite in shifts:
        for code in sorted(pl):
            m = re.fullmatch(r"Cod\. %d\.(\d+)" % b, code)
            if m and first <= int(m.group(1)) <= last:
                add(code, "s", "Cod. %d.%d" % (b, int(m.group(1)) + d), cite, text)
    # Codex Books 2, 10 (10.57 ff.) and 11: read in glossed vulgate editions, since Lyon 1604 was not accessible.
    # Record, with read/inferred status: codex-vulgate-numbers.tsv (citations rechecked; see its header).
    VEN = "Venice 1574, Codex (glossed), %s"
    LYO = "Lyon 1627, Volumen (glossed), %s"
    add("Cod. 2.7", "t", "De advocatis diversorum iudicum", VEN % "col. 281",
        "vulgate title VIII begins at CJ.2.7.20 (Suggestionem viri illustris comitis rerum privatarum et proconsulis Asiae); Donahue, note 17, agrees on the place (some manuscripts begin a new title at CJ.2.7.20), but says Lyon 1604 does not split 2.7; Lyon 1604 itself was not seen")
    add("Cod. 2.7", "n", "inserted title “De advocatis diversorum iudicum” between C.2.7.19 and C.2.7.20 (begins at C.2.7.20, Suggestionem viri illustris comitis rerum privatarum et proconsulis Asiae; Donahue, note 17, agrees on the place)",
        VEN % "col. 281")
    for code in sorted(pl):
        m = re.fullmatch(r"Cod\. 2\.(\d+)", code)
        if m and 8 <= int(m.group(1)) <= 58:
            add(code, "s", "Cod. 2.%d" % (int(m.group(1)) + 1), VEN % "col. 281, col. 288 and cols. 445-446 (running head)",
                "the vulgate splits modern 2.7, adding title VIII De advocatis diversorum iudicum; later titles of Book 2 are one higher")
    add("Cod. 10.57", "s", "Cod. 10.55", LYO % "col. 102",
        "no separate vulgate title: modern 10.57 De conductoribus vectigalium fisci lies inside vulgate LV, whose rubric ends et de conductoribus vectigalium fisci")
    for code in sorted(pl):
        m = re.fullmatch(r"Cod\. 10\.(\d+)", code)
        if m and 58 <= int(m.group(1)) <= 78:
            add(code, "s", "Cod. 10.%d" % (int(m.group(1)) - 2), LYO % "cols. 102-103 and col. 120",
                "after the lost 10.31 the vulgate is one lower, and modern 10.57 has no vulgate title of its own; from 10.58 the vulgate titles are two lower")
    for code in ("Cod. 11.1", "Cod. 11.2"):
        add(code, "s", "Cod. 11.1", LYO % "col. 121",
            "modern 11.1 and 11.2 are one vulgate title, I De naviculariis seu naucleris publicas species transportantibus et de tollenda lustralis auri collatione")
    for code in sorted(pl):
        m = re.fullmatch(r"Cod\. 11\.(\d+)", code)
        if m and 3 <= int(m.group(1)) <= 78:
            add(code, "s", "Cod. 11.%d" % (int(m.group(1)) - 1), LYO % "cols. 121, 123-124, 136 and 227",
                "modern 11.1 and 11.2 are one vulgate title; later titles of Book 11 are one lower")

        # variants identical (after folding) to the printed place title are not repeated
    ochoa = []
    for code in list(out):
        t0 = fold(pl[code][0])
        pv = pl[code][1][9]["vulg"] if len(pl[code][1]) > 9 and pl[code][1][9] and "vulg" in pl[code][1][9] else ""
        if pv:
            dv = [v[1] for v in out[code] if v[0] == "t"]
            ochoa.append((code, pl[code][0], pv, " | ".join(dv), "Donahue agrees" if any(fold(x) == fold(pv) for x in dv) else ("Donahue has no different title" if not dv else "Donahue differs")))
        out[code] = [v for v in out[code] if not (v[0] == "t" and (fold(v[1]) == t0 or (pv and fold(v[1]) == fold(pv))))]
        if not out[code]: del out[code]
    for code, (gt, p) in pl.items():
        if len(p) > 9 and p[9] and p[9].get("vulg") and code not in [o[0] for o in ochoa]:
            ochoa.append((code, gt, p[9]["vulg"], "", "Donahue has no different title"))

    return out, check, lyon, nov, ochoa


def write_if_changed(path, text):
    path = Path(path)
    if path.exists() and path.read_text("utf-8") == text:
        return
    path.write_text(text, "utf-8")


def write_tsv(path, header, data, comment=None):
    text = ("# " + comment + "\n" if comment else "") + "\t".join(header) + "\n" + "".join("\t".join(str(x) for x in r) + "\n" for r in data)
    write_if_changed(HERE / path, text)


def main():
    out, check, lyon, nov, ochoa = build()
    pl = places()
    counts = {"Dig.": {"t": 0, "n": 0, "s": 0}, "Cod.": {"t": 0, "n": 0, "s": 0}, "Nov.": {"t": 0, "n": 0, "s": 0}}
    for code, vs in out.items():
        coll = code.split(" ")[0]
        for v in vs:
            counts[coll][v[0]] += 1
    meta = {"counts": counts, "places": {k: len(v) for k, v in
            {c: [x for x in out if x.startswith(c)] for c in ("Dig.", "Cod.", "Nov.")}.items()}}
    write_if_changed(DATA / "vulgate.json", json.dumps({"meta": meta, "p": out}, ensure_ascii=False, separators=(",", ":"), sort_keys=True) + "\n")
    write_tsv("nov-check.tsv", ["nov", "seq", "col", "donahue_no", "donahue_auth", "donahue_coll", "kuttner_const", "kuttner_coll", "status", "detail"], check,
              "Every row of Donahue's Novellae table compared with Kuttner, Seminar 2 (1944) 82-89 (Index titulorum pp. 82-85; Tabula altera pp. 86-88). Generated by build_vulgate.py.")
    write_tsv("lyon-vs-kuttner-placement.tsv", ["nov", "kuttner_auth_coll", "lyon_1604_coll", "kuttner_page"], lyon,
              "Novellae whose collatio.title in the Lyon 1604 edition (Donahue, column 1604) differs from Kuttner's Auth. Coll. (Donahue's own 'Coll' column agrees with Kuttner except where nov-check.tsv says otherwise).")
    write_tsv("spotcheck-ochoa.tsv", ["place", "printed_title", "ochoa_diez_vulgate", "donahue_title", "result"], sorted(ochoa), "The 15 Ochoa-Diez 1965 vulgate titles already in the index compared with Donahue (Lyon 1604). 'Donahue has no different title' = Donahue prints the printed (modern) title or the same wording.")
    write_tsv("omitted.tsv", ["collection", "ref", "what", "reason"], OMITTED, "Source lines that are not added to the index, with the reason. Generated by build_vulgate.py.")
    print(json.dumps(meta, ensure_ascii=False))
    print("nov-check: %d rows, %d not 'agree'; lyon-vs-kuttner differing: %d; omitted: %d" % (
        len(check), sum(1 for c in check if c[8] != "agree"), len(lyon), len(OMITTED)))


if __name__ == "__main__":
    main()
