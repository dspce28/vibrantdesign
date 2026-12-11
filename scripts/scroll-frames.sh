#!/usr/bin/env bash
# Turn a clip into the frame sequence used by the scroll-through landing.
#   scripts/scroll-frames.sh <video> <start-seconds> <duration-seconds> [fps=12] [name=office]
# Writes public/media/scroll/<name>/{l,s}/0001.webp… and src/data/scroll-<name>.json
set -euo pipefail
video=$1; start=$2; dur=$3; fps=${4:-12}; name=${5:-office}
out="public/media/scroll/$name"
rm -rf "$out"; mkdir -p "$out/l" "$out/s"
ffmpeg -v error -ss "$start" -t "$dur" -i "$video" -vf "fps=$fps,scale=1600:-2" -c:v libwebp -quality 62 -start_number 1 "$out/l/%04d.webp"
ffmpeg -v error -ss "$start" -t "$dur" -i "$video" -vf "fps=$fps,scale=800:-2" -c:v libwebp -quality 58 -start_number 1 "$out/s/%04d.webp"
count=$(ls "$out/l" | wc -l)
IFS=, read -r w h < <(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 "$out/l/0001.webp")
printf '{ "dir": "/media/scroll/%s", "count": %s, "width": %s, "height": %s }\n' "$name" "$count" "$w" "$h" > "src/data/scroll-$name.json"
echo "$count frames → $out ($(du -sh "$out" | cut -f1))"
