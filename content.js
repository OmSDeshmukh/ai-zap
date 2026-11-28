"use strict";
// Uses globals from lib.js (loaded first via manifest).

(function () {
  const host = location.hostname;
  const STYLE_ID = "ai-zap-style";
  if (location.protocol !== "http:" && location.protocol !== "https:") return;

  async function refresh() {
    try {
      const rk = rulesKey(host);
      const got = await browser.storage.local.get(["settings", rk]);
      const settings = got.settings || {};
      const blocked = isBlocked(host, settings.blocklist || DEFAULT_BLOCKLIST);
      const css = blocked ? "" : buildCss(got[rk] || []);
      let el = document.getElementById(STYLE_ID);
      if (!css) { if (el) el.remove(); return; }
      if (!el) {
        el = document.createElement("style");
        el.id = STYLE_ID;
        document.documentElement.appendChild(el);
      }
      if (el.textContent !== css) el.textContent = css;
    } catch (e) { /* ignore */ }
  }

  refresh();
  browser.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes[rulesKey(host)] || changes.settings) refresh();
  });

  const SKIP = new Set(["script", "style", "noscript", "svg", "path", "link", "meta", "template", "iframe", "head"]);
  const MAX_CHARS = 15000;
  const MAX_DEPTH = 25;

  function describe(el) {
    const tag = el.tagName.toLowerCase();
    let s = tag;
    if (el.id && !isRandomClass(el.id)) s += "#" + el.id;
    const classes = Array.from(el.classList).filter((c) => !isRandomClass(c)).slice(0, 3);
    if (classes.length) s += "." + classes.join(".");
    const role = el.getAttribute("role");
    if (role) s += " [role=" + role + "]";
    const aria = el.getAttribute("aria-label");
    if (aria) s += " [aria-label=" + aria.slice(0, 40) + "]";
    const tid = el.getAttribute("data-testid");
    if (tid) s += " [data-testid=" + tid + "]";
    let own = "";
    for (const n of el.childNodes) if (n.nodeType === 3) own += n.nodeValue;
    own = own.replace(/\s+/g, " ").trim().slice(0, 40);
    if (own) s += ' "' + own + '"';
    return s;
  }

  function visible(el) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return false;
    return getComputedStyle(el).display !== "none";
  }

  // Returns array of {text, sig} lines for the subtree (already collapsed).
  function walk(el, depth, out) {
    if (depth > MAX_DEPTH) return;
    const lines = [];
    for (const child of el.children) {
      if (SKIP.has(child.tagName.toLowerCase())) continue;
      if (child.id === STYLE_ID) continue;
      if (!visible(child)) continue;
      const sub = [];
      walk(child, depth + 1, sub);
      const head = "  ".repeat(depth) + describe(child);
      lines.push({ head, sub, key: head + "\n" + sub.join("\n") });
    }
    // collapse runs of identical siblings
    let i = 0;
    while (i < lines.length) {
      let j = i + 1;
      while (j < lines.length && lines[j].key === lines[i].key) j++;
      const n = j - i;
      out.push(lines[i].head + (n > 1 ? " ×" + n : ""));
      for (const l of lines[i].sub) out.push(l);
      i = j;
    }
  }

  function buildOutline() {
    const out = [];
    if (!document.body) return "";
    out.push(describe(document.body));
    walk(document.body, 1, out);
    let text = "";
    for (const line of out) {
      if (text.length + line.length + 1 > MAX_CHARS) { text += "\n…truncated"; break; }
      text += (text ? "\n" : "") + line;
    }
    return text;
  }

  function validate(selectors) {
    const total = document.querySelectorAll("*").length || 1;
    return (selectors || []).map((selector) => {
      try {
        const found = document.querySelectorAll(selector);
        let tooBroad = found.length / total > 0.4;
        for (const el of found) {
          const t = el.tagName.toLowerCase();
          if (t === "html" || t === "body" || t === "main") { tooBroad = true; break; }
          // A wrapper holding most of the page (e.g. #app) would blank it out.
          if (el.querySelector("main") || el.getElementsByTagName("*").length / total > 0.5) { tooBroad = true; break; }
        }
        return { selector, valid: true, count: found.length, tooBroad };
      } catch (e) {
        return { selector, valid: false, count: 0, tooBroad: false };
      }
    });
  }

  browser.runtime.onMessage.addListener((msg) => {
    if (!msg) return undefined;
    if (msg.type === "getOutline") return Promise.resolve({ outline: buildOutline(), host });
    if (msg.type === "validate") return Promise.resolve({ results: validate(msg.selectors) });
    return undefined;
  });
})();
