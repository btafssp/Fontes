#!/bin/bash
# Test the index page: the build from indices/src must match the page byte for byte,
# then run the node tests (stub DOM) on the page.
# Usage: scripts/test-index.sh [path-to-page.html]
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/env.sh"
if ! command -v node >/dev/null 2>&1; then
  [ -x /usr/libexec/path_helper ] && eval "$(/usr/libexec/path_helper -s)"
  command -v node >/dev/null 2>&1 || { echo "node not found. Install it with: brew install node" >&2; exit 1; }
fi
if [ "$#" -eq 0 ]; then
  "$FONTES_ROOT/scripts/build-index.sh" --check
fi
exec node "$FONTES_ROOT/indices/src/tests/index.test.js" "$@"
