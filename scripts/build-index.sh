#!/bin/bash
# Rebuild indices/"Indices corporum iuris.html" from indices/src (templates, text, data).
# Usage: scripts/build-index.sh [--check | --out FILE | --sha256]
#   (no option)  write the page, only if its bytes change
#   --check      build in memory and compare with the page; exit 1 if different
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/env.sh"
command -v python3 >/dev/null 2>&1 || { echo "python3 not found" >&2; exit 1; }
exec python3 "$FONTES_ROOT/indices/src/build_index.py" "$@"
