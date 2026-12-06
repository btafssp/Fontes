#!/bin/bash
# Fontes: start eXist-db (TEI Publisher + custom views) on 127.0.0.1
source "$(dirname "$0")/scripts/env.sh" || exit 1
find_java || exit 1
export JAVA_OPTS="-Xms256m -Xmx2g -Djetty.http.host=127.0.0.1 -Djetty.ssl.host=127.0.0.1"

if curl -sf -o /dev/null --max-time 2 "http://127.0.0.1:8080/exist/"; then
  echo "Fontes is already running."
  open "http://127.0.0.1:8080/fontes/" 2>/dev/null || true
  exit 0
fi

render_jetty_context || exit 1
"$FONTES_ROOT/scripts/sync-web-data.sh" || exit 1

mkdir -p "$EXIST/logs"
echo "Starting eXist-db…"
nohup "$EXIST/bin/startup.sh" >> "$EXIST/logs/fontes-startup.log" 2>&1 &
echo $! > "$EXIST/logs/exist.pid"

for i in $(seq 1 90); do
  if curl -sf -o /dev/null --max-time 2 "http://127.0.0.1:8080/exist/"; then
    echo "Ready."
    open "http://127.0.0.1:8080/fontes/" 2>/dev/null || true
    exit 0
  fi
  sleep 2
done

echo "eXist-db did not become ready in time. See $EXIST/logs/" >&2
exit 1
