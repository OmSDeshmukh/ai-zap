"use strict";
// Stand-in for the WebExtension `browser` API so popup.html and onboarding.html
// can be rendered in a normal tab for store screenshots. Demo data only; no key.
(function () {
  const store = {
    settings: {
      provider: "gemini",
      models: { anthropic: "claude-haiku-5-5", openai: "", gemini: "gemini-3.5-flash-lite", ollama: "" },
      keys: { anthropic: "", openai: "", gemini: "demo" },
      ollamaUrl: "http://localhost:11434",
      onboarded: true
    },
    "rules:github.com": [
      { id: "a1", selector: "div.prc-PageLayout-PaneWrapper-pHPop", description: "Right sidebar with About, Releases and Languages",
        request: "hide the About sidebar on the right", enabled: true, createdAt: 1 },
      { id: "a2", selector: "footer", description: "Page footer", request: "hide the footer", enabled: true, createdAt: 2 },
      { id: "a3", selector: "#repository-details-container", description: "Watch, Fork and Star buttons",
        request: "hide the star and fork buttons", enabled: false, createdAt: 3 }
    ],
    history: [
      { host: "github.com", request: "hide the About sidebar on the right" },
      { host: "github.com", request: "hide the footer" },
      { host: "github.com", request: "hide the star and fork buttons" }
    ]
  };
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const listeners = [];
  window.browser = {
    storage: {
      local: {
        async get(k) {
          if (k == null) return clone(store);
          const keys = Array.isArray(k) ? k : typeof k === "string" ? [k] : Object.keys(k);
          const out = {}; for (const key of keys) if (key in store) out[key] = clone(store[key]); return out;
        },
        async set(o) { Object.assign(store, clone(o)); },
        async remove(k) { for (const key of [].concat(k)) delete store[key]; }
      },
      onChanged: { addListener(fn) { listeners.push(fn); } }
    },
    tabs: {
      async query() { return [{ id: 1, url: "https://github.com/mozilla/gecko-dev" }]; },
      async sendMessage(id, msg) {
        if (msg.type === "getOutline") return { outline: "body", host: "github.com" };
        if (msg.type === "validate") return { results: msg.selectors.map((s) => ({ selector: s, valid: true, count: 1, tooBroad: false })) };
      },
      async create() {}
    },
    runtime: {
      getURL: (p) => "../../" + p,
      openOptionsPage() {},
      async sendMessage(msg) {
        if (msg.type === "zap") return { ok: true, fromCache: false, note: "",
          rules: [{ selector: "#repo-content-pjax-container .Box-header", description: "Latest commit bar" }] };
        if (msg.type === "listModels") return { ok: true, models: ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3.8-flash"] };
        return { ok: true };
      }
    }
  };
})();
