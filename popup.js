"use strict";
// Uses globals from lib.js.

const $ = (id) => document.getElementById(id);
let host = "";
let tabId = null;

function show(id, on) { $(id).hidden = !on; }

async function getSettings() {
  const { settings } = await browser.storage.local.get("settings");
  return migrateSettings(settings);
}

function openSettings(e) { if (e) e.preventDefault(); browser.runtime.openOptionsPage(); window.close(); }

async function init() {
  $("settings").addEventListener("click", openSettings);
  $("feedback").href = FEEDBACK_URL;
  $("blockedSettings").addEventListener("click", openSettings);
  $("openSetup").addEventListener("click", () => openSettings());

  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  let url = null;
  try { url = tab && tab.url ? new URL(tab.url) : null; } catch (e) { url = null; }
  tabId = tab ? tab.id : null;
  host = url ? url.hostname : "";
  $("host").textContent = host || "(no page)";

  const settings = await getSettings();
  const okProto = url && (url.protocol === "http:" || url.protocol === "https:");
  if (!okProto || isBlocked(host, settings.blocklist)) { show("blocked", true); return; }
  if (!isReady(settings)) { show("setup", true); return; }

  $("via").textContent = "via " + PROVIDER_NAMES[settings.provider] + " \u00b7 " + settings.models[settings.provider];
  show("main", true);
  $("zap").addEventListener("click", zap);
  $("request").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); zap(); }
  });
  $("restore").addEventListener("click", restoreAll);
  await renderRules();
  await renderRecent();
  $("request").focus();
}

function renderResult(lines, isError) {
  const box = $("result");
  box.textContent = "";
  box.hidden = false;
  for (const l of lines) {
    const p = document.createElement("div");
    p.textContent = l.text;
    if (isError || l.err) p.className = "err";
    box.appendChild(p);
  }
  if (lines.dropped && lines.dropped.length) {
    const ul = document.createElement("ul");
    for (const d of lines.dropped) { const li = document.createElement("li"); li.textContent = d; ul.appendChild(li); }
    box.appendChild(ul);
  }
}

async function zap() {
  const request = $("request").value.trim();
  if (!request || !tabId) return;
  const btn = $("zap");
  btn.disabled = true;
  btn.textContent = "Zapping…";
  try {
    let o;
    try { o = await browser.tabs.sendMessage(tabId, { type: "getOutline" }); }
    catch (e) { renderResult([{ text: "Could not read this page. Reload it and try again." }], true); return; }

    const ask = async (skipCache) => {
      const res = await browser.runtime.sendMessage({ type: "zap", host, request, outline: o.outline, skipCache });
      if (!res || !res.ok) return { res };
      const selectors = res.rules.map((r) => r.selector);
      let checks = [];
      if (selectors.length) {
        const v = await browser.tabs.sendMessage(tabId, { type: "validate", selectors });
        checks = v.results;
      }
      const dropped = [];
      const keep = [];
      res.rules.forEach((r, i) => {
        const c = checks[i];
        if (!c || !c.valid) dropped.push(r.selector + " (invalid selector)");
        else if (c.tooBroad) dropped.push(r.selector + " (too broad)");
        else if (c.count < 1) dropped.push(r.selector + " (matches nothing)");
        else keep.push(r);
      });
      return { res, keep, dropped };
    };

    let attempt = await ask(false);
    // Cached answer no longer fits the page (site changed): ask the model again.
    if (attempt.res && attempt.res.ok && attempt.res.fromCache && attempt.keep.length === 0) {
      attempt = await ask(true);
    }
    const { res, keep, dropped } = attempt;
    if (!res || !res.ok) { renderResult([{ text: (res && res.error) || "Something went wrong." }], true); return; }

    const rk = rulesKey(host);
    const stored = await browser.storage.local.get(rk);
    const existing = stored[rk] || [];
    const have = new Set(existing.map((r) => r.selector));
    let added = 0;
    for (const r of keep) {
      if (have.has(r.selector)) continue;
      have.add(r.selector);
      existing.push({
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
        selector: r.selector, description: r.description, request,
        enabled: true, createdAt: Date.now()
      });
      added++;
    }
    if (added) await browser.storage.local.set({ [rk]: existing });

    await browser.runtime.sendMessage({
      type: "logHistory",
      entry: { host, request, ruleCount: added, fromCache: !!res.fromCache, at: Date.now() }
    });

    const lines = [{ text: "Hid " + added + " thing" + (added === 1 ? "" : "s") + (res.fromCache ? " (from cache, 0 tokens)" : "") }];
    if (res.note) lines.push({ text: res.note });
    lines.dropped = dropped;
    renderResult(lines, false);
    $("request").value = "";
    await renderRules();
    await renderRecent();
  } catch (e) {
    renderResult([{ text: "Error: " + (e && e.message ? e.message : e) }], true);
  } finally {
    btn.disabled = false;
    btn.textContent = "Zap";
  }
}

async function loadRules() {
  const rk = rulesKey(host);
  const s = await browser.storage.local.get(rk);
  return s[rk] || [];
}

async function saveRules(rules) {
  await browser.storage.local.set({ [rulesKey(host)]: rules });
}

async function renderRules() {
  const rules = await loadRules();
  const ul = $("rules");
  ul.textContent = "";
  show("noRules", rules.length === 0);
  $("restore").hidden = rules.length === 0;
  for (const r of rules) {
    const li = document.createElement("li");
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = !!r.enabled;
    cb.addEventListener("change", async () => {
      const cur = await loadRules();
      const t = cur.find((x) => x.id === r.id);
      if (t) { t.enabled = cb.checked; await saveRules(cur); }
    });
    const txt = document.createElement("div");
    txt.className = "txt";
    const d = document.createElement("div"); d.className = "desc"; d.textContent = r.description || r.selector;
    const q = document.createElement("div"); q.className = "req"; q.textContent = "“" + r.request + "”";
    txt.append(d, q);
    const del = document.createElement("button");
    del.className = "del"; del.textContent = "×"; del.title = "Delete";
    del.addEventListener("click", async () => {
      const cur = await loadRules();
      await saveRules(cur.filter((x) => x.id !== r.id));
      await renderRules();
    });
    li.append(cb, txt, del);
    ul.appendChild(li);
  }
}

async function restoreAll() {
  await browser.storage.local.remove(rulesKey(host));
  await renderRules();
}

async function renderRecent() {
  const { history } = await browser.storage.local.get("history");
  const items = (history || []).filter((h) => h.host === host);
  const seen = new Set();
  const box = $("recent");
  box.textContent = "";
  let n = 0;
  for (const h of items) {
    if (n >= 5) break;
    const key = normalizeRequest(h.request);
    if (seen.has(key)) continue;
    seen.add(key);
    const b = document.createElement("button");
    b.className = "chip"; b.textContent = h.request; b.title = h.request;
    b.addEventListener("click", () => { $("request").value = h.request; $("request").focus(); });
    box.appendChild(b);
    n++;
  }
  if (!n) { const m = document.createElement("span"); m.className = "muted"; m.textContent = "No recent requests."; box.appendChild(m); }
}

init();
