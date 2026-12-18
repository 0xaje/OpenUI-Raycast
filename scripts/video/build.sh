#!/usr/bin/env bash
# Join cards and captioned clips in order: build.sh <out-name> <part1.mp4> <part2.mp4> …   → evidence/<out-name>.mp4
# Parts must come from card.sh or caption.sh (same size, frame rate and audio format).
source "$(dirname "$0")/lib.sh"
out="$1"; shift
list="$(mktemp "$REVIEW/list.XXXXXX")"
for p in "$@"; do printf "file '%s'\n" "$(cd "$(dirname "$p")" && pwd -W 2>/dev/null || pwd)/$(basename "$p")" >> "$list"; done
ff -f concat -safe 0 -i "$list" -c copy -movflags +faststart "$EVIDENCE/$out.mp4"
ffprobe -v error -show_entries format=duration -of csv=p=0 "$EVIDENCE/$out.mp4" | awk '{printf "%s: %.1f s\n", "'"$out"'", $1}'
