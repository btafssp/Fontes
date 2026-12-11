# Indices corporum iuris: sources

`indices/Indices corporum iuris.html` is generated from this folder. Rebuild and test from the repo root:

    scripts/build-index.sh            # write the page (only if its bytes change)
    scripts/build-index.sh --check    # compare a build with the page; exit 1 if different
    scripts/test-index.sh             # --check, then the node tests on the page

The build uses Python 3 (standard library only). The tests use Node (`brew install node`) and a stub DOM; no packages.
The build is byte-identical to the page: edit a source file, rebuild, then run the tests.

| Path | What |
|---|---|
| `build_index.py` | The generator. Fills the `@@NAME@@` slots in `template/` and `text/`, then writes the page. |
| `VERSION` | The release version shown on the front page (slot `@@VERSION@@`, now `0.3.0-beta`; last release v0.2.0-beta). The "Last updated" date (slot `@@BUILT@@`, ISO `YYYY-MM-DD`) is the build date: it changes only when the page content changes, `--check` reuses the date already in the page, and `BUILD_DATE=YYYY-MM-DD` overrides it. |
| `template/page.html`, `style.css`, `app.js` | HTML skeleton, CSS, and the page script. `app.js` holds the data slots (`@@D@@`, `@@INC@@`, `@@INS@@`, `@@CIV@@`, `@@MG@@`, `@@IT@@`, `@@RX@@`, `@@AU@@`, `@@VI@@`). |
| `text/about.html`, `sources.html`, `stats.html`, `corrigenda.html`, `contact.html` | The five panels, as written (the Stats numbers are prose, checked by the tests against the data). |
| `data/canon-titles.json`, `civil-titles.json` | Title groups `[name, places]`. The page's array `D` is the two files in this order. Groups merge titles across collections, so civil titles are one file. |
| `data/canon-incipits.json` | Ochoa–Diez canon incipits `[incipit, superscript, decretal title, flags, loci, variants?]` (Decretum, X, VI, Clem., Extrav.). |
| `data/civil-incipits-{inst,dig,cod,nov,edicta,app}.json`, `civil-inscriptions.json` | Civil incipits `[incipit, inscription index, locus, Grenoble anchor]`; `CIV` is the six files in that order. The inscription index points into `civil-inscriptions.json`. |
| Search (in `template/app.js`) | `fold()` ignores case, accents, ligatures, i/j, u/v, h (intervocalic ch counts as h) and ae/oe/e. `parseLoc()` reads a query that is exactly a locus (collatio.title in Roman or Arabic numerals; Inst., Dig., Cod., Nov., Edicta, App. with numbers, `c.`/`cap.` labels, `pr`, `praef`) and matches it on its numbers, not as text; every other query is a text search. |
| `data/reno-incipits.json` | Reno's fuller X incipits by locus. Ochoa's forms stay in `canon-incipits.json` and stay searchable. |
| `authenticae/krueger-rows.txt`, `krueger-vulgate-numbers.tsv`, `build_authenticae.py`, `gen.py` | Krueger's table of the 223 Codex Authenticae (`pdf_page|col|locus|incipit|novel refs|footnote|flag|note`); the lex headings Krueger prints with a vulgate number (`5 (4)`), by title, with page and evidence; the generator, which maps each printed (vulgate) lex number to the Krueger lex with that vulgate number and flags a row when none or two match (the one misprinted title, `2,26,1` → `2,27,1`, is the `CORRECT` entry, with its Corrigenda row); and `gen.py`, which turns `krueger-rows.txt` into a TSV for checking. `scripts/build-index.sh` runs `build_authenticae.py` first. |
| `vulgate/` | Vulgate titles and numbers as search variants. `parse_donahue.py` (Donahue, Ames Foundation: `raw/*.html` -> `donahue-{nov,dig,cod}.tsv`, with provenance headers and footnotes), `parse_kuttner.py` (Kuttner, *Seminar* 2 (1944), pp. 82–89 -> `kuttner-index.tsv`, `kuttner-tabula.tsv`), `build_vulgate.py` (-> `data/vulgate.json`; also `nov-check.tsv`, `lyon-vs-kuttner-placement.tsv`, `omitted.tsv`, `spotcheck-ochoa.tsv`), `spotcheck_krueger.py` (-> `krueger-spotcheck.tsv`). `apply_reno_moves.py` with `reno-moves.tsv` moved the Reno rubrics printed under Nov. 48, 71, 109, 133 to Nov. 47, 76, 114, 128 in `data/civil-titles.json` (each read in Schöll–Kroll, pp. 283, 379, 533, 636; idempotent, already applied). `scripts/build-index.sh` runs `build_vulgate.py`; `build_index.py` attaches `data/vulgate.json` to `place[9].v` (`[kind, text, cite, tip?]`, kind `t` title, `n` note, `s` shifted number). |
| `vulgate-incipits/` | Vulgate incipits by Grenoble locus: `vulgate-incipits.tsv` (Nicolini 1970, Ochoa 1965; `src, loc, kind (i incipit / d division), vul, crit, vulgloc, pdf, page, readings, status, note`, with provenance header; status `eye-checked` (checked by eye on the page image), `re-read` (two readings of the page image agree) or `sample-checked`; `note` gives what the other book prints where Nicolini and Ochoa disagree), `left-out.tsv` (readings checked on the page image and left out, with the reason: divisions, no variant, not legible), `build_vulgate_incipits.py` (-> `data/vulgate-incipits.json`, `{"p":{locus:[[kind,text,cite,tip]]}}`; page slot `@@VI@@`). `scripts/build-index.sh` runs it. |
| `data/authenticae.json` | The generated Authenticae (one record per line): `[seq, locus printed, Krueger locus, incipit, flag, Codex anchor, Novel refs, note, Novel keys]`; page slot `@@AU@@`, collection filter `Auth.`. Do not edit by hand. |
| `data/mgh-links.json`, `intratext-links.json` | Locus to MGH/BSB chapter id; X locus to IntraText page. |
| `tests/harness.js`, `index.test.js` | Stub DOM and the tests. |

Data files hold one record per line, so changes show as line diffs. Do not edit the page by hand.
