# AI Zap: real-site test results

> First run, before the outline fix. Its raw files are now in `raw/v1/`. See RESULTS.md for the retest.

- Date: 2026-11-28
- Model: `gemini-3.5-flash-lite` (Gemini free tier), called through the extension's own `providers.js` with the same prompt `background.js` builds.
- Machine: Mac, built-in browser pane (viewport about 800x600).

## Method

For each site the page was opened logged-out and left about 3 seconds to settle. The extension's own outline code (`content.js`) built the outline in the page, and that outline was saved to `raw/` unchanged. `run-zap.js` sent it to Gemini, and the returned selectors were checked with the extension's own `validate` rule (valid, matches at least 1 element, not too broad) and then applied as `display: none`. Before and after screenshots were judged by an AI agent, not a human.

Caveats on the method:
- The probe injected into the page was a trimmed copy of `make-probe.js` output. It keeps the `describe`, `visible`, `walk`, `buildOutline`, `validate` and `apply` code and the `isRandomClass` / `buildCss` helpers as-is, and drops the unused parts of `lib.js` and the storage refresh code. Outline text and validation behave the same.
- The outline files were copied by the agent from the page into files, then checked by character count against the length the page reported (all matched).
- The browser window is narrow (about 800 px), so some sites served a compact layout (notably Wikipedia).
- Four of the ten sites could not be tested at all (see "Skipped").
- Time is the Gemini call only (`ms` from `run-zap.js`, first try).

## Results

| # | Site | Request | Rules returned | Kept after checks | Elements hidden | Time (s) | Verdict | What happened |
|---|------|---------|----------------|-------------------|-----------------|----------|---------|---------------|
| 1 | youtube.com (home) | hide the Shorts shelf | 0 | 0 | 0 | 1.7 | Fail | The logged-out home page showed only "Try searching to get started" and no Shorts shelf, so the model correctly returned nothing; nothing could be hidden. Retry also returned 0 rules (2.0 s). |
| 2 | youtube.com (watch) | hide the comments and the recommended videos sidebar | 2 | 2 | 2 | 2.3 | Pass | `#secondary` and `#comments` both matched once and both were hidden; the player and title stayed. The outline was truncated inside the video player, but the model still guessed correct ids. Note: YouTube autoplayed a different video before the after screenshot; the page structure was the same. |
| 3 | reddit.com | hide the left sidebar | - | - | - | - | Skipped | The browser pane refuses to open reddit.com ("not allowed due to safety restrictions"). |
| 4 | en.wikipedia.org | hide the table of contents and the right side tools menu | 1 | 1 | 3 | 1.5 | Partial | `.vector-toc-landmark` hid the table of contents control. The tools menu was not hidden because the outline was truncated before it; the model said it could not find it. |
| 5 | stackoverflow.com | hide the right sidebar | - | - | - | - | Skipped | Cloudflare "Just a moment..." challenge page (HTTP 403). |
| 6 | github.com/mozilla/gecko-dev | hide the About sidebar on the right | 0 | 0 | 0 | 1.8 | Fail | The whole 15,000-character outline was the marketing mega-menu in the header, so the About sidebar never reached the model. It said so and returned nothing. Retry gave the same result (1.6 s). |
| 7 | amazon.com | hide sponsored results | - | - | - | - | Skipped | "Access restricted" page saying the agent violates the Conditions of Use; only a Continue button. Not clicked. |
| 8 | bbc.com/news | hide the top navigation menu | 2 | 2 | 2 | 1.9 | Pass | `header#bbc-header` and `nav#main-navigation-container` were hidden and the story layout moved up cleanly. Note this also hid the BBC logo and the Register / Sign In buttons, which are in the same header. |
| 9 | news.ycombinator.com | hide the footer | 0 | 0 | 0 | 2.0 | Fail | The footer exists (Guidelines / FAQ / Search box at the bottom) but the outline was cut off at story 17, so the model reported there was no footer. Retry gave the same result (1.9 s). |
| 10 | cnn.com | hide the header and any ad slots | - | - | - | - | Skipped | The page returned HTTP 451 "Content Unavailable For Legal Reasons" and showed nothing. |

## Totals

Passes: 2, Partials: 1, Fails: 3, Skipped: 4 (of 10 sites; 6 tested).
Median Gemini time over the 6 tested sites (first try): 1.8 s (range 1.5 to 2.3 s).
No call hit a rate limit or a busy error.

## Problems seen

1. **The outline is cut off before the part the user wants.** The outline cap (15,000 characters) is spent on the page top, so anything lower on the page is invisible to the model. This caused the GitHub fail (outline is all header menu, `raw/06-github.outline.txt`), the Hacker News fail (cut off at story 17 of 30, `raw/09-hackernews.outline.txt`), and the Wikipedia partial (cut off inside the table of contents, `raw/04-wikipedia.outline.txt`). The YouTube watch outline was also cut off inside the player (`raw/02-youtube-watch.outline.txt`) but that one passed anyway because the model guessed the stable ids `#secondary` and `#comments`. In every truncated case the model said honestly that it could not find the element rather than inventing a selector.
2. **Hidden menus fill the outline.** GitHub's dropdown menus and Wikipedia's collapsed menus are in the DOM and counted as visible, so they use up the budget. BBC (`raw/08-bbc.outline.txt`) also spent a large part of its outline on a hidden-by-default navigation drawer.
3. **Some requests had nothing to match.** The logged-out YouTube home page had no Shorts shelf (`raw/01-youtube-home.outline.txt`), so that Fail is about the page, not the model.
4. **Random class names did not cause a failure here, but the filter misses some.** The outline's random-class filter only catches `css-`/`sc-`/`jsx-` prefixes and mixed letters+digits, so purely alphabetic hashes like BBC's `gCqUYN` and GitHub's `Card__w-iBF7` still appear in the outline (`raw/08-bbc.outline.txt`, `raw/06-github.outline.txt`). The selectors that worked used ids and tags. No returned selector was invalid, and none was too broad.
5. **Broad requests can over-hide.** "Top navigation menu" on BBC also removed the logo and sign-in buttons because they share the header element (`raw/08-bbc.result.json`).

## Raw files

All in `docs/site-test/raw/`: `<nn>-<site>.outline.txt`, `.result.json`, `.validate.json` for each tested site (01, 02, 04, 06, 08, 09), plus `.result-retry.json` for the three Fails (01, 06, 09). Screenshots were judged live in the browser and were not saved as files. For the Fail rows with 0 rules, `validate.json` is an empty list because there were no selectors to check.
