var D=@@D@@;
var CANON={"X":1,"VI":1,"Clem.":1,"Extrav. Io. XXII":1,"Extrav. comm.":1};
var INC=@@INC@@;
var GBASE="https://droitromain.univ-grenoble-alpes.fr/Corpus/";
var INS=@@INS@@;
var CIV=@@CIV@@;
/* Vulgate incipits by Grenoble locus (Nicolini 1970, Ochoa 1965): [kind, text, cite, tip]; kind i = incipit (searchable), d = vulgate division inside the lex (note). */
var VI=@@VI@@;
var MGHBASE="https://geschichte.digitale-sammlungen.de/decretum-gratiani/kapitel/";var ITBASE="https://www.intratext.com/ixt/lat0833/";var MG=@@MG@@;var IT=@@IT@@;var RX=@@RX@@;
/* Longer canon law incipits from the Gazlimed Repertorium, by entry index of INC: [shown form, Friedberg status]. Ochoa's and Reno's forms stay searchable. */
var GX=@@GX@@;function mghURL(l){return MG[l]?MGHBASE+MG[l]:"";}function itURL(l){return IT[l]?ITBASE+IT[l]:"";}
var SC=@@SC@@;var SCBASE="https://reader.lombardpress.org/text/";
function scURL(id,chapter){var repo=id.indexOf("gd-")===0?"gratiandecretum":id.indexOf("cice-")===0?"liberextra":id.split("-")[0];
 if(!chapter)return SCBASE+repo+"/"+id;
 var page=id.slice(0,id.lastIndexOf("-"));return SCBASE+repo+"/"+page+"#"+id;}
function scTarget(l,i){var m=String(l).match(/^(X|VI|Clem\.) (\d+)\.(\d+)\.\d+$/),p,k;
 if(/^Extrav\./.test(l))return null;
 if(m){p=m[1]+" "+m[2]+"."+m[3];k=l.slice(p.length+1);}
 else{var s=l.replace(/ Gr\.(?:a\.|p\.)?$/,""),suf="";var sm=s.match(/ de (?:cons|poen)\.$/);if(sm){suf=sm[0];s=s.slice(0,-suf.length);}
  s=s.replace(/\(\d+\)/g,"");m=s.match(/^(D\.\d+|C\.\d+ q\.\d+(?:-\d+)?)/);if(!m)return null;p=m[1]+suf;k=l.slice(m[1].length);}
 if(!SC.t[p])return null;
 var fallback=l.indexOf("C.")===0?"SCTA (quaestio)":l.indexOf("D.")===0?"SCTA (distinction)":"SCTA (title)";
 var x=SC.x[i],v;
 if(x&&x[0]===l){if(!x[1])return {url:scURL(SC.t[p],false),label:fallback,direct:false};return {url:scURL(x[1],true),label:"SCTA",direct:true};}
 v=SC.c[p]&&SC.c[p][k];
 if(v!==undefined){var id=v.charAt(0)==="="?v.slice(1):SC.t[p]+"-"+( /^\d+$/.test(v)?"Dd1e"+v:v);return {url:scURL(id,true),label:"SCTA",direct:true};}
 return {url:scURL(SC.t[p],false),label:fallback,direct:false};
}
function scHTML(l,i){var t=scTarget(l,i);if(!t)return "";var tip=t.direct?"Friedberg text on SCTA":"Chapter not confirmed on SCTA; link to the containing division";
 return ' <a class="l" href="'+esc(t.url)+'" title="'+tip+'" target="_blank" rel="noopener">'+t.label+'</a>';}
/* Search spelling: case, accents, ae/oe/e (also æ, œ), i/j, u/v, y/i, and h (intervocalic ch counts as h: michi = mihi, nichil = nihil) are ignored; so are ti/ci before a vowel and single/double consonants (see foldWord rules below). */
function fold(s,literal){s=String(s).toLowerCase().replace(/æ|ǽ/g,"ae").replace(/œ/g,"oe");s=s.normalize("NFD").replace(/[\u0300-\u036f]/g,"");s=s.replace(/ae|oe/g,"e").replace(/v/g,"u").replace(/j/g,"i").replace(/([aeiou])ch(?=[aeiou])/g,"$1h").replace(/h/g,"").replace(/y/g,"i");s=s.replace(/[^a-z0-9]+/g," ").replace(/^ +| +$/g,"");;
/* y = i; ti/ci before a vowel, after a vowel, n or r (ratio = racio, sententia = sentencia, tertius = tercius; condictio stays apart from condicio); doubled consonants = single, in every word, so fragments still match. */
return s.split(" ").map(function(w){if(literal!==true)w=w.replace(/([aeiounr])[tc]i(?=[aeiou])/g,"$1ci");return w.replace(/([bcdfgklmnpqrstvwxz])\1+/g,"$1");}).join(" ");}
/* Keep the spelling without ti/ci folding as an additional searchable form, so that fragments cut within ti/ci still match (sentent, sententi -> sententia; tia within a title). */
function altWords(full,literal){if(full===literal)return "";var a=full.split(" "),b=literal.split(" "),seen={},out=[];for(var i=0;i<b.length;i++){if(b[i]&&b[i]!==a[i]&&!seen[b[i]]){seen[b[i]]=1;out.push(b[i]);}}return out.join(" ");}
/* A fragment ending in t or ti may stand for a folded ti/ci before a vowel. */
function partialAlt(q){return q.split(" ").map(function(w){return w.replace(/([aeiounr])t(i?)$/,"$1c$2").replace(/cc(i?)$/,"c$1");}).join(" ");}
var AU=@@AU@@;
/* Codex Authenticae (Krueger's table). Search: incipit words, "Auth. ad C. 1, 2, 14" / "auth 1.2.14" / "C. 1.2.14", "Nov. 7 c. 1". */
function auLoc(l){return l.split(",").join(", ");}
var AUH=AU.map(function(r){var x=r[3]+" "+r[4],f1=fold(x),f2=fold(x,true);return " "+f1+" "+altWords(f1,f2)+" ";});
function auFilter(f){return !f||f==="civil"||f==="Auth.";}
function findAuth(raw,f){var q=fold(raw);if(q.length<2||!auFilter(f)||/^coll(atio)? /.test(q)||(parseLoc(raw)||{}).kind==="coll")return [];var out=[],i,m,nums,toks;
 m=q.match(/^(?:aut(?:entica|entice)? )?(?:ad )?(?:c|cod|codex) (\d+(?: \d+)*)$/)||q.match(/^aut(?:entica|entice)? (?:ad )?(\d+(?: \d+)*)$/);
 if(m){nums=m[1].split(" ");if(nums.length<2&&!/^aut/.test(q))return [];
  for(i=0;i<AU.length;i++){var a=AU[i][1].split(","),b=AU[i][2].split(","),ok=function(x){for(var k=0;k<nums.length;k++)if(x[k]!==nums[k])return false;return true;};if(ok(a)||ok(b))out.push(i);}return out;}
 m=q.match(/^nou(?:ella|elle)? (\d+)(?: c)?(?: (\d+))?(?: (\d+))?$/);
 if(m){var key=m[1]+(m[2]?"."+m[2]:"")+(m[3]?"."+m[3]:"");for(i=0;i<AU.length;i++){if(AU[i][8].indexOf(key)>=0)out.push(i);}return out;}
 toks=q.split(" ");
 for(i=0;i<AU.length;i++){var h=AUH[i];if(h.indexOf(" "+q)>=0){out.push(i);continue;}if(toks.length>1&&toks.every(function(t){return h.indexOf(" "+t)>=0;}))out.push(i);}
 return out;}
function auHTML(i){var r=AU[i],s='<div class="inc au"'+(r[7]?' title="'+esc(r[7])+'"':'')+'><span class="loc">Auth. ad C. '+esc(auLoc(r[1]))+(r[2]!==r[1]?' (Krueger '+esc(r[2].split(",").slice(0,2).join(",")===r[1].split(",").slice(0,2).join(",")?r[2].split(",").pop():auLoc(r[2]))+')':'')+'</span> <i class="ab">'+esc(r[3])+'</i>';
 if(r[4])s+=' <span class="var">('+esc(r[4])+')</span>';
 if(r[6].length){s+=' \u2192 ';r[6].forEach(function(pcs,k){if(k)s+='; ';pcs.forEach(function(p){s+=p[1]?'<a class="l" href="'+esc(GBASE+p[1])+'" target="_blank" rel="noopener">'+esc(p[0])+'</a>':esc(p[0]);});});}
 if(r[5])s+=' <a class="l" href="'+esc(GBASE+r[5])+'" target="_blank" rel="noopener">Cod. '+esc(r[2].split(",").join("."))+' Grenoble \u2197</a>';
 return s+'</div>';}
var H=D.map(function(g){var t=[g[0]],a=[],o=[],l=[],v=[];g[1].forEach(function(p){a=a.concat(p[2]);o=o.concat(p[3]).concat(p[6]);if(p[7])t.push(p[7]);if(p[8]&&p[8].q)t.push(p[8].q);if(p[8]&&p[8].items)p[8].items.forEach(function(it){t.push(it.rubric||"");});if(p[9]&&p[9].vulg)t.push(p[9].vulg);if(p[9]&&p[9].v)p[9].v.forEach(function(x){(x[0]==="t"?t:v).push(x[1]);});l.push(p[1]);});
 var ft=fold(t.join(" | ")),fa=fold(a.join(" | ")),fo=fold(o.join(" | ")),fl=fold(l.join(" | ")),fv=fold(v.join(" | "));
 return {title:fold(g[0]),t:" "+ft+" ",a:" "+fa+" ",o:" "+fo+" ",l:" "+fl+" ",all:" "+[ft,fa,fo,fl,fv].join(" | ")+" ",lit:[[t,ft],[a,fa],[o,fo],[l,fl],[v,fv]].some(function(x){return fold(x[0].join(" | "),true)!==x[1];})?" "+[t,a,o,l,v].map(function(x){return fold(x.join(" | "),true);}).join(" | ")+" ":""};});
var GK={};D.forEach(function(g,i){g[1].forEach(function(p){GK[p[1]]=i;});});

var CIVIL={"Inst.":1,"Dig.":1,"Cod.":1,"Nov.":1,"Edicta":1,"App.":1};
function incCode(l){if(l.indexOf("C.")===0||l.indexOf("D.")===0)return "Decretum";if(l.indexOf("Extrav. Io")===0)return "Extrav. Io. XXII";if(l.indexOf("Extrav. comm")===0)return "Extrav. comm.";return l.split(" ")[0];}
function titleKey(l){var m=l.match(/^(Inst\.|Dig\.|Cod\.) \d+\.\d+/);if(m)return m[0];m=l.match(/^(Nov\.|Edicta|App\.) \d+/);if(m)return m[0];return l.replace(/\.\d+$/,"");}
function incGroup(l){var k=titleKey(l);return GK.hasOwnProperty(k)?GK[k]:-1;}
function incFilter(c,f){if(!f)return true;if(f==="canon")return !!CANON[c]||c==="Decretum";if(f==="civil")return !!CIVIL[c];return c===f;}
/* Unified incipit records: canon INC[i] and civil CIV[j]. IH holds " folded-haystack ". */
var IREC=[], IH=[];
function addRec(kind,i,inc,ins,locs){var hay=" "+fold(inc)+(ins?" "+fold(ins):"")+" ";if(kind==="c"&&locs){for(var r=0;r<locs.length;r++){if(RX[locs[r]])hay+=" "+fold(RX[locs[r]])+" ";}if(GX[i]){hay+=" "+fold(GX[i][0])+" ";if(GX[i][0].indexOf(" etc. ")>=0)hay+=" "+fold(GX[i][0].replace(" etc. "," "))+" ";}}var extra="";
var parts=[inc,ins||""];
if(kind==="c"&&locs){for(var z=0;z<locs.length;z++){if(RX[locs[z]])parts.push(RX[locs[z]]);}if(GX[i]){parts.push(GX[i][0]);if(GX[i][0].indexOf(" etc. ")>=0)parts.push(GX[i][0].replace(" etc. "," "));}}
parts.forEach(function(x){if(!x)return;var f1=fold(x),f2=fold(x,true);if(f1!==f2)extra+=altWords(f1,f2)+" ";});
if(extra)hay+=extra;
IREC.push({k:kind,i:i,inc:inc,ins:ins||"",loc:locs});IH.push(hay);}
INC.forEach(function(e,i){addRec("c",i,e[0],"",e[4]);});
CIV.forEach(function(e,j){addRec("v",j,e[0],e[1]?INS[e[1]]:"",[e[2]]);if(VI[e[2]])IH[IH.length-1]+=VI[e[2]].map(function(x){var f1=fold(x[1]),f2=fold(x[1],true);return f1+(f1!==f2?" "+altWords(f1,f2):"");}).join(" ")+" ";});
/* Token index: words of length >=3 (and 2-digit numbers). */
var TOK={};
function indexTok(hay,id){var seen={},w=hay.split(" "),i,t;for(i=0;i<w.length;i++){t=w[i];if(!t)continue;if(t.length<3&&!/^\d+$/.test(t))continue;if(seen[t])continue;seen[t]=1;if(TOK[t])TOK[t].push(id);else TOK[t]=[id];}}
IH.forEach(indexTok);
function tokList(t){var acc=[],seen={},k,list,j,id;for(k in TOK){if(k.indexOf(t)===0){list=TOK[k];for(j=0;j<list.length;j++){id=list[j];if(!seen[id]){seen[id]=1;acc.push(id);}}}}return acc;}
function rarest(toks){var best=null,bn=1e9,i,t,p;for(i=0;i<toks.length;i++){t=toks[i];if(t.length<3&&!/^\d+$/.test(t))continue;p=tokList(t);if(!p.length)return [];if(p.length<bn){bn=p.length;best=p;}}return best;}
function findIncQ(raw,f,override){var q=override===undefined?fold(raw):override,L=parseLoc(raw);if(L)return findIncLoc(L,f);if(q.length<2||/^coll(atio)? /.test(q))return [];var toks=q.split(" "),cand=rarest(toks),out=[],i,id,ih,r,ls,rec,all,k;
  var scan=cand||null;
  var N=scan?scan.length:IREC.length;
  for(i=0;i<N;i++){id=scan?scan[i]:i;ih=IH[id];r=-1;
    if(ih.indexOf(" "+q+" ")>=0){var at=ih.indexOf(" "+q+" ");r=at<=1?0:2;}
    else if(ih.indexOf(" "+q)===0||ih.indexOf(" "+q)>=0&&q.length>=3){r=(ih.indexOf(" "+q)===0)?1:2;}
    else if(toks.length>1&&q.length>=4){all=true;for(k=0;k<toks.length;k++){if(ih.indexOf(" "+toks[k])<0){all=false;break;}}if(all)r=3;}
    if(r<0)continue;
    rec=IREC[id];
    ls=rec.loc.filter(function(l){return incFilter(incCode(l),f);});
    if(!ls.length)continue;
    out.push([r,id,ls]);}
  out.sort(function(a,b){return a[0]-b[0]||(IH[a[1]]<IH[b[1]]?-1:IH[a[1]]>IH[b[1]]?1:0);});
  return out;}
function findInc(raw,f){
 var out=findIncQ(raw,f),q=fold(raw);
 if(q.length<2||parseLoc(raw)||/^coll(atio)? /.test(q))return out;
 var seen=null;
 [partialAlt(q),fold(raw,true)].forEach(function(alt){
  if(alt===q||alt.length<2)return;
  var more=findIncQ(raw,f,alt);
  if(!more.length)return;
  if(!seen){seen=new Set(out.map(function(x){return x[1];}));}
  more.forEach(function(x){if(!seen.has(x[1])){seen.add(x[1]);out.push(x);}});
 });
 return out;
}
/* Locus search. A query that is exactly a locus is matched on its numbers, not as text:
   collatio ("coll. 9 tit. 1", "coll. ix tit. 1", "Auth. coll. 4.1", "coll. 4,1", "coll. 9") and the civil collections
   ("Nov. 22", "Nov. 22 c. 3", "Nov. 22.2 pr.", "Dig. 48.4", "Cod. 1.2", "Inst. 1.1", "Edicta 2", "App. 1"). */
function romNum(w){var V={i:1,v:5,x:10},n=0,i;for(i=0;i<w.length;i++){var a=V[w[i]],b=V[w[i+1]]||0;n+=a<b?-a:a;}return n;}
function collNum(w){return /^\d+$/.test(w)?+w:romNum(w);}
var LOCW={principium:"pr",praefatio:"praef",epilogus:"epil"};
var LOCLAB=/\b(?:c|cap|caput|capitulum|tit|titulus|lex|l|par|para)\.? ?(?=\d)/g;
function locCode(w){return w==="edicta"?w:w.slice(0,3);}
function locToks(rest){return (rest.match(/\d+|[a-z]+/g)||[]).map(function(w){return LOCW[w]||w;});}
function parseLoc(raw){var s=String(raw).toLowerCase().replace(/\s+/g," ").replace(/^ | $/g,""),m;
 m=s.match(/^(?:auth(?:entica|enticae)?\.? ?)?coll(?:atio|\.)? ?(\d+|[ivx]+)(?: ?[.,]? ?(?:tit(?:ulus|\.)? ?)?(\d+|[ivx]+))?\.?$/);
 if(m)return {kind:"coll",c:collNum(m[1]),t:m[2]?collNum(m[2]):0};
 m=s.match(/^(inst(?:itutiones)?|dig(?:esta)?|cod(?:ex)?|nov(?:ell(?:a|ae))?|edicta|app(?:endix)?)\.? ?(\d.*)$/);
 if(m){var toks=locToks(m[2].replace(LOCLAB," "));if(toks.every(function(w){return /^\d+$/.test(w)||/^(?:pr|praef|epil|[a-g])$/.test(w);}))return {kind:"civ",code:locCode(m[1]),toks:toks};}
 return null;}
function locKey(l){var m=String(l).toLowerCase().match(/^([a-z]+)\.? ?(.*)$/);return m?{code:locCode(m[1]),toks:locToks(m[2])}:null;}
function toksPrefix(a,b){if(a.length>b.length)return false;for(var i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true;}
function locFits(L,k){return !!k&&k.code===L.code&&(toksPrefix(L.toks,k.toks)||toksPrefix(k.toks,L.toks));}
/* Sort key and match test of a title group for a locus query; null = no match. */
function groupLocus(g,L){var best=null,k;
 g[1].forEach(function(p){var key=null,i;
  if(L.kind==="coll"){var A=p[8];if(A&&A.items)A.items.forEach(function(it){var c=it.coll.split(".");if(+c[0]===L.c&&(!L.t||+c[1]===L.t)){if(!key||+c[1]<key[1])key=[+c[0],+c[1]];}});}
  else{k=locKey(p[1]);if(locFits(L,k))key=k.toks.map(Number);
   if(!key&&p[9]&&p[9].v)p[9].v.forEach(function(x){if(x[0]==="s"&&locFits(L,locKey(x[1])))key=locKey(x[1]).toks.map(Number);});}
  if(key&&(!best||cmpKey(key,best)<0))best=key;});
 return best;}
function cmpKey(a,b){for(var i=0;i<Math.max(a.length,b.length);i++){var x=a[i]===undefined?-1:a[i],y=b[i]===undefined?-1:b[i];if(x!==y)return (x<y||isNaN(y)&&!isNaN(x))?-1:1;}return 0;}
function findIncLoc(L,f){var out=[],i,rec,ls;if(L.kind!=="civ")return out;
 for(i=0;i<IREC.length;i++){rec=IREC[i];if(rec.k!=="v"||!locFits(L,locKey(rec.loc[0])))continue;
  ls=rec.loc.filter(function(l){return incFilter(incCode(l),f);});if(!ls.length)continue;out.push([0,i,ls]);}
 return out;}
function esc(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
function inFilter(c,f){if(!f)return true;if(f==="canon")return !!CANON[c];if(f==="civil")return !CANON[c];return c===f;}
function score(h,q,toks){var s=0;if(h.title.indexOf(q)>=0)s+=4;if(h.a.indexOf(q)>=0)s+=3;if(h.l.indexOf(q)>=0)s+=2;
 var ws=true;toks.forEach(function(k){if((h.t+h.a).indexOf(" "+k)<0)ws=false;});if(ws)s+=2;return s;}
function placeHTML(p){var s='';var ab=p[2].filter(Boolean).map(esc).join("; "),vr=p[3].filter(Boolean).map(esc).join(" · "),alt=p[6].filter(Boolean).map(esc).join("; ");
   s+='<div class="pl"><span class="loc">'+esc(p[1])+(p[5]?' <span class="flag" title="'+esc(p[5])+'">⚑</span>':'')+'</span>';
   if(ab)s+=' <span class="ab"><i>'+ab+'</i></span>';
   if(p[7])s+=' <span class="var">['+esc(p[7])+']</span>';
   if(alt)s+=' <span class="var">(Reno: '+alt+')</span>';
   if(vr)s+=' <span class="var">· '+vr+'</span>';
   if(p[8]){var A=p[8];
    if(A.items&&A.items.length){A.items.forEach(function(it){var cdisp=it.const==="8J"?"8, Iusiurandum":(it.const||"");
     s+=' <span class="auth">Auth. Coll. '+esc(it.coll)+' <i>'+esc(it.rubric)+'</i>'+(cdisp?' (const. '+esc(cdisp)+')':'')+'</span>';});}
    if(A.flag==="extravagans")s+=' <span class="auth">extravagans of the Authenticum'+(A.const?' (Auth. const. '+esc(A.const)+')':'')+'</span>';
    if(A.flag==="not-in-auth")s+=' <span class="auth">not in the Authenticum</span>';
    if(A.note)s+=' <span class="var">'+esc(A.note)+'</span>';}
   if(p[9]&&p[9].vulg)s+=' <span class="var">vulg. <i>'+esc(p[9].vulg)+'</i> ('+esc(p[9].cite)+')</span>';
   if(p[9]&&p[9].v)p[9].v.forEach(function(x){s+=' <span class="var vg" title="'+esc((x[3]?x[3]+'. ':'')+x[2])+'">vulg. '+(x[0]==="t"?'<i>'+esc(x[1])+'</i>':x[0]==="s"?'no. '+esc(x[1]):esc(x[1]))+'</span>';});
   if(p[4])s+=' <a class="l" href="'+esc(p[4])+'" target="_blank" rel="noopener">Grenoble ↗</a>';
   if(["X","VI","Clem."].indexOf(p[0])>=0&&SC.t[p[1]])s+=' <a class="l" href="'+esc(scURL(SC.t[p[1]],false))+'" target="_blank" rel="noopener">SCTA</a>';
   s+='</div>'; return s;}
function grpHTML(gi,f){var g=D[gi],s='<div class="g"><h3>'+esc(g[0])+'</h3>';
  g[1].filter(function(p){return inFilter(p[0],f);}).forEach(function(p){s+=placeHTML(p);});return s+'</div>';}
function incHTML(hit){var rec=IREC[hit[1]],s='<div class="inc">';
  if(rec.k==="c"){var e=INC[rec.i],fl=e[3]||"";
    var disp=e[0];for(var ri=0;ri<(hit[2]||[]).length;ri++){if(RX[hit[2][ri]]){disp=RX[hit[2][ri]];break;}}if(GX[rec.i])disp=GX[rec.i][0];
    s+='<i class="ab">'+esc(disp)+'</i>'+(e[1]?'<sup>'+esc(e[1])+'</sup>':'')+(fl.indexOf("v")>=0?' <span class="var">(v)</span>':'')+(fl.indexOf("p")>=0?' <span class="var" title="palea (Friedberg: asterisked or bracketed chapter)">(palea)</span>':'')+' ';
    hit[2].forEach(function(l,k){var gi=incGroup(l);if(k)s+=' · ';s+='<span class="loc">'+esc(l)+(fl.indexOf("U")>=0?' ult.':'')+'</span>';
     if(gi>=0)s+=' <a href="#" class="gl" data-g="'+gi+'">'+esc(D[gi][0])+'</a>';
     var mu=mghURL(l);if(mu)s+=' <a class="l" href="'+mu+'" target="_blank" rel="noopener">Friedberg (MGH)</a>';
     var iu=itURL(l);if(iu)s+=' <a class="l" href="'+iu+'" target="_blank" rel="noopener">IntraText</a>';s+=scHTML(l,rec.i);});
    if(e[2])s+=' <span class="var">['+esc(e[2])+']</span>';
    if(e[5])s+=' <span class="var">(v; '+e[5].map(esc).join(", ")+')</span>';
    if(fl.indexOf("S")>=0||fl.indexOf("U")>=0)s+=' <span class="var" title="from the per-collection index only">†</span>';
  }else{var v=CIV[rec.i];
    s+='<i class="ab">'+esc(v[0])+'</i> ';
    hit[2].forEach(function(l,k){var gi=incGroup(l);if(k)s+=' · ';s+='<span class="loc">'+esc(l)+'</span>';
     if(gi>=0)s+=' <a href="#" class="gl" data-g="'+gi+'">'+esc(D[gi][0])+'</a>';});
    if(VI[v[2]])VI[v[2]].forEach(function(x){s+=' <span class="var vg" title="'+esc(x[3])+'">'+(x[0]==="d"?'vulg. division: <i>'+esc(x[1])+'</i>':'vulg. <i>'+esc(x[1])+'</i>')+'</span>';});
    if(rec.ins)s+=' <span class="ins">'+esc(rec.ins)+'</span>';
    if(v[3])s+=' <a class="l" href="'+esc(GBASE+v[3])+'" target="_blank" rel="noopener">Grenoble ↗</a>';
  }
  return s+'</div>';}
var grpOnly=-1, titShown=80, incShown=80;
function render(){var raw=document.getElementById("q").value,f=document.getElementById("coll").value,q=fold(raw),res=document.getElementById("res"),info=document.getElementById("info");
 if(grpOnly>=0){res.innerHTML='<p><a href="#" id="back">\u2190 back to results</a></p>'+grpHTML(grpOnly,"");info.textContent="title group";return;}
 if(!q&&!showAll){res.innerHTML="";info.textContent="";return;}
 var toks=q?q.split(" "):[],hits=[],collQ=/^coll(atio)? /.test(q),L=q?parseLoc(raw):null,lk;
 for(var i=0;i<D.length;i++){var h=H[i];var ok=true;lk=null;
  if(L){lk=groupLocus(D[i],L);ok=!!lk;}
  else if(q){if(collQ){ok=h.all.indexOf(q)>=0;}else if(h.all.indexOf(q)<0){toks.forEach(function(k){if(h.all.indexOf(k)<0)ok=false;});}}
  if(!ok&&!L&&h.lit){var lq=fold(raw,true);ok=h.lit.indexOf(lq)>=0;if(!ok&&!collQ){ok=true;lq.split(" ").forEach(function(k){if(h.lit.indexOf(k)<0)ok=false;});}}
  if(!ok&&!L){var pq=partialAlt(q);if(pq!==q){ok=h.all.indexOf(pq)>=0;if(!ok&&!collQ){ok=true;var pt=pq.split(" ");pt.forEach(function(k,j){if(h.all.indexOf(k)<0&&h.all.indexOf(toks[j])<0)ok=false;});}}}
  if(!ok)continue;
  var pl=D[i][1].filter(function(p){return inFilter(p[0],f);});if(!pl.length)continue;
  hits.push([L?0:q?score(h,q,toks):0,i,pl,lk]);}
 hits.sort(function(a,b){return L?(cmpKey(a[3],b[3])||(H[a[1]].title<H[b[1]].title?-1:1)):b[0]-a[0]||(H[a[1]].title<H[b[1]].title?-1:1);});
 var tLim=showAll?5000:titShown,out=[],n=0;
 hits.slice(0,tLim).forEach(function(x){var g=D[x[1]],s='<div class="g"><h3>'+esc(g[0])+'</h3>';
  x[2].forEach(function(p){n++;s+=placeHTML(p);});
  out.push(s+'</div>');});
 var ih=showAll?[]:findInc(raw,f),io=[];
 ih.slice(0,incShown).forEach(function(x){io.push(incHTML(x));});
 var html="";
 if(q&&!showAll)html+='<h2 class="sec">Titles ('+hits.length+')</h2>';
 html+=(out.join("")||(q&&!showAll?'<p class="var">No title found.</p>':'<p>No title found.</p>'));
 if(!showAll&&hits.length>tLim)html+='<p><button type="button" id="moreTit">Show more titles ('+(hits.length-tLim)+' remaining)</button></p>';
 if(q&&!showAll){html+='<h2 class="sec">Incipits ('+ih.length+')</h2>'+(io.join("")||'<p class="var">No incipit found.</p>');
  if(ih.length>incShown)html+='<p><button type="button" id="moreInc">Show more incipits ('+(ih.length-incShown)+' remaining)</button></p>';}
 var ah=showAll?(f==="Auth."?AU.map(function(r,i){return i;}):[]):findAuth(raw,f);
 if(ah.length)html+='<h2 class="sec">Authenticae ('+ah.length+')</h2>'+ah.map(auHTML).join("");
 res.innerHTML=html;
 info.textContent=hits.length+" title"+(hits.length==1?"":"s")+(hits.length>tLim?" (first "+tLim+" shown)":"")+(showAll?"":"; "+ih.length+" incipit"+(ih.length==1?"":"s")+(ih.length>incShown?" (first "+incShown+" shown)":""));}
var showAll=false;
document.getElementById("q").addEventListener("input",function(){showAll=false;grpOnly=-1;titShown=80;incShown=80;render();});
document.getElementById("res").addEventListener("click",function(ev){var t=ev.target;if(t.classList&&t.classList.contains("gl")){ev.preventDefault();grpOnly=+t.getAttribute("data-g");render();window.scrollTo(0,0);}else if(t.id==="back"){ev.preventDefault();grpOnly=-1;render();}else if(t.id==="moreInc"){ev.preventDefault();incShown+=200;render();}else if(t.id==="moreTit"){ev.preventDefault();titShown+=200;render();}});
document.getElementById("coll").addEventListener("change",function(){grpOnly=-1;titShown=80;incShown=80;render();});
document.getElementById("clr").addEventListener("click",function(){document.getElementById("q").value="";showAll=false;grpOnly=-1;titShown=80;incShown=80;render();document.getElementById("q").focus();});
document.getElementById("all").addEventListener("click",function(){document.getElementById("q").value="";showAll=true;grpOnly=-1;render();});


(function(){
  var map={stats:"tab-stats",sources:"tab-sources",corrigenda:"tab-corr",about:"tab-about",corr:"tab-corr",contact:"tab-contact"};
  var tabIds=["tab-about","tab-sources","tab-stats","tab-corr","tab-contact"];
  function focusQ(){
    try{var q=document.getElementById("q"); if(q&&q.focus) q.focus();}catch(e){}
  }
  function closePanel(){
    tabIds.forEach(function(id){try{var el=document.getElementById(id); if(el) el.checked=false;}catch(e){}});
    try{if(location.hash){history.replaceState(null,"",location.pathname+location.search);}}catch(e){}
    focusQ();
  }
  function applyHash(){
    try{
      var h=(location.hash||"").replace(/^#/,"");
      var id=map[h]||((h.indexOf("src-")===0)?"tab-sources":null);
      var el=id&&document.getElementById(id);
      if(el) el.checked=true;
    }catch(e){}
  }
  applyHash();
  try{window.addEventListener("hashchange",applyHash);}catch(e){}
  try{document.addEventListener("keydown",function(ev){if(ev.key==="Escape"||ev.key==="Esc") closePanel();});}catch(e){}
  try{
    var nav=document.getElementById("secnav");
    if(nav) nav.addEventListener("click",function(ev){
      var t=ev.target, lab=t;
      if(t && t.closest) lab=t.closest("label");
      else if(t && t.tagName!=="LABEL" && t.parentNode) lab=t.parentNode;
      if(!lab||lab.tagName!=="LABEL")return;
      var id=lab.getAttribute("for"), el=id&&document.getElementById(id);
      if(el&&el.checked){ev.preventDefault(); closePanel();}
    });
  }catch(e){}
  try{var clr=document.getElementById("clr"); if(clr) clr.addEventListener("click",closePanel);}catch(e){}
  window.closeIndexPanel=closePanel;
})();

var FORMSPREE_ENDPOINT="https://formspree.io/f/mjyrvpvn";
(function(){
  try{
    var form=document.getElementById("contact-form"), status=document.getElementById("contact-status");
    if(!form)return;
    form.addEventListener("submit",function(ev){
      ev.preventDefault();
      var btn=form.querySelector("button[type=submit]");
      if(status)status.textContent="Sending\u2026";
      if(btn)btn.disabled=true;
      fetch(FORMSPREE_ENDPOINT,{method:"POST",body:new FormData(form),headers:{Accept:"application/json"}})
        .then(function(res){
          if(res.ok){form.reset(); if(status)status.textContent="Thank you. Your message has been sent."; return;}
          return res.json().then(function(){throw new Error();},function(){throw new Error();});
        })
        .catch(function(){if(status)status.textContent="The message could not be sent. Please try again later.";})
        .then(function(){if(btn)btn.disabled=false;});
    });
  }catch(e){}
})();
