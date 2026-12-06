#!/bin/bash
# Validate every TEI file under tei/ against the TEI P5 RelaxNG schema (schema/tei_all.rng).
# Fetch the schema once with: scripts/setup.sh
set -uo pipefail
source "$(dirname "$0")/env.sh"
RNG="$FONTES_ROOT/schema/tei_all.rng"
if [ ! -f "$RNG" ]; then
  echo "Missing $RNG. Run scripts/setup.sh to download tei_all.rng." >&2
  exit 2
fi
command -v xmllint >/dev/null || { echo "xmllint not found (it ships with macOS / libxml2)." >&2; exit 2; }
fail=0; n=0
while IFS= read -r -d '' f; do
  n=$((n+1))
  if ! xmllint --noout --relaxng "$RNG" "$f" 2>"$FONTES_ROOT/.validate.err"; then
    fail=$((fail+1)); echo "INVALID ${f#$FONTES_ROOT/}"; sed 's/^/    /' "$FONTES_ROOT/.validate.err" | grep -v ' validates$' | head -20
  fi
done < <(find "$FONTES_ROOT/tei" -name '*.xml' -print0 | sort -z)
rm -f "$FONTES_ROOT/.validate.err"
echo "$((n-fail))/$n TEI files valid"
[ "$fail" -eq 0 ]
