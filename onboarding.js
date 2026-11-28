"use strict";
// Uses globals from lib.js. Never logs the API key.

const $ = (id) => document.getElementById(id);

async function getSettings() {
  const { settings } = await browser.storage.local.get("settings");
  return migrateSettings(settings);
}

async function patchSettings(patch) {
  const s = await getSettings();
  await browser.storage.local.set({ settings: Object.assign(s, patch) });
}

function flash(id, text) {
  $(id).textContent = text;
  setTimeout(() => { $(id).textContent = ""; }, 2500);
}

async function updateFinish() {
  const s = await getSettings();
  $("finish").disabled = !($("understand").checked && isReady(Object.assign({}, s, { onboarded: true })));
}

async function updateCacheInfo() {
  const all = await browser.storage.local.get(null);
  let n = 0;
  for (const k of Object.keys(all)) if (k.startsWith("cache:")) n += Object.keys(all[k] || {}).length;
  $("cacheInfo").textContent = n + " cached request" + (n === 1 ? "" : "s") + " stored.";
}

const KEY_LINKS = {
  anthropic: "https://platform.claude.com/",
  openai: "https://platform.openai.com/api-keys",
  gemini: "https://aistudio.google.com/apikey",
  ollama: "https://ollama.com/download"
};
const KEY_HINTS = { anthropic: "sk-ant-...", openai: "sk-...", gemini: "AIza..." };
let current = "anthropic";

async function showProvider(p) {
  current = p;
  const s = await getSettings();
  document.querySelectorAll("input[name=provider]").forEach((r) => { r.checked = r.value === p; });
  const isOllama = p === "ollama";
  $("keyBlock").hidden = isOllama;
  $("urlBlock").hidden = !isOllama;
  $("getKey").textContent = isOllama ? "Download Ollama" : "Get a key";
  $("getKey").href = KEY_LINKS[p];
  $("apiKey").value = "";
  $("apiKey").placeholder = KEY_HINTS[p] || "";
  const has = !isOllama && !!s.keys[p];
  $("keyStatus").textContent = has ? "A key is saved." : "";
  $("removeKey").hidden = !has;
  $("ollamaUrl").value = s.ollamaUrl;
  $("model").value = s.models[p] || DEFAULT_MODELS[p];
  $("modelList").textContent = "";
  $("providerStatus").textContent = "";
}

function fillModels(models) {
  const dl = $("modelList");
  dl.textContent = "";
  for (const m of models) { const o = document.createElement("option"); o.value = m; dl.appendChild(o); }
}

function requestModels() {
  const msg = { type: "listModels", provider: current };
  const key = $("apiKey").value.trim();
  if (key) msg.key = key;
  if (current === "ollama") msg.baseUrl = $("ollamaUrl").value.trim();
  return browser.runtime.sendMessage(msg);
}

function ollamaUrlOk() {
  if (current !== "ollama") return true;
  if (isValidOllamaUrl($("ollamaUrl").value)) return true;
  flash("providerStatus", "Ollama URL must be http://localhost, http://127.0.0.1 or http://[::1] (optional port).");
  return false;
}

async function init() {
  const s = await getSettings();
  $("blocklist").value = s.blocklist.join("\n");
  $("understand").checked = !!s.onboarded;
  if (s.onboarded) $("finishStatus").textContent = "Setup finished.";
  $("privacyLink").addEventListener("click", (e) => { e.preventDefault(); browser.tabs.create({ url: browser.runtime.getURL("PRIVACY.md") }); });
  $("feedback").href = FEEDBACK_URL;
  await showProvider(s.provider);

  document.querySelectorAll("input[name=provider]").forEach((r) => {
    r.addEventListener("change", () => { if (r.checked) showProvider(r.value); });
  });

  $("loadModels").addEventListener("click", async () => {
    if (!ollamaUrlOk()) return;
    const res = await requestModels();
    if (res && res.ok) { fillModels(res.models); flash("providerStatus", res.models.length + " models loaded."); }
    else flash("providerStatus", (res && res.error) || "Could not load models.");
  });

  $("testProvider").addEventListener("click", async () => {
    if (!ollamaUrlOk()) return;
    const res = await requestModels();
    if (res && res.ok) { fillModels(res.models); flash("providerStatus", "Connected \u2713 (" + res.models.length + " models)"); }
    else flash("providerStatus", (res && res.error) || "Test failed.");
  });

  $("saveProvider").addEventListener("click", async () => {
    if (!ollamaUrlOk()) return;
    const cur = await getSettings();
    const patch = { provider: current, models: Object.assign({}, cur.models, { [current]: $("model").value.trim() }) };
    const key = $("apiKey").value.trim();
    if (current !== "ollama" && key) patch.keys = Object.assign({}, cur.keys, { [current]: key });
    if (current === "ollama") patch.ollamaUrl = $("ollamaUrl").value.trim().replace(/\/+$/, "");
    await patchSettings(patch);
    await showProvider(current);
    flash("providerStatus", "Saved.");
    await updateFinish();
  });

  $("removeKey").addEventListener("click", async () => {
    const cur = await getSettings();
    await patchSettings({ keys: Object.assign({}, cur.keys, { [current]: "" }) });
    await showProvider(current);
    flash("providerStatus", "Key removed.");
    await updateFinish();
  });

  $("saveList").addEventListener("click", async () => {
    const list = $("blocklist").value.split("\n").map((l) => l.trim().toLowerCase()).filter(Boolean);
    await patchSettings({ blocklist: list });
    flash("listStatus", "Saved.");
  });

  $("resetList").addEventListener("click", async () => {
    await patchSettings({ blocklist: DEFAULT_BLOCKLIST.slice() });
    $("blocklist").value = DEFAULT_BLOCKLIST.join("\n");
    flash("listStatus", "Reset to defaults.");
  });

  $("understand").addEventListener("change", updateFinish);

  $("finish").addEventListener("click", async () => {
    await patchSettings({ onboarded: true });
    flash("finishStatus", "Setup finished. You can close this tab.");
  });

  $("clearCache").addEventListener("click", async () => {
    const all = await browser.storage.local.get(null);
    const keys = Object.keys(all).filter((k) => k.startsWith("cache:"));
    if (keys.length) await browser.storage.local.remove(keys);
    await updateCacheInfo();
  });

  await updateFinish();
  await updateCacheInfo();
}

init();
