# AI Zap Privacy Policy

Last updated: 28 November 2026

## The short version

- **The AI Zap developer collects nothing.** AI Zap has no servers, no
  accounts, no analytics, no tracking and no ads.
- **Your settings stay in your browser.** That includes your API keys, your
  rules, your cache and your history.
- **When you click Zap, data goes only to the AI provider you picked.** It
  goes straight from your browser to that provider, using your own key. It
  never passes through the developer.
- **If you pick Ollama, nothing leaves your computer.**

## What AI Zap stores, and where

AI Zap keeps these items in your browser's extension storage
(`browser.storage.local`) on your own device:

| Item | Why |
|---|---|
| Your chosen AI provider, model, and API keys | To send your zap requests |
| Hiding rules for each website | To keep hiding things you zapped |
| A cache of past requests and their answers | So repeat requests are free and instant |
| Your last 50 requests (site + text you typed) | For the "Recent" shortcuts |
| Your blocklist of sensitive sites | To keep AI Zap off those sites |

None of this is sent to the developer or anyone else. You can delete it at any
time: use **Clear cache** in settings, **Restore all** in the popup, or remove
the extension. Removing the extension deletes all of it.

## What gets sent when you zap

AI Zap only sends data when **you** type a request and click **Zap**. Nothing
is sent in the background, and nothing is sent on sites in your blocklist.

When you zap, AI Zap sends:

1. **Your request**, for example "hide comments".
2. **The website's address** (domain only, such as `youtube.com`).
3. **A short outline of the page**: element names, a few attributes, and
   the first few words of visible text in each element. It's capped at about
   15,000 characters. It does **not** include form inputs, passwords,
   cookies, or anything you typed into the page.

This goes **directly** to the provider you chose, under that provider's own
privacy policy:

- Anthropic (Claude): https://www.anthropic.com/legal/privacy
- OpenAI: https://openai.com/policies/privacy-policy
- Google (Gemini): https://policies.google.com/privacy. **Note:** on the free
  tier of the Gemini API, Google's terms say it may use what you send
  (here, the page outline and your request) to improve its products. Paid
  keys don't. See https://ai.google.dev/gemini-api/terms
- Ollama: runs on your own computer, so no data leaves your device.

The provider sends back CSS selectors, and AI Zap uses them to hide those
parts of the page.

## Sensitive sites

AI Zap is switched off by default on banking, payment, email, password
manager, account sign-in and government sites. You can edit this list in
settings. We still recommend not zapping any page that shows private
information.

## Your API keys

Your keys are stored only in your browser's extension storage, and they're
sent only to the provider each key belongs to. AI Zap never logs keys or
shows them in error messages. The storage isn't encrypted, so anyone with
access to your computer's browser profile could read them. Use a key you
can revoke, and set a spending limit with your provider.

## Children

AI Zap is not directed at children and collects no personal information from
anyone.

## Changes

If this policy changes, the new version will ship with an extension update,
and this date will change.

## Contact

Questions, bugs or ideas: open an issue at
https://github.com/OmSDeshmukh/ai-zap/issues
