"use strict";
// Provider adapters. Loaded in the background after lib.js. Never log or echo keys.

function parseRules(text) {
  let parsed;
  try { parsed = JSON.parse(text); } catch (e) { return { ok: false, error: "The model's response was not valid JSON." }; }
  if (!parsed || typeof parsed !== "object") return { ok: false, error: "The model's response was not valid JSON." };
  const rules = Array.isArray(parsed.rules) ? parsed.rules.filter((r) => r && typeof r.selector === "string") : [];
  return { ok: true, rules, note: typeof parsed.note === "string" ? parsed.note : "" };
}

// Sends a request. Returns { ok:true, data } or { ok:false, error }.
async function httpJson(name, url, init, extra) {
  let res;
  // Give up after a while so the popup never hangs on "Zapping…".
  const ms = (extra && extra.timeoutMs) || 60000;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try { res = await fetch(url, Object.assign({}, init, { signal: ctl.signal })); }
  catch (e) {
    if (ctl.signal.aborted) return { ok: false, error: name + " took longer than " + Math.round(ms / 1000) + " s. Try again, or pick a faster model." };
    return { ok: false, error: (extra && extra.networkError) || "Could not reach " + name + "." };
  }
  finally { clearTimeout(timer); }
  if (!res.ok) {
    if (extra && extra.statusError) {
      const custom = extra.statusError(res.status);
      if (custom) return { ok: false, error: custom };
    }
    if (res.status === 401 || res.status === 403) return { ok: false, error: "API key is invalid or lacks access" };
    if (res.status === 429) return { ok: false, error: "Rate limited or out of credit, try again shortly" };
    if (res.status === 503 || res.status === 529) return { ok: false, error: name + " is busy right now. Try again in a minute, or pick another model." };
    let msg = "";
    try {
      const j = await res.json();
      if (j && j.error) msg = typeof j.error === "string" ? j.error : (j.error.message || "");
    } catch (e) { /* ignore */ }
    return { ok: false, error: name + " error " + res.status + (msg ? ": " + msg : "") };
  }
  try { return { ok: true, data: await res.json() }; }
  catch (e) { return { ok: false, error: "Could not read the " + name + " response." }; }
}

const OLLAMA_HELP = "Could not reach Ollama. Make sure it's running and allows the extension: run  OLLAMA_ORIGINS=\"moz-extension://*\" ollama serve";

const PROVIDERS = {
  anthropic: {
    async zap({ key, model, system, userText, schema }) {
      const r = await httpJson("Claude", "https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": key,
          "anthropic-version": "2026-10-21",
          "anthropic-dangerous-direct-browser-access": "true"
        },
        body: JSON.stringify({
          model,
          max_tokens: 2000,
          output_config: { effort: "low", format: { type: "json_schema", schema } },
          system,
          messages: [{ role: "user", content: userText }]
        })
      });
      if (!r.ok) return r;
      const data = r.data;
      if (data.stop_reason === "refusal") return { ok: false, error: "The model refused this request." };
      if (data.stop_reason === "max_tokens") return { ok: false, error: "The response was cut off (max tokens). Try a narrower request." };
      const block = (data.content || []).find((b) => b && b.type === "text");
      if (!block) return { ok: false, error: "The API response had no text." };
      return parseRules(block.text);
    },
    async listModels({ key }) {
      const r = await httpJson("Claude", "https://api.anthropic.com/v1/models?limit=100", {
        headers: {
          "x-api-key": key,
          "anthropic-version": "2026-10-21",
          "anthropic-dangerous-direct-browser-access": "true"
        }
      });
      if (!r.ok) return r;
      return { ok: true, models: (r.data.data || []).map((m) => m && m.id).filter((x) => typeof x === "string") };
    }
  },

  openai: {
    async zap({ key, model, system, userText, schema }) {
      const r = await httpJson("OpenAI", "https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { "content-type": "application/json", "Authorization": "Bearer " + key },
        body: JSON.stringify({
          model,
          messages: [{ role: "system", content: system }, { role: "user", content: userText }],
          response_format: { type: "json_schema", json_schema: { name: "zap_rules", strict: true, schema } }
        })
      });
      if (!r.ok) return r;
      const choice = r.data.choices && r.data.choices[0];
      const message = choice && choice.message;
      if (!message) return { ok: false, error: "The OpenAI response had no message." };
      if (message.refusal) return { ok: false, error: "The model refused this request." };
      if (choice.finish_reason === "length") return { ok: false, error: "The response was cut off. Try a narrower request." };
      if (typeof message.content !== "string") return { ok: false, error: "The OpenAI response had no text." };
      return parseRules(message.content);
    },
    async listModels({ key }) {
      const r = await httpJson("OpenAI", "https://api.openai.com/v1/models", {
        headers: { "Authorization": "Bearer " + key }
      });
      if (!r.ok) return r;
      const bad = /audio|realtime|tts|transcribe|image|search|embedding/;
      const ids = (r.data.data || []).map((m) => m && m.id).filter((id) =>
        typeof id === "string" && /^(gpt-|o\d)/.test(id) && !bad.test(id));
      return { ok: true, models: ids.sort() };
    }
  },

  gemini: {
    async zap({ key, model, system, userText, schema }) {
      const id = String(model).replace(/^models\//, "");
      const r = await httpJson("Gemini",
        "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(id) + ":generateContent", {
          method: "POST",
          headers: { "content-type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents: [{ role: "user", parts: [{ text: userText }] }],
            generationConfig: { responseMimeType: "application/json", responseSchema: toGeminiSchema(schema) }
          })
        });
      if (!r.ok) return r;
      const data = r.data;
      if (data.promptFeedback && data.promptFeedback.blockReason) return { ok: false, error: "Gemini blocked this request." };
      const cand = data.candidates && data.candidates[0];
      if (!cand) return { ok: false, error: "The Gemini response had no candidates." };
      if (cand.finishReason === "SAFETY") return { ok: false, error: "Gemini blocked this request." };
      if (cand.finishReason === "MAX_TOKENS") return { ok: false, error: "The response was cut off. Try a narrower request." };
      const parts = (cand.content && cand.content.parts) || [];
      const text = parts.map((p) => (p && typeof p.text === "string" ? p.text : "")).join("");
      if (!text) return { ok: false, error: "The Gemini response had no text." };
      return parseRules(text);
    },
    async listModels({ key }) {
      const r = await httpJson("Gemini", "https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", {
        headers: { "x-goog-api-key": key }
      });
      if (!r.ok) return r;
      const ids = (r.data.models || [])
        .filter((m) => m && typeof m.name === "string" && /gemini/.test(m.name) &&
          !/(tts|image|robotics|computer-use|transcribe|embedding|banana)/.test(m.name) &&
          Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes("generateContent"))
        .map((m) => m.name.replace(/^models\//, ""));
      return { ok: true, models: ids };
    }
  },

  ollama: {
    async zap({ model, baseUrl, system, userText, schema }) {
      const base = String(baseUrl || DEFAULT_OLLAMA_URL).replace(/\/+$/, "");
      if (!isValidOllamaUrl(base)) return { ok: false, error: "Ollama URL must be http://localhost, http://127.0.0.1 or http://[::1]." };
      const r = await httpJson("Ollama", base + "/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          model, stream: false, format: schema,
          messages: [{ role: "system", content: system }, { role: "user", content: userText }]
        })
      }, { networkError: OLLAMA_HELP, statusError: (st) => (st === 403 ? OLLAMA_HELP : ""), timeoutMs: 180000 });
      if (!r.ok) return r;
      const text = r.data.message && r.data.message.content;
      if (typeof text !== "string") return { ok: false, error: "The Ollama response had no text." };
      return parseRules(text);
    },
    async listModels({ baseUrl }) {
      const base = String(baseUrl || DEFAULT_OLLAMA_URL).replace(/\/+$/, "");
      if (!isValidOllamaUrl(base)) return { ok: false, error: "Ollama URL must be http://localhost, http://127.0.0.1 or http://[::1]." };
      const r = await httpJson("Ollama", base + "/api/tags", {}, {
        networkError: OLLAMA_HELP, statusError: (st) => (st === 403 ? OLLAMA_HELP : "")
      });
      if (!r.ok) return r;
      return { ok: true, models: (r.data.models || []).map((m) => m && m.name).filter((x) => typeof x === "string") };
    }
  }
};
