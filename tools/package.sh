#!/usr/bin/env bash
# Builds ../ai-zap.xpi from runtime files only.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="../ai-zap.xpi"
rm -f "$OUT"
FILES=(manifest.json lib.js providers.js background.js content.js popup.js onboarding.js
       popup.html onboarding.html popup.css onboarding.css icons)
FILES+=(LICENSE)
if [ -f PRIVACY.md ]; then FILES+=(PRIVACY.md); else echo "Note: PRIVACY.md not found, skipping it." >&2; fi
zip -qr "$OUT" "${FILES[@]}"
echo "Built $OUT"
