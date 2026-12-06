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
| `template/page.html`, `style.css`, `app.js` | HTML skeleton, CSS, and the page script. `app.js` holds the data slots (`@@D@@`, `@@INC@@`, `@@INS@@`, `@@CIV@@`, `@@MG@@`, `@@IT@@`, `@@RX@@`). |
| `text/about.html`, `sources.html`, `stats.html`, `corrigenda.html`, `contact.html` | The five panels, as written (the Stats numbers are prose, checked by the tests against the data). |
| `data/canon-titles.json`, `civil-titles.json` | Title groups `[name, places]`. The page's array `D` is the two files in this order. Groups merge titles across collections, so civil titles are one file. |
| `data/canon-incipits.json` | Ochoa–Diez canon incipits `[incipit, superscript, decretal title, flags, loci, variants?]` (Decretum, X, VI, Clem., Extrav.). |
| `data/civil-incipits-{inst,dig,cod,nov,edicta,app}.json`, `civil-inscriptions.json` | Civil incipits `[incipit, inscription index, locus, Grenoble anchor]`; `CIV` is the six files in that order. The inscription index points into `civil-inscriptions.json`. |
| `data/reno-incipits.json` | Reno's fuller X incipits by locus. Ochoa's forms stay in `canon-incipits.json` and stay searchable. |
| `data/mgh-links.json`, `intratext-links.json` | Locus to MGH/BSB chapter id; X locus to IntraText page. |
| `tests/harness.js`, `index.test.js` | Stub DOM and the tests. |

Data files hold one record per line, so changes show as line diffs. Do not edit the page by hand.
