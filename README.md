# AI Zap

A Firefox/Zen extension. Type what to hide on the current site in plain English. An AI model you choose turns it into CSS selectors, AI Zap hides those elements and remembers the rules per site.

![Before and after: hiding GitHub's About sidebar](docs/store-screenshots/1-before-after.png)

## Providers

Pick one in setup: **Claude** (Anthropic), **OpenAI**, **Gemini** (Google), or
**Ollama** (a model running on your own computer, free, nothing leaves your
device). Each provider keeps its own key and model, so you can switch without
pasting the key again. In settings, **Load models** lists what your account
offers, and **Test** checks the connection.

## Getting an API key

AI Zap uses your own key, which is billed by the provider (usually a fraction
of a cent per zap, and cached repeats are free). **Chat subscriptions don't
include API access:** Claude Pro, ChatGPT Plus and Google AI Pro are billed
separately from the API, so you need a key from the developer site below even
if you pay for one of those.

| Provider | Where to get a key | Cost | Suggested model |
|---|---|---|---|
| Gemini (Google) | [aistudio.google.com/apikey](https://aistudio.google.com/apikey): sign in with a Google account, then **Create API key** | Free tier, no card needed | `gemini-3.5-flash-lite` |
| Claude (Anthropic) | [platform.claude.com](https://platform.claude.com/): sign in, add credit under **Billing**, then **API Keys → Create Key** | Pay as you go | `claude-haiku-5-5` |
| OpenAI | [platform.openai.com/api-keys](https://platform.openai.com/api-keys): sign in, add credit under **Billing**, then **Create new secret key** | Pay as you go | `gpt-5-mini` |
| Ollama | No key needed | Free | see below |

Then open AI Zap's settings (in Zen or Firefox: `about:addons` → AI Zap → ⋯ →
Preferences), pick the provider, paste the key, and click **Test**.

Good to know:
- **Gemini free tier:** Google may use what you send on the free tier (the
  page outline and your request) to improve its products. Paid keys don't.
  See [PRIVACY.md](PRIVACY.md).
- Your key is stored only in your browser (`browser.storage.local`), not
  encrypted. Don't use AI Zap on a shared computer profile.
- Model names change often. If a model stops working, click **Load models**
  and pick a current one. Small, fast models work well for this.

## Using a local model (Ollama)

With Ollama the model runs on your computer: no key, no cost, and the page
outline never leaves your device. It's much slower than the cloud: in a quick
check on an Apple Silicon Mac, `qwen2.5:7b` took about 18 s for a small page,
and big pages take longer, versus about 2 s with Gemini. It also needs a few GB
of disk space and memory. The real-site results below used Gemini, not a local
model.

1. **Install Ollama** from [ollama.com/download](https://ollama.com/download),
   or on a Mac with Homebrew:
   ```bash
   brew install ollama
   ```
2. **Download a model.** `qwen2.5:7b` (about 4.7 GB, wants 8 GB or more of
   RAM) is the default. Very small models such as 1B ones often return wrong
   selectors.
   ```bash
   ollama pull qwen2.5:7b
   ```
3. **Let the extension talk to Ollama.** By default Ollama refuses requests
   from browser extensions. Start it with:
   ```bash
   OLLAMA_ORIGINS="moz-extension://*" ollama serve
   ```
   Keep that terminal open while you use AI Zap.

   If you use the Ollama **Mac app** instead, quit it, run the command
   below, then open the app again. This lasts until you restart the Mac, so
   run it again after a restart:
   ```bash
   launchctl setenv OLLAMA_ORIGINS "moz-extension://*"
   ```
   On Windows, set a user environment variable `OLLAMA_ORIGINS` to
   `moz-extension://*` and restart Ollama. On Linux with systemd, add
   `Environment="OLLAMA_ORIGINS=moz-extension://*"` to the service with
   `systemctl edit ollama`, then restart it.
4. **In AI Zap settings:** pick **Ollama**, leave the URL as
   `http://localhost:11434`, click **Load models**, pick your model, and click
   **Test**. It should say "Connected".

If Test says "Could not reach Ollama", Ollama isn't running or step 3 wasn't
applied. To stop Ollama using memory when you're done, run
`ollama stop qwen2.5:7b`, and `ollama rm qwen2.5:7b` deletes the model.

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
