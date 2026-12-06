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
eq(opts.map((o) => o[0]).join("|"), "|canon|civil|X|VI|Clem.|Extrav. Io. XXII|Extrav. comm.|Decretum|Inst.|Dig.|Cod.|Nov.|Edicta|App.", "collection filter values");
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
check(html.includes("ligatures (ae/æ), u/v and i/j are ignored"), "How to search states the folding rules");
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
eq(srcIds.join(" "), "src-reno src-friedberg src-mgh src-intratext src-augustana src-grenoble src-kuttner src-donahue src-ochoa-1965 src-ochoa-1964 src-gazlimed src-nicolini", "source entries and order");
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
eq((corr.match(/<tbody>/g) || []).length, 6, "six corrigenda tables");
eq((corr.match(/<tr><td>/g) || []).length, 27, "27 verified source errors");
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
eq(fold("Æquitas"), "aequitas", "Æ folds to ae");
eq(fold("æquitas"), "aequitas", "æ folds to ae");
eq(fold("ǽ"), "ae", "ǽ folds to ae");
eq(fold("Œconomus"), "oeconomus", "œ folds to oe");
eq(fold("QUALITER"), "qualiter", "case");
eq(fold("Qualíter"), "qualiter", "accents");
eq(fold("vivere"), "uiuere", "v is u");
eq(fold("Iustitia"), fold("Justitia"), "i/j");
eq(fold("ius"), fold("jus"), "ius = jus");
eq(fold("regvla"), fold("regula"), "u/v in the middle");
eq(fold("  Ab   illo,  usuram! "), "ab illo usuram", "punctuation and spaces collapse");
eq(fold("Dig. 4.7.8.1"), "dig 4 7 8 1", "numbers keep their digits");
eq(fold(""), "", "empty string");
eq(fold(12), "12", "numbers are stringified");
eq(fold("ae"), "ae", "two-letter ae is kept as typed");
check(fold("equitas") !== fold("aequitas"), "'equitas' does not fold to 'aequitas'");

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
page.type("equitas"); check(/0 incipits/.test(info()), "'equitas' (no ae) finds no incipit");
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
eq((res().match(/<h2 class="sec">Incipits \((\d+)\)/) || [])[1], "20", "'qualiter': 20 incipits");
eq(info(), "2 titles; 20 incipits", "'qualiter' info line");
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
  const want = { "": "2 titles; 20 incipits", X: "0 titles; 8 incipits", Decretum: "0 titles; 4 incipits", canon: "0 titles; 12 incipits", civil: "2 titles; 8 incipits", "Dig.": "1 title; 7 incipits", VI: "0 titles; 0 incipits", "Clem.": "0 titles; 0 incipits" };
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
  const nIusInc = findInc("ius", "").length;
  check(nIusInc > 80, "'ius' has more than 80 incipits (" + nIusInc + ")");
  eq(info(), "78 titles; " + nIusInc + " incipits (first 80 shown)", "'ius' first page");
  eq(countOf(/class="inc"/g), 80, "80 incipits shown first");
  check(res().indexOf("Show more incipits (" + (nIusInc - 80) + " remaining)") >= 0, "Show more incipits (" + (nIusInc - 80) + " remaining)");
  check(!/id="moreTit"/.test(res()), "no Show more titles with 78 titles");
  page.clickRes({ id: "moreInc" });
  eq(countOf(/class="inc"/g), 280, "after Show more: 280 incipits");
  eq(info(), "78 titles; " + nIusInc + " incipits (first 280 shown)", "info after show more");
  check(res().indexOf("Show more incipits (" + (nIusInc - 280) + " remaining)") >= 0, (nIusInc - 280) + " remaining");
  page.type("ius"); eq(countOf(/class="inc"/g), 80, "typing resets to 80");
  page.clickRes({ id: "moreInc" }); page.setColl("civil"); eq(countOf(/class="inc"/g) <= 80, true, "changing the collection resets to 80");
  page.setColl("");
  page.type("de");
  eq(info(), "1251 titles (first 80 shown); 3566 incipits (first 80 shown)", "'de' first page");
  check(/Show more titles \(1171 remaining\)/.test(res()), "Show more titles (1171 remaining)");
  eq(countOf(/<div class="g">/g), 80, "80 title groups shown");
  page.clickRes({ id: "moreTit" });
  eq(countOf(/<div class="g">/g), 280, "280 title groups after Show more titles");
  check(/Show more titles \(971 remaining\)/.test(res()), "971 remaining");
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
  check(qv.every((h) => G("IH")[h[1]].indexOf(" quaeu") >= 0), "'quaeu' hits start with quaeu after folding");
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
    check(s.includes('<i class="ab">Qualiter et quando</i>'), "fuller incipit displayed for " + h[2][0]);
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
  check(shown("A memoria nostra", "X 2.16.1").includes('<i class="ab">A memoria nostra</i>'), "render shows Reno's 'A memoria nostra'");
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

console.log((failed ? "FAILED " + failed + " of " : "OK ") + total + " checks" + (failed ? "" : " passed") + " in " + (Date.now() - t0) + " ms");
process.exit(failed ? 1 : 0);
