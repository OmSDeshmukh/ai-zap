"use strict";
// Uses globals from lib.js and providers.js (loaded first via manifest).

async function getSettings() {
  const { settings } = await browser.storage.local.get("settings");
  const migrated = migrateSettings(settings);
  if (settings && "apiKey" in settings) await browser.storage.local.set({ settings: migrated });
  return migrated;
}

browser.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === "update") { await getSettings(); return; }
  if (details.reason !== "install") return;
  await browser.storage.local.set({ settings: migrateSettings(null) });
  browser.tabs.create({ url: browser.runtime.getURL("onboarding.html") });
});

async function handleZap(msg) {
  const { host, request, outline } = msg;
  const settings = await getSettings();
  if (isBlocked(host, settings.blocklist)) return { ok: false, error: "AI Zap is off on this site (sensitive site)." };
  const missing = missingSetup(settings);
  if (missing) return { ok: false, error: missing };

  const norm = normalizeRequest(request);
  if (!norm) return { ok: false, error: "Type what you want to hide." };
  const ck = cacheKey(host);
  const stored = await browser.storage.local.get(ck);
  const cache = stored[ck] || {};
  if (cache[norm] && !msg.skipCache) {
    return { ok: true, rules: cache[norm].rules, note: cache[norm].note, fromCache: true };
  }

  const p = settings.provider;
  const model = settings.models[p];
  const userText = "Site: " + host + "\nRequest: " + request + "\n\nPage outline:\n" + (outline || "");
  const result = await PROVIDERS[p].zap({
    key: settings.keys[p] || "", model, baseUrl: settings.ollamaUrl,
    system: SYSTEM_PROMPT, userText, schema: SCHEMA
  });
  if (!result.ok) return result;
  cache[norm] = { rules: result.rules, note: result.note, createdAt: Date.now(), by: p + "/" + model };
  await browser.storage.local.set({ [ck]: cache });
  return { ok: true, rules: result.rules, note: result.note, fromCache: false };
}

async function handleListModels(msg) {
  const p = msg.provider;
  if (!PROVIDERS[p]) return { ok: false, error: "Unknown provider." };
  const settings = await getSettings();
  const key = msg.key || settings.keys[p] || "";
  if (p !== "ollama" && !key) return { ok: false, error: "Enter an API key first." };
  return PROVIDERS[p].listModels({ key, baseUrl: msg.baseUrl || settings.ollamaUrl });
}

async function handleLogHistory(entry) {
  const { history } = await browser.storage.local.get("history");
  const list = Array.isArray(history) ? history : [];
  list.unshift(entry);
  await browser.storage.local.set({ history: list.slice(0, 50) });
  return { ok: true };
}

browser.runtime.onMessage.addListener((msg) => {
  if (!msg) return undefined;
  if (msg.type === "zap") return handleZap(msg).catch((e) => ({ ok: false, error: String(e && e.message || e) }));
  if (msg.type === "listModels") return handleListModels(msg).catch((e) => ({ ok: false, error: String(e && e.message || e) }));
  if (msg.type === "logHistory") return handleLogHistory(msg.entry);
  return undefined;
});
