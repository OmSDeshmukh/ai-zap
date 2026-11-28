"use strict";
// Prints one JS snippet that runs the extension's real lib.js + content.js on any page,
// with a fake `browser` object. After injecting it, a page has:
//   await window.__aiZap.outline()          -> the exact outline the extension sends
//   window.__aiZap.validate([selectors])    -> the extension's own selector checks
//   window.__aiZap.apply(rules)             -> hides rules the way the extension does
//   window.__aiZap.clear()                  -> removes them again
// Usage: node tools/site-test/make-probe.js > /some/probe.js
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..", "..");
const lib = fs.readFileSync(path.join(root, "lib.js"), "utf8");
const content = fs.readFileSync(path.join(root, "content.js"), "utf8");

const shim = `
var __handler = null;
var browser = {
  storage: { local: { get: async () => ({}) }, onChanged: { addListener() {} } },
  runtime: { onMessage: { addListener(fn) { __handler = fn; } } }
};`;

const api = `
window.__aiZap = {
  outline: async () => (await __handler({ type: "getOutline" })).outline,
  validate: async (selectors) => (await __handler({ type: "validate", selectors })).results,
  apply(rules) {
    let el = document.getElementById("ai-zap-test-style");
    if (!el) { el = document.createElement("style"); el.id = "ai-zap-test-style"; document.documentElement.appendChild(el); }
    el.textContent = buildCss(rules.map((r) => Object.assign({ enabled: true }, r)));
    return el.textContent.length;
  },
  clear() { const el = document.getElementById("ai-zap-test-style"); if (el) el.remove(); }
};
"AI Zap probe ready";`;

process.stdout.write("(function(){\n" + shim + "\n" + lib + "\n" + content + "\n" + api + "\n})();\n");
