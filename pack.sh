#!/bin/sh
# Builds dist/ai-translate-<version>.zip for the Chrome Web Store.
# The store refuses a manifest with "key" (it assigns its own), so it is stripped here.
set -e
cd "$(dirname "$0")"
node test.js >/dev/null 2>&1 || { echo "test.js failed: run node test.js"; exit 1; }
V=$(node -p "require('./manifest.json').version")
B=dist/build
rm -rf dist && mkdir -p $B
cp -R background.js content.js video.js lib.js ui.js game.js popup.html popup.js review.html review.js options.html options.js tokens.css icons fonts $B/
node -e "const m=require('./manifest.json');delete m.key;require('fs').writeFileSync('$B/manifest.json',JSON.stringify(m,null,2))"
(cd $B && zip -qrX ../ai-translate-$V.zip . -x '.*' icons/README.md)
rm -rf $B
echo "dist/ai-translate-$V.zip"
