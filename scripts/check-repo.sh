#!/bin/bash
# Repo hygiene gate. Run before every commit/push (and in CI). Each failure names its fix.
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
fail=0
bad() { echo "FAIL: $1"; echo "  fix: $2"; fail=1; }

# 1. Machine-specific roots in scripts/config
hits=$(grep -nE '/Users/[A-Za-z]|\$HOME/Fontes|~/Fontes|Path\.home\(\)' \
  start.command stop.command scripts/* config/* 2>/dev/null | grep -v '^scripts/check-repo.sh:')
[ -n "$hits" ] && bad "hard-coded machine path:
$(echo "$hits" | sed 's/^/    /')" \
  "shell: source scripts/env.sh and use \$FONTES_ROOT; Python: ROOT = Path(__file__).resolve().parent.parent; Jetty: edit config/fontes.xml.template (@FONTES_WEB@)"

# Files git would commit (tracked + untracked-not-ignored)
if ! git rev-parse --git-dir >/dev/null 2>&1; then
  bad "not a git repository" "run: git init (the .gitignore is already in place)"
  files=""
else
  files=$(git ls-files -co --exclude-standard)
fi

# 2. Secrets and eXist runtime must never be committed
sec=$(echo "$files" | grep -E '(^|/)\.admin-password$|\.token$|(^|/)\.env$|\.pem$|\.key$|^exist/|^\.venv/' | head -20)
[ -n "$sec" ] && bad "secret or eXist/venv runtime file would be committed:
$(echo "$sec" | sed 's/^/    /')" \
  "add the pattern to .gitignore (exist/, .venv/, .admin-password, *.token) and run: git rm --cached <file>"

# 3. tei/ is the only TEI source; web/data is generated
wd=$(echo "$files" | grep -E '^web/data/' | head -5)
[ -n "$wd" ] && bad "web/data is generated but would be committed:
$(echo "$wd" | sed 's/^/    /')" "add web/data/ to .gitignore and run: git rm -r --cached web/data"
if [ -d web/data ]; then
  for f in web/data/*.xml; do
    [ -e "$f" ] || continue
    src=$(find tei -name "$(basename "$f")" -print -quit)
    if [ -z "$src" ] || ! cmp -s "$f" "$src"; then
      bad "web/data/$(basename "$f") diverges from tei/" "edit tei/ only, then run: scripts/sync-web-data.sh"
    fi
  done
fi

# 4. Variant readings belong in TEI, not in Python
lem=$(grep -HnE "[\"'][^\"']+[\"'][[:space:]]*:[[:space:]]*[\"'][\\\\]+[AB]footnote" scripts/*.py 2>/dev/null)
[ -n "$lem" ] && bad "variant lemma hard-coded in a script:
$(echo "$lem" | sed 's/^/    /')" \
  "encode the reading in tei/<text>/apparatus-*.xml and derive it (see witness_wraps in scripts/tei2reledmac.py)"

[ "$fail" -eq 0 ] && echo "check-repo: all checks passed"
exit "$fail"
