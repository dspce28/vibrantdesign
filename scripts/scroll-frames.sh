#!/usr/bin/env bash
# Cut a film into the frame sequence used by the scroll-through landing.
#   scripts/scroll-frames.sh <video> <fps> <name> <start-end> [<start-end> ...]
# Each start-end (seconds) is one continuous shot; shots are joined in order.
# Writes public/media/scroll/<name>/{l,s}/0001.webp… and src/data/scroll-<name>.json
set -euo pipefail
video=$1; fps=$2; name=$3; shift 3
out="public/media/scroll/$name"
rm -rf "$out"; mkdir -p "$out/l" "$out/s"
sel=""; total=0; marks=""
for seg in "$@"; do
  a=${seg%-*}; b=${seg#*-}
  sel="${sel:+$sel+}between(t,$a,$b)"
  total=$(echo "$total + $b - $a" | bc -l)
  marks="${marks:+$marks, }$total"
done
chain="select='$sel',setpts=N/FRAME_RATE/TB,fps=$fps"
ffmpeg -v error -i "$video" -an -vf "$chain,scale=1280:-2" -c:v libwebp -quality 50 -start_number 1 "$out/l/%04d.webp"
ffmpeg -v error -i "$video" -an -vf "$chain,scale=720:-2" -c:v libwebp -quality 48 -start_number 1 "$out/s/%04d.webp"
count=$(ls "$out/l" | wc -l)
IFS=, read -r w h < <(ffprobe -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 "$out/l/0001.webp")
ends=$(for m in ${marks//,/ }; do printf '%.4f ' "$(echo "$m / $total" | bc -l)"; done | sed 's/ $//; s/ /, /g')
printf '{ "dir": "/media/scroll/%s", "count": %s, "width": %s, "height": %s, "shotEnds": [%s] }\n' "$name" "$count" "$w" "$h" "$ends" > "src/data/scroll-$name.json"
echo "$count frames → $out ($(du -sh "$out" | cut -f1))"
