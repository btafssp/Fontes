"""Turns krueger-rows.txt into a TSV (one row per Authentica) for checking against the page images.
Usage: python3 gen.py [out.tsv]"""
import re, json, csv, collections, sys
from pathlib import Path
HERE = Path(__file__).resolve().parent
rows=[l.rstrip('\n') for l in open(HERE / 'krueger-rows.txt', encoding='utf-8') if l.strip() and not l.startswith('#')]
printed={1:'[510]',2:'511',3:'512'}
# read-status overrides: key=(resolved locus, incipit)
CHECK={
 ('1,2,23','Quas actiones alias decennalis'):"locus numeral smudged in print (\"1, 2, ʌ3\"); 1,2,23 confirmed by Krueger's own preface (\"ad Cod. 1, 2, 23\")",
 ('7,44,3','Brevissimas lites'):"CORRECTED: text layer reads Nov. 17 c. 8; glyph is a blotted 3/8 that matches the printed 3s, and Nov. 17 c. 3 is the 'lites breviores' chapter",
 ('9,49,10','Bona damnatorum'):"the 3 of 'Nov. 134' is blotted and looks like 8 ('184'); there is no Nov. 184, so read 134",
 ('5,9,5','Uxore mortua'):"'Nov. 98' is blotted (98 / 96 not separable by eye); text layer reads 98",
 ('4,47,2','Sed periculum'):"final numeral 'c. 8' is a blotted 3/8; glyph analysis and text layer agree on 8, but the same ambiguity produced the 7,44,3 misreading",
}
import json as _j
_cod=_j.load(open(HERE.parent / 'data' / 'civil-incipits-cod.json', encoding='utf-8'))
_loci={r[2]:r[3] for r in _cod}
ANOM={('8,36,4','Talis alienatio'):"printed numeral is 4 (vulgate); Krueger's lex 5 is headed '5 (4)' and his lex 4 is a lost placeholder (see krueger-vulgate-numbers.tsv)",
 ('5,37','Novissime cautum est'):"ANOMALY: locus printed with title only (5, 37) and no lex numeral; cannot be linked to a lex without the printed numeral"}
def norm_locus(l):
    return ','.join(x.strip() for x in l.split(',')) if l else ''
out=[]; prev=None
def parse(refs):
    res=[]
    for part in [p.strip() for p in refs.split(';') if p.strip()]:
        m=re.match(r'Nov\.?\s*(\d+)\.?\s*(pr\.)?\s*(?:c\.\s*(.*))?$',part)
        if m:
            n,pr,rest=m.groups(); ch=''; para=''
            if rest:
                mm=re.match(r'(.*?)\s*§\s*(\d+)$',rest)
                if mm: rest,para=mm.group(1),mm.group(2)
                ch=rest.replace('—','-').replace(' ','').rstrip('.')
                ch=ch.replace('.',',')
            tag='Nov. '+n+(' pr.' if pr else '')
            if ch: tag+=' c. '+ch
            if para: tag+=' §'+para
            res.append(tag); continue
        m=re.match(r'c\. Frider(?:ici|\.)\s*(II|I)(?:\s*§\s*(\d+))?$',part)
        if m: res.append('Frid. '+m.group(1)+(' §'+m.group(2) if m.group(2) else '')); continue
        raise SystemExit('unparsed: '+part)
    return res
for i,l in enumerate(rows,1):
    f=l.split('|'); assert len(f)==8,l
    pg,col,loc,inc,refs,fn,flag,note=f
    locn=norm_locus(loc)
    if locn: prev=locn
    resolved=prev
    parts=resolved.split(',')
    book=parts[0]; title=parts[1] if len(parts)>1 else ''; lex=parts[2] if len(parts)>2 else ''; para=parts[3] if len(parts)>3 else ''
    flagm={'integral':'integral_authentica','fred1_full':'frederick_I_full_text','fred2_para1_abridged':'frederick_II_para1_abridged_inline','fred2_ref':'frederick_II_paragraph_cited'}.get(flag,flag)
    st=CHECK.get((resolved,inc))
    an=ANOM.get((resolved,inc))
    status='check' if st else 'read'
    notes=note
    if st: notes=(notes+' | ' if notes else '')+'CHECK: '+st
    if an: notes=(notes+' | ' if notes else '')+an
    idx=''
    if lex:
        base=f'Cod. {book}.{title}.{lex}'
        for c in [base+(f'.{para}' if para else ''),base+' pr.',base+'.1',base]:
            if c in _loci: idx=c; break
    out.append(dict(seq=i,pdf_page=pg,page_printed=printed[int(pg)],column={'L':'left','R':'right'}[col],
      locus_printed=loc.replace(',',', ') if loc else '(ditto)',locus_codex=resolved,book=book,title=title,lex=lex,paragraph=para,
      incipit=inc,novel_chapters_printed=refs,novel_chapters_normalised='; '.join(parse(refs)),
      index_codex_locus=idx,flag=flagm,footnote_marker=fn,read_status=status,notes=notes))
cols=list(out[0].keys())
with open(sys.argv[1] if len(sys.argv) > 1 else 'krueger-authenticae.tsv','w',newline='',encoding='utf-8') as fh:
    w=csv.DictWriter(fh,fieldnames=cols,delimiter='\t',quoting=csv.QUOTE_MINIMAL,lineterminator='\n')
    w.writeheader(); w.writerows(out)
print(len(out),collections.Counter(o['pdf_page'] for o in out),collections.Counter(o['flag'] for o in out),collections.Counter(o['read_status'] for o in out))
