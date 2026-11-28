Store screenshots. `popup-demo.html` and `settings-demo.html` render the real
popup and settings pages with `mock-browser.js` standing in for the extension
API (demo data, no key). `before-after.html` frames two real screenshots of a
zap on GitHub. Serve the `ai-zap` folder over http and capture at 1280x800,
for example with headless Firefox:
`firefox --headless --screenshot out.png --window-size=1280,800 <url>`.
Output lives in `docs/store-screenshots/`.
