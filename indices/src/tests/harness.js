"use strict";
// Loads the page's <script> in a vm context against a small stub DOM.
const fs = require("fs");
const vm = require("vm");

function makeEl(id, tag, doc) {
  const listeners = {};
  const el = {
    id: id, tagName: tag || "DIV", value: "", checked: false, innerHTML: "", textContent: "",
    attrs: {}, parentNode: null, focusCount: 0,
    classes: new Set(),
    focus() { el.focusCount++; if (doc) doc.activeElement = el; },
    getAttribute(n) { return el.attrs[n]; },
    setAttribute(n, v) { el.attrs[n] = v; },
    addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
    listenerCount(type) { return (listeners[type] || []).length; },
    closest(sel) { return sel === "label" && el.tagName === "LABEL" ? el : null; },
    dispatch(type, extra) {
      const ev = Object.assign({ type: type, target: el, defaultPrevented: false,
        preventDefault() { this.defaultPrevented = true; } }, extra || {});
      (listeners[type] || []).slice().forEach(function (fn) { fn(ev); });
      return ev;
    }
  };
  el.classList = {
    contains(c) { return el.classes.has(c); },
    add(c) { el.classes.add(c); },
    remove(c) { el.classes.delete(c); }
  };
  return el;
}


// opts.hash: initial location.hash ("#stats"); opts.html: page text
function loadPage(htmlPath, opts) {
  opts = opts || {};
  const html = fs.readFileSync(htmlPath, "utf8");
  const start = html.lastIndexOf("<script>");
  const end = html.lastIndexOf("</script>");
  const script = html.slice(start + "<script>".length, end);
  const els = {};
  const docListeners = {};
  const winListeners = {};
  const tags = { q: "INPUT", coll: "SELECT", secnav: "NAV", all: "BUTTON", clr: "BUTTON" };
  const doc = {
    activeElement: null,
    getElementById(id) {
      if (!els[id]) {
        els[id] = makeEl(id, tags[id] || (/^tab-/.test(id) ? "INPUT" : "DIV"), doc);
        if (/^tab-/.test(id)) els[id].attrs.type = "radio";
      }
      return els[id];
    },
    addEventListener(type, fn) { (docListeners[type] = docListeners[type] || []).push(fn); }
  };
  const location = { hash: opts.hash || "", pathname: "/index.html", search: "" };
  const replaced = [];
  const win = {
    addEventListener(type, fn) { (winListeners[type] = winListeners[type] || []).push(fn); },
    scrollTo() { win.scrolled = (win.scrolled || 0) + 1; }
  };
  const ctx = {
    console: console, window: win, document: doc, location: location,
    history: { replaceState(a, b, url) { replaced.push(url); location.hash = ""; } }
  };
  vm.createContext(ctx);
  vm.runInContext(script, ctx, { timeout: 60000, filename: "page-script.js" });
  ["q", "coll", "res", "info", "clr", "all", "secnav", "tab-about", "tab-sources", "tab-stats", "tab-corr", "tab-contact"]
    .forEach(function (id) { doc.getElementById(id); });
  const api = {
    html: html, script: script, ctx: ctx, els: els, location: location, replaced: replaced,
    get: function (n) { return vm.runInContext(n, ctx); },   // read any page global (var/function)
    el: function (id) { return doc.getElementById(id); },
    key(k) { (docListeners.keydown || []).forEach(function (fn) { fn({ key: k }); }); },
    hashchange(h) { location.hash = h; (winListeners.hashchange || []).forEach(function (fn) { fn({}); }); },
    type(text) { const q = doc.getElementById("q"); q.value = text; q.dispatch("input"); },
    setColl(v) { const c = doc.getElementById("coll"); c.value = v; c.dispatch("change"); },
    click(id, extra) { return doc.getElementById(id).dispatch("click", extra); },
    // click on a label in #secnav (what a user does on a tab)
    clickTab(forId) {
      const lab = makeEl("lab-" + forId, "LABEL", doc);
      lab.attrs["for"] = forId;
      return doc.getElementById("secnav").dispatch("click", { target: lab });
    },
    // a click inside #res on an element with a given id or class
    clickRes(opts2) {
      const t = makeEl(opts2.id || "", "A", doc);
      (opts2.classes || []).forEach(function (c) { t.classes.add(c); });
      if (opts2.data) Object.keys(opts2.data).forEach(function (k) { t.attrs["data-" + k] = opts2.data[k]; });
      return doc.getElementById("res").dispatch("click", { target: t });
    },
    tabs() { return ["tab-about", "tab-sources", "tab-stats", "tab-corr", "tab-contact"].filter(function (i) { return doc.getElementById(i).checked; }); }
  };
  return api;
}

module.exports = { loadPage: loadPage };
