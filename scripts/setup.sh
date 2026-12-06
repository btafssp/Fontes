#!/bin/bash
# One-time setup for a fresh clone: Python venv + TEI schema. See README for eXist and BasicTeX.
set -euo pipefail
source "$(dirname "$0")/env.sh"
cd "$FONTES_ROOT"
[ -d .venv ] || python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
mkdir -p schema
[ -f schema/tei_all.rng ] || curl -fL -o schema/tei_all.rng https://tei-c.org/release/xml/tei/custom/schema/relaxng/tei_all.rng
echo "Setup done. Install eXist-db and BasicTeX as described in README.md."
