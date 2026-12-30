#!/usr/bin/env python3
"""Build compact SCTA links from local clones of scta-texts repositories.

Usage: python3 indices/src/scta/build_scta_links.py /workspace/scta-src
The ordinary index build uses the committed results and does not need the clones.
"""
from pathlib import Path
from collections import defaultdict, Counter
from functools import lru_cache
import json, re, sys, unicodedata, subprocess
import xml.etree.ElementTree as ET

HERE = Path(__file__).resolve().parent
R = HERE.parent
S = Path(sys.argv[1]).resolve()

def tag(e):
    return e.tag.split('}')[-1] if isinstance(e.tag, str) else ''

def xid(e):
    return e.get('{http://www.w3.org/XML/1998/namespace}id', '')

def text(e):
    if tag(e) in ('del', 'note'):
        return ''
    s = e.text or ''
    for c in e:
        part = text(c)
        if tag(c) in ('p', 'div', 'head'):
            part = ' ' + part + ' '
        s += part + (c.tail or '')
    return s

def roman(s):
    s = s.upper()
    if s.isdigit():
        return int(s)
    if s in ('UN', 'UNICA', 'UNICUM', 'UNICUS'):
        return 1
    vals = dict(I=1, V=5, X=10, L=50, C=100, D=500, M=1000)
    if not s or any(c not in vals for c in s):
        return None
    return sum(-vals[c] if i + 1 < len(s) and vals[s[i + 1]] > vals[c] else vals[c]
               for i, c in enumerate(s))

PREFIX = [
 ('inp','imp'),('inb','imb'),('inm','imm'),('inl','ill'),('inr','irr'),
 ('conl','coll'),('conm','comm'),('adm','amm'),('adf','aff'),('ads','ass'),
 ('adp','app'),('adc','acc'),('adg','agg'),('adn','ann'),('adq','acq'),
 ('adt','att'),('obp','opp'),('subp','supp'),('obf','off'),('subc','succ'),
 ('subf','suff'),('subm','summ')]

@lru_cache(maxsize=None)
def fold(w):
    w = w.lower().replace('æ','ae').replace('œ','oe')
    w = ''.join(c for c in unicodedata.normalize('NFKD', w) if not unicodedata.combining(c))
    w = w.replace('v','u').replace('j','i').replace('y','i').replace('k','c')
    w = w.replace('adsc','asc').replace('assc','asc')
    for a,b in PREFIX:
        if w.startswith(a):
            w = b + w[len(a):]
            break
    w = w.replace('mpn','mn').replace('mpt','mt').replace('ph','f')
    w = w.replace('ae','e').replace('oe','e').replace('quu','cu').replace('qu','c')
    w = w.replace('xs','x').replace('ti','ci')
    w = re.sub(r'[mn](?=[qctd])','n',w)
    w = w.replace('h','')
    out = ''
    for c in w:
        if out and c == out[-1] and c not in 'aeiou':
            continue
        out += c
    return out

def words(s):
    s = s.replace('&gt;', ' ').replace('æ','ae').replace('Æ','AE').replace('œ','oe').replace('Œ','OE')
    s = re.sub(r'[¬-]\s+', '', s)
    return [fold(w) for w in re.findall(r'[^\W\d_]+|\d+', s, re.U)]

SANCT = {fold(x) for x in ['sancti','sancta','sanctae','sanctus','sancto','sanctum','sanctorum','sanctis','sanctas','sanctos']}
BEAT = {fold(x) for x in ['beati','beata','beatae','beatus','beato','beatum']}

def contains(inc, t):
    a = words(inc)
    if not a:
        return False
    n = len(a)
    for j in range(len(t)):
        # Exact word sequence after orthographic folding.
        i = 0
        k = j
        # Dynamic matching permits word division and standard abbreviations.
        if t[j][:1] != a[0][:1] and not (a[0] in ('s','b')) and not any(
            ''.join(t[j:j+2]).startswith(a[0]) for _ in [0]):
            continue
        states = {(0,j)}
        seen = set()
        while states:
            i,k = states.pop()
            if i == n:
                return True
            if k >= len(t) or (i,k) in seen:
                continue
            seen.add((i,k))
            if a[i] == t[k] or (a[i]=='s' and t[k] in SANCT) or (a[i]=='b' and t[k] in BEAT):
                states.add((i+1,k+1))
            for da in range(1,4):
                for db in range(1,4):
                    if da == db == 1 or i+da > n or k+db > len(t):
                        continue
                    if fold(''.join(a[i:i+da])) == fold(''.join(t[k:k+db])):
                        states.add((i+da,k+db))
    return False

parents = {}       # index title/distinction -> SCTA resource id
chapters = defaultdict(list)  # index locus -> [(id, words)]
dicta = defaultdict(list)
positional = defaultdict(list)

def load_tei(d):
    fs = sorted(d.glob('*.xml'))
    preferred = [f for f in fs if f.name.startswith('Friedberg')]
    for f in preferred + [f for f in fs if f not in preferred]:
        root=ET.parse(f).getroot()
        if tag(root)=='TEI':
            body=next((e for e in root.iter() if tag(e)=='body'),None)
            if body is not None:
                return body
    raise RuntimeError(str(d))

def chapter_key(parent, n, suffix=''):
    if parent.startswith(('X ','VI ','Clem. ')):
        return f'{parent}.{n}'
    return f'{parent} c.{n}{suffix}'

def add_section(parent, directory, suffix=''):
    body=load_tei(directory)
    roots=[e for e in body if tag(e)=='div']
    parent_id=xid(roots[0]) if roots else directory.name
    parents[parent+suffix]=parent_id

    def body_words(e):
        # Only the chapter's own paragraphs; exclude rubrics/headings.
        ps=[]
        def walk(x):
            for c in x:
                if tag(c)=='head':
                    continue
                if tag(c)=='div':
                    walk(c)
                elif tag(c) in ('p','quote','list'):
                    ps.append(text(c))
        walk(e)
        return words(' '.join(ps))
    # A single-chapter title may have the chapter heading directly under the title division.
    # Let the loop above use that title resource, which then contains only this chapter.

    for e in body.iter():
        if tag(e) not in ('div',):
            continue
        heads=[h for h in e if tag(h)=='head' and not h.get('type')]
        for h in heads:
            s=' '.join(text(h).split())
            m=re.match(r'^\[?\s*(?:Capitulum|Caput|Cap\.?|C\.|Regula|Reg\.)\s*([0-9]+|[IVXLCDM]+|UN(?:IC(?:A|UM|US))?)\s*\.?\s*\]?\s*\*?\s*$',s,re.I)
            if m:
                n=roman(m[1])
                if n is not None and xid(e):
                    chapters[chapter_key(parent,n,suffix)].append((xid(e),body_words(e)))
            elif s.lower().startswith('dictum'):
                dicta[parent+suffix].append(e)
    # Decretal chapters whose headings are encoded as paragraphs, or whose roman
    # numerals are misread. Positional candidates are still confirmed by incipit.
    if roots and parent.startswith(('X ','VI ','Clem. ')):
        root=roots[0]
        divs=[e for e in root if tag(e)=='div']
        if divs:
            for n,e in enumerate(divs,1):
                k=chapter_key(parent,n,suffix)
                positional[k].append((xid(e),body_words(e)))
        else:
            current=None
            flat=[]
            for e in root:
                st=' '.join(text(e).split())
                mm=re.fullmatch(r'(?:Capitulum|Caput|Cap\.?)\s*([0-9]+|[IVXLCDM]+|UN(?:IC(?:A|UM))?)\s*\.?\s*\*?',st,re.I)
                if tag(e) in ('p','head') and mm:
                    current=[xid(e),[],roman(mm[1])]
                    flat.append(current)
                elif current is not None and tag(e) in ('p','quote'):
                    if current[0]==xid(flat[-1][3]) if len(current)>3 else False:
                        pass
                    if len(current)==3:
                        current[0]=xid(e)
                        current.append(e)
                    current[1].extend(words(text(e)))
            for cid,w,n,*_ in flat:
                if n is not None:
                    k=chapter_key(parent,n,suffix)
                    if not any(x[0]==cid for x in chapters[k]):
                        chapters[k].append((cid,w))


for repo,coll in [('liberextra','X'),('wef6td','VI'),('kdhaWs','Clem.')]:
    for d in sorted((S/repo).iterdir()):
        if not d.is_dir() or d.name.startswith('.') or d.name=='symlinks':
            continue
        if repo=='liberextra':
            m=re.fullmatch(r'cice-l(\d+)t(\d+)',d.name)
            if not m: continue
            add_section(f'X {m[1]}.{m[2]}',d)
            continue
        aliases=[]
        for link in (S/repo/'symlinks').iterdir():
            if link.resolve()==d.resolve():
                aliases.append(link.name)
        if len(aliases)!=1:
            continue
        alias=aliases[0]
        m=re.fullmatch(re.escape(repo)+r'-l(\d+)t(\d+)',alias)
        if m:
            add_section(f'{coll} {m[1]}.{m[2]}',d)
        elif alias=='wef6td-l5dri':
            parent='VI 5.13'
            body=load_tei(d)
            root=next(e for e in body if tag(e)=='div')
            parents[parent]=xid(root)
            # The rules are separate paragraphs. SCTA misreads or omits some printed numerals.
            # Each content paragraph is one rule; confirm its order against the index incipits.
            rules=[]
            marker=re.compile(r'(?:Idem[.;,]?\s*)?\bReg(?:ula\b|\.)\s*[^\s]+')
            for e in root:
                if tag(e)!='p':
                    continue
                s=' '.join(text(e).split())
                if not marker.search(s) and not rules and s.startswith('Bonifacius'):
                    continue
                if s.startswith('Data '):
                    continue
                content=marker.sub(' ',s).strip(' ,')
                if content:
                    rules.append([xid(e),words(content)])
            if len(rules)!=88:
                raise RuntimeError('Expected 88 rules in VI De regulis iuris, found %d'%len(rules))
            for n,item in enumerate(rules,1):
                chapters[f'{parent}.{n}'].append(item)
        else:
            if "prooemium" in alias: continue
            raise RuntimeError(alias)

for d in sorted((S/'gratiandecretum').iterdir()):
    if not d.is_dir() or not d.name.startswith('gd-'):continue
    name=d.name
    m=re.fullmatch(r'gd-p1d(\d+)',name)
    if m:
        add_section(f'D.{m[1]}',d);continue
    m=re.fullmatch(r'gd-p3d(\d+)',name)
    if m:
        add_section(f'D.{m[1]}',d,' de cons.');continue
    m=re.fullmatch(r'gd-p2c33q3d(\d+)',name)
    if m:
        add_section(f'D.{m[1]}',d,' de poen.');continue
    m=re.fullmatch(r'gd-p2c(\d+)q(\d+)(?:et(\d+))?',name)
    if m:
        add_section(f'C.{m[1]} q.{m[2]}',d)
        if m[3]:
            add_section(f'C.{m[1]} q.{m[2]}-{m[3]}',d)
        continue
    m=re.fullmatch(r'gd-p2c(\d+)prae',name)
    if m:
        body=load_tei(d)
        roots=[e for e in body if tag(e)=='div']
        parents[f'C.{m[1]}']=xid(roots[0]) if roots else name

inc=json.loads((R/'data/canon-incipits.json').read_text())

def collection(l):
    for p in ['Extrav. Io. XXII','Extrav. comm.','Clem.','VI','X']:
        if l.startswith(p+' '):return p
    return 'Decretum'

def parse(l):
    m=re.fullmatch(r'(X|VI|Clem\.) (\d+)\.(\d+)\.(\d+)',l)
    if m:return f'{m[1]} {m[2]}.{m[3]}',l,False
    s=l
    dictum=bool(re.search(r' Gr\.(?:a\.|p\.)?$',s))
    s=re.sub(r' Gr\.(?:a\.|p\.)?$','',s)
    suffix=''
    for x in [' de cons.',' de poen.']:
        if s.endswith(x):
            s=s[:-len(x)];suffix=x
    s=re.sub(r'\(\d+\)','',s)
    m=re.fullmatch(r'(D\.\d+|C\.\d+ q\.\d+(?:-\d+)?)(?: c\.(\d+))?',s)
    if not m:return None,None,dictum
    return m[1]+suffix,(f'{m[1]} c.{m[2]}{suffix}' if m[2] else None),dictum

def parent_dicta(parent):
    result=[]
    # Collect dicta by identifying their section from the stored chapter/dictum data.
    return result

# Build dictum map: SCTA dicta generally have their own div ids.
dict_sections=defaultdict(list)
adjacent_dicta=defaultdict(list)
def section_dicta(d, parent):
    body=load_tei(d)
    for e in body.iter():
        if tag(e)!='div':continue
        hs=[h for h in e if tag(h)=='head' and not h.get('type')]
        if any(' '.join(text(h).split()).lower().startswith(('dictum','initium')) for h in hs):
            ps=' '.join(text(c) for c in e if tag(c) in ('p','quote'))
            if xid(e):dict_sections[parent].append((xid(e),words(ps)))
    # Relate each dictum to the neighbouring numbered chapters.
    seq=[]
    for e in body.iter():
        if tag(e)!='div':continue
        hs=[h for h in e if tag(h)=='head' and not h.get('type')]
        for h in hs:
            st=' '.join(text(h).split())
            m=re.match(r'^\[?\s*(?:Caput|Cap\.?|C\.)\s*([0-9]+)\s*\.?\s*\]?\s*$',st,re.I)
            if m:
                seq.append(('c',int(m[1]),e));break
            if st.lower().startswith(('dictum','initium')):
                seq.append(('d',None,e));break
    for j,(kind,n,e) in enumerate(seq):
        if kind!='d':continue
        prev=next((x[1] for x in reversed(seq[:j]) if x[0]=='c'),None)
        nxt=next((x[1] for x in seq[j+1:] if x[0]=='c'),None)
        rec=next((x for x in dict_sections[parent] if x[0]==xid(e)),None)
        if rec:
            if prev is not None: adjacent_dicta[(parent,prev,'p')].append(rec)
            if nxt is not None: adjacent_dicta[(parent,nxt,'a')].append(rec)

for d in sorted((S/'gratiandecretum').iterdir()):
    name=d.name
    if not d.is_dir() or not name.startswith('gd-'):continue
    ps=[]
    for pat,fmt in [
        (r'gd-p1d(\d+)','D.{}'),
        (r'gd-p3d(\d+)','D.{} de cons.'),
        (r'gd-p2c33q3d(\d+)','D.{} de poen.')]:
        m=re.fullmatch(pat,name)
        if m:ps.append(fmt.format(m[1]))
    m=re.fullmatch(r'gd-p2c(\d+)q(\d+)(?:et(\d+))?',name)
    if m:
        ps.append(f'C.{m[1]} q.{m[2]}')
        if m[3]:ps.append(f'C.{m[1]} q.{m[2]}-{m[3]}')
    for p in ps:section_dicta(d,p)

confirmed={}
fallbacks=defaultdict(set)
logs=[]
counts=defaultdict(Counter)
locus_ids={}
exceptions={}

by_locus=defaultdict(list)
for i,e in enumerate(inc):
    for l in e[4]:
        if collection(l).startswith('Extrav.'):continue
        by_locus[l].append(i)

for l,entries in by_locus.items():
    parent,key,isdict=parse(l)
    alt=None
    if key and re.search(r'\(\d+\)',l):
        # Index prints primary numbering followed by alternative numbering.
        pass
    candidates=dict_sections.get(parent,[]) if isdict else chapters.get(key,[])
    if not isdict and re.search(r'\(\d+\)',l):
        # Try the printed alternative numbering only after confirming the incipit there.
        def alternative(s):
            return re.sub(r'\d+\((\d+)\)',r'\1',s)
        ap,ak,_=parse(alternative(l))
        alt=chapters.get(ak,[])
    secondary=[]
    if isdict and key:
        dm=re.search(r' c\.(\d+)(?: de cons\.| de poen\.)?$',key)
        gr=re.search(r' Gr\.(a|p)\.$',l)
        if dm and gr:
            secondary=adjacent_dicta.get((parent,int(dm[1]),gr[1]),[])
    elif key:
        secondary=positional.get(key,[])
    outcomes={}
    for i in entries:
        found=[]
        for cid,w in candidates:
            if cid and contains(inc[i][0],w) and cid not in found:
                found.append(cid)
        if not found and alt:
            for cid,w in alt:
                if cid and contains(inc[i][0],w) and cid not in found:
                    found.append(cid)
        if len(found)!=1 and secondary:
            local=[]
            for cid,w in secondary:
                if cid and contains(inc[i][0],w) and cid not in local:
                    local.append(cid)
            if len(local)==1 and (isdict or not candidates):
                found=local
        if len(found)==1:
            outcomes[i]=found[0]
        else:
            outcomes[i]=None
            reason=('multiple SCTA divisions contain the Ochoa incipit' if len(found)>1 else
                    'Ochoa incipit not found in the SCTA division' if candidates else
                    'no corresponding SCTA division')
            logs.append((str(i),l,inc[i][0],'fallback' if parent in parents else 'omitted',reason,
                         parent if parent in parents else ''))
    good=[v for v in outcomes.values() if v]
    # Store the most common confirmed target; override differing entries.
    default=Counter(good).most_common(1)[0][0] if good else None
    if default:
        locus_ids[l]=(parent,default)
    elif parent in parents:
        fallbacks[parent].add(l)
    for i,v in outcomes.items():
        c=collection(l)
        if v!=default:
            exceptions[str(i)]=[l,v or '']
    counts[collection(l)]['chapter' if default else ('fallback' if parent in parents else 'omitted')]+=1

# VI 5.11.13: SCTA misreads the chapter number. The short Ochoa incipit
# "Statutum" also occurs in the following chapter; the longer form confirms
# the preceding chapter, as recorded in the recheck.
l='VI 5.11.13'
rows=[line.split(chr(9)) for line in (R/'gazlimed-incipits/vi-clem-recheck.tsv').read_text().splitlines()]
row=next(c for c in rows if len(c)>=11 and c[1]==l)
cid='wef6td-d1e1572-Dd1e1018'
target=next(e for e in load_tei(S/'wef6td/wef6td-d1e1572').iter() if xid(e)==cid)
assert row[4].endswith('/'+cid) and row[5].startswith('agrees')
assert contains(row[3],words(text(target)))
i=int(row[0])
assert inc[i][4][0]==l and inc[i][0]=='Statutum'
locus_ids[l]=('VI 5.11',cid)

# Compact representation grouped by parent division.
# Each locus stores only the suffix after "<parent resource>-", or the full id if needed.
grouped=defaultdict(dict)
full=defaultdict(dict)

def child(parent,l):
    p,k,di=parse(l)
    # Preserve the original locus spelling by storing the remainder.
    if parent.startswith(('X ','VI ','Clem. ')):
        assert l.startswith(parent+'.')
        return l[len(parent)+1:]
    base=re.sub(r' de (cons|poen)\.$','',parent)
    assert l.startswith(base), (parent,l)
    return l[len(base):]

def encode(parent,cid):
    pre=parents.get(parent,'')+'-'
    if pre!='-' and cid.startswith(pre):
        rest=cid[len(pre):]
        if re.fullmatch(r'Dd1e\d+',rest):
            return rest[4:]
    return cid[len(pre):] if pre!='-' and cid.startswith(pre) else '='+cid

for l,(p,cid) in locus_ids.items():
    grouped[p][child(p,l)]=encode(p,cid)

# Explicit fallback loci; other absent loci have no SCTA link.
fb=defaultdict(list)
for p,ls in fallbacks.items():
    for l in ls:fb[p].append(child(p,l))

# Keep parent entries that are titles in the index or are used by chapter links.
titles=json.loads((R/'data/canon-titles.json').read_text())
index_titles=[p[1] for g in titles for p in g[1] if p[0] in ('X','VI','Clem.')]
used=set(grouped)|set(fb)|set(index_titles)
used |= {parse(v[0])[0] for v in exceptions.values()}

data={
 't':{p:parents[p] for p in sorted(used) if p in parents},
 'c':dict(sorted(grouped.items())),
 'x':exceptions,
}
out='{\n'+',\n'.join(json.dumps(k)+':{\n'+',\n'.join(
 json.dumps(a,ensure_ascii=False)+':'+json.dumps(b,ensure_ascii=False,separators=(',',':'))
 for a,b in v.items())+'\n}' for k,v in data.items())+'\n}\n'
(R/'data/scta-links.json').write_text(out)

with (HERE/'fallbacks.tsv').open('w') as f:
 f.write('# Ochoa entries for which no SCTA chapter link was confirmed. fallback = link to the title or distinction; omitted = no SCTA link.\n')
 f.write('entry\tlocus\tOchoa\tresult\treason\tparent\n')
 for row in sorted(logs,key=lambda x:int(x[0])):
     f.write('\t'.join(x.replace('\t',' ') for x in row)+'\n')

commits={repo:subprocess.check_output(['git','-C',str(S/repo),'rev-parse','HEAD'],text=True).strip()
         for repo in ['gratiandecretum','liberextra','wef6td','kdhaWs']}
(HERE/'sources.json').write_text(json.dumps(commits,indent=2)+'\n')

print('counts', {k:dict(v) for k,v in counts.items()})
print('titles',Counter(collection(t+' ') if not t.startswith(('D.','C.')) else 'Decretum' for t in parents))
print('index titles linked',Counter(t.split(' ')[0] for t in index_titles if t in parents))
print('exceptions',len(exceptions),'bytes',len(out.encode()))
print('regulae',[ (i,l) for i in range(1,89) for l in [f'VI 5.13.{i}'] if l not in locus_ids])
