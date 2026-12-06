#!/usr/bin/env python3
"""Convert a Fontes text's TEI apparatus files to a reledmac/reledpar LaTeX file."""

from __future__ import annotations

import argparse
import difflib
import re
import unicodedata
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TEI = ROOT / "tei" / "nicaea-c13"
OUT = ROOT / "output" / "nicaea-c13.tex"
NS = {"t": "http://www.tei-c.org/ns/1.0"}

CHARMAP = {
    "\\": r"\textbackslash{}",
    "&": r"\&",
    "%": r"\%",
    "$": r"\$",
    "#": r"\#",
    "_": r"\_",
    "{": r"\{",
    "}": r"\}",
    "~": r"\textasciitilde{}",
    "^": r"\textasciicircum{}",
    "§": r"\S{}",
    "à": r"\`a",
    "æ": r"\ae{}",
    "é": r"\'e",
    "í": r"\'i",
    "î": r"\^\i{}",
    "ò": r"\`o",
    "ó": r"\'o",
    "ō": r"\={o}",
    "–": r"--",
    "—": r"---",
    "…": r"\ldots{}",
    "\xa0": " ",
}


def esc(s: str) -> str:
    s = " ".join((s or "").split())
    return "".join(CHARMAP.get(ch, ch) for ch in s)


def local(tag: str) -> str:
    return tag.split("}", 1)[-1] if tag else ""


def text_of(el: ET.Element | None) -> str:
    if el is None:
        return ""
    return " ".join("".join(el.itertext()).split())


def sigla(wit: str | None) -> str:
    if not wit:
        return ""
    return " ".join(w[1:] if w.startswith("#") else w for w in wit.split())


def parse(name: str) -> ET.Element:
    return ET.parse(TEI / name).getroot()


def first(el: ET.Element | None, path: str) -> ET.Element | None:
    if el is None:
        return None
    return el.find(path, NS)


def alls(el: ET.Element | None, path: str) -> list[ET.Element]:
    if el is None:
        return []
    return list(el.findall(path, NS))


def fold_orth(s: str) -> str:
    """Normalise for orthographic comparison only (not for printing)."""
    s = unicodedata.normalize("NFKD", s or "")
    s = "".join(ch for ch in s if not unicodedata.combining(ch))
    s = s.lower()
    s = s.replace("æ", "ae").replace("œ", "oe")
    s = s.replace("&", "et")
    s = s.replace("v", "u").replace("j", "i")
    return re.sub(r"[^a-z0-9]+", "", s)


def is_orthographic_rdg(lemma: str, reading: str) -> bool:
    """True when the reading differs only by u/v, ae/æ, accents, capitals, or equivalent."""
    if not reading.strip():
        return False
    a, b = fold_orth(lemma), fold_orth(reading)
    return bool(a) and a == b


def afootnote(app: ET.Element) -> str | None:
    """Series A note, omitting purely orthographic readings. None if nothing remains."""
    lem = text_of(first(app, "t:lem"))
    typ = app.get("type") or ""
    parts = []
    for rdg in alls(app, "t:rdg"):
        wits = sigla(rdg.get("wit"))
        txt = text_of(rdg)
        if typ == "addition" or (not lem and txt):
            parts.append("\\textit{add.}" + (f" {esc(txt)}" if txt else "") + (f" {wits}" if wits else ""))
        elif not txt:
            parts.append("\\textit{om.}" + (f" {wits}" if wits else ""))
        elif is_orthographic_rdg(lem, txt):
            continue
        else:
            parts.append(f"{esc(txt)}" + (f" {wits}" if wits else ""))
    if not parts:
        return None
    return "; ".join(parts)


def edtext(app: ET.Element, bnote: str | None = None) -> str:
    lem = text_of(first(app, "t:lem"))
    note = afootnote(app)
    extra = f"\\Bfootnote{{{bnote}}}" if bnote else ""
    if not note and not extra:
        return esc(lem) if lem else ""
    if not lem:
        if not note:
            return ""
        return f"\\edtext{{\\kern0pt}}{{\\lemma{{+}}\\Afootnote{{{note}}}{extra}}}"
    if not note:
        return f"\\edtext{{{esc(lem)}}}{{{extra}}}" if extra else esc(lem)
    return f"\\edtext{{{esc(lem)}}}{{\\Afootnote{{{note}}}{extra}}}"


def paragraph_to_tex(p: ET.Element, first_bnote: str | None = None) -> str:
    chunks: list[str] = []
    pending_b = first_bnote

    def flush_text(s: str | None) -> None:
        if not s:
            return
        raw = s.replace("\n", " ").replace("\t", " ")
        if raw.strip() == "" and raw:
            chunks.append(" ")
            return
        lead = raw[: len(raw) - len(raw.lstrip())]
        trail = raw[len(raw.rstrip()) :]
        mid = esc(raw)
        if lead:
            chunks.append(" ")
        chunks.append(mid)
        if trail and mid:
            chunks.append(" ")

    flush_text(p.text)
    for child in list(p):
        tag = local(child.tag)
        if tag == "app":
            chunks.append(edtext(child, pending_b))
            pending_b = None
        elif tag in {"note", "head"}:
            pass
        else:
            chunks.append(esc(text_of(child)))
        flush_text(child.tail)
    out = "".join(chunks)
    while "  " in out:
        out = out.replace("  ", " ")
    return out.strip()


def wrap_first_and_words(text: str, wraps: dict[str, str], bnote: str | None = None) -> str:
    """Wrap whole-word occurrences (once each) with provided \\edtext... snippets.

    wraps maps a surface word (exact, in the witness text) to a trailing
    apparatus group, e.g. 'uitae' -> '\\Afootnote{\\textit{om.} DionII}'.
    The first word also receives the B note, if any.
    """
    tokens = text.split()
    used = set()
    out = []
    for i, tok in enumerate(tokens):
        # strip trailing punctuation for the match, keep it after
        m = re.match(r"^([A-Za-zÆæÀ-ÿ]+)(.*)$", tok)
        word, rest = (m.group(1), m.group(2)) if m else (tok, "")
        bits = ""
        if word in wraps and word not in used:
            bits += wraps[word]
            used.add(word)
        if i == 0 and bnote:
            bits += f"\\Bfootnote{{{bnote}}}"
        if bits:
            out.append(f"\\edtext{{{esc(word)}}}{{{bits}}}{esc(rest)}" if rest else f"\\edtext{{{esc(word)}}}{{{bits}}}")
        else:
            out.append(esc(tok))
    return " ".join(out)


def witness_wraps(app_file: str, base: str, other: str) -> dict[str, str]:
    """Series A wraps for the base witness's running text, read from a TEI apparatus.

    Each <app> whose lemma carries #base and whose reading carries #other is
    compared word by word; omissions become 'om. other' and substitutions the
    other witness's words. Orthographic-only differences are skipped.
    """
    wraps: dict[str, str] = {}
    for app in alls(parse(app_file), ".//t:app"):
        lem_el = first(app, "t:lem")
        if lem_el is None or f"#{base}" not in (lem_el.get("wit") or "").split():
            continue
        rdg_el = next((r for r in alls(app, "t:rdg") if f"#{other}" in (r.get("wit") or "").split()), None)
        if rdg_el is None:
            continue
        a = [re.sub(r"\W+$", "", w) for w in text_of(lem_el).split()]
        b = [re.sub(r"\W+$", "", w) for w in text_of(rdg_el).split()]
        for op, i1, i2, j1, j2 in difflib.SequenceMatcher(a=a, b=b, autojunk=False).get_opcodes():
            if op == "delete":
                for w in a[i1:i2]:
                    wraps.setdefault(w, f"\\Afootnote{{\\textit{{om.}} {other}}}")
            elif op == "replace":
                lem_txt, rdg_txt = " ".join(a[i1:i2]), " ".join(b[j1:j2])
                if not is_orthographic_rdg(lem_txt, rdg_txt):
                    wraps.setdefault(a[i1], f"\\Afootnote{{{esc(rdg_txt)} {other}}}")
            elif op == "insert" and i1 > 0:
                wraps.setdefault(a[i1 - 1], f"\\Afootnote{{\\textit{{add.}} {esc(' '.join(b[j1:j2]))} {other}}}")
    return wraps


def numbering(paragraphs: list[str]) -> str:
    lines = ["\\beginnumbering"]
    for para in paragraphs:
        lines.append("\\pstart")
        lines.append(para)
        lines.append("\\pend")
    lines.append("\\endnumbering")
    return "\n".join(lines)


def consitem(sig: str, desc: str) -> str:
    return f"\\consitem{{{esc(sig)}}}{{{desc}}}"


def extract_canon_blocks(filename: str) -> list[tuple[str, str]]:
    root = parse(filename)
    blocks = []
    for div in alls(root, ".//t:body/t:div"):
        head = text_of(first(div, "t:head"))
        paras = [text_of(p) for p in alls(div, "t:p")]
        blocks.append((head, "\n\n".join(esc(x) for x in paras if x)))
    return blocks


def witness_head_p(filename: str) -> tuple[str, str]:
    root = parse(filename)
    div = first(root, ".//t:body/t:div")
    return text_of(first(div, "t:head")), text_of(first(div, "t:p"))


def version_block(sig: str, locus: str, head: str, body: str, bnote: str | None = None, wraps: dict[str, str] | None = None) -> tuple[str, str]:
    """Return (heading, line-numbered body). Titles sit outside the numbering."""
    wrapped = wrap_first_and_words(body, wraps or {}, bnote)
    title = f"\\textbf{{\\sig{{{esc(sig)}}}}}\\par\n\\textit{{\\footnotesize {esc(locus)}}}\\par\n"
    if head:
        title += f"\\textit{{{esc(head.rstrip(',.; '))}}}\\par\n"
    return title, wrapped


def main() -> None:
    global TEI, OUT
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("text_id", nargs="?", default="nicaea-c13", help="folder under tei/ (default: nicaea-c13)")
    text_id = ap.parse_args().text_id
    TEI = ROOT / "tei" / text_id
    OUT = ROOT / "output" / f"{text_id}.tex"
    hisp = parse("apparatus-hispana.xml")
    gr_er = parse("gr-er.xml")
    dion_i_head, dion_i_p = witness_head_p("dion-i.xml")
    dion_ii_head, dion_ii_p = witness_head_p("dion-ii.xml")
    caec_head, caec_p = witness_head_p("caec.xml")
    prisc_head, prisc_p = witness_head_p("prisc.xml")
    ingil_head, ingil_p = witness_head_p("ingil.xml")

    gr_div = first(gr_er, ".//t:div")
    inscriptio = text_of(first(gr_div, "t:note[@type='inscriptio']"))
    rubric = text_of(first(gr_div, "t:head"))
    marginal = text_of(first(gr_div, "t:note[@type='marginal']"))
    correctores = text_of(first(gr_er, ".//t:note[@type='correctores']"))

    hisp_b = (
        "GR-ER: C.26 q.6 c.9, Editio Romana 1582, pp.~1945--1946 (official text). "
        + (f"Inscriptio: {esc(inscriptio.rstrip('.'))}. " if inscriptio else "")
        + (f"Rubric: {esc(rubric.rstrip('.'))}. " if rubric else "")
        + (f"Marginal: {esc(marginal.rstrip('.'))}. " if marginal else "")
        + "GR-Fr: Friedberg, CIC I, 1879, col.~1038 (non-critical). "
        "Hisp: Turner, EOMIA I.2, pp.~219, 221; page in Mart\\'inez D\\'iez--Rodr\\'iguez, "
        "\\textit{La colecci\\'on can\\'onica Hispana}, vol.~3, not yet verified."
    )

    dion_b = (
        "DionI: Turner, EOMIA I.2, p.~267, Interpretatio Dionysii I. "
        "Strewe's edition (Leipzig 1931) not consulted. "
        + (f"Titulus: {esc(dion_i_head.rstrip('.'))}. " if dion_i_head else "")
        + "DionII: Turner, EOMIA I.2, p.~267, Interpretatio Dionysii II."
    )
    prisc_b = (
        "Prisc: Turner, EOMIA I.2, pp.~131, 133, can.~XII. "
        + (f"Titulus: {esc(prisc_head.rstrip(',.; '))}." if prisc_head else "")
    )
    caec_b = (
        "Caec: Turner, EOMIA I.2, pp.~130, 132, can.~XIII. "
        + (f"Titulus: {esc(caec_head.rstrip(',.; '))}." if caec_head else "")
    )
    ingil_b = (
        "Ingil: Turner, EOMIA I.2, pp.~131, 133, can.~xx. "
        + (f"Titulus: {esc(ingil_head.rstrip(',.; '))}." if ingil_head else "")
    )

    hisp_div = first(hisp, ".//t:div[@type='apparatus']")
    hisp_paras = []
    lead = True
    for p in alls(hisp_div, "t:p"):
        hisp_paras.append(paragraph_to_tex(p, hisp_b if lead else None))
        lead = False

    dion_wraps = witness_wraps("apparatus-dionysiana.xml", "DionI", "DionII")
    dion_title, dion_col = version_block(
        "DionI",
        "Turner, EOMIA I.2, p. 267 (Interpretatio Dionysii I)",
        dion_i_head,
        dion_i_p,
        bnote=dion_b,
        wraps=dion_wraps,
    )
    prisc_title, prisc_col = version_block(
        "Prisc",
        "Turner, EOMIA I.2, pp. 131, 133, can. XII",
        prisc_head,
        prisc_p,
        bnote=prisc_b,
    )
    caec_title, caec_col = version_block(
        "Caec",
        "Turner, EOMIA I.2, pp. 130, 132, can. XIII",
        caec_head,
        caec_p,
        bnote=caec_b,
    )
    ingil_title, ingil_col = version_block(
        "Ingil",
        "Turner, EOMIA I.2, pp. 131, 133, can. xx",
        ingil_head,
        ingil_p,
        bnote=ingil_b,
    )

    gr_text = " ".join(esc(text_of(p)) for p in alls(gr_div, "t:p"))
    cic17 = extract_canon_blocks("cic17.xml")
    cic83 = extract_canon_blocks("cic83.xml")
    cceo = extract_canon_blocks("cceo.xml")

    def canon_block(blocks: list[tuple[str, str]]) -> str:
        parts = []
        for head, body in blocks:
            parts.append(f"\\textbf{{{esc(head)}}}\\par\n{body}")
        return "\n\n\\medskip\n".join(parts)

    conspectus_main = "\n".join(
        [
            consitem("Caec", r"Interpretatio Caeciliani. Turner, EOMIA I.2, Oxonii 1904, can.\ XIII, pp.~130, 132."),
            consitem("Prisc", r"Interpretatio quae dicitur Prisca. Turner, EOMIA I.2, Oxonii 1904, can.\ XII, pp.~131, 133."),
            consitem("Ingil", r"Interpretatio codicis Ingilrami. Turner, EOMIA I.2, Oxonii 1904, can.\ xx, pp.~131, 133."),
            consitem(
                "DionI",
                r"Collectio Dionysiana I. Text from Turner, EOMIA I.2, p.~267 (Interpretatio Dionysii I). Strewe's edition (Leipzig 1931) not consulted.",
            ),
            consitem("DionII", r"Collectio Dionysiana II. Turner, EOMIA I.2, p.~267 (Interpretatio Dionysii II)."),
            consitem(
                "Hisp",
                r"Collectio Hispana (Interpretatio Isidori). Text from Turner, EOMIA I.2, pp.~219, 221, can.\ XII [XIII]. Page in Mart\'inez D\'iez--Rodr\'iguez, \textit{La colecci\'on can\'onica Hispana}, vol.~3, Madrid 1982, not yet verified.",
            ),
            consitem(
                "GR-ER",
                r"Gratian, \textit{Decretum}, Editio Romana 1582 (official text). Romae, in aedibus Populi Romani, 1582, C.26 q.6 c.9, pp.~1945--1946.",
            ),
            consitem(
                "GR-Fr",
                r"Gratian, \textit{Decretum}, Friedberg, CIC I (pars prior), Lipsiae 1879, C.26 q.6 c.9, cols.~1037--1038 (canon on 1038). Not a critical edition.",
            ),
            consitem("CIC17", r"\textit{Codex Iuris Canonici} 1917, canons 864--865. Official text."),
            consitem("CIC83", r"\textit{Codex Iuris Canonici} 1983, canons 921--922. Official text."),
            consitem(
                "CCEO",
                r"\textit{Codex Canonum Ecclesiarum Orientalium} 1990, canon 708. Official text. Parallel to CIC 1983 c.~921; no CCEO parallel to c.~922 was identified.",
            ),
        ]
    )
    conspectus_other = "\n".join(
        [
            consitem(
                "Trip",
                r"Collectio Tripartita of Ivo of Chartres (Clavis IT02.01.012). Incipit of the Hispana type; the Latin has not been read.",
            ),
            consitem(
                "Burch",
                r"Burchard of Worms, \textit{Decretum} 18.6 (Clavis BU18.006). Inscription \textit{Ex con.\ Niceno cap.\ 13}; incipit of the Dionysiana type. The Latin has not been read.",
            ),
            consitem(
                "IvoD",
                r"Ivo of Chartres, \textit{Decretum} 15.31 (Clavis ID15.031). Inscription \textit{Ex con.\ Niceno cap.\ 13}. The Latin has not been read.",
            ),
            consitem(
                "GR1",
                r"Gratian, first recension (Winroth, working edition, 12 September 2026, pp.~763--766, C.26 q.6). C.26 q.6 c.9 is not in the first recension.",
            ),
        ]
    )

    preamble = r"""\documentclass[11pt,a4paper]{article}
\usepackage[T1]{fontenc}
\usepackage[utf8]{inputenc}
\usepackage{lmodern}
\usepackage{microtype}
\usepackage[margin=2.3cm]{geometry}
\usepackage[english]{babel}
\usepackage[series={A,B},noend,nofamiliar,noeledsec,noledgroup]{reledmac}
\usepackage{reledpar}

\newcommand{\sig}[1]{\mbox{\upshape #1}}
\setlength{\Lcolwidth}{0.47\textwidth}
\setlength{\Rcolwidth}{0.47\textwidth}
\newcommand{\consitem}[2]{%
  \par\addvspace{0.35em}%
  \noindent\hangindent=5.6em\hangafter=1
  \makebox[5.6em][l]{\sig{#1}}#2\par}

\firstlinenum{1}
\linenumincrement{1}
\linenummargin{left}
\Xarrangement[A]{paragraph}
\Xarrangement[B]{paragraph}
\Xlemmaseparator{]}
\Xnotefontsize[A]{\footnotesize}
\Xnotefontsize[B]{\footnotesize}
\setlength{\parindent}{0pt}
\setlength{\parskip}{0.35em}

\title{Nicaea I, canon 13\\[0.4em]\large Fontes: a working critical apparatus of the Latin witnesses}
\author{}
\date{27 November 2026}

\begin{document}
\maketitle
\thispagestyle{plain}

\begin{abstract}
\noindent
Latin witnesses only. The base text of the Hispana/Gratian group is the Editio Romana of Gratian (GR-ER). Alignments for that group were computed by CollateX 2.3 and corrected by hand against texts read from verified page images; they are working suggestions for an apparatus, not conclusions about dependence or recension. Series A records substantive variant readings; series B records sources and loci. Orthographic variants (u/v, ae/\ae{}, accents, capitalisation, and the like) are not recorded. Line numbers are those of this setting. In section II the Interpretatio Caeciliani, the version called Prisca, and the version of the Codex Ingilrami are printed as independent Latin translations, not as variants of Dionysiana I; the apparatus under DionI records the readings of DionII.
\end{abstract}
"""

    def pair(left_title: str, left: str, right_title: str, right: str) -> str:
        # Titles in matched minipages so they sit over each column;
        # only the Latin is line-numbered.
        return "\n".join(
            [
                r"\par",
                r"\noindent",
                r"\begin{minipage}[t]{\Lcolwidth}",
                left_title,
                r"\end{minipage}\hfill",
                r"\begin{minipage}[t]{\Rcolwidth}",
                right_title,
                r"\end{minipage}",
                r"\vspace{0.35em}",
                r"\begin{pairs}",
                r"\begin{Leftside}",
                r"\beginnumbering",
                r"\pstart",
                r"\sloppy",
                left,
                r"\pend",
                r"\endnumbering",
                r"\end{Leftside}",
                r"\begin{Rightside}",
                r"\beginnumbering",
                r"\pstart",
                r"\sloppy",
                right,
                r"\pend",
                r"\endnumbering",
                r"\end{Rightside}",
                r"\end{pairs}",
                r"\Columns",
            ]
        )

    body = [
        preamble,
        r"\section*{Conspectus siglorum}",
        r"{\small",
        conspectus_main,
        r"\medskip",
        r"\textit{Not collated, unreached, or absent}",
        conspectus_other,
        r"}",
        r"\section*{I. Hispana / Gratian group}",
        r"Base text: \sig{GR-ER}. Compared: \sig{GR-Fr}, \sig{Hisp}.",
        numbering(hisp_paras),
        r"\vspace{0.8em}",
        r"\noindent\textit{Correctores Romani} (Editio Romana, pp.~1945--1946):\par",
        r"\begin{quote}\small " + esc(correctores) + r"\end{quote}",
        r"\clearpage",
        r"\section*{II. Older Latin versions}",
        r"\sig{DionI} is printed with the readings of \sig{DionII} in the apparatus. \sig{Prisc}, \sig{Caec}, and \sig{Ingil} are independent versions, set in parallel.",
        pair(dion_title, dion_col, prisc_title, prisc_col),
        r"\vspace{1.1em}",
        pair(caec_title, caec_col, ingil_title, ingil_col),
        r"\clearpage",
        r"\section*{III. The modern Codes and Gratian}",
        r"The Codes are not forced into the word-level apparatus. They are printed here beside the official Gratian text (GR-ER) for comparison. CCEO c.~708 stands parallel to CIC 1983 c.~921; there is no CCEO parallel to c.~922 in the sources used.",
        r"\begin{pairs}",
        r"\begin{Leftside}",
        r"\beginnumbering",
        r"\pstart",
        r"{\textbf{GR-ER}, C.26 q.6 c.~9}\par",
        (f"{esc(inscriptio)}\\par\n" if inscriptio else ""),
        (f"\\textit{{{esc(rubric)}}}\\par\n" if rubric else ""),
        gr_text,
        r"\pend",
        r"\endnumbering",
        r"\end{Leftside}",
        r"\begin{Rightside}",
        r"\beginnumbering",
        r"\pstart",
        r"{\textbf{CIC 1983}}\par",
        canon_block(cic83),
        r"\pend",
        r"\endnumbering",
        r"\end{Rightside}",
        r"\end{pairs}",
        r"\Columns",
        r"\vspace{1.2em}",
        r"\noindent\textbf{CIC 1917}\par",
        canon_block(cic17),
        r"\par\bigskip",
        r"\noindent\textbf{CCEO 1990}\par",
        canon_block(cceo),
        r"\end{document}",
        "",
    ]

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text("\n".join(body), encoding="utf-8")
    print(f"wrote {OUT} ({OUT.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
