"use strict";
// Runs the extension's real provider adapter (providers.js) with the same prompt the
// background script builds, on an outline saved from a page.
// Usage: node tools/site-test/run-zap.js <provider> <host> "<request>" <outline-file> [model]
//   provider: ollama | gemini | anthropic | openai
//   Keys are read from ~/.ai-zap-<provider>-key and are never printed.
// Prints JSON: { provider, model, ms, ok, rules, note, error }
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");
const root = path.join(__dirname, "..", "..");
const [provider, host, request, outlineFile, modelArg] = process.argv.slice(2);
if (!provider || !host || !request || !outlineFile) {
  console.error('Usage: node run-zap.js <provider> <host> "<request>" <outline-file> [model]');
  process.exit(2);
}
const src = ["lib.js", "providers.js"].map((f) => fs.readFileSync(path.join(root, f), "utf8")).join("\n");
const ctx = vm.createContext({ fetch, console, AbortController, setTimeout, clearTimeout });
const ext = vm.runInContext(src + "\n;({ PROVIDERS, SYSTEM_PROMPT, SCHEMA, DEFAULT_MODELS, DEFAULT_OLLAMA_URL });", ctx);
if (!ext.PROVIDERS[provider]) { console.error("Unknown provider: " + provider); process.exit(2); }

let key = "";
if (provider !== "ollama") {
  try { key = fs.readFileSync(path.join(os.homedir(), ".ai-zap-" + provider + "-key"), "utf8").trim(); }
  catch (e) { console.error("No key file at ~/.ai-zap-" + provider + "-key"); process.exit(2); }
}

(async () => {
  const outline = fs.readFileSync(outlineFile, "utf8");
  const model = modelArg || ext.DEFAULT_MODELS[provider];
  // Same text background.js builds.
  const userText = "Site: " + host + "\nRequest: " + request + "\n\nPage outline:\n" + outline;
  const t0 = Date.now();
  const res = await ext.PROVIDERS[provider].zap({
    key, model, baseUrl: ext.DEFAULT_OLLAMA_URL, system: ext.SYSTEM_PROMPT, userText, schema: ext.SCHEMA
  });
  let out = JSON.stringify(Object.assign({ provider, model, ms: Date.now() - t0 }, res), null, 2);
  if (key) out = out.split(key).join("[key]");
  console.log(out);
})();
