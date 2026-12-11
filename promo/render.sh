#!/bin/sh
# Renders the promo video and every Chrome Web Store image into ../store/.
set -e
cd "$(dirname "$0")"
O=../store
# Soundtrack: synthesised by sound.mjs, levelled to -14 LUFS (YouTube's target).
mkdir -p out
node sound.mjs out/soundtrack-raw.wav
ffmpeg -loglevel error -y -i out/soundtrack-raw.wav -af loudnorm=I=-14:TP=-1:LRA=11 -ar 48000 -c:a aac -b:a 192k public/soundtrack.m4a
mkdir -p $O
for s in "shot-1-select 125" "shot-7-video 160" "shot-5-langs 70" "shot-2-rewrite 170" "shot-6-review 125" "shot-3-sync 150" "shot-4-free 100" "tile-small 60" "tile-marquee 60" "yt-thumb 0"; do
  set -- $s
  npx remotion still "$1" "$O/$1.png" --frame="$2" --log=error
done
# Extension icons (drawn in src/AppIcon.tsx), straight into the extension.
for n in 16 32 48 128; do npx remotion still "icon$n" "../icons/icon$n.png" --image-format=png --log=error; done
# The store rejects images with transparency: flatten to 24-bit PNG.
for f in $O/*.png; do ffmpeg -loglevel error -y -i "$f" -pix_fmt rgb24 "$f.tmp.png" && mv "$f.tmp.png" "$f"; done
npx remotion render Promo "$O/promo.mp4" --codec=h264 --crf=18 --log=error
