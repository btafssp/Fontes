# Fontes

A TEI-based critical edition of the sources of canon law. Each text is traced
from the modern Codes (CIC 1983, CCEO 1990, CIC 1917) back through the
*Corpus iuris canonici* to its earliest Latin witnesses. Each witness is
encoded in TEI P5, aligned with CollateX, and printed as a line-numbered
edition with apparatus (reledmac/reledpar). The working list has 36 texts,
starting with Nicaea I, can. 13. `indices/` holds an offline HTML index of the
titles and incipits of the *Corpus iuris canonici* and *Corpus iuris civilis*.

## Layout

| Path | What |
|---|---|
| `tei/<text-id>/` | TEI witnesses, apparatus and relations. This is the only TEI source. |
| `witnesses/` | Witness lists and sources still to obtain |
| `odd/` | TEI Publisher ODD customization |
| `web/` | Local parallel-text and graph views. `web/data/` is generated from `tei/`. |
| `scripts/` | Build, validation and hygiene scripts |
| `config/fontes.xml.template` | Jetty context for `/fontes`, rendered at start |
| `indices/` | Offline source-text index |

## Setup (macOS)

1. **Java 21 and eXist-db:** `brew install openjdk@21`. Download eXist-db 6.x
   from <https://exist-db.org> and unpack it as `exist/` in this folder. Install
   TEI Publisher from eXist's package manager, and set an admin password. Store
   that password in `exist/.admin-password` (`chmod 600`; git ignores it).
2. **Python and schema:** `scripts/setup.sh` creates `.venv` from
   `requirements.txt` and downloads `schema/tei_all.rng`.
3. **BasicTeX:** `brew install --cask basictex`, then
   `tlmgr --usermode install reledmac reledpar`.

## Run

- `start.command` / `stop.command` (double-click, or run in Terminal) start
  and stop eXist at <http://127.0.0.1:8080/fontes/>. Start renders the Jetty
  context and syncs `web/data/` from `tei/`.
- `scripts/compile-nicaea-c13.sh [text-id]` builds `output/<text-id>.pdf`.
- `scripts/validate-tei.sh` validates every file in `tei/` against TEI P5.
- `scripts/check-repo.sh` checks repo hygiene. Run it before every commit.

## Licences

- Code: GNU GPL v3.0 (`LICENSE`).
- The project's own encodings and data: CC BY 4.0 (`LICENSE-DATA`).
- Source texts and editions remain under their own terms.

## Rights to check before publishing

- Official texts of the CIC 1917, CIC 1983 and CCEO 1990.
- Transcriptions from Turner (*EOMIA*) and other modern editions.
- Third-party index data: Reno (Digital Decretals), Grenoble, Gazlimed, Ochoa.
