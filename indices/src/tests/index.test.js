"use strict";
// Tests for "Indices corporum iuris.html". No dependencies: node + the stub DOM in harness.js.
// Usage: node src/tests/index.test.js [path-to-page.html]
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const cp = require("child_process");
const { loadPage } = require("./harness.js");

const SRC = path.resolve(__dirname, "..");
const INDICES = path.resolve(SRC, "..");
const PAGE = process.argv[2] ? path.resolve(process.argv[2]) : path.join(INDICES, "Indices corporum iuris.html");

let total = 0, failed = 0, group = "";
function section(name) { group = name; }
function check(cond, msg) {
  total++;
  if (!cond) { failed++; console.log("FAIL [" + group + "] " + msg); }
}
function eq(a, b, msg) { check(a === b, msg + " (got " + JSON.stringify(a) + ", expected " + JSON.stringify(b) + ")"); }
const strip = (s) => s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const num = (s) => Number(String(s).replace(/,/g, ""));

const t0 = Date.now();
const page = loadPage(PAGE);
const html = page.html;
const G = (n) => page.get(n);
const fold = G("fold"), findInc = G("findInc"), incHTML = G("incHTML"), incCode = G("incCode");
const D = G("D"), INC = G("INC"), CIV = G("CIV"), INS = G("INS"), IREC = G("IREC");
const MG = G("MG"), IT = G("IT"), RX = G("RX");
const info = () => page.el("info").textContent;
const res = () => page.el("res").innerHTML;
const countOf = (re) => (res().match(re) || []).length;
const readData = (n) => JSON.parse(fs.readFileSync(path.join(SRC, "data", n), "utf8"));

// ---------------------------------------------------------------- document skeleton
section("document");
check(html.startsWith("<!DOCTYPE html>\n<html lang=\"la\"><head><meta charset=\"utf-8\">"), "doctype, lang=la, utf-8");
check(html.includes('<meta name="viewport" content="width=device-width, initial-scale=1">'), "viewport meta");
eq((html.match(/<title>([^<]*)<\/title>/) || [])[1], "Indices corporum iuris", "title");
check(html.includes("<h1>INDICES CORPORUM IURIS</h1>"), "h1");
check(!html.includes("@@"), "no unfilled @@ slot in the page");
check(html.endsWith("</script></body></html>\n"), "page ends with the script, one newline");
check(!/\r/.test(html), "LF line endings only");
check(!/(?:civil|canon)-law/i.test(html), "no hyphenated 'civil law' / 'canon law' anywhere");
check(!/Index\s+[\u2014\u2013-]\s+Corpus iuris civilis/.test(html), "no reference to the former standalone civil index");
check(!/Index titulorum Corporis iuris civilis \(local\)/.test(html), "no local-index mention");
check(html.split("<script>").length === 2 && html.split("</script>").length === 2, "exactly one script block");
check(!/<script[^>]+src=/.test(html) && !/<link[^>]+rel="stylesheet"/.test(html), "offline: no external script or stylesheet");
check(!/<img\b/.test(html), "no images");

// nav, tabs, select
section("navigation");
const topnav = html.match(/<nav id="topnav"[^>]*>([\s\S]*?)<\/nav>/)[1];
const topLinks = [...topnav.matchAll(/<a href="#([a-z]+)">([^<]+)<\/a>/g)].map((m) => m[1] + ":" + m[2]);
eq(topLinks.join(" "), "about:About sources:Sources stats:Stats corrigenda:Corrigenda contact:Contact", "topnav order About, Sources, Stats, Corrigenda, Contact");
const radios = [...html.matchAll(/<input type="radio" name="sec" id="(tab-[a-z]+)">/g)].map((m) => m[1]);
eq(radios.join(" "), "tab-about tab-sources tab-stats tab-corr tab-contact", "radio order");
const labels = [...html.matchAll(/<label for="(tab-[a-z]+)">([^<]+)<\/label>/g)].map((m) => m[1] + ":" + m[2]);
eq(labels.join(" "), "tab-about:About tab-sources:Sources tab-stats:Stats tab-corr:Corrigenda tab-contact:Contact", "secnav label order");
const sectionIds = [...html.matchAll(/<section id="([a-z]+)" class="panel">/g)].map((m) => m[1]);
check(["about", "sources", "stats", "corrigenda", "contact"].every((i) => sectionIds.includes(i)) && sectionIds.length === 5, "five panel sections: " + sectionIds.join(","));
check(html.indexOf('<div id="meta">') < html.indexOf('<section id="stats"'), "panels sit inside #meta");
for (const [tab, panel] of [["about", "about"], ["sources", "sources"], ["stats", "stats"], ["corr", "corrigenda"], ["contact", "contact"]]) {
  check(html.includes("#tab-" + tab + ":checked ~ #" + panel), "css shows #" + panel + " when tab-" + tab + " is checked");
  check(html.includes('#tab-' + tab + ':checked ~ #secnav label[for="tab-' + tab + '"]'), "css highlights label of tab-" + tab);
}
check(/\.panel\{display:none;/.test(html), "panels hidden on screen by default");
check(html.includes('#meta input[name="sec"]{position:absolute;left:-9999px}'), "radios are visually hidden");
const sel = html.match(/<select id="coll">([\s\S]*?)<\/select>/)[1];
const opts = [...sel.matchAll(/<option value="([^"]*)">([^<]*)<\/option>/g)].map((m) => [m[1], m[2]]);
eq(opts.map((o) => o[0]).join("|"), "|canon|civil|X|VI|Clem.|Extrav. Io. XXII|Extrav. comm.|Decretum|Inst.|Dig.|Cod.|Nov.|Edicta|App.|Auth.", "collection filter values");
eq(opts[0][1], "All collections", "filter label: all");
eq(opts[1][1], "Canon law (all)", "filter label: canon law");
eq(opts[2][1], "Civil law (all)", "filter label: civil law");
eq(opts[8][1], "Decretum (incipits only)", "filter label: Decretum");
check(html.includes('<input id="q" type="search" placeholder="Fragment of a title, abbreviation or incipit…" autofocus>'), "search box with autofocus");
check(html.includes('<button id="all">Show all</button><button id="clr">Clear</button><span id="info"></span>'), "Show all, Clear, info");
check(html.includes('<div id="res"></div>'), "results container");

// print
section("print");
const printCss = html.match(/@media print\{[^\n]*\}/)[0];
check(/#bar,#topnav,#secnav\{display:none\}/.test(printCss), "print hides search bar, nav and tabs");
check(/\.panel\{display:block!important\}/.test(printCss), "print shows every panel (About, Sources, Stats, Corrigenda, Contact)");
check(/body\{background:#fff;font-size:10\.5pt\}/.test(printCss), "print body style");
check(html.indexOf("@media print") > html.indexOf(".panel{display:none;"), "print rule comes after the screen rule, so it wins");
check(/#contact form,#contact-status\{display:none\}/.test(printCss), "print hides the Contact form and status");
check(sectionIds.length === 5, "all five sections exist in the DOM for print");

// ---------------------------------------------------------------- text
section("text");
check(html.includes("This page indexes the titles and incipits of canons, chapters, and laws of the <i>Corpus iuris civilis</i> and the <i>Corpus iuris canonici</i>."), "About opens with the indexing sentence");
check(/<section id="about" class="panel">\n<h2>About<\/h2>\n<p>This page indexes/.test(html), "About's first paragraph");
for (const h of ["How to search", "Markers", "Editorial policy", "Known gaps", "Wishlist", "License"]) check(html.includes("<h3>" + h + "</h3>"), "About heading " + h);
check(html.includes('<a href="https://www.gnu.org/licenses/gpl-3.0.html">GNU General Public License v3.0</a>'), "licence: code under GPL v3.0");
check(html.includes('<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>'), "licence: data under CC BY 4.0");
check(html.includes("Copyright © 2026 Brian T. Austin."), "copyright line");
check(html.includes("The source texts and editions (Reno, Grenoble, Gazlimed, and the others named under Sources) remain under their own terms."), "licence: source texts keep their own terms");
check(!/MIT License|opensource\.org\/license\/mit/.test(html), "the earlier MIT wording is gone");
check(html.includes("ligatures (ae/æ), u/v, i/j and y/i are ignored.") && html.includes("<i>h</i> is ignored, as is the difference between ae, oe and e") && html.includes("<i>michi</i> = <i>mihi</i>") && html.includes("<i>coelum</i> = <i>caelum</i> = <i>celum</i>"), "How to search states the folding rules (ae/oe/e, h)");
check(html.includes("<i>coll. ix tit. 1</i>") && html.includes("<i>Auth. coll. 4.1</i>") && html.includes("<i>Nov. 22 c. 3</i>") && html.includes("not Nov. 122 or 220"), "How to search states the exact locus search");
check(html.includes("<i>(v)</i> = vulgate reading; <i>ult.</i> = last part of a chapter; † = listed only in the per-collection index of Ochoa–Diez; <i>(palea)</i> = a palea of the Decretum"), "Markers text");
check(html.includes("Small numerals after an incipit (¹, ², …) distinguish homonyms."), "Markers: superscripts");
check(html.includes("Titles are grouped when their text is identical after folding"), "Titles grouping rule");

// stats text vs data
section("stats");
let places = 0;
const perColl = {};
D.forEach((g) => g[1].forEach((p) => { places++; perColl[p[0]] = (perColl[p[0]] || 0) + 1; }));
eq(D.length, 1520, "title groups");
eq(places, 1841, "title places");
check(html.includes("1,841 titles in 1,520 distinct title-groups."), "Stats: titles and groups");
check(html.includes("The incipit index holds 38,847 entries: 7,886 of canon law and 30,961 of civil law."), "Stats: incipit counts");
eq(IREC.length, 38847, "IREC total");
eq(INC.length, 7886, "canon incipits");
eq(CIV.length, 30961, "civil incipits");
eq(IREC.length, INC.length + CIV.length, "canon + civil = total");
const paleae = INC.filter((e) => (e[3] || "").indexOf("p") >= 0).length;
eq(paleae, 128, "paleae");
check(html.includes("Of the Decretum incipits, 128 are paleae and 1,295 are dicta Gratiani."), "Stats: paleae and dicta text");
const statsHtml = html.match(/<section id="stats"[\s\S]*?<\/section>/)[0];
const titlesTable = [...statsHtml.match(/<h3>Titles per collection<\/h3>\n<table>([\s\S]*?)<\/table>/)[1].matchAll(/<tr><td>(?:<b>)?([^<]+)(?:<\/b>)?<\/td><td class="n">(?:<b>)?(\d+)(?:<\/b>)?<\/td><\/tr>/g)].map((m) => [m[1], +m[2]]);
for (const [c, n] of titlesTable) {
  if (c === "Total places") eq(n, places, "Stats table: total places");
  else eq(perColl[c], n, "Stats table: titles in " + c);
}
eq(titlesTable.length, 12, "Stats titles table has 11 collections plus the total");
const codeOf = (l) => incCode(l);
// "incipit entries" = records, counted under the collection of their first locus; "distinct loci" = distinct loci of those records
const entries = {}, loci = {};
IREC.forEach((r) => { const c = codeOf(r.loc[0]); entries[c] = (entries[c] || 0) + 1; r.loc.forEach((l) => { (loci[c] = loci[c] || new Set()).add(l); }); });
const incTable = [...statsHtml.match(/<h3>Incipits per collection<\/h3>\n<table>([\s\S]*?)<\/table>/)[1].matchAll(/<tr><td>(?:<b>)?([^<]+)(?:<\/b>)?<\/td><td class="n">(?:<b>)?(\d+)(?:<\/b>)?<\/td>(?:<td class="n">(\d+)<\/td>)?/g)].filter((m) => m[1] !== "Total entries");
eq(incTable.length, 12, "Stats incipits table rows");
for (const m of incTable) {
  eq(entries[m[1]], +m[2], "Stats incipit entries for " + m[1]);
  eq(loci[m[1]].size, +m[3], "Stats distinct loci for " + m[1]);
}
eq(loci.Decretum.size, 5039, "distinct Decretum loci");
const dictaInc = INC.filter((e) => (e[4] || []).some((l) => /Gr\./.test(l))).length;
eq(dictaInc, 1295, "dicta Gratiani incipit entries");
check(statsHtml.includes("<b>38847</b>"), "Stats table: total entries 38847");
const mgKeys = Object.keys(MG), itKeys = Object.keys(IT), rxKeys = Object.keys(RX);
check(statsHtml.includes("Of the 1,971 chapters of X, 1,491 display the fuller incipit of Reno’s Digital Decretals capitula register (rev. 9/23)"), "Stats: Reno count text");
eq(rxKeys.length, 1491, "Reno fuller incipits");
check(statsHtml.includes("3,900 of 5,039 unique Decretum loci have a link"), "Stats: MGH count text");
eq(mgKeys.length, 3900, "MGH links");
const decLoci = new Set(INC.flatMap((e) => e[4]).filter((l) => incCode(l) === "Decretum"));
eq(decLoci.size, 5039, "unique Decretum loci");
const xLoci = new Set(INC.flatMap((e) => e[4]).filter((l) => /^X /.test(l)));
eq(xLoci.size, 1971, "unique X loci");
check(statsHtml.includes("All 1,971 chapters of X have an IntraText link"), "Stats: IntraText text");
check(statsHtml.includes("X 5.17 (where the counts differ) links only the title’s first page"), "Stats: X 5.17 exception");
check(statsHtml.includes("Dig.: 1 with no text on the Grenoble page; Cod.: 145 Greek, not yet on the site; 6 with no text on the Grenoble page."), "Stats: skipped items");

// ---------------------------------------------------------------- sources & corrigenda
section("sources");
const srcHtml = html.match(/<section id="sources"[\s\S]*?<\/section>/)[0];
const srcIds = [...srcHtml.matchAll(/<li id="(src-[a-z0-9-]+)">/g)].map((m) => m[1]);
eq(srcIds.join(" "), "src-reno src-friedberg src-mgh src-intratext src-scta src-legalconcepts src-augustana src-grenoble src-kuttner src-donahue src-codex-vulgate src-krueger-auth src-ochoa-1965 src-ochoa-1964 src-gazlimed src-nicolini", "source entries and order");
for (const u of [
  "https://www.digital-decretals.com/", "https://www.digital-decretals.com/abbreviations/",
  "https://geschichte.digitale-sammlungen.de/decretum-gratiani/online/angebot", "https://www.intratext.com/ixt/lat0833/",
  "https://droitromain.univ-grenoble-alpes.fr/", "https://www.gazlimed.org/utriusque/",
  "CorpusIurisCanoniciIAemiliusFriedberg1959", "corpusiuriscivi02mommgoog", "corpusiuriscivil02krueuoft", "corpusiuriscivil03krueuoft",
  "https://www2.hs-augsburg.de/~harsch/Chronologia/Lspost13/GregoriusIX/gre_0000.html", "amesfoundation.law.harvard.edu"
]) check(srcHtml.includes(u), "Sources link/id " + u);
check(srcHtml.includes("Decretalium compilatio</i>, IntraText edition (EuloTech 2007), transcription Angus Graham; printed source not stated"), "Sources: IntraText wording");
check(srcHtml.includes("The Editio Romana remains the primary reference on this page"), "Sources: Editio Romana stays primary");
check(srcHtml.includes("Reno covers X only."), "Sources: Reno covers X only");
check(srcHtml.includes("keeps Ochoa’s as a searchable alternate"), "Sources: Ochoa form kept as alternate");
check(srcHtml.includes("Edward A. Reno III, <i>The Digital Decretals</i>"), "Sources credit Reno");
check((srcHtml.match(/<a href="/g) || []).length >= 20, "Sources carry at least 20 links");
check(!srcHtml.includes("Index — Corpus iuris civilis"), "Sources: no former standalone index");
for (const m of srcHtml.matchAll(/<a href="([^"]+)"/g)) check(/^https:\/\//.test(m[1]), "Sources link is https: " + m[1].slice(0, 60));

section("corrigenda");
const corr = html.match(/<section id="corrigenda"[\s\S]*?<\/section>/)[0];
eq((corr.match(/<tbody>/g) || []).length, 7, "seven corrigenda tables");
eq((corr.match(/<tr><td>/g) || []).length, 30, "30 verified source errors");
check(corr.includes("Krueger") && corr.includes("Sacramenta puberum") && corr.includes("2, 27, 1") && corr.includes("Hallebeek"), "Corrigenda: Krueger Authenticae table, Sacramenta puberum 2, 26, 1 for 2, 27, 1 (Hallebeek)");
eq((corr.match(/<p class="note">/g) || []).length, 1, "one Friedberg note");
check(corr.includes("Ratio nulla") && corr.includes("Natio nulla"), "Corrigenda: Ratio / Natio nulla (Ochoa p. 45, Gazlimed)");
check(/<h2>Corrigenda of the sources<\/h2>/.test(corr), "Corrigenda heading");
check(corr.includes("Col. 1331") && corr.includes("Col. 1337"), "Corrigenda: Friedberg columns 1331 and 1337");
check(corr.includes("To suggest a correction, please open a ") && corr.includes(">GitHub issue</a> or submit a ") && corr.includes(">pull request</a>."), "Corrigenda: suggestion sentence");
check(corr.includes("https://github.com/btafssp/Fontes/issues/new?title=Correction%3A"), "Corrigenda: prefilled GitHub issue link");
check(corr.includes("body=Entry%20(locus%20or%20title)%3A") && corr.includes("What%20is%20wrong") && corr.includes("Correction%20and%20source"), "Corrigenda: issue body asks for the entry, the error and the source");
check(corr.includes('href="https://github.com/btafssp/Fontes/pulls">pull request</a>'), "Corrigenda: pull request links to Fontes /pulls");
eq(corr.indexOf("To suggest a correction, please open a") < corr.indexOf("Each row records"), true, "suggestion sentence sits above the corrigenda lead");
check(!/<h3>To suggest a correction<\/h3>/.test(corr), "Corrigenda: no separate suggestion heading");

section("contact");
const contact = html.match(/<section id="contact"[\s\S]*?<\/section>/)[0];
check(/<h2>Contact<\/h2>/.test(contact), "Contact heading");
check(contact.includes("To suggest a correction, please open a ") && contact.includes('href="https://github.com/btafssp/Fontes/issues/new?title=Correction%3A') && contact.includes('href="https://github.com/btafssp/Fontes/pulls">pull request</a>'), "Contact repeats the suggestion sentence with the same links");
check(contact.includes("To email me about this project, please use the form below."), "Contact invite to use the form");
check(/<form id="contact-form" method="post" action="#">/.test(contact), "Contact form posts in place");
check(/name="_gotcha"/.test(contact) && /class="hp"/.test(contact), "Contact honeypot _gotcha is visually hidden");
check(/<label for="contact-name">Name<\/label>/.test(contact) && /name="name"/.test(contact), "Contact Name field");
check(/<label for="contact-email">Email<\/label>/.test(contact) && /type="email"/.test(contact) && /name="email"/.test(contact), "Contact Email field (reply address)");
check(/<label for="contact-message">Message<\/label>/.test(contact) && /<textarea id="contact-message" name="message"/.test(contact), "Contact Message field");
check(/>Send<\/button>/.test(contact), "Contact Send button");
eq(page.get("FORMSPREE_ENDPOINT"), "https://formspree.io/f/mjyrvpvn", "FORMSPREE_ENDPOINT is set in one place");
eq((html.match(/formspree\.io\/f\/mjyrvpvn/g) || []).length, 1, "Formspree endpoint appears once");
check(html.includes('headers:{Accept:"application/json"}') && html.includes("fetch(FORMSPREE_ENDPOINT"), "submit uses fetch with Accept: application/json");
check(html.includes("Thank you. Your message has been sent.") && html.includes("The message could not be sent."), "inline thank-you and error messages");
check(!/mailto:/i.test(html), "no mailto: link");
check(!/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(html), "no email address on the page");
check(/<input type="hidden" name="_subject" value="Indices corporum iuris: message from the website">/.test(contact), "Contact hidden _subject");

{
  const p = loadPage(PAGE);
  const calls = [];
  const form = p.el("contact-form");
  form.fields = [
    {name: "_subject", value: "Indices corporum iuris: message from the website"},
    {name: "_gotcha", value: ""},
    {name: "name", value: "Jane Roe"},
    {name: "email", value: "jane@example.test"},
    {name: "message", value: "A correction"}
  ];
  const btn = { disabled: false };
  form.querySelector = function (sel) { return sel === "button[type=submit]" ? btn : null; };
  form.reset = function () { form.resetCount = (form.resetCount || 0) + 1; };
  function FakeFormData(el) {
    this.pairs = (el.fields || []).map(function (f) { return [f.name, f.value]; });
  }
  FakeFormData.prototype.get = function (k) {
    const hit = this.pairs.find(function (e) { return e[0] === k; });
    return hit ? hit[1] : null;
  };
  p.ctx.FormData = FakeFormData;
  p.ctx.fetch = function (url, opts) {
    calls.push({ url: url, opts: opts });
    return Promise.resolve({ ok: true, json: function () { return Promise.resolve({}); } });
  };
  const ev = form.dispatch("submit");
  eq(ev.defaultPrevented, true, "contact submit does not leave the page");
  eq(calls.length, 1, "fetch called once (stubbed; no network)");
  eq(calls[0].url, "https://formspree.io/f/mjyrvpvn", "fetch posts to the Formspree endpoint");
  eq(calls[0].opts.method, "POST", "fetch method is POST");
  eq(calls[0].opts.headers.Accept, "application/json", "fetch asks for JSON");
  const body = calls[0].opts.body;
  check(body instanceof FakeFormData, "fetch body is FormData");
  eq(body.get("name"), "Jane Roe", "FormData name");
  eq(body.get("email"), "jane@example.test", "FormData email (reply-to)");
  eq(body.get("message"), "A correction", "FormData message");
  eq(body.get("_gotcha"), "", "FormData _gotcha honeypot");
  eq(body.get("_subject"), "Indices corporum iuris: message from the website", "FormData _subject");
}



// ---------------------------------------------------------------- tabs, hash, close
section("tabs");
eq(page.tabs().length, 0, "no panel open on load");
check(typeof page.ctx.window.closeIndexPanel === "function", "closeIndexPanel exposed on window");
for (const [h, tab] of [["#about", "tab-about"], ["#sources", "tab-sources"], ["#stats", "tab-stats"], ["#corrigenda", "tab-corr"], ["#corr", "tab-corr"], ["#contact", "tab-contact"], ["#src-reno", "tab-sources"], ["#src-mgh", "tab-sources"], ["#src-intratext", "tab-sources"]]) {
  const p2 = loadPage(PAGE, { hash: h });
  eq(p2.tabs().join(), tab, "hash " + h + " opens " + tab + " on load");
}
eq(loadPage(PAGE, { hash: "#nonsense" }).tabs().length, 0, "unknown hash opens nothing");
eq(loadPage(PAGE, { hash: "" }).tabs().length, 0, "empty hash opens nothing");
{
  const p2 = loadPage(PAGE);
  p2.hashchange("#stats"); eq(p2.tabs().join(), "tab-stats", "hashchange to #stats");
  p2.el("tab-stats").checked = false;
  p2.hashchange("#sources"); eq(p2.tabs().join(), "tab-sources", "hashchange to #sources");
}
{
  const p2 = loadPage(PAGE);
  // clicking a tab that is not open: left to the browser (radio selects)
  const ev = p2.clickTab("tab-about");
  eq(ev.defaultPrevented, false, "click on a closed tab is not prevented");
  p2.el("tab-about").checked = true;
  const q = p2.el("q"); const f0 = q.focusCount;
  const ev2 = p2.clickTab("tab-about");
  eq(ev2.defaultPrevented, true, "second click on the open tab is prevented");
  eq(p2.tabs().length, 0, "second click closes the panel");
  eq(q.focusCount, f0 + 1, "focus returns to the search box after the second click");
  eq(p2.get("document").activeElement.id, "q", "active element is #q");
  // each tab closes on re-click
  for (const t of ["tab-sources", "tab-stats", "tab-corr", "tab-contact"]) {
    p2.el(t).checked = true;
    p2.clickTab(t);
    eq(p2.tabs().length, 0, "re-click closes " + t);
  }
  // switching to another tab is not blocked
  p2.el("tab-stats").checked = true;
  const ev3 = p2.clickTab("tab-sources");
  eq(ev3.defaultPrevented, false, "click on a different tab is left to the radio");
}
{
  const p2 = loadPage(PAGE, { hash: "#stats" });
  const q = p2.el("q"); const f0 = q.focusCount;
  p2.key("Escape");
  eq(p2.tabs().length, 0, "Escape closes the open panel");
  eq(q.focusCount, f0 + 1, "Escape returns focus to the search box");
  check(p2.replaced.length === 1, "Escape clears the hash (replaceState)");
  eq(p2.location.hash, "", "hash is cleared");
  const p3 = loadPage(PAGE, { hash: "#about" }); p3.key("Esc"); eq(p3.tabs().length, 0, "legacy 'Esc' key also closes");
  const p4 = loadPage(PAGE, { hash: "#about" }); p4.key("a"); eq(p4.tabs().join(), "tab-about", "other keys leave the panel open");
  const p5 = loadPage(PAGE); const f5 = p5.el("q").focusCount; p5.key("Escape"); eq(p5.el("q").focusCount, f5 + 1, "Escape with nothing open still focuses search");
  const p6 = loadPage(PAGE, { hash: "#corrigenda" });
  p6.type("ius"); p6.click("clr");
  eq(p6.tabs().length, 0, "Clear closes the open panel");
  eq(p6.get("document").activeElement.id, "q", "Clear returns focus to search");
  eq(p6.el("q").value, "", "Clear empties the search box");
  const p7 = loadPage(PAGE, { hash: "#sources" }); p7.ctx.window.closeIndexPanel(); eq(p7.tabs().length, 0, "closeIndexPanel() closes");
}

// ---------------------------------------------------------------- folding and search
section("folding");
eq(fold("Æquitas"), "equitas", "Æ folds to e (ae = e)");
eq(fold("æquitas"), "equitas", "æ folds to e (ae = e)");
eq(fold("ǽ"), "e", "ǽ folds to e (ae = e)");
eq(fold("Œconomus"), "economus", "œ folds to e (oe = e)");
eq(fold("QUALITER"), "qualiter", "case");
eq(fold("Qualíter"), "qualiter", "accents");
eq(fold("vivere"), "uiuere", "v is u");
eq(fold("Iustitia"), fold("Justitia"), "i/j");
eq(fold("ius"), fold("jus"), "ius = jus");
eq(fold("regvla"), fold("regula"), "u/v in the middle");
eq(fold("  Ab   illo,  usuram! "), "ab ilo usuram", "punctuation and spaces collapse");
eq(fold("Dig. 4.7.8.1"), "dig 4 7 8 1", "numbers keep their digits");
eq(fold(""), "", "empty string");
eq(fold(12), "12", "numbers are stringified");
eq(fold("ae"), "e", "ae is e");
eq(fold("equitas"), fold("aequitas"), "'equitas' folds like 'aequitas'");

section("search");
page.type(""); eq(res(), "", "empty query clears results"); eq(info(), "", "empty query clears info");
page.type("ius"); const nIus = info();
page.type("IUS"); eq(info(), nIus, "case does not matter");
page.type("jus"); eq(info(), nIus, "j = i");
page.type("regula"); const nReg = info();
page.type("regvla"); eq(info(), nReg, "u/v folding in a query");
page.type("Regula"); eq(info(), nReg, "capital R");
page.type("maiest"); const nMai = info();
page.type("majest"); eq(info(), nMai, "maiest = majest");
check(/Ad legem Iuliam maiestatis/.test(res()), "'maiest' finds Ad legem Iuliam maiestatis");
page.type("aequitas"); const nAeq = info();
page.type("æquitas"); eq(info(), nAeq, "æ typed = ae typed");
page.type("AEQUITAS"); eq(info(), nAeq, "AE capitals");
page.type("equitas"); eq(info(), nAeq, "'equitas' (no ae) = 'aequitas'");
page.type("zzzzqx"); check(/<p class="var">No title found\.<\/p>/.test(res()) && /No incipit found/.test(res()), "nonsense: no title, no incipit");
eq(info(), "0 titles; 0 incipits", "info for no hits");
page.type("a"); eq(findInc("a", "").length, 0, "one-letter query gives no incipits");
eq(findInc("collatio 5", "").length, 0, "'collatio ...' queries are title searches only");
page.type("coll 5"); check(!/Incipits \(/.test(res()) || /Incipits \(0\)/.test(res()), "coll query yields no incipits");
page.type("ius"); check(/<h2 class="sec">Titles \(\d+\)<\/h2>/.test(res()), "Titles section header");
check(/<h2 class="sec">Incipits \(\d+\)<\/h2>/.test(res()), "Incipits section header");
check(res().indexOf("Titles (") < res().indexOf("Incipits ("), "Titles come before Incipits");
page.type("qualiter");
eq((res().match(/<h2 class="sec">Titles \((\d+)\)/) || [])[1], "2", "'qualiter': 2 titles");
eq((res().match(/<h2 class="sec">Incipits \((\d+)\)/) || [])[1], "21", "'qualiter': 21 incipits (VI 5.9.2 is found through its Gazlimed form)");
eq(info(), "2 titles; 21 incipits", "'qualiter' info line");
page.type("de summa trinitate");
check(/De summa trinitate et fide catholica/.test(res()) && /X 1\.1/.test(res()) && /VI 1\.1/.test(res()) && /Clem\. 1\.1/.test(res()), "title group lists X 1.1, VI 1.1 and Clem. 1.1");
check(/\(Reno: De summa trinitate\)/.test(res()), "Reno's abbreviation form shown as (Reno: ...)");
check(/Grenoble ↗/.test(res()), "civil place carries a Grenoble link");
page.type("regula"); check(/class="pl"/.test(res()), "title places rendered");
eq(findInc("ius", "").filter((h) => h[0] < 0).length, 0, "ranks are non-negative");
{
  const hs = findInc("qualiter", "");
  let sorted = true; for (let i = 1; i < hs.length; i++) if (hs[i - 1][0] > hs[i][0]) sorted = false;
  check(sorted, "incipit hits are sorted by rank");
}
check(findInc("firmiter", "").some((h) => h[2].some((l) => /^X 1\.1/.test(l))), "'firmiter' finds X 1.1 (Firmiter)");
check(findInc("ab imperatoribus", "").length > 0, "multi-word incipit query");
check(findInc("imperatoribus ab", "").length > 0, "words in any order still match (all-words fallback)");
check(findInc("a collatione", "").length > 0, "'A collatione' found");

section("inscriptions");
page.type("Paulus libro 12 ad edictum");
eq(info(), "0 titles; 27 incipits", "inscription search: 27 incipits");
{
  const hs = findInc("Paulus libro 12 ad edictum", "");
  eq(hs[0][2][0], "Dig. 4.7.8.1", "first hit is Dig. 4.7.8.1");
  check(hs.every((h) => IREC[h[1]].k === "v"), "all inscription hits are civil");
  check(hs.every((h) => fold(IREC[h[1]].ins).includes("paulus libro 12 ad edictum")), "every hit carries that inscription");
  const h = incHTML(hs[0]);
  check(h.includes('<span class="ins">Paulus libro 12 ad edictum.</span>'), "inscription displayed after the locus");
  check(h.includes('href="https://droitromain.univ-grenoble-alpes.fr/Corpus/d-04.htm#4.7.8.1"'), "Grenoble anchor for Dig. 4.7.8.1");
  check(h.includes('data-g="41"') && h.includes("De alienatione iudicii mutandi causa facta"), "title-group link for Dig. 4.7.8.1");
  eq(INS[0], "", "INS[0] is the empty inscription");
}
check(findInc("Ulpianus libro primo institutionum", "").length > 0, "'Ulpianus libro primo institutionum' is searchable");
check(findInc("Paulus libro duodecimo ad edictum", "").length === 0, "spelled-out number is not the stored form");
check(findInc("Imperator Iustinianus", "").length > 0 || findInc("Imperatores Antoninus Verus", "").length > 0, "imperial inscriptions are searchable");

section("filters");
{
  page.type("qualiter");
  const want = { "": "2 titles; 21 incipits", X: "0 titles; 8 incipits", Decretum: "0 titles; 4 incipits", canon: "0 titles; 13 incipits", civil: "2 titles; 8 incipits", "Dig.": "1 title; 7 incipits", VI: "0 titles; 1 incipit", "Clem.": "0 titles; 0 incipits" };
  for (const c of Object.keys(want)) { page.setColl(c); eq(info(), want[c], "'qualiter' in collection '" + c + "'"); }
  page.setColl("");
  const all = findInc("qualiter", "").length, can = findInc("qualiter", "canon").length, civ = findInc("qualiter", "civil").length;
  eq(can + civ, all, "canon + civil partition the hits");
  // collection filter on titles for a query with canon and civil places
  page.type("de summa trinitate");
  page.setColl("X"); check(/X 1\.1/.test(res()) && !/Cod\. 1\.1/.test(res()), "X filter hides Cod. places");
  page.setColl("Cod."); check(/Cod\. 1\.1/.test(res()) && !/X 1\.1/.test(res()), "Cod. filter hides X places");
  page.setColl("canon"); check(/Clem\. 1\.1/.test(res()) && !/Cod\. 1\.1/.test(res()), "canon filter keeps X, VI, Clem.");
  page.setColl("civil"); check(/Cod\. 1\.1/.test(res()) && !/VI 1\.1/.test(res()), "civil filter keeps only civil");
  page.setColl("Decretum"); check(/Titles \(0\)/.test(res()), "Decretum filter: titles are not in the Decretum");
  page.setColl("");
  for (const c of ["X", "VI", "Clem.", "Extrav. Io. XXII", "Extrav. comm.", "Decretum", "Inst.", "Dig.", "Cod.", "Nov.", "Edicta", "App."]) {
    const hs = findInc("ius", c);
    check(hs.every((h) => h[2].every((l) => incCode(l) === c)), "filter " + c + " returns only " + c + " loci");
  }
  eq(findInc("ius", "canon").filter((h) => h[2].some((l) => /^(Inst|Dig|Cod|Nov|Edicta|App)/.test(l))).length, 0, "canon filter drops civil loci");
  eq(findInc("ius", "civil").filter((h) => h[2].some((l) => /^(X|VI|Clem|Extrav|C\.|D\.)/.test(l))).length, 0, "civil filter drops canon loci");
}

section("show-more");
{
  page.setColl("");
  page.type("ius");
  const nIusInc = findInc("ius", "").length, nIusT = 78;
  check(nIusInc > 80, "'ius' has more than 80 incipits (" + nIusInc + ")");
  eq(info(), nIusT + " titles; " + nIusInc + " incipits (first 80 shown)", "'ius' first page");
  eq(countOf(/class="inc"/g), 80, "80 incipits shown first");
  check(res().indexOf("Show more incipits (" + (nIusInc - 80) + " remaining)") >= 0, "Show more incipits (" + (nIusInc - 80) + " remaining)");
  check(!/id="moreTit"/.test(res()), "no Show more titles with 80 titles");
  page.clickRes({ id: "moreInc" });
  eq(countOf(/class="inc"/g), 280, "after Show more: 280 incipits");
  eq(info(), nIusT + " titles; " + nIusInc + " incipits (first 280 shown)", "info after show more");
  check(res().indexOf("Show more incipits (" + (nIusInc - 280) + " remaining)") >= 0, (nIusInc - 280) + " remaining");
  page.type("ius"); eq(countOf(/class="inc"/g), 80, "typing resets to 80");
  page.clickRes({ id: "moreInc" }); page.setColl("civil"); eq(countOf(/class="inc"/g) <= 80, true, "changing the collection resets to 80");
  page.setColl("");
  page.type("de");
  eq(info(), "1260 titles (first 80 shown); 3669 incipits (first 80 shown)", "'de' first page (vulgate incipits are searchable too)");
  check(/Show more titles \(1180 remaining\)/.test(res()), "Show more titles (1180 remaining)");
  eq(countOf(/<div class="g">/g), 80, "80 title groups shown");
  page.clickRes({ id: "moreTit" });
  eq(countOf(/<div class="g">/g), 280, "280 title groups after Show more titles");
  check(/Show more titles \(980 remaining\)/.test(res()), "980 remaining");
  eq(page.get("incShown"), 80, "incipits stay at 80 while titles expand");
  page.clickRes({ id: "moreInc" }); eq(page.get("incShown"), 280, "incShown is 280 after expanding incipits");
  eq(page.get("titShown"), 280, "titShown stays 280");
  page.type("de"); eq(page.get("titShown"), 80, "typing resets titShown"); eq(page.get("incShown"), 80, "typing resets incShown");
}

section("show-all, groups, clear");
{
  page.type("zzz"); page.click("all");
  eq(info(), "1520 titles", "Show all lists all 1520 title groups");
  check(!/Incipits \(/.test(res()), "Show all lists titles only");
  eq(countOf(/<div class="g">/g), 1520, "1520 groups rendered");
  check(!/id="moreTit"/.test(res()), "no Show more under Show all");
  page.type("x"); check(page.get("showAll") === false, "typing leaves show-all mode");
  page.type("de summa trinitate");
  page.clickRes({ classes: ["gl"], data: { g: "0" } });
  check(/back to results/.test(res()), "group view has a back link");
  eq(info(), "title group", "info says title group");
  check(/<h3>De summa trinitate et fide catholica<\/h3>/.test(res()), "group 0 shown");
  check(page.ctx.window.scrolled >= 1, "page scrolls to top on group view");
  page.clickRes({ id: "back" }); check(/Titles \(/.test(res()), "back returns to results");
  page.type("qualiter");
  const hs = findInc("qualiter", "");
  const h = incHTML(hs.find((x) => x[2].includes("X 5.1.24")));
  check(/class="gl" data-g="\d+"/.test(h), "incipit hit links to its title group");
  const gi = +h.match(/data-g="(\d+)"/)[1];
  eq(D[gi][0], "De accusationibus, inquisitionibus et denunciationibus", "X 5.1.24 group is X 5.1");
  page.type("ius"); page.setColl("X"); page.click("clr");
  eq(page.el("q").value, "", "Clear empties q"); eq(res(), "", "Clear empties results"); eq(info(), "", "Clear empties info");
  eq(page.get("incShown"), 80, "Clear resets incShown");
  eq(page.get("document").activeElement.id, "q", "Clear focuses q");
}

// ---------------------------------------------------------------- incipit markers
section("markers");
{
  const hitFor = (inc, loc) => { const hs = findInc(inc, "").filter((h) => h[2].includes(loc)); return hs.length ? incHTML(hs[0]) : ""; };
  const hv = hitFor("Ab illo usuram", "C.14 q.4 c.12");
  check(hv.includes('<span class="var">(v)</span>'), "(v) vulgate marker");
  const hp = hitFor("Accusatum", "C.2 q.5 c.14");
  check(hp.includes("(palea)") && hp.includes("palea (Friedberg: asterisked or bracketed chapter)"), "(palea) marker with title");
  const huHit = findInc("Ab illo exige", "").find((h) => INC[IREC[h[1]].i][3] === "U");
  check(!!huHit, "a U-flag record exists for 'Ab illo exige'");
  const hu = incHTML(huHit);
  check(hu.includes('<span class="loc">C.14 q.4 c.12 ult.</span>'), "ult. marker after the locus");
  check(hu.includes("<sup>1</sup>") && hu.includes("†"), "superscript 1 and † on U-flag entry");
  const hs = hitFor("Ad haec", "C.13 q.1 c.1 Gr.p.");
  check(hs.includes("†") && hs.includes('title="from the per-collection index only"'), "† marker for per-collection-only entries");
  const hn = hitFor("A nobis", "X 5.39.28");
  check(hn.includes("<sup>2</sup>") && hn.includes("[de sententia excom.]"), "superscript and decretal-title rubric in brackets");
  const h5 = hitFor("Accusator", "C.6 q.4 c.7");
  check(h5.includes("(v; C.6 q.5 c.2)"), "variant loci shown as (v; locus)");
  const plain = hitFor("Valde necessarium", "D.94 c.1");
  check(plain.includes('<span class="loc">D.94 c.1</span>') && !plain.includes("†") && !plain.includes("(v)"), "plain entry carries no marker");
  check(INC.some((e) => (e[3] || "").includes("v")) && INC.some((e) => (e[3] || "").includes("p")) && INC.some((e) => (e[3] || "").includes("U")) && INC.some((e) => (e[3] || "").includes("S")), "all four flags occur in the data");
  eq(INC.filter((e) => e[1]).length > 100, true, "superscripts occur in the data");
  check(INC.every((e) => Array.isArray(e[4]) && e[4].length >= 1), "every canon incipit has at least one locus");
  check(INC.every((e) => e.length === 5 || e.length === 6), "canon records have 5 or 6 fields");
  check(CIV.every((e) => e.length === 4 && typeof e[0] === "string" && Number.isInteger(e[1]) && e[1] < INS.length), "civil records: [incipit, inscription index, locus, anchor]");
  const g = incHTML([0, IREC.findIndex((r) => r.k === "v"), IREC[IREC.findIndex((r) => r.k === "v")].loc]);
  check(g.includes("Grenoble ↗") && g.startsWith('<div class="inc"><i class="ab">'), "civil incipit has its Grenoble link");
}


// ---------------------------------------------------------------- prefixes (token index must not drop incomplete words)
section("prefixes");
{
  const locHG = "D.1 c.1 Gr.a.";
  const hasHG = (q) => findInc(q, "").some((h) => h[2].includes(locHG));
  const typed = "humanum genus";
  for (let i = 1; i <= typed.length; i++) {
    const q = typed.slice(0, i);
    if (fold(q).length < 2) { eq(findInc(q, "").length, 0, "one-letter '" + q + "' still yields no incipits"); continue; }
    check(hasHG(q), "prefix '" + q + "' finds Humanum genus at " + locHG);
  }
  // the reported drop-outs, spelled out
  check(hasHG("humanum gen") && hasHG("humanum genu") && hasHG("humanum genus"), "'humanum gen/genu/genus' all find the dictum");
  check(hasHG("hum") && hasHG("human") && hasHG("humanu"), "incomplete first word 'hum…' also finds the dictum");
  // mid-word and final -us / -um / -u
  check(findInc("gen", "").some((h) => h[2].includes(locHG)), "'gen' (prefix of genus) finds Humanum genus");
  check(findInc("genu", "").some((h) => h[2].includes(locHG)), "'genu' finds Humanum genus");
  check(findInc("genus", "").some((h) => h[2].includes(locHG)), "'genus' finds Humanum genus");
  // words with v/j, folded
  const iud = findInc("iudic", "");
  check(iud.length > 0, "'iudic' finds incipits (iudicium, iudices, …)");
  check(iud.every((h) => (h[2].length ? true : false) && G("IH")[h[1]].indexOf(" iudic") >= 0), "'iudic' hits all contain a word starting iudic");
  const iusN = findInc("ius", "").length;
  check(iusN > 0, "'ius' still finds incipits");
  eq(findInc("jus", "").length, iusN, "'jus' = 'ius'");
  const qv = findInc("quaeu", "");
  check(qv.length > 0, "'quaeu' (prefix of quaevis / quaeve) finds incipits");
  check(qv.every((h) => G("IH")[h[1]].indexOf(" " + fold("quaeu")) >= 0), "'quaeu' hits start with quaeu after folding");
  const vel = findInc("vel", "");
  check(vel.length > 0, "'vel' (folds to uel) finds incipits");
  check(vel.every((h) => G("IH")[h[1]].indexOf(" uel") >= 0), "'vel' hits contain a word starting uel");
  eq(findInc("uel", "").length, vel.length, "'uel' = 'vel'");
  // multi-word prefixes of Qualiter et quando
  const qek = ["X 2.1.17", "X 5.1.17", "X 5.1.24"];
  const hasQek = (q) => {
    const got = findInc(q, "").flatMap((h) => h[2]);
    return qek.every((l) => got.includes(l));
  };
  const qekTyped = "qualiter et quando";
  for (let i = "qualiter e".length; i <= qekTyped.length; i++) {
    const q = qekTyped.slice(0, i);
    check(hasQek(q), "prefix '" + q + "' finds all three Qualiter et quando chapters");
  }
  // titles: incomplete words still find the title (title search has no token-index shortcut, pin it)
  page.setColl("");
  page.type("iudic");
  check(/De iudiciis/.test(res()) || /Iudic/.test(res()) || /iudic/i.test(res()), "'iudic' finds a title");
  page.type("maiest");
  check(/Ad legem Iuliam maiestatis/.test(res()), "'maiest' still finds Ad legem Iuliam maiestatis");
  page.type("maies");
  check(/Ad legem Iuliam maiestatis/.test(res()), "'maies' (incomplete) also finds that title");
  page.type("");
}

// ---------------------------------------------------------------- Reno, Ochoa, qualiter et quando
section("qualiter");
{
  page.type("qualiter et quando");
  eq(info(), "0 titles; 3 incipits", "'qualiter et quando': 3 incipits");
  const hs = findInc("qualiter et quando", "");
  eq(hs.map((h) => h[2].join("|")).sort().join(" ; "), "X 2.1.17 ; X 5.1.17 ; X 5.1.24", "hits are X 2.1.17, X 5.1.17, X 5.1.24");
  for (const h of hs) {
    const s = incHTML(h);
    const wantQ = { "X 2.1.17": "Qualiter et quando", "X 5.1.17": "Qualiter et quando etc. Si", "X 5.1.24": "Qualiter et quando debeat" }[h[2][0]];
    check(s.includes('<i class="ab">' + wantQ + '</i>'), "fuller incipit displayed for " + h[2][0] + " (" + wantQ + ")");
  }
  check(incHTML(hs.find((h) => h[2][0] === "X 5.1.17")).includes("<sup>1</sup>"), "X 5.1.17 keeps its superscript 1");
  check(incHTML(hs.find((h) => h[2][0] === "X 5.1.24")).includes("<sup>2</sup>"), "X 5.1.24 keeps its superscript 2");
  check(incHTML(hs.find((h) => h[2][0] === "X 5.1.24")).includes('href="https://www.intratext.com/ixt/lat0833/_P16R.HTM"'), "X 5.1.24 links to IntraText _P16R.HTM");
  check(hs.every((h) => !incHTML(h).includes("Friedberg (MGH)")), "no MGH link on X loci");
  for (const l of ["X 2.1.17", "X 5.1.17", "X 5.1.24"]) {
    eq(RX[l], "Qualiter et quando", "RX " + l);
    const row = INC.find((e) => e[4].includes(l));
    eq(row[0], "Qualiter", "Ochoa's short form kept for " + l);
  }
  const short = findInc("qualiter", "X").map((h) => h[2][0]);
  check(["X 2.1.17", "X 5.1.17", "X 5.1.24"].every((l) => short.includes(l)), "Ochoa's 'Qualiter' still finds all three (searchable alternate)");
  eq(findInc("qualiter et", "X").length >= 3, true, "'qualiter et' also finds them");
  check(findInc("qualiter et quando", "VI").length === 0 && findInc("qualiter et quando", "Decretum").length === 0, "none in VI or the Decretum");
  // Friedberg II: X 5.1.24 is the chapter that begins Qualiter et quando (IntraText 5.1.24 = _P16R)
  eq(IT["X 5.1.24"], "_P16R.HTM", "X 5.1.24 IntraText anchor");
}
section("reno");
{
  const byLocus = {};
  INC.forEach((e, i) => e[4].forEach((l) => { if (/^X /.test(l)) (byLocus[l] = byLocus[l] || []).push(i); }));
  check(rxKeys.every((l) => byLocus[l]), "every Reno locus is an X locus of the index");
  eq(rxKeys.filter((l) => !/^X \d+\.\d+\.\d+$/.test(l)).length, 0, "RX keys are plain X loci");
  check(rxKeys.every((l) => fold(RX[l]).length >= 2), "no empty Reno incipit");
  const longer = rxKeys.filter((l) => byLocus[l].some((i) => fold(RX[l]).replace(/ae|oe/g, "e").replace(/ /g, "").length >= fold(INC[i][0]).replace(/ae|oe/g, "e").replace(/ /g, "").length));
  eq(longer.length, rxKeys.length, "Reno's form is never shorter than Ochoa's");
  // Ochoa form stays searchable for a sample of upgraded chapters
  let n = 0, found = 0;
  for (let k = 0; k < rxKeys.length; k += 5) {
    const l = rxKeys[k], ochoa = INC[byLocus[l][0]][0];
    n++;
    if (findInc(ochoa, "X").some((h) => h[2].includes(l))) found++;
  }
  eq(found, n, "Ochoa form finds its chapter, " + n + " sampled upgrades");
  // and Reno's form too
  let n2 = 0, f2 = 0;
  for (let k = 1; k < rxKeys.length; k += 7) {
    const l = rxKeys[k]; n2++;
    if (findInc(RX[l], "X").some((h) => h[2].includes(l))) f2++;
  }
  eq(f2, n2, "Reno form finds its chapter, " + n2 + " sampled");
  // the 50 genuine conflicts keep Ochoa
  const conflicts = { "X 5.39.36": "Duobus collata", "X 4.2.1": "Tua fraternitas", "X 5.37.6": "Tuae fraternitatis" };
  for (const l of Object.keys(conflicts)) {
    check(RX[l] === undefined, "conflict " + l + " has no Reno override");
    check(byLocus[l].some((i) => INC[i][0] === conflicts[l]), "Ochoa form '" + conflicts[l] + "' is kept for " + l);
  }
  eq(1971 - rxKeys.length, 480, "480 X chapters keep Ochoa's form (equal or in conflict)");
  const shown = (inc, l) => { const hs = findInc(inc, "X").filter((h) => h[2].includes(l)); return hs.length ? incHTML(hs[0]) : ""; };
  check(shown("Duobus collata", "X 5.39.36").includes('<i class="ab">Duobus collata</i>'), "render keeps Duobus collata");
  check(shown("A memoria nostra", "X 2.16.1").includes('<i class="ab">A memoria nostra non excidit</i>'), "render shows the Gazlimed extension of Reno's 'A memoria nostra'");
  check(findInc("A memoria nostra", "X").some((h) => h[2].includes("X 2.16.1")), "Reno's 'A memoria nostra' stays searchable");
  eq(RX["X 3.1.14"], "A crapula et", "RX sample X 3.1.14");
}

// ---------------------------------------------------------------- MGH links
section("mgh");
const MGH = "https://geschichte.digitale-sammlungen.de/decretum-gratiani/kapitel/";
{
  const samples = {
    "D.1 c.1": "dc_chapter_0_0005", "D.1 c.12": "dc_chapter_0_0016", "D.2 c.1": "dc_chapter_0_0018", "D.2 c.8": "dc_chapter_0_0025",
    "D.50 c.1": "dc_chapter_0_0514", "D.10 c.1": "dc_chapter_0_0073", "D.25 c.1": "dc_chapter_0_0239", "D.81 c.1": "dc_chapter_0_0844",
    "D.96 c.1": "dc_chapter_1_1033", "D.101 c.1": "dc_chapter_1_1076",
    "C.1 q.1 c.1": "dc_chapter_1_1080", "C.1 q.1 c.2": "dc_chapter_1_1081", "C.1 q.7 c.1": "dc_chapter_1_1260", "C.2 q.1 c.1": "dc_chapter_1_1288",
    "C.11 q.1 c.1": "dc_chapter_1_1846", "C.12 q.1 c.1": "dc_chapter_2_2010", "C.17 q.4 c.2": "dc_chapter_2_2435", "C.23 q.1 c.1": "dc_chapter_2_2690",
    "C.27 q.1 c.1": "dc_chapter_3_3069", "C.36 q.1 c.1": "dc_chapter_3_3752", "C.33 q.1 c.1": "dc_chapter_3_3377", "C.33 q.2 c.1": "dc_chapter_3_3382",
    "C.33 q.4 c.1": "dc_chapter_3_3635", "C.33 q.5 c.1": "dc_chapter_3_3649",
    "D.1 c.1 de poen.": "dc_chapter_3_3403", "D.1 c.2 de poen.": "dc_chapter_3_3404", "D.7 c.1 de poen.": "dc_chapter_3_3628", "D.2 c.1 de poen.": "dc_chapter_3_3494",
    "D.3 c.1 de poen.": "dc_chapter_3_3540", "D.5 c.1 de poen.": "dc_chapter_3_3615",
    "D.1 c.3 de cons.": "dc_chapter_3_3771", "D.1 c.1 de cons.": "dc_chapter_3_3769", "D.5 c.1 de cons.": "dc_chapter_4_4129", "D.2 c.1 de cons.": "dc_chapter_3_3843",
    "D.3 c.1 de cons.": "dc_chapter_3_3941", "D.4 c.1 de cons.": "dc_chapter_3_3972",
    "C.35 q.2-3 c.1": "dc_chapter_3_3685", "C.4 q.2-3 c.1": "dc_chapter_1_1583", "C.14 q.4 c.7(8)": "dc_chapter_2_2187", "C.34 q.1-2 c.1": "dc_chapter_3_3671"
  };
  eq(Object.keys(samples).length, 40, "40 sample loci");
  for (const l of Object.keys(samples)) {
    eq(MG[l], samples[l], "MGH id of " + l);
    eq(G("mghURL")(l), MGH + samples[l], "mghURL(" + l + ")");
  }
  eq(G("mghURL")("X 1.1.1"), "", "no MGH link for an X locus");
  eq(G("mghURL")("nonsense"), "", "no MGH link for an unknown locus");
  eq(G("mghURL")("C.1 q.1 Gr.a."), "", "no invented link for an unmapped dictum");
  check(mgKeys.every((l) => decLoci.has(l)), "every MGH key is a Decretum locus of the index");
  eq(new Set(Object.values(MG)).size, mgKeys.length, "no two loci share a chapter page");
  check(Object.values(MG).every((v) => /^dc_chapter_[0-4]_\d{4}$/.test(v)), "chapter ids have the dc_chapter_<bucket>_<nnnn> form");
  check(Object.values(MG).every((v) => { const f = v.split("_"); return Math.floor(+f[3] / 1000) === +f[2]; }), "bucket is the thousands digit of the id");
  check(mgKeys.every((l) => !/^(X|VI|Clem|Extrav|Inst|Dig|Cod|Nov|Edicta|App)/.test(l)), "no decretal or civil loci among MGH keys");
  const dicta = mgKeys.filter((l) => /Gr\./.test(l));
  eq(dicta.length, 101, "101 mapped dicta (distinctio openings, verified)");
  check(dicta.every((l) => /^D\.\d+ c\.1 Gr\.a\.$/.test(l)), "mapped dicta are distinctio-opening dicta only");
  eq(decLoci.size - mgKeys.length, 1139, "1,139 Decretum loci stay unmapped");
  // ordering inside a distinctio: consecutive canons have consecutive ids
  let consecutive = 0, pairs = 0;
  for (let d = 1; d <= 20; d++) {
    for (let c = 1; c < 6; c++) {
      const a = MG["D." + d + " c." + c], b = MG["D." + d + " c." + (c + 1)];
      if (a && b) { pairs++; if (+b.split("_")[3] > +a.split("_")[3]) consecutive++; }
    }
  }
  eq(consecutive, pairs, "ids increase with canon number in D.1-D.20 (" + pairs + " pairs)");
  // rendering
  const hr = findInc("Ratio nulla", "").find((h) => h[2].includes("C.17 q.4 c.2"));
  check(!!hr, "Ratio nulla found at C.17 q.4 c.2 (Ochoa's form)");
  const sr = incHTML(hr);
  check(sr.includes('<a class="l" href="' + MGH + 'dc_chapter_2_2435" target="_blank" rel="noopener">Friedberg (MGH)</a>'), "Friedberg (MGH) link markup for C.17 q.4 c.2");
  check(!sr.includes("IntraText"), "Decretum hit has no IntraText link");
  const hl = findInc("Lex est", "").find((h) => h[2].includes("D.2 c.1"));
  check(!!hl && incHTML(hl).includes(MGH + "dc_chapter_0_0018"), "Lex est D.2 c.1 -> dc_chapter_0_0018");
  const unm = INC.findIndex((e) => e[4].length === 1 && /Gr\.p\.$/.test(e[4][0]) && !MG[e[4][0]]);
  check(unm >= 0, "an unmapped dictum exists");
  const hu = findInc(INC[unm][0], "Decretum").find((h) => h[2].includes(INC[unm][4][0]));
  check(!!hu && !incHTML(hu).includes("Friedberg (MGH)"), "unmapped dictum shows no MGH link");
  check(sr.indexOf("Friedberg (MGH)") > sr.indexOf("C.17 q.4 c.2"), "MGH link follows the locus");
  // every Decretum hit with a link shows the label exactly once per mapped locus
  const dh = findInc("lex", "Decretum").slice(0, 200);
  check(dh.every((h) => (incHTML(h).match(/Friedberg \(MGH\)/g) || []).length === h[2].filter((l) => MG[l]).length), "one MGH link per mapped locus on 200 Decretum hits");
}

// ---------------------------------------------------------------- IntraText links
section("intratext");
const ITB = "https://www.intratext.com/ixt/lat0833/";
{
  const samples = { "X 1.1.1": "_P2.HTM", "X 1.1.2": "_P3.HTM", "X 1.2.1": "_P4.HTM", "X 1.43.1": "_PBV.HTM", "X 2.1.1": "_PC9.HTM", "X 3.1.1": "_PNV.HTM", "X 3.50.1": "_P118.HTM", "X 4.1.1": "_P11I.HTM", "X 5.1.1": "_P164.HTM", "X 5.1.24": "_P16R.HTM", "X 5.41.1": "_P1IH.HTM", "X 5.41.11": "_P1IR.HTM" };
  for (const l of Object.keys(samples)) { eq(IT[l], samples[l], "IntraText anchor " + l); eq(G("itURL")(l), ITB + samples[l], "itURL(" + l + ")"); }
  eq(itKeys.length, 1971, "IntraText keys");
  eq(itKeys.filter((l) => !xLoci.has(l)).length, 0, "every key is an X locus");
  eq([...xLoci].filter((l) => !IT[l]).length, 0, "every X locus has a link");
  check(Object.values(IT).every((v) => /^_P[0-9A-Z]+\.HTM$/.test(v)), "page names are _P<base-36>.HTM");
  const seq = itKeys.filter((l) => !/^X 5\.17\./.test(l));
  eq(seq.length, 1964, "1,964 chapters linked in sequence");
  eq(new Set(seq.map((l) => IT[l])).size, 1964, "each of them has its own page");
  const b36 = (s) => parseInt(s.slice(2, -4), 36);
  const ordered = Object.keys(IT).filter((l) => !/^X 5\.17\./.test(l)).sort((a, b) => { const pa = a.slice(2).split(".").map(Number), pb = b.slice(2).split(".").map(Number); return pa[0] - pb[0] || pa[1] - pb[1] || pa[2] - pb[2]; });
  let up = 0; for (let i = 1; i < ordered.length; i++) if (b36(IT[ordered[i]]) > b36(IT[ordered[i - 1]])) up++;
  eq(up, ordered.length - 1, "page counters rise with book, title, chapter");
  for (let c = 1; c <= 7; c++) eq(IT["X 5.17." + c], "_P1AS.HTM", "X 5.17." + c + " links the title's first page only");
  eq(Object.values(IT).filter((v) => v === "_P1AS.HTM").length, 7, "_P1AS.HTM used only for X 5.17");
  const byTitle = {}; itKeys.forEach((l) => { const t = l.replace(/\.\d+$/, ""); (byTitle[t] = byTitle[t] || []).push(IT[l]); });
  const collapsed = Object.keys(byTitle).filter((t) => byTitle[t].length > 1 && new Set(byTitle[t]).size === 1);
  eq(collapsed.join(), "X 5.17", "X 5.17 is the only title linked by first page");
  eq(Object.keys(byTitle).length, 185, "185 X titles");
  // rendering
  const h = incHTML(findInc("qualiter et quando", "").find((x) => x[2].includes("X 5.1.24")));
  check(h.includes('<a class="l" href="' + ITB + '_P16R.HTM" target="_blank" rel="noopener">IntraText</a>'), "IntraText link markup");
  const hd = incHTML(findInc("firmiter", "X")[0]);
  check(hd.includes(">IntraText</a>"), "IntraText link on Firmiter");
  const hvi = findInc("", "VI"); eq(hvi.length, 0, "empty query gives nothing");
  const viHit = findInc("Ab imperatoribus", "").find((x) => x[2].some((l) => /^(VI|Clem)/.test(l)));
  if (viHit) check(!incHTML(viHit).includes("IntraText"), "no IntraText link on VI/Clem. loci");
  check(!incHTML(findInc("Ratio nulla", "").find((h2) => h2[2].includes("C.17 q.4 c.2"))).includes("IntraText"), "no IntraText on Decretum");
  eq(G("itURL")("VI 1.1.1"), "", "no IntraText URL for VI");
  eq(G("itURL")("X 5.17.9"), "", "no IntraText URL for a chapter we do not have");
}

// ---------------------------------------------------------------- data / group integrity
section("data");
{
  check(D.every((g) => typeof g[0] === "string" && Array.isArray(g[1]) && g[1].length >= 1), "title groups are [name, places]");
  check(D.every((g) => g[1].every((p) => (p.length === 9 || p.length === 10) && typeof p[0] === "string" && typeof p[1] === "string")), "places have 9 or 10 fields");
  const keys = {}; let dup = 0;
  D.forEach((g) => g[1].forEach((p) => { if (keys[p[1]]) dup++; keys[p[1]] = 1; }));
  eq(dup, 0, "each place appears in one group only");
  check(D.slice(0, 185).every((g) => g[1].some((p) => /^(X|VI|Clem\.|Extrav)/.test(p[0]))), "first 185 groups are the canon groups");
  check(D.slice(185).every((g) => g[1].every((p) => /^(Inst|Dig|Cod|Nov|Edicta|App)/.test(p[0]))), "remaining groups are civil only");
  check(IREC.every((r, i) => IH_ok(i)), "haystacks begin and end with a space");
  function IH_ok(i) { const h = G("IH")[i]; return h[0] === " " && h[h.length - 1] === " "; }
  eq(G("IH").length, IREC.length, "one haystack per record");
  check(Object.keys(G("TOK")).length > 20000, "token index is populated");
  eq(Object.keys(G("CANON")).join("|"), "X|VI|Clem.|Extrav. Io. XXII|Extrav. comm.", "CANON set");
  eq(Object.keys(G("CIVIL")).join("|"), "Inst.|Dig.|Cod.|Nov.|Edicta|App.", "CIVIL set");
  eq(G("GBASE"), "https://droitromain.univ-grenoble-alpes.fr/Corpus/", "Grenoble base URL");
  eq(G("MGHBASE"), MGH, "MGH base URL");
  eq(G("ITBASE"), ITB, "IntraText base URL");
  eq(G("titShown"), 80, "titles shown first: 80");
  eq(G("incShown"), 80, "incipits shown first: 80");
  eq(incCode("C.1 q.1 c.1"), "Decretum", "incCode Decretum C.");
  eq(incCode("D.1 c.1"), "Decretum", "incCode Decretum D.");
  eq(incCode("Extrav. Io. XXII 1.1"), "Extrav. Io. XXII", "incCode Extrav. Io.");
  eq(incCode("Extrav. comm. 1.1.1"), "Extrav. comm.", "incCode Extrav. comm.");
  eq(incCode("Dig. 1.1.1"), "Dig.", "incCode Dig.");
  eq(G("incGroup")("X 1.1.1"), 0, "incGroup maps a chapter to its title group");
  eq(G("incGroup")("Dig. 4.7.8.1"), 41, "incGroup of Dig. 4.7.8.1");
  eq(G("esc")('<a href="x">&</a>'), "&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;", "esc");
}

// ---------------------------------------------------------------- responsiveness
section("speed");
{
  const t1 = Date.now();
  for (const q of ["ius", "de", "qualiter et quando", "paulus libro 12 ad edictum", "regula", "ab", "the", "maiest", "x", "si quis", "dig", "lex", "in", "cod", "nov", "et"]) page.type(q);
  const ms = Date.now() - t1;
  check(ms < 8000, "16 typed searches in " + ms + " ms (limit 8000)");
  const t2 = Date.now(); findInc("qualiter et quando", ""); check(Date.now() - t2 < 500, "one incipit search under 500 ms");
}

// ---------------------------------------------------------------- build from source
section("build");
{
  const py = cp.spawnSync("python3", [path.join(SRC, "build_index.py"), "--sha256"], { encoding: "utf8" });
  check(py.status === 0, "build_index.py --sha256 runs: " + (py.stderr || "").slice(0, 200));
  const sha = crypto.createHash("sha256").update(fs.readFileSync(PAGE)).digest("hex");
  const m = (py.stdout || "").match(/^(\d+) bytes\s+sha256 ([0-9a-f]{64})/);
  check(!!m && m[2] === sha, "the build from src/ is byte-identical to the page (sha256 " + sha.slice(0, 16) + "…)");
  check(!!m && +m[1] === fs.statSync(PAGE).size, "same size as the page");
  const chk = cp.spawnSync("python3", [path.join(SRC, "build_index.py"), "--check"], { encoding: "utf8" });
  if (PAGE === path.join(INDICES, "Indices corporum iuris.html")) check(chk.status === 0, "build_index.py --check exits 0");
  const counts = { "canon-titles.json": 185, "civil-titles.json": 1335, "canon-incipits.json": 7886, "civil-inscriptions.json": 1650, "civil-incipits-inst.json": 829, "civil-incipits-dig.json": 21143, "civil-incipits-cod.json": 7456, "civil-incipits-nov.json": 1449, "civil-incipits-edicta.json": 43, "civil-incipits-app.json": 41 };
  for (const f of Object.keys(counts)) eq(readData(f).length, counts[f], "data/" + f + " records");
  eq(Object.keys(readData("mgh-links.json")).length, 3900, "data/mgh-links.json entries");
  eq(Object.keys(readData("intratext-links.json")).length, 1971, "data/intratext-links.json entries");
  eq(Object.keys(readData("reno-incipits.json")).length, 1491, "data/reno-incipits.json entries");
  eq(["inst", "dig", "cod", "nov", "edicta", "app"].reduce((s, p) => s + readData("civil-incipits-" + p + ".json").length, 0), 30961, "civil incipit files add up to 30,961");
  for (const f of ["canon-incipits.json", "civil-incipits-dig.json", "mgh-links.json"]) {
    const lines = fs.readFileSync(path.join(SRC, "data", f), "utf8").split("\n");
    check(lines.length > 40 && lines[0].length === 1, "data/" + f + " is one record per line");
  }
  for (const f of ["about", "sources", "stats", "corrigenda", "contact"]) {
    const s = fs.readFileSync(path.join(SRC, "text", f + ".html"), "utf8");
    check(s.startsWith('<section id="' + f + '" class="panel">') && s.endsWith("</section>"), "text/" + f + ".html is a whole panel section");
  }
  const tpl = fs.readFileSync(path.join(SRC, "template", "page.html"), "utf8");
  check(["@@CSS@@", "@@STATS@@", "@@SOURCES@@", "@@CORRIGENDA@@", "@@ABOUT@@", "@@CONTACT@@", "@@APP@@"].every((s) => tpl.split(s).length === 2), "page.html has each slot once");
  const app = fs.readFileSync(path.join(SRC, "template", "app.js"), "utf8");
  check(["@@D@@", "@@INC@@", "@@INS@@", "@@CIV@@", "@@MG@@", "@@IT@@", "@@RX@@"].every((s) => app.split(s).length === 2), "app.js has each data slot once");
}

// ---------------------------------------------------------------- Codex Authenticae (Krueger)
section("authenticae");
{
  const AU = G("AU"), findAuth = G("findAuth"), auHTML = G("auHTML");
  eq(G("AU").length, 223, "223 Authenticae");
  eq(readData("authenticae.json").length, 223, "data/authenticae.json records");
  check(AU.every((r, i) => r[0] === i + 1), "Krueger's order (seq 1..223)");
  const firstInc = (q) => { const h = findAuth(q, ""); return h.length ? AU[h[0]][3] : null; };
  eq(firstInc("Quas actiones"), "Quas actiones alias decennalis", "incipit: Quas actiones");
  eq(firstInc("hoc ius porrectum"), "Hoc ius porrectum", "incipit: Hoc ius porrectum");
  eq(firstInc("Talis alienatio"), "Talis alienatio", "incipit: Talis alienatio");
  const ta = AU[findAuth("Talis alienatio", "")[0]];
  eq(ta[1] + ">" + ta[2], "8,36,4>8,36,5", "Talis alienatio: printed 8,36,4, Krueger 8,36,5");
  check(auHTML(findAuth("Talis alienatio", "")[0]).includes("Auth. ad C. 8, 36, 4 (Krueger 5)") && ta[5] === "CJ8.htm#8.36.5", "Talis alienatio displays (Krueger 5) and links to Cod. 8.36.5");
  for (const q of ["Auth. ad C. 1, 2, 14", "auth 1.2.14", "C. 1.2.14"]) eq(findAuth(q, "").length, 12, "locus query " + q);
  eq(findAuth("auth 8.36.5", "").map((i) => AU[i][3]).join(), "Talis alienatio", "Krueger locus query auth 8.36.5");
  check(findAuth("Nov. 7 c. 1", "").some((i) => AU[i][3] === "Hoc ius porrectum"), "Novel chapter query Nov. 7 c. 1");
  check(findAuth("nov 120.6.3", "").some((i) => AU[i][3] === "Hoc ius porrectum"), "Novel paragraph query nov 120.6.3");
  check(findAuth("Nov. 72 c. 4", "").some((i) => AU[i][3] === "Minoris debitor"), "chapter range Nov. 72 c. 2—5 matches c. 4");
  eq(findAuth("haeredibus", "").length, findAuth("heredibus", "").length, "ae/e folding is shared");
  eq(findAuth("Quas actiones", "Dig.").length, 0, "hidden under another collection filter");
  eq(findAuth("Quas actiones", "Auth.").length, 1, "shown under Auth.");
  check(AU.filter((r) => r[4] === "integral").map((r) => r[1]).join() === "1,2,23,4,29,22", "two integral Authenticae");
  eq(AU.filter((r) => r[4] === "Frid. I").length, 2, "two Frederick I rows");
  eq(AU.filter((r) => r[4] === "Frid. II").length, 11, "eleven Frederick II rows");
  check(AU.filter((r) => r[7]).length >= 9, "data notes present (blurred rows, shift, uncertain)");
  // Vulgate lex numbers (krueger-vulgate-numbers.tsv): the printed table number N links to the Krueger lex whose vulgate number is N.
  const shifted = {
    "Causa quae fit": "1,3,32>1,3,31", "Clericus quoque": "1,3,32>1,3,31", "Statuimus ut nullus": "1,3,32>1,3,31",
    "Licentiam habeat": "1,3,33>1,3,32", "Sed dignitas": "1,3,33>1,3,32", "Presbyteros aut": "1,3,33>1,3,32",
    "Adscripticios": "1,3,36>1,3,35", "Si servus": "1,3,36>1,3,35",
    "Episcopalis dignitas": "1,3,37>1,3,36", "Verum et si legitimo": "1,3,37>1,3,36",
    "Si captivi": "1,3,48>1,3,47", "Presbyteros diacones": "1,3,51>1,3,50",
    "Talis alienatio": "8,36,4>8,36,5", "Haec ita si pactum": "8,39,2>8,39,1",
    "Sed hodie adultera": "9,9,29>9,9,28", "Si quis ei": "9,9,29>9,9,28",
  };
  for (const k of Object.keys(shifted)) { const r = AU.find((x) => x[3] === k); eq(r[1] + ">" + r[2], shifted[k], "vulgate lex: " + k + " " + shifted[k]); check(r[7].includes("printed as vulgate lex"), "note on shifted row " + k); }
  eq(AU.filter((r) => r[1] !== r[2] && r[1].split(",").slice(0, 2).join() === r[2].split(",").slice(0, 2).join()).length, 16, "exactly 16 rows link to a different Krueger lex in the same title");
  eq(AU.filter((r) => r[1] !== r[2]).length, 17, "17 rows link away from the printed locus (16 vulgate lex numbers + 1 misprinted title)");
  eq(auHTML(AU.findIndex((x) => x[3] === "Haec ita si pactum")).includes("Auth. ad C. 8, 39, 2 (Krueger 1)"), true, "Haec ita si pactum displays (Krueger 1)");
  eq(auHTML(AU.findIndex((x) => x[3] === "Sed hodie adultera")).includes("Auth. ad C. 9, 9, 29 (Krueger 28)"), true, "Sed hodie adultera displays (Krueger 28)");
  const flagged = AU.filter((r) => /no lex has vulgate|two lexes carry/.test(r[7]));
  eq(flagged.map((r) => r[1]).join(), "1,3,30", "one row flagged: no Krueger lex has vulgate number 30 in 1,3");
  check(flagged[0][1] === flagged[0][2], "flagged row stays linked at the printed number");
  { // Sacramenta puberum: the table prints 2, 26, 1; the Authentica stands after C. 2, 27 (28), 1 (Hallebeek, Ius Commune 22 (1995), p. 35)
    const sp = AU.find((x) => x[3] === "Sacramenta puberum sponte facta"), i = AU.indexOf(sp);
    eq(sp[1] + ">" + sp[2], "2,26,1>2,27,1", "Sacramenta puberum: printed 2, 26, 1 links to Krueger 2, 27, 1");
    eq(sp[5], "CJ2.htm#2.27.1", "Sacramenta puberum: Grenoble anchor 2.27.1");
    check(sp[7].includes("misprint") && sp[7].includes("2, 27 (28), 1"), "Sacramenta puberum: note names the misprint and the vulgate locus");
    check(auHTML(i).includes("Auth. ad C. 2, 26, 1 (Krueger 2, 27, 1)") && auHTML(i).includes("Cod. 2.27.1 Grenoble"), "Sacramenta puberum: displays the printed locus and the Krueger locus");
    eq(findAuth("auth 2.27.1", "").map((j) => AU[j][3]).join(), "Sacramenta puberum sponte facta", "Sacramenta puberum found by the Krueger locus auth 2.27.1");
    eq(findAuth("auth 2.26.1", "").map((j) => AU[j][3]).join(), "Sacramenta puberum sponte facta", "Sacramenta puberum found by the printed locus auth 2.26.1");
  }
  for (const loc of ["4,20,11", "4,20,18", "4,20,19"]) check(AU.filter((r) => r[1] === loc).every((r) => r[1] === r[2] && !/not established/.test(r[7])), loc + " resolved: Krueger lex = printed, no flag");
  { // independent check of every row against the data file
    const tab = {};
    for (const l of fs.readFileSync(path.join(SRC, "authenticae", "krueger-vulgate-numbers.tsv"), "utf8").split("\n")) {
      if (!l || l[0] === "#" || l.startsWith("book\t")) continue;
      const f = l.split("\t"); (tab[f[0] + "," + f[1]] = tab[f[0] + "," + f[1]] || {})[f[2]] = f[3];
    }
    let bad = 0;
    for (const r of AU) {
      const p = r[1].split(","), t = tab[p[0] + "," + p[1]], k = r[2].split(",")[2];
      if (r[1] === "2,26,1") continue; // corrected title (Corrigenda), not a vulgate shift
      if (!t || p.length < 3) { if (r[1] !== r[2]) bad++; continue; }
      const v = t[k] !== undefined ? t[k] : k;
      if (r[1] !== r[2] && v !== p[2]) bad++;
    }
    eq(bad, 0, "every shifted row: the Krueger lex's vulgate number equals the printed number");
  }
  page.el("coll").value = ""; page.type("Hoc ius porrectum");
  check(res().includes('<h2 class="sec">Authenticae (1)</h2>') && res().includes("Nov07.htm#7.1") && res().includes("CJ1.htm#1.2.14"), "rendered: section, Novel and Codex links");
  page.type("");
}

section("appendix");
{
  const places = {};
  D.forEach((g) => g[1].forEach((p) => { if (p[0] === "App.") places[p[1]] = g[0]; }));
  eq(Object.keys(places).sort().join("|"), "App. 1|App. 2|App. 3|App. 4|App. 5|App. 8", "App. title places: 1-5 and 8 only");
  const want = {
    "App. 1": "De adscripticiis et colonis",
    "App. 2": "Iussio iustiniani imperatoris pro privilegio concilii byzaceni",
    "App. 3": "Iussio iustiniani imperatoris pro privilegio concilii byzaceni",
    "App. 4": "Ne quis metetur ob occasiones privatas aut publicas",
    "App. 5": "De metaxa",
    "App. 8": "Lex quae data est pro debitoribus in italia et sicilia",
  };
  for (const k of Object.keys(want)) eq(places[k], want[k], k + " rubric as printed by Schoell-Kroll (pp. 796-803)");
  for (const k of ["App. 6", "App. 7", "App. 9"]) check(!(k in places), k + " has no title (Schoell-Kroll print no rubric)");
  const appInc = CIV.filter((r) => /^App\. /.test(r[2])).map((r) => r[2]);
  for (const k of ["App. 6", "App. 7.1", "App. 9"]) check(appInc.includes(k), k + " incipit is indexed");
  const vul = readData("vulgate.json");
  const about = html.match(/<section id="about"[\s\S]*?<\/section>/)[0];
  const gaps = about.slice(about.indexOf("<h3>Known gaps</h3>"), about.indexOf("<h3>Wishlist</h3>"));
  const wish = about.slice(about.indexOf("<h3>Wishlist</h3>"));
  check(gaps.includes("App. 6, 7, 9 (no rubric)") && gaps.includes("print no rubric for App. 6 or 9"), "Known gaps: App. 6, 7, 9 have no rubric in Schoell-Kroll");
  check(gaps.includes("CONSTITUTIO PRAGMATICA") && gaps.includes("running head"), "Known gaps: running head Constitutio pragmatica named as a running head");
  check(!wish.includes("App. 6"), "Wishlist: the App. 6, 7, 9 line is removed");
  const sources = html.match(/<section id="sources"[\s\S]*?<\/section>/)[0];
  check(sources.includes("The rubrics of the Appendix to the Novels (App. 1–9) were checked"), "Sources: Appendix rubrics checked against Schoell-Kroll");
}

// ---------------------------------------------------------------- vulgate titles and numbers (Donahue; Kuttner check)
section("vulgate");
{
  const VDIR = path.join(SRC, "vulgate");
  const tsv = (f) => fs.readFileSync(path.join(VDIR, f), "utf8").split("\n").filter((l) => l && !l.startsWith("#")).map((l) => l.split("\t"));
  const table = (f) => { const [h, ...r] = tsv(f); return r.map((c) => Object.fromEntries(h.map((k, i) => [k, c[i] || ""]))); };
  const vul = readData("vulgate.json");
  // the builder is current and writes nothing new
  const before = fs.readFileSync(path.join(SRC, "data", "vulgate.json"), "utf8");
  const bv = cp.spawnSync("python3", [path.join(VDIR, "build_vulgate.py")], { encoding: "utf8" });
  check(bv.status === 0, "build_vulgate.py runs: " + (bv.stderr || "").slice(0, 200));
  eq(fs.readFileSync(path.join(SRC, "data", "vulgate.json"), "utf8"), before, "data/vulgate.json is up to date with the sources");
  // every variant is on its place in the page; printed titles are unchanged
  const places = {};
  D.forEach((g) => g[1].forEach((p) => { places[p[1]] = [g, p]; }));
  eq(D.map((g) => g[0]).join("|"), readData("canon-titles.json").concat(readData("civil-titles.json")).map((g) => g[0]).join("|"), "group (printed) titles unchanged by the vulgate variants");
  let nv = 0;
  for (const [code, vs] of Object.entries(vul.p)) {
    const pv = places[code][1][9];
    if (JSON.stringify(pv && pv.v) !== JSON.stringify(vs)) nv++;
  }
  eq(nv, 0, "every place in vulgate.json carries exactly its variants in the page");
  eq(D.reduce((n, g) => n + g[1].filter((p) => p[9] && p[9].v).length, 0), Object.keys(vul.p).length, "no other place has variants");
  const cnt = { "Dig.": { t: 0, n: 0, s: 0, p: 0 }, "Cod.": { t: 0, n: 0, s: 0, p: 0 }, "Nov.": { t: 0, n: 0, s: 0, p: 0 } };
  for (const [code, vs] of Object.entries(vul.p)) { const c = cnt[code.split(" ")[0]]; c.p++; vs.forEach((v) => c[v[0]]++); }
  eq(JSON.stringify(cnt), JSON.stringify({ "Dig.": { t: 5, n: 3, s: 23, p: 28 }, "Cod.": { t: 153, n: 3, s: 267, p: 359 }, "Nov.": { t: 117, n: 171, s: 0, p: 168 } }), "counts added per collection (titles, notes, shifted numbers, places)");
  eq(JSON.stringify(vul.meta.counts["Cod."]), JSON.stringify({ n: 3, s: 267, t: 153 }), "meta counts match");
  const stats = html.match(/<section id="stats"[\s\S]*?<\/section>/)[0];
  const vrow = (k) => (stats.match(new RegExp("<tr><td>" + k.replace(".", "\\.") + "</td><td class=\"n\">(\\d+)</td><td class=\"n\">(\\d+)</td><td class=\"n\">(\\d+)</td></tr>")) || []).slice(1).map(Number).join(",");
  eq(vrow("Dig."), "28,5,26", "Stats: Dig. vulgate variants");
  eq(vrow("Cod."), "359,153,270", "Stats: Cod. vulgate variants");
  eq(vrow("Nov."), "168,117,171", "Stats: Nov. vulgate variants");

  // every Donahue Novel title is found, at its Novel
  const dn = table("donahue-nov.tsv");
  eq(dn.length, 171, "Donahue Novellae table: 171 rows");
  let nTitles = 0; const missing = [];
  page.el("coll").value = "";
  for (const r of dn) {
    if (r.title_1604 === "[None]") continue;
    let nov = r.no.replace(/^\*\s*/, "").split(" ")[0];
    if (r.seq === "309" && r.l1604 === "33") nov = "33";
    let q = r.title_1604, target = "Nov. " + parseInt(nov, 10);
    if (/^Incipit/.test(q)) { target = "Nov. 8"; }
    else nTitles++;
    page.type(q);
    if (!res().includes('<span class="loc">' + target + (target === "Nov. 8" ? "" : "")) ) missing.push(nov + ": " + q.slice(0, 40));
  }
  eq(nTitles, 164, "164 Novel titles in Donahue's table (166 rows with a title less the two Incipit headings)");
  eq(missing.join(" | "), "", "every Donahue Novel title (and the Incipit heading of 8 Edictum / 8 Notitia) finds its Novel");
  // every vulgate title variant is found at its place
  const bad = [];
  for (const [code, vs] of Object.entries(vul.p)) for (const v of vs) if (v[0] === "t") { page.type(v[1]); if (!res().includes('<span class="loc">' + code)) bad.push(code + ": " + v[1].slice(0, 40)); }
  eq(bad.join(" | "), "", "every vulgate title variant (Dig., Cod., Nov.) finds its place");
  page.type("");

  // samples: Digest and Codex
  const samples = [["Unde liberi", "Dig. 38.6"], ["Pro soluto", "Dig. 41.3"], ["De privilegiis creditorum", "Dig. 42.5"], ["De aqua quotidiana", "Dig. 43.20"],
    ["De praepositis agentium in rebus", "Cod. 12.20"], ["De calculi errore", "Cod. 2.5"], ["De his qui ad ecclesias confugiunt vel ibi exclamant", "Cod. 1.12"],
    ["Nemini licere signum salvatoris christi humi", "Cod. 1.8"], ["Ut omnes iudices tam civiles quam militares post administrationem depositam", "Cod. 1.49"]];
  for (const [q, code] of samples) { page.type(q); check(res().includes('<span class="loc">' + code), "vulgate title '" + q + "' finds " + code); }
  page.type("");
  // numbering shown and searchable
  const html1 = (code) => G("placeHTML")(places[code][1]);
  const shows = (code, txt) => html1(code).includes("vulg. no. " + txt);
  check(shows("Cod. 8.11", "Cod. 8.12") && shows("Cod. 8.58", "Cod. 8.59"), "Cod. 8.11 -> vulgate 8.12 (Book 8 +1 after the inserted De novi operis nunciatione)");
  check(!html1("Cod. 8.10").includes("vulg. no.") && !html1("Cod. 8.9").includes("vulg. no."), "Cod. 8.9, 8.10 have no vulgate number");
  check(shows("Cod. 10.32", "Cod. 10.31") && shows("Cod. 10.56", "Cod. 10.55") && shows("Cod. 10.57", "Cod. 10.55") && shows("Cod. 10.58", "Cod. 10.56") && shows("Cod. 10.78", "Cod. 10.76") && !places["Cod. 10.31"], "Cod. 10.32-10.56 are one lower; 10.57 is within vulgate LV; 10.58-10.78 are two lower");
  check(shows("Cod. 12.21", "Cod. 12.22") && !html1("Cod. 12.20").includes("vulg. no. Cod."), "Cod. 12.21 -> vulgate 12.22");
  check(shows("Cod. 2.8", "Cod. 2.9") && shows("Cod. 2.58", "Cod. 2.59") && !html1("Cod. 2.7").includes("vulg. no."), "Cod. 2.8-2.58 are one higher (Venice 1574)");
  check(html1("Cod. 2.7").includes("De advocatis diversorum iudicum") && html1("Cod. 2.7").includes("between C.2.7.19 and C.2.7.20") && html1("Cod. 2.7").includes("Suggestionem viri illustris") && html1("Cod. 2.7").includes("Donahue, note 17, agrees on the place") && html1("Cod. 2.7").includes("Venice 1574, Codex (glossed), col. 281"), "Cod. 2.7: vulgate VIII begins at C.2.7.20, Venice 1574 col. 281");
  check(shows("Cod. 11.1", "Cod. 11.1") && shows("Cod. 11.2", "Cod. 11.1") && shows("Cod. 11.3", "Cod. 11.2") && shows("Cod. 11.78", "Cod. 11.77"), "Cod. 11.1 and 11.2 are both vulgate I; 11.3-11.78 are one lower (Lyon 1627)");
  check(html1("Cod. 10.57").includes("Lyon 1627") && html1("Cod. 11.3").includes("Lyon 1627") && html1("Cod. 2.8").includes("Venice 1574"), "Codex vulgate numbers name the edition actually read");
  page.type("cod 2.9"); check(res().includes('<span class="loc">Cod. 2.8'), "searching 2.9 finds the vulgate 2.9 (= Cod. 2.8)");
  page.type("");
  check(shows("Dig. 38.7", "Dig. 38.8") && shows("Dig. 41.4", "Dig. 41.5") && shows("Dig. 42.6", "Dig. 42.7") && shows("Dig. 37.8", "Dig. 37.9") && shows("Dig. 37.9", "Dig. 37.8"), "Dig. numbering: 38, 41, 42 shifted; 37.8 and 37.9 reversed");
  check(html1("Nov. 35").includes("vulg. Lyon 1604: no. 36 [Donahue: i.e. 35], Coll. 4.14, col. 241"), "Nov. 35 shows the Lyon 1604 number, collatio.title and column");
  check(html1("Nov. 33").includes("vulg. Lyon 1604: no. 33, Coll. 4.12, col. 238") && html1("Nov. 33").includes("Auth. Coll. 4.4"), "Nov. 33: Lyon 4.12 beside Kuttner's Auth. Coll. 4.4");
  check(html1("Nov. 8").includes("Incipit : Scriptum est exemplar") && html1("Nov. 8").includes("Iusiurandum quod praestatur ab his qui administrationem accipiunt"), "Nov. 8: Edictum / Notitia headings and the Iusiurandum title");
  check(html1("Nov. 32").includes("no title printed (Donahue [None])") && !/<i>\[None\]<\/i>/.test(res() + html1("Nov. 32")), "[None] is never shown as a title");
  page.type("Lyon 1604 Coll 4.14"); check(res().includes('<span class="loc">Nov. 35'), "the Lyon placement note is searchable");
  page.type("cod 8.12"); check(res().includes('<span class="loc">Cod. 8.11') && res().includes('<span class="loc">Cod. 8.12'), "searching 8.12 finds the vulgate 8.12 (= Cod. 8.11) as well as Cod. 8.12");
  page.type("");
  check(places["Cod. 8.10"][1][9].vulg === "De novi operis nunciatione" && places["Cod. 4.24"][1][9].vulg === "De pignoraticia actione", "Ochoa-Diez vulgate titles are kept");
  // sources: Kuttner tables, internal agreement and the comparison
  const ki = table("kuttner-index.tsv"), kt = table("kuttner-tabula.tsv");
  eq(ki.length, 98, "Kuttner Index titulorum: 98 rubrics (pp. 82-85)");
  eq(kt.length, 171, "Kuttner Tabula altera: 171 rows (168 Novels + 8 Edictum, Notitia, Iusiurandum; pp. 86-88)");
  eq(new Set(kt.map((r) => parseInt(r.nov, 10))).size, 168, "Tabula altera covers Nov. 1-168");
  let disagree = 0;
  for (const r of ki) { const rows = kt.filter((x) => x.coll === r.coll.replace(",", ",")); if (!rows.some((x) => x.nov === r.nov)) disagree++; }
  eq(disagree, 0, "Kuttner's Index and Tabula altera agree on the Novella of each of the 98 rubrics");
  const chk = table("nov-check.tsv");
  eq(chk.length, 171, "nov-check.tsv: every Donahue row compared");
  eq(chk.filter((r) => r.status !== "agree").map((r) => r.nov + "=" + r.status).join(" "), "8I=notation 23=asterisk 33=row; asterisk 34=asterisk 35=asterisk 57=coll 65=asterisk 69=coll 82=coll 86=coll 100=coll 106=rubric 110=rubric 114=coll", "the 14 Donahue-Kuttner disagreements");
  eq(tsv("lyon-vs-kuttner-placement.tsv").length - 1, 72, "72 Novels have a Lyon 1604 collatio.title different from Kuttner's");
  check(about_has("72 Novels") && corr.includes("Nov. 23, 33, 34, 35 and 65") && corr.includes("distinguas a tit."), "About and Corrigenda state the comparison results");
  eq(tsv("krueger-spotcheck.tsv").slice(1).filter((r) => r[0] === "8" && r[6] === "agrees").length, 29, "Krueger spot-check: 29 Book 8 headings agree");
  eq(tsv("krueger-spotcheck.tsv").slice(1).filter((r) => r[0] === "12" && r[6] === "agrees").length, 18, "Krueger spot-check: 18 Book 12 headings agree");
  eq(tsv("krueger-spotcheck.tsv").slice(1).filter((r) => r[0] === "2" && r[6] === "DISAGREES").length, 36, "Krueger spot-check: 36 Book 2 headings disagree with Donahue's note 17");
  const gaps = html.match(/<section id="about"[\s\S]*?<\/section>/)[0];
  check(gaps.includes("In Venice 1574 the vulgate splits modern 2.7") && gaps.includes("note 17") && gaps.includes("Lyon 1627 Volumen") && gaps.includes("[None]"), "Known gaps lists what the vulgate step leaves out");
  check(!/vulg\.[^<]{0,80}(?:civil|canon)-law/i.test(html), "no hyphenated civil law / canon law");
}
function about_has(t) { return html.match(/<section id="about"[\s\S]*?<\/section>/)[0].includes(t); }

// ---------------------------------------------------------------- Reno rubrics moved to the right Novel
section("reno-moves");
{
  const places = {};
  for (const g of D) for (const p of g[1]) places[p[1]] = p;
  const moved = [["48", "47", "ut praep. imp. nom.", "Ut praeponatur imperatoris nomen documentis"], ["71", "76", "haec constit. interpret.", "Haec constitutio interpretatur priorem constitutionem"],
    ["109", "114", "ut divin. iuss. subscr. hab. glor. quaest.", "Ut divinae iussiones subscriptionem habeant gloriosi quaestoris"], ["133", "128", "de collator.", "De collatoribus et aliis capitulis"]];
  for (const [from, to, abbr, rubric] of moved) {
    const a = places["Nov. " + from], b = places["Nov. " + to];
    check(b[2].includes(abbr) && b[3].some((x) => x.includes(rubric)) && b[6].some((x) => x.startsWith(rubric)), "Nov. " + to + " carries Reno's abbreviation and rubric");
    check(b[3][0].startsWith("Reno, printed as Nov. " + from + ", here at Nov. " + to + " ("), "Nov. " + to + ": Reno's own number is kept in the note");
    check(!a[2].length && !a[3].length && !a[6].length, "Nov. " + from + " no longer carries Reno's strings");
  }
  const tsvRows = fs.readFileSync(path.join(SRC, "vulgate", "reno-moves.tsv"), "utf8").trim().split("\n").slice(1).map((l) => l.split("\t"));
  eq(tsvRows.map((r) => r[0] + ">" + r[1] + ":" + r[2]).join(" "), "48>47:283 71>76:379 109>114:533 133>128:636", "reno-moves.tsv: rows and Schoell-Kroll pages");
  const corr = html.match(/<section id="corrigenda"[\s\S]*?<\/section>/)[0];
  for (const pg of ["p. 283", "p. 379", "p. 533", "p. 636"]) check(corr.includes("Schöll–Kroll, <i>Corpus iuris civilis</i> III (1895), " + pg), "Corrigenda cite Schöll–Kroll " + pg);
}

// ---------------------------------------------------------------- locus search
section("locus");
{
  page.setColl("");
  const groups = () => [...res().matchAll(/<div class="g"><h3>/g)].length;
  const allLocs = () => [...res().split('<h2 class="sec">Incipits')[0].matchAll(/<span class="loc">([^<]*?)(?: <span class="flag"|<\/span>)/g)].map((m) => m[1]);
  const of = (code) => allLocs().filter((l) => l.indexOf(code) === 0);
  const locs = () => allLocs().filter((l) => /^Nov\./.test(l)); // a title group also shows its Inst./Dig./Cod. places
  const titlesN = () => +(info().match(/^(\d+) title/) || [])[1];
  const incN = () => +(info().match(/(\d+) incipit/) || [])[1];
  const authN = () => +((res().match(/Authenticae \((\d+)\)/) || [])[1] || 0);
  // collatio: exact numbers, Roman or Arabic
  for (const q of ["coll. 9 tit. 1", "coll. ix tit. 1", "Coll. IX tit. I", "collatio 9 titulus 1", "Auth. coll. 9.1", "coll. 9,1", "coll 9.1", "coll. viiii tit. i", "coll. 9, tit. 1"]) {
    page.type(q); eq(titlesN(), 1, "'" + q + "': 1 title"); eq(locs().join("|"), "Nov. 118", "'" + q + "' = Nov. 118 (coll. 9.1) only"); eq(incN(), 0, "'" + q + "': no incipits"); eq(authN(), 0, "'" + q + "': no Authenticae");
  }
  for (const q of ["Auth. coll. 4.1", "coll. 4,1", "coll 4.1", "coll. iv tit. 1", "coll. iv tit. i", "coll. iiii tit. i", "Auth. coll. 4, 1", "Auth. coll. IV.I"]) {
    page.type(q); eq(locs().join("|"), "Nov. 22", "'" + q + "' = Nov. 22 (coll. 4.1) only, not 4.10-4.17"); eq(titlesN(), 1, "'" + q + "': one title group");
  }
  page.type("Auth. coll. 4.1"); eq(info(), "1 title; 0 incipits", "'Auth. coll. 4.1' info");
  page.type("coll. 9"); eq(titlesN(), 15, "'coll. 9': the 15 titles of collatio 9"); eq(locs()[0], "Nov. 118", "'coll. 9' starts with 9.1");
  page.type("coll. ix"); eq(titlesN(), 15, "'coll. ix' = 'coll. 9'");
  page.type("coll. 10"); eq(titlesN(), 0, "'coll. 10': no such collatio");
  page.type("coll. 9 tit. 16"); eq(titlesN(), 0, "'coll. 9 tit. 16': no such titulus");
  // every collatio.title of the data finds exactly the Novels that carry it, in all spellings
  const ROM = ["", "i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix"];
  const want = {};
  // a title group is shown whole: all the Novels of the group that carries the collatio.title
  for (const g of D) for (const p of g[1]) if (p[8] && p[8].items) for (const it of p[8].items) { const w = (want[it.coll] = want[it.coll] || new Set()); for (const q of g[1]) if (q[0] === "Nov.") w.add(q[1]); }
  const keys = Object.keys(want);
  check(keys.length >= 90, "collatio.title data: " + keys.length + " distinct loci");
  let bad = 0;
  for (const k of keys) {
    const [c, t] = k.split(".");
    for (const q of ["Auth. coll. " + c + "." + t, "coll. " + ROM[+c] + " tit. " + t, "coll. " + c + "," + t]) {
      page.type(q); if (locs().sort().join("|") !== [...want[k]].sort().join("|") || incN() !== 0 || titlesN() > 2) { bad++; console.log("  locus mismatch:", q, locs()); }
    }
  }
  eq(bad, 0, "every collatio.title searched three ways finds exactly its Novel(s)");
  // Novels
  const civNov22 = IREC.filter((r) => r.k === "v" && /^Nov\. 22(?![\d])/.test(r.loc[0])).length;
  check(civNov22 > 20, "Nov. 22 has incipits in the data (" + civNov22 + ")");
  for (const q of ["Nov. 22", "nov 22", "Nov.22", "Novella 22", "nov. 22"]) {
    page.type(q); eq(titlesN(), 1, "'" + q + "': 1 title"); eq(locs()[0], "Nov. 22", "'" + q + "' = Nov. 22"); eq(incN(), civNov22, "'" + q + "': all incipits of Nov. 22, none of 122, 220");
    check(findInc(q, "").every((h) => /^Nov\. 22(?![\d])/.test(IREC[h[1]].loc[0])), "'" + q + "': incipit loci start Nov. 22");
  }
  page.type("Nov. 22"); eq(authN(), 19, "'Nov. 22' still lists its 19 Authenticae");
  page.type("Nov. 2"); eq(locs().join("|"), "Nov. 2", "'Nov. 2' is not 22, 120-129 or 200");
  page.type("Nov. 122"); eq(locs().join("|"), "Nov. 122", "'Nov. 122' = Nov. 122 only");
  page.type("Nov. 220"); eq(info(), "0 titles; 0 incipits", "'Nov. 220': nothing");
  const n223 = IREC.filter((r) => r.k === "v" && /^Nov\. 22\.3(?![\d])/.test(r.loc[0])).length;
  check(n223 > 0, "Nov. 22.3 has incipits");
  for (const q of ["Nov. 22 c. 3", "nov 22 cap. 3", "Nov. 22.3", "nov 22 c 3"]) {
    page.type(q); eq(titlesN(), 1, "'" + q + "': title Nov. 22"); eq(locs()[0], "Nov. 22", "'" + q + "' goes to Nov. 22"); eq(incN(), n223, "'" + q + "': the incipits of Nov. 22.3 only");
  }
  page.type("Nov. 22 praef."); eq(incN(), IREC.filter((r) => r.k === "v" && r.loc[0] === "Nov. 22 praef.").length, "'Nov. 22 praef.' = its preface incipit");
  page.type("Nov. 22.2 pr."); check(findInc("Nov. 22.2 pr.", "").every((h) => IREC[h[1]].loc[0] === "Nov. 22.2 pr."), "'Nov. 22.2 pr.' finds that locus exactly");
  page.type("Nov. 120.6.3"); eq(titlesN(), 1, "Nov. 120.6.3: title Nov. 120"); eq(locs()[0], "Nov. 120", "Nov. 120.6.3 goes to Nov. 120");
  // other collections keep working
  page.type("Dig. 48.4"); eq(of("Dig.").join("|"), "Dig. 48.4", "'Dig. 48.4' = that title"); check(findInc("Dig. 48.4", "").length > 6 && findInc("Dig. 48.4", "").every((h) => /^Dig\. 48\.4(?![\d])/.test(IREC[h[1]].loc[0])), "'Dig. 48.4': its incipits only");
  page.type("Dig. 48.4.1"); eq(of("Dig.").join("|"), "Dig. 48.4", "'Dig. 48.4.1' goes to Dig. 48.4"); check(findInc("Dig. 48.4.1", "").every((h) => /^Dig\. 48\.4\.1(?![\d])|^Dig\. 48\.4 /.test(IREC[h[1]].loc[0])), "'Dig. 48.4.1': incipits of 48.4.1");
  page.type("Dig. 4.7"); eq(of("Dig.").join("|"), "Dig. 4.7", "'Dig. 4.7' is not 4.70 or 14.7");
  page.type("Dig. 48"); eq(titlesN(), Object.keys(places0("Dig.")).filter((k) => /^Dig\. 48\./.test(k)).length, "'Dig. 48': every title of book 48");
  page.type("Cod. 1.2"); eq(of("Cod.").join("|"), "Cod. 1.2", "'Cod. 1.2' = that title (not 1.20-1.29 nor 11.2)");
  page.type("Cod. 8.12"); check(of("Cod.").includes("Cod. 8.12") && of("Cod.").includes("Cod. 8.11"), "'Cod. 8.12' also finds the title whose vulgate number it is (Cod. 8.11)");
  page.type("Inst. 1.1"); eq(of("Inst.").join("|"), "Inst. 1.1", "'Inst. 1.1' = that title only");
  page.type("Edicta 2"); eq(of("Edicta").join("|"), "Edicta 2", "'Edicta 2' = that edictum (not 12)");
  page.type("App. 1"); eq(of("App.").join("|"), "App. 1", "'App. 1' = that appendix");
  page.setColl("canon"); page.type("Nov. 22"); eq(info(), "0 titles; 0 incipits", "collection filter 'canon': no Nov. 22");
  page.setColl("civil"); page.type("Nov. 22"); eq(titlesN(), 1, "collection filter 'civil' keeps Nov. 22");
  page.setColl("Nov."); page.type("coll. 9 tit. 1"); eq(locs().join("|"), "Nov. 118", "collection filter Nov. keeps the collatio search");
  page.setColl("");
  // other kinds of query are untouched
  page.type("X 5.17"); check(titlesN() >= 0, "canon locus query still runs");
  page.type("de nuptiis"); check(titlesN() > 0, "text query (de nuptiis) still finds titles");
  page.type("coll. 4 tit"); check(titlesN() >= 0, "unparsable collatio query falls back to text without error");
  // Authenticae locus search unchanged
  for (const [q, n] of [["Auth. ad C. 1, 2, 14", 12], ["auth 1.2.14", 12], ["C. 1.2.14", 12], ["Nov. 7 c. 1", 1], ["nov 120.6.3", 1], ["Auth. coll. 4.1", 0], ["coll. ix tit. 1", 0]]) {
    eq(G("findAuth")(q, "").length, n, "Authenticae for '" + q + "'");
  }
  function places0(code) { const o = {}; for (const g of D) for (const p of g[1]) if (p[0] === code) o[p[1]] = p; return o; }
}

// ---------------------------------------------------------------- spelling normalization
section("spelling");
{
  page.setColl("");
  const incN = () => +(info().match(/(\d+) incipit/) || [])[1];
  const titlesN = () => +(info().match(/^(\d+) title/) || [])[1];
  const groups = [["michi", "mihi"], ["nichil", "nihil"], ["praeceptum", "preceptum"], ["coelum", "caelum", "celum"], ["aequitas", "equitas"], ["Praecepta", "preceptis"].slice(0, 1).concat(["precepta"]), ["Michi", "MIHI"]];
  for (const g of groups) {
    eq(new Set(g.map(fold)).size, 1, "fold: " + g.join(" = "));
    page.type(g[0]); const base = info();
    for (const w of g.slice(1)) { page.type(w); eq(info(), base, "'" + w + "' finds what '" + g[0] + "' finds"); }
    check(incN() + titlesN() > 0, "'" + g[0] + "' finds something (" + base + ")");
  }
  eq(fold("Christus"), fold("cristus"), "h is ignored: Christus = cristus");
  eq(fold("charta"), fold("carta"), "h is ignored: charta = carta");
  eq(fold("hic"), fold("ic"), "initial h is ignored");
  check(fold("monacus") !== fold("monachus"), "documented limit: intervocalic ch counts as h, so monacus and monachus differ");
  check(fold("praecepta") === fold("precepta") && fold("pœna") === fold("pena") && fold("poena") === fold("pena"), "ae, oe and e are the same letter");
  eq(fold("Æ"), fold("e"), "Æ = e"); eq(fold("œ"), fold("oe"), "œ = oe"); eq(fold("coelum"), "celum", "coelum folds to celum");
  // i/j and u/v were already folded and still are
  eq(fold("iustitia"), fold("justitia"), "i = j"); eq(fold("vivere"), fold("uiuere"), "u = v"); eq(fold("Iulius"), fold("julius"), "I = J");
  page.type("iustitia"); const nj = info(); page.type("justitia"); eq(info(), nj, "i/j in a query");
  page.type("vel"); const nv = info(); page.type("uel"); eq(info(), nv, "u/v in a query");
  // incipits are found whichever spelling is typed
  const mihi = findInc("mihi", ""), michi = findInc("michi", "");
  check(mihi.length > 100 && michi.length === mihi.length, "'michi' and 'mihi' find the same " + mihi.length + " incipits");
  eq(findInc("praeceptum", "").length, findInc("preceptum", "").length, "'praeceptum' and 'preceptum' find the same incipits");
  eq(findInc("coelum", "").length, findInc("caelum", "").length, "'coelum' and 'caelum' find the same incipits");
  eq(findInc("celum", "").length, findInc("caelum", "").length, "'celum' and 'caelum' find the same incipits");
  check(findInc("caelum", "").length >= 2, "'caelum' finds incipits");
  check(findInc("nihil", "").length === findInc("nichil", "").length && findInc("nihil", "").length > 100, "'nihil' and 'nichil' find the same incipits");
  // the page has no highlighting of matched text, so none can be lost
  check(!/<mark|class="hl"/.test(html), "the page does not highlight matches (nothing to preserve)");
}

// vulgate incipits (Nicolini 1970, Ochoa 1965): data/vulgate-incipits.json, built from vulgate-incipits/vulgate-incipits.tsv
{
  section("vulgate incipits");
  { const src = html.match(/<li id="src-krueger-auth">[\s\S]*?<\/li>/); check(!!src && src[0].includes("Krueger’s Addenda (CIC II, 1914, pp. 514–516) were read; none alters a title, inscription, incipit or lex number."), "Sources: the Krueger item states that the Addenda were read"); }
  const VI = G("VI");
  const civLoci = new Set(CIV.map((e) => e[2]));
  const keys = Object.keys(VI);
  check(keys.length > 1400, "vulgate incipits attached to " + keys.length + " loci");
  check(keys.every((k) => civLoci.has(k)), "every vulgate-incipit locus is a Grenoble incipit locus");
  const recs = keys.flatMap((k) => VI[k]);
  check(recs.every((x) => (x[0] === "i" || x[0] === "d") && x[1] && /^(Nicolini|Ochoa) p\. \d+$/.test(x[2])), "each reading has kind, text and a cite 'Nicolini p. N' / 'Ochoa p. N'");
  check(recs.every((x) => x[3].startsWith(x[2] + ";") && /(two readings of the page image agree|rests on the sample check|checked by eye on the page image)$/.test(x[3])), "each tooltip gives the source, page and verification status");
  check(recs.every((x) => !/[0-9|*^]/.test(x[1])), "no digits or OCR marks in a reading");
  check(!keys.some((k) => /^Nov\./.test(k) && VI[k].some((x) => x[2].startsWith("Nicolini"))), "Nicolini gives no Novels");
  // tsv rows are the source; every shown row comes from it
  const tsv = fs.readFileSync(path.join(SRC, "vulgate-incipits", "vulgate-incipits.tsv"), "utf8").split("\n").filter((l) => l && !l.startsWith("#")).slice(1);
  check(tsv.length >= recs.length, "the source table holds every shown reading (" + tsv.length + " rows, " + recs.length + " shown)");
  const left = fs.readFileSync(path.join(SRC, "vulgate-incipits", "left-out.tsv"), "utf8").split("\n").filter((l) => l && !l.startsWith("#")).slice(1).map((l) => l.split("\t"));
  const rows = tsv.map((l) => l.split("\t"));
  const shown = new Set(recs.map((x) => fold(x[1])));
  check(!fs.existsSync(path.join(SRC, "vulgate-incipits", "pending.tsv")), "no pending readings remain: every doubtful reading was checked on the page image");
  check(left.length > 0 && left.every((r) => r[9] === "left out" && r[10] && r[10].length > 10), "each left-out reading is marked 'left out' and gives its reason");
  check(rows.every((r) => ["eye-checked", "re-read", "sample-checked"].includes(r[9])), "each source row has status eye-checked, re-read or sample-checked");
  check(rows.filter((r) => r[9] === "eye-checked").length > 300, "the eye-checked readings are in the source table");
  // Ochoa-Nicolini conflicts: both books' readings appear, each attributed to its book and page
  const viAt = (loc) => VI[loc] || [];
  check(viAt("Inst. 2.1.14").some((x) => x[1] === "Apum quoque" && x[2] === "Ochoa p. 35") && viAt("Inst. 2.1.14").some((x) => x[1] === "Apium quoque fera" && x[2] === "Nicolini p. 20"), "Inst. 2.1.14: Ochoa p. 35 and Nicolini p. 20 both shown");
  check(viAt("Inst. 4.13.6").some((x) => x[1] === "Alioqui" && x[2] === "Ochoa p. 34" && x[3].includes("Nicolini p. 139")), "Inst. 4.13.6: Ochoa's reading names what Nicolini p. 139 prints");
  check(viAt("Cod. 1.3.54.5").some((x) => x[1] === "Ut non liceat" && x[2] === "Ochoa p. 170" && x[3].includes("Nicolini p. 151")), "Cod. 1.3.54.5: Ochoa's reading names what Nicolini p. 151 prints");
  check(viAt("Inst. 2.5.4").some((x) => x[1] === "Sed si pecorum" && x[2] === "Ochoa p. 132") && !viAt("Inst. 2.5.5").some((x) => x[1] === "Sed si pecorum"), "Ochoa's 'Sed si pecorum' sits at Inst. 2.5.4, as printed");
  check(!viAt("Inst. 4.18.10").some((x) => x[1] === "Est inter publica"), "Inst. 4.18.10: the critical reading is not shown as the vulgate");
  // examples checked on the page images (stage 1 sample)
  const hitAt = (q, loc) => findInc(q, "").find((h) => h[2][0] === loc);
  const ex = [["Sed causa cognita", "Dig. 48.18.1.25", "Causaque cognita habenda"], ["Contumacia omnis militis", "Dig. 49.16.6.2", "Contumacia omnis adversus ducem"], ["Igitur hac in perpetuum", "Cod. 4.26.13.1", "Igitur in perpetuum"], ["Et praedicta quidem", "Inst. 2.10.2", "Sed praedicta quidem"], ["Haec nos", "Nov. 43.1.3", "Haec omnia prohibentes"], ["Mulcta", "Cod. 1.54.1", "Multa damnum"]];
  for (const [v, loc, g] of ex) {
    const h = hitAt(v, loc);
    check(!!h, "vulgate '" + v + "' finds " + loc);
    if (h) { const s = incHTML(h); check(s.includes("vulg. <i>" + v) && s.includes(g) && /class="var vg" title="(Nicolini|Ochoa) p\. \d+;/.test(s), loc + ": Grenoble incipit shown with the vulgate reading and its tooltip"); }
  }
  check(!!hitAt("mulcta", "Cod. 1.54.1") && !!hitAt("multa damnum", "Cod. 1.54.1"), "Grenoble and vulgate wording find the same incipit");
  // Stats table of vulgate incipits = the data
  const vt = statsHtml.match(/<h3>Vulgate incipits \(Nicolini 1970, Ochoa 1965\)<\/h3>\n<table>([\s\S]*?)<\/table>/);
  check(!!vt, "Stats: vulgate incipits table");
  if (vt) {
    const cntv = (c, src, k) => keys.filter((l) => l.startsWith(c + " ") && VI[l].some((x) => x[0] === k && (!src || x[2].startsWith(src)))).length;
    for (const m of vt[1].matchAll(/<tr><td>([^<]+)<\/td><td class="n">(\d+)<\/td><td class="n">(\d+)<\/td><td class="n">(\d+)<\/td><td class="n">(\d+)<\/td><\/tr>/g)) {
      eq([+m[2], +m[3], +m[4], +m[5]].join(","), [cntv(m[1], "Nicolini", "i"), cntv(m[1], "Ochoa", "i"), cntv(m[1], "", "i"), cntv(m[1], "", "d")].join(","), "Stats: vulgate incipit loci in " + m[1]);
    }
    const shownN = recs.length, eyeN = recs.filter((x) => x[3].endsWith("checked by eye on the page image")).length;
    check(statsHtml.includes("Of the " + shownN.toLocaleString("en-US") + " readings shown, " + eyeN + " were checked by eye"), "Stats: readings shown and checked by eye");
    check(statsHtml.includes(left.length + " readings checked on the page images are left out") && html.includes(left.length + " of them are left out") && html.includes("Still not shown:"), "Stats and About: left-out readings and what is still unread");
  }
  const dLoc = keys.find((k) => VI[k].some((x) => x[0] === "d"));
  check(!!dLoc, "vulgate divisions inside a lex are present");
  if (dLoc) { const h = findInc(dLoc, "").find((x) => x[2][0] === dLoc); check(!!h && incHTML(h).includes("vulg. division: <i>"), dLoc + ": the vulgate division is shown as a note"); }
}


// version and build date on the front page
{
  const ver = fs.readFileSync(path.join(SRC, "VERSION"), "utf8").trim();
  check(/^\d+\.\d+\.\d+(-[a-z]+)?$/.test(ver), "VERSION file holds a version (" + ver + ")");
  eq(ver, "0.4.0-beta", "VERSION is 0.4.0-beta");
  check(html.includes('<span id="ver">' + ver + "</span>"), "front page shows the version from the VERSION file");
  const dm = html.match(/<time id="built" datetime="(\d{4}-\d{2}-\d{2})" data-built="\1">(\d{4}-\d{2}-\d{2})<\/time>/);
  check(!!dm, "front page shows the build date in ISO form YYYY-MM-DD");
  if (dm) {
    eq(dm[2], dm[1], "the shown date is the build date");
    const d = new Date(dm[1] + "T00:00:00Z");
    check(!isNaN(d) && d.toISOString().slice(0, 10) === dm[1], "the build date is a real calendar date");
    check(d.getTime() <= Date.now() + 86400000, "the build date is not in the future");
  }
  check(/Version <span id="ver">[^<]+<\/span> · Last updated <time/.test(html), "front page reads 'Version … · Last updated …'");
}


// ---------------------------------------------------------------- tab accuracy (About, Sources, Stats, README)
{
  section("tab accuracy");
  const vul = readData("vulgate.json");
  const about = html.match(/<section id="about"[\s\S]*?<\/section>/)[0];
  const sources = html.match(/<section id="sources"[\s\S]*?<\/section>/)[0];
  const readme = fs.readFileSync(path.join(SRC, "README.md"), "utf8");
  const allPlaces = D.flatMap((g) => g[1]);
  const byColl = (c) => allPlaces.filter((p) => p[0] === c);
  // Reno abbreviations per collection = About
  const reno = ["Inst.", "Dig.", "Cod.", "Nov."].map((c) => byColl(c).filter((p) => p[2] && p[2].length).length + " of " + byColl(c).length + " " + c).join(", ");
  check(about.includes("Reno’s abbreviations exist only for " + reno.replace(/, (\d+ of \d+ Nov\.)$/, " and $1") + " titles."), "About: Reno abbreviation coverage = the title data (" + reno + ")");
  // collections named in "every place it occurs"
  const colls = [...new Set(allPlaces.map((p) => p[0]))];
  const list = (about.match(/with every place it occurs: (.*?)\. Titles/) || [])[1] || "";
  check(colls.every((c) => (list + ".").split(",").map((s) => s.trim()).includes(c)), "About: every collection of the title index is named (" + colls.join(", ") + ")");
  // vulgate Digest titles: About names each one shown
  const digT = Object.entries(vul.p).filter(([k, vs]) => k.startsWith("Dig.") && vs.some((v) => v[0] === "t")).map(([k]) => k);
  eq(digT.length, 5, "five vulgate Digest titles");
  check(digT.every((k) => about.includes(k.replace("Dig. ", "D.")) || (k === "Dig. 43.20" && about.includes("<i>De aqua quotidiana</i>")) || about.includes(k)), "About: names every vulgate Digest title shown (" + digT.join(", ") + ")");
  // Ochoa-Diez vulgate titles shown in the title line, with their citation
  const och = allPlaces.filter((p) => p[9] && p[9].vulg);
  eq(och.length, 15, "15 Ochoa–Diez vulgate titles");
  check(statsHtml.includes("the Ochoa–Diez 1965 vulgate titles (" + och.length + ") are separate"), "Stats: Ochoa–Diez vulgate titles");
  check(about.includes("The vulgate titles of Ochoa–Diez 1965 are shown in the same way") && och.every((p) => /^Ochoa–Diez 1965, pp?\. /.test(p[9].cite)), "About: Ochoa–Diez vulgate titles and their citation");
  // Authenticae: titles whose lex headings print a vulgate number
  const kv = fs.readFileSync(path.join(SRC, "authenticae", "krueger-vulgate-numbers.tsv"), "utf8").split("\n").filter((l) => l && !l.startsWith("#")).slice(1).map((l) => l.split("\t"));
  const ktitles = [...new Set(kv.map((r) => "C. " + r[0] + ", " + r[1]))];
  const sentence = (about.match(/the titles in which a lex heading prints such a number are (.*?)\d+ Authenticae/) || [])[1] || "";
  eq(ktitles.length, 7, "seven titles print a vulgate number on a lex heading");
  check(ktitles.every((t) => (sentence.replace(/,? and /, "; ").replace(/\.\s*$/, "") + ";").includes(t.slice(3) + ";")) && (sentence.match(/\d+, \d+/g) || []).length === ktitles.length, "About: the titles with parenthetical vulgate lex numbers = krueger-vulgate-numbers.tsv (" + ktitles.join("; ") + ")");
  eq(G("AU").length, 223, "223 Authenticae");
  check(statsHtml.includes("the 223 inserted Authenticae") && sources.includes("the 223 inserted Authenticae"), "Stats and Sources: 223 Authenticae");
  // vulgate incipits not shown because the locus is not in the incipit index
  const civLoci2 = new Set(CIV.map((r) => r[2]));
  const viRows = fs.readFileSync(path.join(SRC, "vulgate-incipits", "vulgate-incipits.tsv"), "utf8").split("\n").filter((l) => l && !l.startsWith("#")).slice(1).map((l) => l.split("\t"));
  const skip = viRows.filter((r) => !civLoci2.has(r[1]) && !civLoci2.has(r[1] + " pr."));
  const nSkip = (f, k) => skip.filter((r) => r[0] === f && r[2] === k).length;
  const skText = skip.length + " readings in the source table whose locus is not a Grenoble incipit locus, counted by the build: " + nSkip("Ochoa", "d") + " Ochoa “in c.” divisions whose locus carries that mark, " + nSkip("Nicolini", "d") + " Nicolini divisions whose locus was garbled by the OCR, and " + nSkip("Nicolini", "i") + " Nicolini incipits";
  check(about.includes(skText), "About: vulgate-incipit readings not shown, by kind (" + skText + ")");
  check(skip.filter((r) => r[0] === "Ochoa" && r[2] === "d").every((r) => /in_c/.test(r[1])), "every skipped Ochoa division carries the 'in c.' mark in its locus");
  // outdated wording must not return
  check(!/still to come, for vulgate incipit variants/.test(sources), "Sources: Nicolini is no longer 'still to come'");
  check(sources.includes("Pars III is the source of the vulgate incipits"), "Sources: Nicolini item points to the vulgate incipits");
  check(!/Status: `verified`/.test(readme) && readme.includes("`eye-checked`"), "README: one status list, with eye-checked");
  check(!/v0\.\d/.test(about + sources + statsHtml), "no release-number wording in the tabs");
  // search examples given in About
  const hits = (q) => { page.type(q); return { info: info(), text: strip(res()) }; };
  for (const q of ["maiest", "praescr", "electione", "reg. iur", "nupt"]) check(!/^0 titles/.test(hits(q).info), "About example '" + q + "' finds titles");
  const same = (a, b) => hits(a).text === hits(b).text;
  check(same("michi", "mihi") && same("nichil", "nihil") && same("praeceptum", "preceptum") && same("coelum", "caelum") && same("caelum", "celum"), "About: michi = mihi, nichil = nihil, praeceptum = preceptum, coelum = caelum = celum");
  check(hits("monacus").info.startsWith("0 titles; 0 incipits") && !hits("monachus").info.endsWith("; 0 incipits") && same("cristus", "christus"), "About: monacus does not find monachus; cristus finds christus");
  check(same("hic", "ic"), "About: hic and ic are not told apart");
  for (const q of ["dig 48.4", "Cod. 1.2", "Nov. 22"]) check(hits(q).info.startsWith("1 title"), "About locus example '" + q + "' finds one title");
  check(hits("Nov. 22 c. 3").info === "1 title; 1 incipit", "About: 'Nov. 22 c. 3' finds one chapter");
  const n22 = hits("Nov. 22").text;
  check(!/Nov\. (122|220)\b/.test(n22), "About: 'Nov. 22' does not find Nov. 122 or 220");
  for (const q of ["coll. 9 tit. 1", "coll. ix tit. 1", "Auth. coll. 4.1", "coll. 4,1", "coll. 4.1"]) check(hits(q).info.startsWith("1 title"), "About collatio example '" + q + "' finds one title");
  check(hits("coll. 4").info.startsWith("7 titles"), "About: 'coll. 4' finds the whole collatio (7 titles)");
  check(hits("Cod. 8.12").text.includes("Cod. 8.11"), "About: a vulgate number (Cod. 8.12) finds the title that carries it (Cod. 8.11)");
  for (const q of ["Auth. ad C. 1, 2, 14", "auth 1.2.14", "C. 1.2.14", "Nov. 7 c. 1"]) check(/Authenticae \(\d+\)/.test(hits(q).text), "About Authenticae example '" + q + "' finds Authenticae");
  for (const q of ["Ab imperatoribus", "A collatione", "Firmiter", "Paulus libro 12 ad edictum"]) check(!hits(q).info.endsWith("; 0 incipits"), "About incipit example '" + q + "' finds incipits");
  check(hits("peratoribus").info.endsWith("; 0 incipits"), "About: incipit words are matched at their beginning");
  const r48 = hits("Reno Nov. 48").text, l48 = hits("Nov. 48").text;
  check(r48.includes("printed as Nov. 48, here at Nov. 47") && hits("Nov. 48").info.startsWith("1 title") && l48.includes("De iureiurando morientis"), "About: 'Reno Nov. 48' finds the moved rubric at Nov. 47; 'Nov. 48' finds Nov. 48");
}

// ---------------------------------------------------------------- Gazlimed longer canon law incipits
{
  section("gazlimed incipits");
  const GX = G("GX");
  const gk = Object.keys(GX);
  eq(gk.length, 4745, "4,745 canon law entries extended from Gazlimed");
  check(gk.every((k) => /^\d+$/.test(k) && +k < INC.length), "GX keys are entry indices of the canon incipits");
  const collOf = (l) => { for (const p of ["Extrav. Io. XXII", "Extrav. comm.", "Clem.", "VI", "X"]) if (l.startsWith(p + " ")) return p; return "Decretum"; };
  const per = {};
  gk.forEach((k) => { const c = collOf(INC[+k][4][0]); per[c] = (per[c] || 0) + 1; });
  eq(["Decretum", "X", "VI", "Clem.", "Extrav. Io. XXII", "Extrav. comm."].map((c) => c + " " + per[c]).join(", "), "Decretum 2893, X 1347, VI 359, Clem. 87, Extrav. Io. XXII 17, Extrav. comm. 42", "extensions per collection");
  check(gk.every((k) => ["friedberg-ok", "ocr-found"].includes(GX[k][1])), "every extension has a verification status");
  check(gk.filter((k) => ["Decretum", "X"].includes(collOf(INC[+k][4][0]))).every((k) => GX[k][1] === "friedberg-ok"), "every Decretum and X extension agrees with Friedberg");
  const nw = (s) => s.split(/\s+/).filter((w) => /\w/.test(w)).length;
  check(gk.every((k) => nw(GX[k][0].replace(" etc. ", " ")) <= 6), "no displayed Gazlimed form is longer than six words");
  check(gk.every((k) => !/[()]|\.\.\./.test(GX[k][0])), "no displayed form keeps '(etc.)' or '(...)'");
  const cur = (i) => { const l = INC[i][4].find((x) => RX[x]); return l ? RX[l] : INC[i][0]; };
  const flat = (s) => fold(s).replace(/ /g, "");
  const agree = (k) => { const i = +k, g = flat(GX[k][0]); return [INC[i][0]].concat(cur(i).split("/")).some((a) => { const f = flat(a); let n = 0; while (n < f.length && n < g.length && f[n] === g[n]) n++; return n >= Math.min(f.length, g.length) - 1 || f.length <= 3; }); };
  // the agreement itself is decided when the decisions table is made (spelling, abbreviations and Ochoa's split words allowed); here the record is checked
  const dec = fs.readFileSync(path.join(SRC, "gazlimed-incipits", "gazlimed-decisions.tsv"), "utf8").split("\n").filter((l) => l && !l.startsWith("#")).slice(1).map((l) => l.split("\t"));
  eq(dec.length, gk.length, "gazlimed-decisions.tsv lists every extension");
  check(dec.every((r) => GX[r[0]] && GX[r[0]][0] === r[10] && INC[+r[0]][0] === r[2]), "each decision row matches the data (entry, Ochoa form, form shown)");

  // Father's example
  page.type("Quod omnes tangit");
  const qo = findInc("Quod omnes tangit", "");
  check(qo.some((h) => h[2].includes("VI 5.13.29")), "'Quod omnes tangit' finds VI 5.13.29");
  const qh = qo.find((h) => h[2].includes("VI 5.13.29"));
  check(!!qh && incHTML(qh).includes('<i class="ab">Quod omnes tangit debet</i>'), "VI 5.13.29 displays 'Quod omnes tangit debet'");
  check(findInc("Quod omnes", "VI").some((h) => h[2].includes("VI 5.13.29")), "Ochoa's 'Quod omnes' still finds VI 5.13.29");

  // Ochoa's and Reno's forms stay searchable
  let no = 0, fo = 0, nr = 0, fr = 0;
  gk.forEach((k) => {
    const i = +k, l = INC[i][4][0];
    no++;
    if (findInc(INC[i][0], "").some((h) => IREC[h[1]].k === "c" && IREC[h[1]].i === i)) fo++;
    const rl = INC[i][4].find((x) => RX[x]);
    if (rl) { nr++; if (findInc(RX[rl].split("/")[0], "").some((h) => IREC[h[1]].k === "c" && IREC[h[1]].i === i)) fr++; }
  });
  eq(fo, no, "Ochoa's form still finds its entry, all " + no + " extended entries");
  eq(fr, nr, "Reno's form still finds its entry, all " + nr + " extended X entries that have one");

  // several Ochoa entries at one locus: the extension stays on the entry it begins as
  const at = (l, o) => INC.findIndex((e) => e[4][0] === l && e[0] === o);
  const a1 = at("C.14 q.4 c.12", "Ab illo exige"), a2 = INC.findIndex((e, i) => e[4][0] === "C.14 q.4 c.12" && e[0] === "Ab illo usuram");
  check(a1 >= 0 && a2 >= 0 && !GX[a1] && !GX[a2], "C.14 q.4 c.12: no entry is extended (Gazlimed 'Ab illo usuram exige' differs from Friedberg 'Ab illo exige usuram')");
  let multi = 0, wrong = 0;
  const byLoc = {};
  INC.forEach((e, i) => { (byLoc[e[4][0]] = byLoc[e[4][0]] || []).push(i); });
  Object.values(byLoc).filter((xs) => xs.length > 1).forEach((xs) => xs.forEach((i) => {
    if (!GX[i]) return;
    multi++;
    const g = flat(GX[i][0]), mine = flat(INC[i][0]);
    const xs2 = byLoc[INC[i][4][0]];
    if (!g.startsWith(mine) && xs2.some((j) => j !== i && g.startsWith(flat(INC[j][0])))) wrong++;
  }));
  eq(wrong, 0, "at loci with several Ochoa entries, each extension begins as its own entry's Ochoa form (" + multi + " extensions)");

  // stricter checks
  const bad = ["De Syacusanae", "In tantam clamor", "Cum speciali si prohibitione", "Clerici Clerici qui comam", "Allercationis", "Cum qui super dignitate", "Sibi contra quo super dignitatibus", "Excommucationis"];
  check(bad.every((b) => gk.every((k) => !GX[k][0].includes(b))), "reported erroneous Gazlimed forms are not displayed");
  check(!GX[at("VI 1.15.5", "Collatio")] && !GX[at("VI 1.8.4", "Ecclesiae")], "openings that differ from Ochoa (Collatio, Ecclesiae) are not extended");
  check(gk.every((k) => { const w = GX[k][0].replace(" etc. ", " ").split(" ").map(fold); return w.every((x, j) => j === 0 || x !== w[j - 1]); }), "no displayed Gazlimed form has a doubled word");
  check(dec.every((r) => r[11] !== "etc-joined" || r[10].includes(" etc. ")), "the etc. marker is displayed for every joined form");
  for (const q of ["Ad haec sumus etc. Significatum", "Ad haec sumus Significatum", "Ad haec sumus"]) {
    const h = findInc(q, "X").find((x) => x[2].includes("X 1.3.10"));
    check(!!h && incHTML(h).includes('<i class="ab">Ad haec sumus etc. Significatum</i>'), "X 1.3.10 shows the etc. marker and is found by '" + q + "'");
  }
  {
    const h = findInc("Rem non novam aggredimur", "Extrav. comm.").find((x) => x[2].includes("Extrav. comm. 2.3.1"));
    check(!!h && incHTML(h).includes('<i class="ab">' + "Rem non novam aggredimur" + '</i>'), "Extrav. comm.: Gazlimed's running chapter maps to " + "Extrav. comm. 2.3.1");
  }

  check(dec.some((r) => r[1] === "C.1 q.4 c.10" && r[10] === "Non imputantur filiis peccata" && r[13] === "friedberg-ok"), "C.1 q.4 c.10: imputantur agrees with Friedberg inputantur");
  check(dec.some((r) => r[1] === "C.23 q.5 c.26" && r[10] === "Administratores plane" && r[13] === "friedberg-ok"), "C.23 q.5 c.26: Administratores agrees with Friedberg Amministratores");
  {
    const lo = fs.readFileSync(path.join(SRC, "gazlimed-incipits", "left-out.tsv"), "utf8").split("\n").map((l) => l.split("\t"));
    const fr = lo.filter((r) => r[8] && r[8].startsWith("not confirmed exactly in Friedberg after orthographic folding"));
    check(fr.length === 345 && fr.every((r) => r[8].includes(" / ")), "each Decretum or X row still rejected by the exact Friedberg check names its difference");
  }

  // left-out entries keep the form shown before
  const left = fs.readFileSync(path.join(SRC, "gazlimed-incipits", "left-out.tsv"), "utf8").split("\n").filter((l) => l && !l.startsWith("#")).slice(1).map((l) => l.split("\t"));
  const kept = left.filter((r) => r[0] !== "");
  eq(kept.length + gk.length, INC.length, "every canon law entry is either extended or listed in left-out.tsv");
  check(kept.every((r) => !GX[r[0]]), "no left-out entry is extended");
  const shownAt = (q, l) => { const h = findInc(q, "").find((x) => x[2].includes(l)); return h ? incHTML(h) : ""; };
  check(shownAt("Duobus collata", "X 5.39.36").includes('<i class="ab">Duobus collata</i>'), "a Reno conflict keeps Ochoa's form");

  // tabs and README name the counts
  const stats = html.match(/<section id="stats"[\s\S]*?<\/section>/)[0];
  const about = html.match(/<section id="about"[\s\S]*?<\/section>/)[0];
  check(stats.includes("4,745 canon law incipit entries display a longer form from the Gazlimed Repertorium: Decretum 2,893 of 5,259, X 1,347 of 1,979, VI 359 of 448, Clem. 87 of 106, Extrav. Io. XXII 17 of 20, Extrav. comm. 42 of 74"), "Stats: Gazlimed extensions per collection");
  check(about.includes("4,745 of the 7,886 canon law entries"), "About: Gazlimed extensions");
  check(stats.includes("The other 3,141 entries keep the form shown before"), "Stats: entries kept");
  check(!/civil-law|canon-law/.test(about + stats + html.match(/<section id="sources"[\s\S]*?<\/section>/)[0]), "no hyphenated 'civil law' or 'canon law'");
}

{
  section("SCTA links");
  const SC = G("SC"), scTarget = G("scTarget");
  const base = "https://reader.lombardpress.org/text/";
  const samples = {"C.1 q.4 c.10": {"url": "https://reader.lombardpress.org/text/gratiandecretum/gd-p2c1q4#gd-p2c1q4-Dd1e246", "incipit": "Non imputantur", "i": 3881}, "X 1.3.10": {"url": "https://reader.lombardpress.org/text/liberextra/cice-l1t3#cice-l1t3-Dd1e244", "incipit": "Ad haec", "i": 182}, "VI 3.11.1": {"url": "https://reader.lombardpress.org/text/wef6td/wef6td-d1e1016#wef6td-d1e1016-Dd1e109", "incipit": "Si pater", "i": 6653}, "VI 5.13.29": {"url": "https://reader.lombardpress.org/text/wef6td/wef6td-d1e1612#wef6td-d1e1612-d1e309", "incipit": "Quod omnes", "i": 5806}, "Clem. 1.11.1": {"url": "https://reader.lombardpress.org/text/kdhaWs/kdhaWs-d1e185#kdhaWs-d1e185-d1e111", "incipit": "Ab ecclesia", "i": 27}, "D.94 c.1": {"url": "https://reader.lombardpress.org/text/gratiandecretum/gd-p1d94#gd-p1d94-Dd1e115", "incipit": "- Valde necessarium", "i": 0}, "Clem. 1.1.1": {"url": "https://reader.lombardpress.org/text/kdhaWs/kdhaWs-d1e65#kdhaWs-d1e65-Dd1e108", "incipit": "Fidei catholicae", "i": 2361}};
  for (const l of Object.keys(samples)) {
    const a = samples[l], t = scTarget(l, a.i);
    check(!!t && t.direct && t.url === a.url, "SCTA chapter link for " + l);
    const hits = findInc(a.incipit, "").filter((h) => IREC[h[1]].k === "c" && IREC[h[1]].i === a.i);
    const h = hits.length ? incHTML(hits[0]) : "";
    check(h.includes('href="' + a.url + '"'), "rendered SCTA chapter link for " + l);
    if (MG[l]) check(h.includes(G("MGHBASE")), "existing MGH link retained for " + l);
    if (IT[l]) check(h.includes(G("ITBASE")), "existing IntraText link retained for " + l);
  }
  const coll = (l) => { for (const p of ["Extrav. Io. XXII", "Extrav. comm.", "Clem.", "VI", "X"]) if (l.startsWith(p + " ")) return p; return "Decretum"; };
  const counts = {};
  INC.forEach((e, i) => e[4].forEach((l) => {
    const c = coll(l), t = scTarget(l, i);
    if (c.startsWith("Extrav.")) { if (t) counts.extravBad = (counts.extravBad || 0) + 1; return; }
    counts[c] = counts[c] || {chapter: 0, fallback: 0, omitted: 0};
    counts[c][t ? (t.direct ? "chapter" : "fallback") : "omitted"]++;
  }));
  const expected = {"Decretum": {"chapter": 4808, "fallback": 446, "omitted": 6}, "VI": {"chapter": 426, "fallback": 22}, "X": {"chapter": 1923, "fallback": 56}, "Clem.": {"chapter": 105, "fallback": 1}};
  for (const c of Object.keys(expected)) {
    const want = {chapter: 0, fallback: 0, omitted: 0, ...expected[c]};
    eq(JSON.stringify(counts[c]), JSON.stringify(want), "SCTA chapter, fallback and omitted links: " + c);
  }
  check(!counts.extravBad, "no SCTA links for the Extravagantes");
  const log = fs.readFileSync(path.join(SRC, "scta", "fallbacks.tsv"), "utf8").split('\n').filter((l) => l && !l.startsWith("#")).slice(1).map((l) => l.split("\t"));
  check(log.every((r) => { const t = scTarget(r[1], +r[0]); return INC[+r[0]][0] === r[2] && (r[3] === "fallback" ? !!t && !t.direct : !t); }), "every logged SCTA fallback or omission is rendered accordingly");
  eq(log.length, 531, "SCTA fallback log count");
  const fallback = 830;
  check(scTarget(INC[fallback][4][0], fallback).label === "SCTA (title)", "unconfirmed VI chapter links to its title");
  eq(scTarget("Inst. 1.1.1", 0), null, "no SCTA link for a civil locus");
  let nt = 0;
  const tc = {};
  D.forEach((g) => g[1].forEach((p) => {
    const h = G("placeHTML")(p);
    if (["X", "VI", "Clem."].includes(p[0])) {
      if (SC.t[p[1]] && h.includes('href="' + base + {"X": "liberextra", "VI": "wef6td", "Clem.": "kdhaWs"}[p[0]] + "/" + SC.t[p[1]] + '"')) tc[p[0]] = (tc[p[0]] || 0) + 1;
    } else if (h.includes(base)) nt++;
  }));
  eq(JSON.stringify(["X", "VI", "Clem."].map((c) => tc[c] || 0)), JSON.stringify([185, 77, 52]), "SCTA title links for X, VI and Clem.");
  eq(nt, 0, "no SCTA links on other titles");
  const reg = scTarget("VI 5.13.29", samples["VI 5.13.29"].i);
  check(reg.url.includes("wef6td-d1e1612-") && SC.t["VI 5.13"] === "wef6td-d1e1612", "VI 5.13 maps to SCTA De regulis iuris");
  check(scTarget("VI 5.11.13", 7333).url === base + "wef6td/wef6td-d1e1572#wef6td-d1e1572-Dd1e1018", "VI 5.11.13 points to Statutum Gregorii Papae, not the following chapter");
  {
    let badLinks = 0;
    INC.forEach((e, i) => e[4].forEach((l) => {
      const t = scTarget(l, i);
      if (!t) return;
      const m = /^https:\/\/reader\.lombardpress\.org\/text\/(gratiandecretum|liberextra|wef6td|kdhaWs)\/([^#]+)(?:#(.+))?$/.exec(t.url);
      if (!m) { badLinks++; return; }
      if (t.direct ? !(m[3] && m[3].startsWith(m[2] + "-") && m[3].slice(m[2].length + 1).indexOf("-") < 0) : !!m[3]) badLinks++;
    }));
    eq(badLinks, 0, "all SCTA links open the LombardPress Reader at the containing division and chapter anchor");
  }
  const get = (id) => html.split('<section id="' + id + '"')[1].split("</section>")[0];
  check(get("stats").includes("SCTA links by canon law incipit entry and locus: 7,262 confirmed chapter links, 525 fallback links to a title, distinction or quaestio, and 6 without a link. Title links: X 185, VI 77, Clem. 52. The Extravagantes are not on SCTA."), "Stats: SCTA counts");
  check(get("about").includes("Friedberg II, 1881") && get("about").includes("scta/fallbacks.tsv"), "About: SCTA links");
  check(get("sources").includes('id="src-scta"') && get("sources").includes("Friedberg II, 1881"), "Sources: SCTA texts and Friedberg II, 1881");
}

{
  section("VI and Clem. incipits rechecked");
  const GX = G("GX");
  const rows = fs.readFileSync(path.join(SRC, "gazlimed-incipits", "vi-clem-recheck.tsv"), "utf8").split('\n').filter((l) => l && !l.startsWith("#")).slice(1).map((l) => l.split("\t"));
  eq(rows.length, 509, "VI and Clem. candidates rechecked against SCTA and Legal Concepts");
  check(rows.every((r) => (r[10] === "yes") === !!GX[r[0]] && (r[10] !== "yes" || ((r[5].startsWith("agrees") || (r[8] === "agrees" && ["VI 5.7.5", "VI 5.7.7"].includes(r[1]))) && GX[r[0]][1] === "friedberg-ok" && GX[r[0]][0] === r[3]))), "VI and Clem. forms are displayed only when confirmed by SCTA");
  const by = {};
  Object.keys(GX).forEach((k) => { const l = INC[+k][4][0]; const c = l.startsWith("Extrav.") ? "Extrav." : l.startsWith("VI ") ? "VI" : l.startsWith("Clem. ") ? "Clem." : "other"; by[c] = by[c] || {}; by[c][GX[k][1]] = (by[c][GX[k][1]] || 0) + 1; });
  eq(JSON.stringify(by["VI"]), JSON.stringify({"friedberg-ok": 359}), "all displayed VI extensions checked against SCTA or, for VI 5.7.5 and VI 5.7.7, Legal Concepts");
  eq(JSON.stringify(by["Clem."]), JSON.stringify({"friedberg-ok": 87}), "all displayed Clem. extensions checked against SCTA");
  eq(JSON.stringify(by["Extrav."]), JSON.stringify({"ocr-found": 59}), "Extravagantes retain the OCR check");
  check(!GX[322] && INC[322][4][0] === "VI 1.12.1", "VI 1.12.1 Allercationis remains undisplayed");
  const retained = rows.find((r) => r[1] === "VI 1.6.18");
  check(!!retained && retained[5].startsWith("agrees") && retained[8] === "differs" && retained[10] === "yes", "disagreement at VI 1.6.18 recorded; SCTA reading shown");
  check(html.includes('id="src-legalconcepts"'), "Sources names Legal Concepts");
}

{
  section("spelling variants in search");
  const locs = (q) => { page.type(q); return res(); };
  const has = (q, loc) => locs(q).includes('<span class="loc">' + loc);
  check(has("quatuor", "C.12 q.2 c.27") && has("quattuor", "C.11 q.3 c.78"), "single and double consonants: quatuor finds Quattuor (C.12 q.2 c.27) and quattuor finds Quatuor (C.11 q.3 c.78)");
  check(has("appelatio", "C.2 q.6 c.2"), "single and double consonants: appelatio finds Appellantem (C.2 q.6 c.2)");
  check(has("eciam", "C.1 q.1 c.48") && has("gracia", "C.1 q.1 c.1"), "ti/ci between vowels: eciam finds Etiam corde; gracia finds Gratia");
  check(has("racione", "C.31 q.1 c.9"), "ti/ci between vowels: racione finds Hac ratione (C.31 q.1 c.9)");
  check(has("sinodus", "D.16 c.9") && has("synodali", "C.15 q.7 c.1 Gr.a."), "y/i: sinodus finds Sexta synodus (D.16 c.9)");
  check(has("himnis", "D.1 c.54 de cons."), "y/i: himnis finds De hymnis (D.1 c.54 de cons.)");
  eq(fold("condictio"), "condictio", "ti/ci after a consonant is not folded: condictio");
  eq(fold("condicio"), "condicio", "ci between vowels stays ci");
  eq(fold("tibi") === fold("cibi"), false, "word-initial ti is not folded: tibi is not cibi");
  for (const [q, title, inc, locus] of [
    ["appel", "De appellationibus et relegationibus", "Appellantem", "C.2 q.6 c.2"],
    ["eccl", "De ecclesiis aedificandis vel reparandis", "Cum ecclesia", "X 1.6.31"],
    ["poss", "De possessoria hereditatis petitione", "Possessiones", "C.16 q.1 c.61"]]) {
    const h = locs(q);
    const titles = h.split('<h2 class="sec">Incipits')[0];
    check(titles.includes("<h3>" + title + "</h3>"), "short fragment '" + q + "' finds the title " + title);
    check(findInc(q, "").some((r) => r[2].includes(locus)), "short fragment '" + q + "' finds the incipit " + inc + " (" + locus + ")");
  }
  eq(fold("sentencia"), fold("sententia"), "ti/ci after n: sentencia = sententia");
  eq(fold("licencia"), fold("licentia"), "ti/ci after n: licencia = licentia");
  eq(fold("tercius"), fold("tertius"), "ti/ci after r: tercius = tertius");
  check(findInc("sentencia", "").some((r) => r[2].includes("C.11 q.3 c.1")), "sentencia finds Sententia (C.11 q.3 c.1)");
  check(findInc("tercio loco", "").some((r) => r[2].includes("X 2.19.5")), "tercio loco finds Tertio loco (X 2.19.5)");
  eq(fold("bestia"), "bestia", "ti/ci after other consonants is not folded: bestia");
  check(html.includes("<i>ratio</i> = <i>racio</i>") && html.includes("<i>quattuor</i> = <i>quatuor</i>"), "How to search describes the new spelling variants");
  check(findInc("sentent", "").some((r) => r[2].includes("C.11 q.3 c.1")) && findInc("sententi", "").some((r) => r[2].includes("C.11 q.3 c.1")), "fragments ending within ti still find Sententia (C.11 q.3 c.1)");
  check(locs("episcopali audient").split('<h2 class="sec">Incipits')[0].includes("Cod. 1.4"), "title fragment ending within ti finds De episcopali audientia (Cod. 1.4)");
  check(locs("tia et de diversis").split('<h2 class="sec">Incipits')[0].includes("Cod. 1.4"), "title fragment beginning within ti finds De episcopali audientia (Cod. 1.4)");
  page.type("");
}

console.log((failed ? "FAILED " + failed + " of " : "OK ") + total + " checks" + (failed ? "" : " passed") + " in " + (Date.now() - t0) + " ms");
process.exit(failed ? 1 : 0);
