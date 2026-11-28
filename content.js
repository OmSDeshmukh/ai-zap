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
    // Written as valid CSS attribute selectors on the same element, so a model can copy them.
    const attr = (name, v) => '[' + name + '="' + String(v).replace(/["\\]/g, "\\$&") + '"]';
    const role = el.getAttribute("role");
    if (role) s += attr("role", role);
    const aria = el.getAttribute("aria-label");
    if (aria && aria.length <= 60) s += attr("aria-label", aria);
    const tid = el.getAttribute("data-testid");
    if (tid) s += attr("data-testid", tid);
    let own = "";
    for (const n of el.childNodes) if (n.nodeType === 3) own += n.nodeValue;
    own = own.replace(/\s+/g, " ").trim().slice(0, 40);
    if (own) s += ' "' + own + '"';
    return s;
  }

  function visible(el) {
    if (el.getAttribute("aria-hidden") === "true") return false;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return false;
    const cs = getComputedStyle(el);
    return cs.display !== "none" && cs.visibility !== "hidden";
  }

  // A bare div/span with nothing to target: leave it out and lift its children up.
  const WRAPPERS = new Set(["div", "span"]);

  // Returns sibling items { lines: [{ d, t }], key }, with identical runs collapsed.
  function walk(el, depth) {
    if (depth > MAX_DEPTH) return [];
    const items = [];
    for (const child of el.children) {
      const tag = child.tagName.toLowerCase();
      if (SKIP.has(tag) || child.id === STYLE_ID || !visible(child)) continue;
      const text = describe(child);
      if (WRAPPERS.has(tag) && text === tag) { items.push(...walk(child, depth)); continue; }
      const sub = walk(child, depth + 1);
      const lines = [{ d: depth, t: text }];
      for (const it of sub) lines.push(...it.lines);
      items.push({ lines, key: lines.map((l) => l.d + l.t).join("\n") });
    }
    const out = [];
    let i = 0;
    while (i < items.length) {
      let j = i + 1;
      while (j < items.length && items[j].key === items[i].key) j++;
      if (j - i > 1) {
        const lines = items[i].lines.slice();
        lines[0] = { d: lines[0].d, t: lines[0].t + " \u00d7" + (j - i) };
        out.push({ lines, key: items[i].key + "x" + (j - i) });
      } else out.push(items[i]);
      i = j;
    }
    return out;
  }

  const render = (lines) => lines.map((l) => " ".repeat(l.d) + l.t).join("\n");

  function buildOutline() {
    if (!document.body) return "";
    const lines = [{ d: 0, t: describe(document.body) }];
    for (const it of walk(document.body, 1)) lines.push(...it.lines);
    let text = render(lines);
    if (text.length <= MAX_CHARS) return text;
    // Too big: drop the deepest levels first, so the whole page (sidebars, footer)
    // stays in view. "…" marks an element whose children were left out.
    const hasKids = lines.map((l, i) => i + 1 < lines.length && lines[i + 1].d > l.d);
    for (let max = Math.max(...lines.map((l) => l.d)) - 1; max >= 2; max--) {
      const kept = [];
      lines.forEach((l, i) => {
        if (l.d > max) return;
        kept.push(l.d === max && hasKids[i] ? { d: l.d, t: l.t + " \u2026" } : l);
      });
      text = render(kept);
      if (text.length <= MAX_CHARS) return text;
    }
    return text.slice(0, MAX_CHARS) + "\n\u2026truncated";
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
