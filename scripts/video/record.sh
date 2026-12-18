#!/usr/bin/env bash
# Record the screen: record.sh <name> <seconds> [x y w h]   → evidence/clips/<name>.mp4
# Each feature is its own clip, so a retake never needs a new session.
source "$(dirname "$0")/lib.sh"
name="$1"; secs="$2"; shift 2
region=()
if [ $# -eq 4 ]; then region=(-offset_x "$1" -offset_y "$2" -video_size "$3x$4"); fi
ff -f gdigrab -framerate "$FPS" -draw_mouse "${DRAW_MOUSE:-1}" "${region[@]}" -i desktop -t "$secs" "${X264[@]}" "$CLIPS/$name.mp4"
echo "$CLIPS/$name.mp4"
