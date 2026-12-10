#!/usr/bin/env python3
"""Build data/authenticae.json from authenticae/krueger-rows.txt (Krueger's table of the
Codex Authenticae, Corpus iuris civilis II, 9th ed. 1914, pp. 510-512) and the Codex/Novel
incipit data (for Grenoble anchors). Standard library only. One record per line.
Record: [seq, locus printed, Krueger locus, incipit, flag, codex anchor, novel refs, note, nov keys]
  novel refs: list of [label pieces], each piece [text, anchor or ""]; nov keys: ["N", "N.c", ...]
"""
import json, re
from pathlib import Path
HERE = Path(__file__).resolve().parent
SRC = HERE.parent
# Printed table number N (a vulgate lex number) -> the Krueger lex whose vulgate number is N.
# krueger-vulgate-numbers.tsv lists the lexes Krueger prints with a vulgate number, "5 (4)"; an unlisted lex has
# vulgate = Krueger number. Zero or two lexes with vulgate N: not guessed; linked at the printed number, with a note.
# Krueger's lost-lex placeholders ("lost") take no vulgate number.
CORRECT = {
 ("2,26,1", "Sacramenta puberum sponte facta"): ("2,27,1", "the table prints 2, 26, 1, a misprint (see Corrigenda): the Authentica stands directly after lex 1 (Si minor) of Si adversus venditionem, C. 2, 27 (28), 1; Krueger's title 2, 27 is vulgate 28; linked to his 2, 27, 1"),
}
def load_vulgate():
    m = {}
    for l in (HERE / "krueger-vulgate-numbers.tsv").read_text("utf-8").splitlines():
        if not l.strip() or l.startswith("#") or l.startswith("book\t"): continue
        b, t, k, v = l.split("\t")[:4]
        m.setdefault((b, t), {})[k] = v
    return m
def resolve(loc, tab):
    p = loc.split(",")
    if len(p) < 3 or (p[0], p[1]) not in tab: return loc, ""
    t = tab[(p[0], p[1])]; n = p[2]
    cands = [k for k, v in t.items() if v == n]
    if n not in t: cands.append(n)
    cands = [k for k in cands if t.get(k) != "lost"]
    lost = [k for k in t if t[k] == "lost" and k == n]
    if len(cands) == 1:
        k = cands[0]
        if k == n: return loc, ""
        why = "printed as vulgate lex %s; Krueger prints it as %s (%s)" % (n, k, t[k])
        if lost: why += "; his lex %s is a lost constitution (dots, subscription only) with no vulgate number" % n
        return ",".join(p[:2] + [k] + p[3:]), why
    if not cands: return loc, "no lex has vulgate number %s in Krueger's text of title %s, %s; linked at the printed number" % (n, p[0], p[1])
    return loc, "two lexes carry vulgate number %s in Krueger's text of title %s, %s (his %s); linked at the printed number" % (n, p[0], p[1], ", ".join(cands))
NOTES = {
 ("1,2,23", "Quas actiones alias decennalis"): "locus numeral smudged in the scan; 1,2,23 confirmed by Krueger's preface (ad Cod. 1, 2, 23)",
 ("4,47,2", "Sed periculum"): "Nov. 17 c. 8: blotted 3/8 in the scan; read as 8",
 ("5,9,5", "Uxore mortua"): "Nov. 98: blotted figures in the scan; read as 98",
 ("7,44,3", "Brevissimas lites"): "Nov. 17 c. 3: blotted 3/8 in the scan (text layer 8); c. 3 is the chapter on short lawsuits",
 ("9,49,10", "Bona damnatorum"): "Nov. 134: the 3 is blotted and looks like 8; there is no Nov. 184",
}
FLAGS = {"integral": "integral", "fred1_full": "Frid. I", "fred2_para1_abridged": "Frid. II", "fred2_ref": "Frid. II"}

def load(n): return json.loads((SRC / "data" / n).read_text("utf-8"))

def main():
    cod = {r[2]: r[3] for r in load("civil-incipits-cod.json")}
    nov = {r[2]: r[3] for r in load("civil-incipits-nov.json")}
    def cod_anchor(loc):
        p = loc.split(",")
        if len(p) < 3: return ""
        base = "Cod. %s.%s.%s" % tuple(p[:3])
        for c in ([base + "." + p[3]] if len(p) > 3 else []) + [base + " pr.", base, base + ".1"]:
            if c in cod: return cod[c].split("#")[0] + "#" + ".".join(p[:3]) if len(p) == 3 else cod[c]
        return ""
    def nov_anchor(n, c=None, para=None, pr=False):
        keys = []
        if pr: keys = ["Nov. %s praef." % n]
        elif c is None: keys = ["Nov. %s praef." % n, "Nov. %s.1" % n, "Nov. %s" % n]
        else:
            if para: keys.append("Nov. %s.%s.%s" % (n, c, para))
            keys += ["Nov. %s.%s" % (n, c), "Nov. %s.%s pr." % (n, c)]
        for k in keys:
            if k in nov: return nov[k]
        return ""
    TAB = load_vulgate()
    out, prev = [], None
    lines = [l.rstrip("\n") for l in (HERE / "krueger-rows.txt").read_text("utf-8").splitlines() if l.strip() and not l.startswith("#")]
    for seq, l in enumerate(lines, 1):
        pg, col, loc, inc, refs, fn, flag, note = l.split("|")
        if loc: prev = loc
        loc = prev
        kr, why = resolve(loc, TAB)
        notes = []
        if why: notes.append(why)
        if (loc, inc) in CORRECT:
            kr, why2 = CORRECT[(loc, inc)]; notes.append(why2)
        if (loc, inc) in NOTES: notes.append(NOTES[(loc, inc)])
        pieces_all, keys = [], []
        for part in [p.strip() for p in refs.split(";") if p.strip()]:
            m = re.match(r"Nov\.?\s*(\d+)\.?\s*(pr\.)?\s*(?:c\.\s*(.*))?$", part)
            if not m:
                pieces_all.append([[part.replace("Friderici", "Frider."), ""]]); continue
            n, pr, rest = m.groups(); para = None
            if rest:
                mm = re.match(r"(.*?)\s*§\s*(\d+)$", rest)
                if mm: rest, para = mm.group(1), mm.group(2)
            pcs = [["Nov. " + n, nov_anchor(n) if not (pr or rest) else ""]]
            keys.append(n)
            if pr:
                pcs.append([" ", ""]); pcs.append(["pr.", nov_anchor(n, pr=True)]); keys.append(n + ".pr")
            if rest:
                pcs.append([" c. ", ""])
                toks = re.split(r"(\s*[.—]\s*)", rest.strip().rstrip("."))
                nums = [t for t in toks if t.strip().isdigit()]
                rng = "—" in rest
                for t in toks:
                    if t.strip().isdigit():
                        pcs.append([t.strip(), nov_anchor(n, t.strip(), para if len(nums) == 1 else None)])
                    elif t: pcs.append([t.replace("—", "—").strip() if "—" in t else ". ", ""])
                cs = [int(x) for x in nums]
                if rng and len(cs) == 2: cs = list(range(cs[0], cs[1] + 1))
                keys += ["%s.%d" % (n, c) for c in cs]
                if para:
                    pcs.append([" § " + para, ""])
                    keys += ["%s.%d.%s" % (n, c, para) for c in cs]
            pieces_all.append(pcs)
        out.append([seq, loc, kr, inc, FLAGS.get(flag, ""), (cod_anchor(kr) or ("CJ%s.htm#%s.%s.%s" % tuple(kr.split(",")[:1] + kr.split(",")[:3]) if kr != loc else "")) if loc not in ("5,37",) else "", pieces_all, "; ".join(notes), keys])
    text = "[\n" + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in out) + "\n]\n"
    dst = SRC / "data" / "authenticae.json"
    if not dst.exists() or dst.read_text("utf-8") != text:
        dst.write_text(text, "utf-8"); print("wrote data/authenticae.json (%d records)" % len(out))
    else: print("unchanged: data/authenticae.json (%d records)" % len(out))

if __name__ == "__main__":
    main()
