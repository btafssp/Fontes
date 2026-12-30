#!/bin/bash
# Rebuild indices/"Indices corporum iuris.html" from indices/src (templates, text, data).
# Usage: scripts/build-index.sh [--check | --out FILE | --sha256]
#   (no option)  write the page, only if its bytes change
#   --check      build in memory and compare with the page; exit 1 if different
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/env.sh"
command -v python3 >/dev/null 2>&1 || { echo "python3 not found" >&2; exit 1; }
# Authenticae: krueger-rows.txt -> data/authenticae.json (writes only on change), then the page.
python3 "$FONTES_ROOT/indices/src/authenticae/build_authenticae.py" >&2
# Vulgate variants: indices/src/vulgate/*.tsv (Donahue, Kuttner) -> data/vulgate.json (writes only on change).
python3 "$FONTES_ROOT/indices/src/vulgate/build_vulgate.py" >&2
# Vulgate incipits: indices/src/vulgate-incipits/vulgate-incipits.tsv (Nicolini, Ochoa) -> data/vulgate-incipits.json.
python3 "$FONTES_ROOT/indices/src/vulgate-incipits/build_vulgate_incipits.py" >&2
# Gazlimed incipits: indices/src/gazlimed-incipits/gazlimed-decisions.tsv -> data/gazlimed-incipits.json.
python3 "$FONTES_ROOT/indices/src/gazlimed-incipits/build_gazlimed_incipits.py" >&2
exec python3 "$FONTES_ROOT/indices/src/build_index.py" "$@"
