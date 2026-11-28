"use strict";
const test = require("node:test");
const assert = require("node:assert");
const lib = require("../lib.js");

test("normalizeRequest", () => {
  assert.strictEqual(lib.normalizeRequest("  Hide   the  COMMENTS!! "), "hide the comments");
  assert.strictEqual(lib.normalizeRequest("hide sidebar."), "hide sidebar");
  assert.strictEqual(lib.normalizeRequest(""), "");
});

test("isBlocked", () => {
  const bl = lib.DEFAULT_BLOCKLIST;
  assert.ok(lib.isBlocked("paypal.com", bl));
  assert.ok(lib.isBlocked("www.paypal.com", bl));
  assert.ok(lib.isBlocked("irs.gov", bl));
  assert.ok(lib.isBlocked("portal.tax.gov.in", bl));
  assert.ok(!lib.isBlocked("notpaypal.com", bl));
  assert.ok(!lib.isBlocked("example.com", bl));
  assert.ok(!lib.isBlocked("gov", ["*.gov"]));
});

test("isRandomClass", () => {
  assert.ok(lib.isRandomClass("css-1x2y3z"));
  assert.ok(lib.isRandomClass("sc-abc123"));
  assert.ok(lib.isRandomClass("jsx-99"));
  assert.ok(lib.isRandomClass("a1b2c3d4e5"));
  assert.ok(!lib.isRandomClass("sidebar"));
  assert.ok(!lib.isRandomClass("comment-list"));
});

test("buildCss leaves out disabled rules", () => {
  const css = lib.buildCss([
    { selector: ".a", enabled: true },
    { selector: ".b", enabled: false }
  ]);
  assert.ok(css.includes(".a { display: none !important; }"));
  assert.ok(!css.includes(".b"));
});

test("migrateSettings moves old apiKey", () => {
  const m = lib.migrateSettings({ apiKey: "sk-old", onboarded: true });
  assert.strictEqual(m.keys.anthropic, "sk-old");
  assert.strictEqual(m.provider, "anthropic");
  assert.ok(!("apiKey" in m));
  assert.strictEqual(m.onboarded, true);
  assert.ok(lib.isReady(m));
});

test("migrateSettings gives defaults for fresh settings", () => {
  const m = lib.migrateSettings(undefined);
  assert.strictEqual(m.provider, "anthropic");
  assert.strictEqual(m.models.anthropic, "claude-haiku-5-5");
  assert.strictEqual(m.models.openai, "");
  assert.deepStrictEqual(m.keys, { anthropic: "", openai: "", gemini: "" });
  assert.strictEqual(m.ollamaUrl, "http://localhost:11434");
  assert.strictEqual(m.onboarded, false);
  assert.deepStrictEqual(m.blocklist, lib.DEFAULT_BLOCKLIST);
  assert.ok(!lib.isReady(m));
});

test("isReady rules", () => {
  const base = { onboarded: true, provider: "ollama", keys: {}, models: { ollama: "" } };
  assert.ok(!lib.isReady(base));
  base.models.ollama = "qwen2.5:7b";
  assert.ok(lib.isReady(base));
  assert.ok(!lib.isReady({ onboarded: true, provider: "openai", keys: { openai: "" }, models: { openai: "gpt-5-mini" } }));
});

test("isValidOllamaUrl", () => {
  assert.ok(lib.isValidOllamaUrl("http://localhost:11434"));
  assert.ok(lib.isValidOllamaUrl("http://127.0.0.1"));
  assert.ok(lib.isValidOllamaUrl("http://[::1]:8080"));
  assert.ok(!lib.isValidOllamaUrl("http://example.com"));
  assert.ok(!lib.isValidOllamaUrl("http://localhost.evil.com"));
  assert.ok(!lib.isValidOllamaUrl("https://localhost"));
});

test("toGeminiSchema strips additionalProperties at every depth without mutating", () => {
  const before = JSON.stringify(lib.SCHEMA);
  const g = lib.toGeminiSchema(lib.SCHEMA);
  assert.ok(!JSON.stringify(g).includes("additionalProperties"));
  assert.strictEqual(JSON.stringify(lib.SCHEMA), before);
  assert.ok(before.includes("additionalProperties"));
  assert.deepStrictEqual(g.required, ["rules", "note"]);
  assert.strictEqual(g.type, "OBJECT");
  assert.strictEqual(g.properties.rules.items.properties.selector.type, "STRING");
  assert.notStrictEqual(g, lib.SCHEMA);
});
