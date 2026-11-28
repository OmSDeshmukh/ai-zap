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

Limits
Results depend on the model. A selector can stop matching when a site changes its layout; AI Zap then asks the model again.

## Categories
- Privacy and Security
- Appearance

## Tags
ad blocker alternative, hide elements, element hider, AI, CSS selectors, declutter, Claude, OpenAI, Gemini, Ollama, distraction free
