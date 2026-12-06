#!/bin/bash
# Fontes: stop eXist-db
source "$(dirname "$0")/scripts/env.sh" || exit 1
find_java || exit 1
PASSFILE="$EXIST/.admin-password"

if ! curl -sf -o /dev/null --max-time 2 "http://127.0.0.1:8080/exist/"; then
  echo "Fontes is not running."
  exit 0
fi

if [ ! -f "$PASSFILE" ]; then
  echo "Missing $PASSFILE" >&2
  exit 1
fi

PASS=$(cat "$PASSFILE")
echo "Stopping eXist-db…"
"$EXIST/bin/shutdown.sh" -u admin -p "$PASS" || true

for i in $(seq 1 30); do
  if ! curl -sf -o /dev/null --max-time 2 "http://127.0.0.1:8080/exist/"; then
    rm -f "$EXIST/logs/exist.pid"
    echo "Stopped."
    exit 0
  fi
  sleep 1
done

# Fallback: kill the recorded pid if shutdown did not finish
if [ -f "$EXIST/logs/exist.pid" ]; then
  PID=$(cat "$EXIST/logs/exist.pid")
  if kill -0 "$PID" 2>/dev/null; then
    echo "Shutdown timed out; sending TERM to $PID"
    kill "$PID" 2>/dev/null || true
    sleep 3
    kill -9 "$PID" 2>/dev/null || true
  fi
  rm -f "$EXIST/logs/exist.pid"
fi
echo "Stopped."
