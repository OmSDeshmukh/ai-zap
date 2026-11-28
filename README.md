# AI Zap

A Firefox/Zen extension. Type what to hide on the current site in plain English. an AI model you choose turns it into CSS selectors, AI Zap hides those elements and remembers the rules per site.

## Providers

Pick one in setup, each with its own key and model: Anthropic Claude, OpenAI, Google Gemini, or Ollama (local, no key). Use **Load models** to list what your account offers, and **Test** to check the connection.

Ollama setup: start it with `OLLAMA_ORIGINS="moz-extension://*" ollama serve` so it accepts requests from the extension.

## Load it in Zen

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on** and pick `manifest.json`.
3. It stays loaded until Zen restarts. The setup page opens on first install; choose a provider, add a key and finish setup.

## What gets sent

When you zap, an outline of the page (element names, a few classes and attributes, and 40-character text snippets, max 15,000 characters) plus your request goes directly from your browser to the provider you picked (nothing goes to the AI Zap developer; with Ollama nothing leaves your computer). Nothing is sent on blocked sites (banking, email, password managers, government, and so on; editable in settings). Your API keys stay in `browser.storage.local`.

## Cache

Each request is normalized (lowercase, trimmed, punctuation stripped) and stored per site. Repeating a request on the same site reuses the cached selectors with no API call. The cache is shared across providers. Clear it in settings.

## Tests

`node --test` (run from this folder)

## Packaging

`bash tools/package.sh` builds `../ai-zap.xpi`. `node tools/make-icons.js` regenerates the PNG icons. Store text is in `STORE_LISTING.md`.
