# AI Zap: real-site test results (v2, after the outline fix)

> Second run. It retests the 6 sites that could be tested in the first run (`RESULTS-v1.md`, raw files in `raw/v1/`) after `content.js` was changed to build a smaller outline: 1-space indents, bare `div`/`span` wrappers left out, `aria-hidden` and `visibility:hidden` elements skipped, and, when the page is still over 15,000 characters, the deepest levels are dropped first (marked `…`) instead of cutting off the bottom.

- Date: 2026-11-28
- Model: `gemini-3.5-flash-lite` (Gemini free tier), called through the extension's own `providers.js` with the same prompt `background.js` builds.
- Machine: Mac, built-in browser pane (viewport about 800x600).

## v1 to v2

| # | Site | v1 verdict | v2 verdict | v1 outline reached target? | v2 outline reached target? |
|---|------|-----------|-----------|----------------------------|----------------------------|
| 1 | youtube.com (home) | Fail | Pass | n/a (no Shorts shelf on the page that day) | Yes (`ytd-rich-shelf-renderer`, shown collapsed as `…`) |
| 2 | youtube.com (watch) | Pass | Partial | No (cut off inside the player; the model guessed ids) | Sidebar: yes (`#secondary`, `#related`). Comments: no |
| 4 | en.wikipedia.org | Partial | Partial | ToC: partly. Tools menu: no | Yes, both (`nav.vector-toc-landmark`, `nav.vector-page-tools-landmark`) |
| 6 | github.com/mozilla/gecko-dev | Fail | Pass | No (all header menu) | Yes (About pane is in the outline) |
| 8 | bbc.com/news | Pass | Partial | Yes | Yes (same selectors as v1; judged by the stricter rubric, see below) |
| 9 | news.ycombinator.com | Fail | Pass | No (cut off at story 17) | Yes (footer `span.yclinks` and the links) |

The BBC row changed only because the verdict rule was applied as written for v2: the same two selectors as v1 hide the logo and the Register / Sign In buttons too, so it is Partial. The YouTube home row changed mostly because the page was different this time (it showed a Shorts shelf; in v1 it did not).

## Method

For each site the page was opened logged-out and left about 3 seconds to settle. The full, unchanged output of `tools/site-test/make-probe.js` (13,368 characters, with the real `lib.js` and `content.js` inside) was injected into the page with a single `javascript_tool` call (no chunking needed, and no page security policy blocked it on any of the 6 sites). The probe built the outline, and the outline was saved to `raw/` without changes. `run-zap.js` sent it to Gemini, the returned selectors were checked with the extension's own `validate` rule (valid, matches at least 1 element, not too broad), and then applied as `display: none`. Before and after screenshots were judged by an AI agent, not a human.

Caveats on the method:
- The outline text had to be carried from the page into a file by the agent. Each saved file was checked against the page by character count and a hash of the full text (all 6 match). The YouTube watch file and the GitHub file were first saved with lines missing, caught by that check, and fixed before the model was called (the first YouTube watch model call, 1.7 s, was made with the incomplete file and is discarded; the result in `raw/` and the time below are from the correct file).
- The browser window is narrow (about 800 px), so some sites served a compact layout (notably Wikipedia, which showed no side ToC or tools column).
- Time is the Gemini call only (`ms` from `run-zap.js`).
- Pages change between runs. The YouTube watch page autoplayed a different video before the probe ran (a live stream with a live chat panel), and Wikipedia showed a donation banner in the after screenshot that was not in the before one. Neither is caused by the hidden rules.
- Four of the ten sites were not tested at all (see "Skipped").

## Results

| # | Site | Request | Outline (chars) | Target in outline? | Rules returned | Kept after checks | Elements hidden | Time (s) | Verdict | What happened |
|---|------|---------|-----------------|--------------------|----------------|-------------------|-----------------|----------|---------|---------------|
| 1 | youtube.com (home) | hide the Shorts shelf | 12,930 | Yes (2 `ytd-rich-shelf-renderer` entries, collapsed) | 1 | 1 | 2 | 1.8 | Pass | `ytd-rich-section-renderer:has(ytd-rich-shelf-renderer)` matched two sections, both Shorts shelves (checked in the page), and both were hidden; the video grid stayed. |
| 2 | youtube.com (watch) | hide the comments and the recommended videos sidebar | 14,875 | Sidebar: yes. Comments: no | 1 | 1 | 1 | 1.5 | Partial | `ytd-watch-next-secondary-results-renderer` was hidden, so the recommended videos are gone. Comments were not hidden: they had not loaded yet (`#comments` was in the page at height 0 but not in the outline), and the model said so. The live chat panel (not comments) stayed. |
| 3 | reddit.com | hide the left sidebar | - | - | - | - | - | - | Skipped | See Skipped. |
| 4 | en.wikipedia.org | hide the table of contents and the right side tools menu | 7,995 | Yes, both | 2 | 2 | 4 | 1.8 | Partial | `nav.vector-toc-landmark` hid the table of contents control (3 matches). For the tools menu the model chose `div.vector-column-end` instead of the `nav.vector-page-tools-landmark` that was in the outline; that div held nothing visible, and the Page tools button at the right of the toolbar stayed. |
| 5 | stackoverflow.com | hide the right sidebar | - | - | - | - | - | - | Skipped | See Skipped. |
| 6 | github.com/mozilla/gecko-dev | hide the About sidebar on the right | 9,578 | Yes | 1 | 1 | 1 | 1.8 | Pass | `div.prc-PageLayout-PaneWrapper-pHPop` hid the whole right column and the file list widened. Judgement call: the same column also holds Contributors and Languages (below the fold), which went with it. |
| 7 | amazon.com | hide sponsored results | - | - | - | - | - | - | Skipped | See Skipped. |
| 8 | bbc.com/news | hide the top navigation menu | 14,973 | Yes | 2 | 2 | 2 | 2.0 | Partial | `header#bbc-header` and `nav#main-navigation-container` were hidden and the story layout moved up, but the BBC logo and the Register / Sign In buttons are in the same header and went too. |
| 9 | news.ycombinator.com | hide the footer | 8,499 | Yes | 1 | 1 | 1 | 1.8 | Pass | `table#hnmain tr:has(center > span.yclinks)` hid the Guidelines / FAQ / Search footer row; all 30 stories stayed. |
| 10 | cnn.com | hide the header and any ad slots | - | - | - | - | - | - | Skipped | See Skipped. |

## Totals

Passes: 3, Partials: 3, Fails: 0, Skipped: 4 (of 10 sites; 6 tested). v1 was 2 / 1 / 3 / 4.
Median Gemini time over the 6 tested sites: 1.8 s (range 1.5 to 2.0 s).
No call hit a rate limit or a busy error. No retries were needed (there were no Fails).

## Skipped (same as v1, not retried)

- #3 reddit.com: the browser pane refuses to open reddit.com ("not allowed due to safety restrictions").
- #5 stackoverflow.com: Cloudflare "Just a moment..." challenge page (HTTP 403).
- #7 amazon.com: "Access restricted" page saying the agent violates the Conditions of Use; only a Continue button, not clicked.
- #10 cnn.com: HTTP 451 "Content Unavailable For Legal Reasons", nothing shown.

## Problems seen

1. **The outline fix worked for the cut-off problem.** In v1 the target was missing from the outline on GitHub, Hacker News, YouTube watch and part of Wikipedia. In v2 the target appears in the outline on every row except YouTube comments (`raw/06-github.outline.txt`, `raw/09-hackernews.outline.txt`, `raw/04-wikipedia.outline.txt`). The cost is that deep parts of big pages are shown as `…` (for example `raw/01-youtube-home.outline.txt` shows each Shorts shelf only as a collapsed `ytd-rich-shelf-renderer …`), so the model sees where things are but not what is inside them. Gemini still picked a working selector for YouTube home from that.
2. **Content that has not loaded is not in the outline.** The YouTube comments are lazy-loaded below the player, so there was nothing to target (`raw/02-youtube-watch.result.json`, note field). The model reported this honestly. A scroll or wait before building the outline would be needed; that is a page-state issue, not an outline-size issue.
3. **The model picked the wrong element even when the right one was in the outline.** On Wikipedia `nav.vector-page-tools-landmark` was in the outline (`raw/04-wikipedia.outline.txt`, line 64), but Gemini returned `div.vector-column-end`, which is a valid selector that matches 1 element and so passes the checks, yet does not hide the tools menu (`raw/04-wikipedia.result.json`). The validation checks only that a selector matches something, not that it matches what the user asked for.
4. **Broad requests over-hide.** "Top navigation menu" on BBC returned the whole `header#bbc-header`, which includes the logo and sign-in buttons (`raw/08-bbc.result.json`). The same happened in v1. On GitHub the "About" request hid the whole right pane, including Contributors and Languages (`raw/06-github.result.json`).
5. **Hash-like class names still appear.** BBC (`raw/08-bbc.outline.txt`) and GitHub (`raw/06-github.outline.txt`) outlines still contain purely alphabetic hashes such as `gCqUYN` and `HeaderMktg`-style module names, because the random-class filter only catches `css-`/`sc-`/`jsx-` prefixes and mixed letters+digits. No returned selector used one, and no selector was invalid or too broad.

## Raw files

All in `docs/site-test/raw/`: `<nn>-<site>.outline.txt`, `.result.json`, `.validate.json` for each tested site (01, 02, 04, 06, 08, 09). There are no `-retry` files because there were no Fails. The v1 files are in `raw/v1/`. Screenshots were judged live in the browser and were not saved as files.
