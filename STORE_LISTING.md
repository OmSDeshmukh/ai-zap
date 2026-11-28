# AI Zap: store listing

## Name
AI Zap

## Summary (250 characters or less)
Describe what to hide on a website in plain English. An AI model you choose (Claude, OpenAI, Gemini, or local Ollama) finds the CSS selectors and AI Zap hides those elements. Bring your own key. Rules are saved per site.

## Description
AI Zap hides parts of web pages for you. Open the popup, type what you want gone ("hide the comments and the trending sidebar"), and press Zap. An AI model works out the CSS selectors, AI Zap checks them against the page, and the matching elements disappear. The rules are saved per site, so the page stays tidy next time, and you can switch any rule off or delete it from the popup.

Supported providers
- Anthropic Claude
- OpenAI
- Google Gemini
- Ollama, which runs on your own computer (free, nothing leaves your machine)

Bring your own key
AI Zap has no server and no account. You paste your own API key for the provider you pick. It is stored only in this browser's extension storage. You also choose the model, and a Load models button lists what your account offers. A small, fast model is enough.

The cache saves money
Each request is remembered per site. Asking for the same thing again on the same site reuses the saved selectors with no API call. The cache is shared between providers, so a rule keeps working if you switch models. You can clear it in settings.

Sensitive sites are blocked by default
AI Zap is switched off on banking, payments, webmail, password managers and government sites. You can edit the list in settings.

Privacy summary
When you zap, an outline of the page (element names, some classes and attributes, and short text snippets) plus your request is sent directly from your browser to the provider you picked, using your own key. It is not sent to the AI Zap developer. With Ollama, nothing leaves your computer. Nothing is sent until you press Zap. Do not use AI Zap on pages that show private information. See the privacy policy for details.

Tested on real sites
Tested on YouTube, GitHub, Hacker News, Wikipedia and BBC News with Gemini's free tier: 3 of 6 requests fully worked, 3 partly worked, none failed, and a zap took about 2 seconds. The full results and raw data are public on GitHub.

Getting a key
Gemini has a free tier (aistudio.google.com/apikey). Claude and OpenAI keys are pay as you go; chat subscriptions such as Claude Pro or ChatGPT Plus don't include API access. Ollama needs no key. The GitHub README has step-by-step setup for each.

Limits
Results depend on the model. A selector can stop matching when a site changes its layout; AI Zap then asks the model again.

## Categories
- Privacy and Security
- Appearance

## Tags
hide elements, element hider, AI, CSS selectors, declutter, Claude, OpenAI, Gemini, Ollama, distraction free

## Links
- Homepage: https://github.com/OmSDeshmukh/ai-zap
- Support site: https://github.com/OmSDeshmukh/ai-zap/issues
- License: MIT

## Privacy policy
Paste the text of PRIVACY.md.

## Notes to reviewer
AI Zap sends data only when the user presses Zap in the popup, and only to the AI provider the user picked in settings, using the user's own API key. Nothing goes to the developer; there is no server. The first-run page (onboarding.html) explains what is sent and requires a tick box before setup can finish. Banking, email, password manager and government sites are blocked by default (DEFAULT_BLOCKLIST in lib.js).

What is sent: the site's hostname, the user's request, and a text outline of the page built in content.js (tag names, ids, a few class names and attributes, and up to 40 characters of visible text per element, capped at 15,000 characters). No form values, cookies or storage.

No remote code, no eval, no minified or bundled code, no third-party libraries. Source: https://github.com/OmSDeshmukh/ai-zap

To test without paying: create a free Gemini key at https://aistudio.google.com/apikey, open the add-on's preferences, choose Gemini, paste the key, click Test, tick the box and click Finish setup. Then open any news site, click the toolbar button, type "hide the footer" and press Zap. Alternatively, choose Ollama with a local Ollama server (no key).

The localhost and 127.0.0.1 permissions are only for the optional local Ollama server.
