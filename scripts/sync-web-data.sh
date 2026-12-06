#!/bin/bash
# web/data is generated: tei/ is the only source. Usage: sync-web-data.sh [text-id]
set -euo pipefail
source "$(dirname "$0")/env.sh"
TEXT="${1:-nicaea-c13}"
mkdir -p "$FONTES_ROOT/web/data"
rsync -a --delete --include='*.xml' --exclude='*' "$FONTES_ROOT/tei/$TEXT/" "$FONTES_ROOT/web/data/"
