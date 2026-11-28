# AI Zap

A Firefox/Zen extension. Type what to hide on the current site in plain English. An AI model you choose turns it into CSS selectors, AI Zap hides those elements and remembers the rules per site.

## Providers

Pick one in setup, each with its own key and model: Anthropic Claude, OpenAI, Google Gemini, or Ollama (local, no key). Use **Load models** to list what your account offers, and **Test** to check the connection.

Ollama setup: start it with `OLLAMA_ORIGINS="moz-extension://*" ollama serve` so it accepts requests from the extension.

## Tested on real sites

Tested on 28 November 2026 with `gemini-3.5-flash-lite` (free tier), using the
extension's own outline, prompt, provider and selector-check code. Pages were
logged out, and an AI agent judged the before and after screenshots.

| Site | Request | Result |
|---|---|---|
| YouTube home | hide the Shorts shelf | ✅ Pass |
| Hacker News | hide the footer | ✅ Pass |
| GitHub repo page | hide the About sidebar | ✅ Pass (also hides Contributors and Languages, which share the pane) |
| YouTube video | hide comments and recommended videos | ◐ Sidebar hidden; comments hadn't loaded yet, so they weren't in the outline |
| Wikipedia article | hide the contents and the tools menu | ◐ Contents hidden; for the tools menu the model picked the wrong element |
| BBC News | hide the top menu | ◐ Menu hidden, plus the logo and sign-in buttons in the same header |

**3 pass, 3 partial, 0 fail** out of 6 sites. A zap took about 1.8 s. Reddit,
Stack Overflow, Amazon and CNN blocked the automated test browser, so they
weren't tested.

A first run found that big pages were cut off before the part you asked about
(3 fails). After the outline fix, GitHub and Hacker News passed. YouTube home
passed too, but it also showed a Shorts shelf this time, which it hadn't the
first time. BBC and the YouTube video went from pass to partial: BBC because
it was judged more strictly, and the video page because the comments hadn't
loaded. Full details, and the raw
outline, response and check for every site:
[docs/site-test/RESULTS.md](docs/site-test/RESULTS.md) and the first run in
[RESULTS-v1.md](docs/site-test/RESULTS-v1.md).

Known limits: content that loads only when you scroll isn't in the outline yet,
and the checks confirm a selector matches something, not that it is the right
thing. If a zap hides too much, untick that rule in the popup.

## Load it in Zen

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on** and pick `manifest.json`.
3. It stays loaded until Zen restarts. The setup page opens on first install; choose a provider, add a key and finish setup.

## What gets sent

When you zap, an outline of the page (element names, a few classes and attributes, and 40-character text snippets, max 15,000 characters; on big pages the deepest details are dropped first) plus your request goes directly from your browser to the provider you picked (nothing goes to the AI Zap developer; with Ollama nothing leaves your computer). Nothing is sent on blocked sites (banking, email, password managers, government, and so on; editable in settings). Your API keys stay in `browser.storage.local`.

## Cache

Each request is normalized (lowercase, trimmed, punctuation stripped) and stored per site. Repeating a request on the same site reuses the cached selectors with no API call. The cache is shared across providers. Clear it in settings.

## Tests

`node --test` (run from this folder). The real-site test scripts are in `tools/site-test/`.

## Packaging

`bash tools/package.sh` builds `../ai-zap.xpi`. `node tools/make-icons.js` regenerates the PNG icons. Store text is in `STORE_LISTING.md`.
