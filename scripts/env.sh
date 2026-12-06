#!/bin/bash
# Sourced by every Fontes script. Defines FONTES_ROOT from this file's location
# and provides find_java / find_tex / render_jetty_context. Never use an absolute home path.
FONTES_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
export FONTES_ROOT
EXIST="$FONTES_ROOT/exist"

find_java() {
  local jh=""
  jh="$(/usr/libexec/java_home -v 21 2>/dev/null)" || jh=""
  if [ -z "$jh" ] && command -v brew >/dev/null 2>&1; then
    local bp
    bp="$(brew --prefix openjdk@21 2>/dev/null)" || bp=""
    [ -n "$bp" ] && [ -x "$bp/bin/java" ] && jh="$bp"
  fi
  if [ -z "$jh" ] || [ ! -x "$jh/bin/java" ]; then
    echo "Java 21 not found. Install it with: brew install openjdk@21" >&2
    echo "(or register a JDK 21 so that /usr/libexec/java_home -v 21 finds it)" >&2
    return 1
  fi
  export JAVA_HOME="$jh"
  export PATH="$JAVA_HOME/bin:$PATH"
}

find_tex() {
  [ -x /usr/libexec/path_helper ] && eval "$(/usr/libexec/path_helper -s)"
  if ! command -v pdflatex >/dev/null 2>&1 || ! command -v kpsewhich >/dev/null 2>&1; then
    echo "pdflatex/kpsewhich not found on PATH. Install BasicTeX: brew install --cask basictex" >&2
    return 1
  fi
}

render_jetty_context() {
  local tpl="$FONTES_ROOT/config/fontes.xml.template"
  local out="$EXIST/etc/jetty/webapps/fontes.xml"
  [ -d "$EXIST/etc/jetty/webapps" ] || { echo "eXist not found at $EXIST (see README: Setup)" >&2; return 1; }
  local web="$FONTES_ROOT/web"
  sed "s|@FONTES_WEB@|${web//|/\\|}|g" "$tpl" > "$out.tmp" && mv "$out.tmp" "$out"
}
