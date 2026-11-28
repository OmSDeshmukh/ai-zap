"use strict";
// Pure helpers shared by background, content script and tests. No browser.* calls.

const DEFAULT_BLOCKLIST = [
  // banking and payments
  "paypal.com", "stripe.com", "chase.com", "bankofamerica.com", "wellsfargo.com",
  "hdfcbank.com", "icicibank.com", "sbi.co.in", "onlinesbi.sbi", "axisbank.com",
  "paytm.com", "phonepe.com", "razorpay.com",
  // email
  "mail.google.com", "outlook.live.com", "outlook.office.com", "mail.yahoo.com",
  "proton.me", "mail.proton.me",
  // passwords and accounts
  "accounts.google.com", "1password.com", "bitwarden.com", "lastpass.com",
  "appleid.apple.com", "login.microsoftonline.com",
  // health and government
  "*.gov", "*.gov.in", "*.nic.in",
  // the API itself
  "console.anthropic.com", "platform.claude.com"
];

function normalizeRequest(s) {
  return String(s == null ? "" : s)
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[\s.,!?;:]+$/g, "");
}

function isBlocked(host, blocklist) {
  if (!host) return true;
  const h = String(host).toLowerCase();
  const list = Array.isArray(blocklist) ? blocklist : DEFAULT_BLOCKLIST;
  for (const raw of list) {
    const entry = String(raw || "").trim().toLowerCase();
    if (!entry) continue;
    if (entry.startsWith("*.")) {
      const suffix = entry.slice(1); // ".gov"
      if (h.endsWith(suffix)) return true;
    } else if (h === entry || h.endsWith("." + entry)) {
      return true;
    }
  }
  return false;
}

// Looks auto-generated: css-/sc-/jsx- prefixes, or a mixed letters+digits run of 5+.
function isRandomClass(cls) {
  const c = String(cls || "");
  if (/^(css|sc|jsx)-/i.test(c)) return true;
  const runs = c.match(/[A-Za-z0-9]{5,}/g) || [];
  return runs.some((r) => /[0-9]/.test(r) && /[A-Za-z]/.test(r));
}

function cacheKey(host) { return "cache:" + host; }
function rulesKey(host) { return "rules:" + host; }

function buildCss(rules) {
  return (rules || [])
    .filter((r) => r && r.enabled && r.selector)
    .map((r) => r.selector + " { display: none !important; }")
    .join("\n");
}

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["rules", "note"],
  properties: {
    rules: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["selector", "description"],
        properties: { selector: { type: "string" }, description: { type: "string" } }
      }
    },
    note: { type: "string" }
  }
};

const SYSTEM_PROMPT = [
  "You are a CSS selector generator for a browser extension that hides page elements.",
  "You receive a compact outline of a web page plus a user request describing what to hide.",
  "Return the smallest set of robust CSS selectors that hide exactly the things the user asked for, and nothing else.",
  "",
  "Prefer stable hooks in this order:",
  "1. id",
  "2. data-testid and other data-* attributes",
  "3. aria-label or role",
  "4. tag names of custom elements (for example ytd-rich-shelf-renderer)",
  "5. meaningful class names",
  "",
  "Avoid classes that look auto-generated, such as hashes like css-1x2y3z or sc-abc123.",
  "Never return selectors for html, body, main, or the page's main content container.",
  "Use :has() when it helps, for example to hide a wrapper that contains a specific child.",
  "Each rule needs a short human-readable description of what it hides.",
  "If nothing in the outline matches the request, return an empty rules array and explain why in note.",
  "Use note for any short remark the user should see; otherwise use an empty string."
].join("\n");

const PROVIDER_IDS = ["anthropic", "openai", "gemini", "ollama"];
const PROVIDER_NAMES = { anthropic: "Claude", openai: "OpenAI", gemini: "Gemini", ollama: "Ollama" };
const DEFAULT_MODELS = {
  anthropic: "claude-haiku-5-5", openai: "gpt-5-mini", gemini: "gemini-3.5-flash-lite", ollama: "qwen2.5:7b"
};
const DEFAULT_OLLAMA_URL = "http://localhost:11434";
const FEEDBACK_URL = "https://github.com/OmSDeshmukh/ai-zap/issues";

// Fills defaults and migrates the old { apiKey } shape. Returns a new object.
function migrateSettings(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const models = Object.assign({ anthropic: DEFAULT_MODELS.anthropic, openai: "", gemini: "", ollama: "" },
    r.models && typeof r.models === "object" ? r.models : {});
  const keys = Object.assign({ anthropic: "", openai: "", gemini: "" },
    r.keys && typeof r.keys === "object" ? r.keys : {});
  let provider = PROVIDER_IDS.includes(r.provider) ? r.provider : "anthropic";
  if (typeof r.apiKey === "string" && r.apiKey) {
    if (!keys.anthropic) keys.anthropic = r.apiKey;
    provider = "anthropic";
  }
  return {
    provider,
    models,
    keys,
    ollamaUrl: typeof r.ollamaUrl === "string" && r.ollamaUrl ? r.ollamaUrl : DEFAULT_OLLAMA_URL,
    onboarded: !!r.onboarded,
    blocklist: Array.isArray(r.blocklist) ? r.blocklist.slice() : DEFAULT_BLOCKLIST.slice()
  };
}

// Returns "" when ready, otherwise a message naming what is missing.
function missingSetup(s) {
  if (!s.onboarded) return "Finish setup first.";
  const name = PROVIDER_NAMES[s.provider] || s.provider;
  if (s.provider !== "ollama" && !(s.keys && s.keys[s.provider])) return "No " + name + " API key saved. Add one in settings.";
  if (!(s.models && s.models[s.provider])) return "No " + name + " model chosen. Pick one in settings.";
  return "";
}
function isReady(s) { return missingSetup(s) === ""; }

// Only local Ollama: http://localhost, 127.0.0.1 or [::1], optional port, no path.
function isValidOllamaUrl(u) {
  return /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?\/?$/.test(String(u || "").trim());
}

// Deep copy of a JSON schema with every additionalProperties key removed (Gemini rejects it).
function toGeminiSchema(s) {
  if (Array.isArray(s)) return s.map(toGeminiSchema);
  if (s && typeof s === "object") {
    const out = {};
    for (const k of Object.keys(s)) {
      if (k === "additionalProperties") continue;
      // Gemini's schema format uses uppercase type names (OBJECT, STRING...).
      out[k] = k === "type" && typeof s[k] === "string" ? s[k].toUpperCase() : toGeminiSchema(s[k]);
    }
    return out;
  }
  return s;
}

const AI_ZAP_EXPORTS = {
  DEFAULT_BLOCKLIST, normalizeRequest, isBlocked, isRandomClass,
  cacheKey, rulesKey, buildCss, SCHEMA, SYSTEM_PROMPT,
  PROVIDER_IDS, PROVIDER_NAMES, DEFAULT_MODELS, DEFAULT_OLLAMA_URL, FEEDBACK_URL,
  migrateSettings, missingSetup, isReady, isValidOllamaUrl, toGeminiSchema
};
if (typeof module !== "undefined" && module.exports) module.exports = AI_ZAP_EXPORTS;
