#!/bin/bash
# Compile a Fontes reledmac PDF into output/. Usage: compile-nicaea-c13.sh [text-id]
set -euo pipefail
source "$(dirname "$0")/env.sh"
TEXT="${1:-nicaea-c13}"
OUT="$FONTES_ROOT/output"
SCRIPT="$FONTES_ROOT/scripts/tei2reledmac.py"
PY="$FONTES_ROOT/.venv/bin/python"
[ -x "$PY" ] || PY=python3

find_tex

cd "$FONTES_ROOT"
"$PY" "$SCRIPT" "$TEXT"

need=()
for sty in reledmac reledpar microtype geometry; do
  if ! kpsewhich "${sty}.sty" >/dev/null 2>&1; then
    need+=("$sty")
  fi
done
if [ "${#need[@]}" -gt 0 ]; then
  echo "Missing TeX packages: ${need[*]}" >&2
  echo "Install with: tlmgr --usermode install ${need[*]}" >&2
  exit 3
fi

mkdir -p "$OUT"
cd "$OUT"
# three passes so reledmac/reledpar line numbers settle
pdflatex -interaction=nonstopmode -halt-on-error "$TEXT.tex"
pdflatex -interaction=nonstopmode -halt-on-error "$TEXT.tex"
pdflatex -interaction=nonstopmode -halt-on-error "$TEXT.tex"

rm -f "$TEXT".{aux,log,out,toc,lof,lot,fls,fdb_latexmk,synctex.gz,1,1R,2,2R,3,3R,4,4R,end,auxlock} texput.log

echo "PDF: $OUT/$TEXT.pdf"
