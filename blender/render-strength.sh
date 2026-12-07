#!/usr/bin/env bash
set -euo pipefail

root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
workdir=${1:?Pass a scratch directory for the Blender project and frames}
mkdir -p "$workdir" "$root/public/strength"
workdir=$(cd "$workdir" && pwd)
export LIBGL_ALWAYS_SOFTWARE=${LIBGL_ALWAYS_SOFTWARE:-1}

blender -b -t 3 --factory-startup --python-exit-code 2 -P "$root/blender/strength.py" -- \
  --blend "$workdir/tempo-strength.blend" --still "$workdir/stills" --models "$root/public/strength"
for move in squat lunge calf-raise glute-bridge plank; do
  mkdir -p "$workdir/$move"
  blender -b "$workdir/tempo-strength.blend" -t 3 -S "$move" -o "$workdir/$move/frame-" -a
  ffmpeg -nostdin -hide_banner -loglevel error -y -framerate 24 \
    -i "$workdir/$move/frame-%04d.png" -c:v libx264 -profile:v main -preset slow \
    -crf 21 -pix_fmt yuv420p -movflags +faststart -an -threads 2 "$root/public/strength/$move.mp4"
  ffmpeg -nostdin -hide_banner -loglevel error -y -framerate 24 \
    -i "$workdir/$move/frame-%04d.png" -c:v libvpx-vp9 -crf 32 -b:v 0 \
    -pix_fmt yuv420p -an -threads 2 "$root/public/strength/$move.webm"
  ffmpeg -nostdin -hide_banner -loglevel error -y -i "$workdir/stills/$move.png" \
    -frames:v 1 -c:v libwebp -quality 86 "$root/public/strength/$move.webp"
done
