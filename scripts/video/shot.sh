#!/usr/bin/env bash
# Screenshot as evidence: shot.sh <name> [x y w h]   → evidence/screens/<name>.png
source "$(dirname "$0")/lib.sh"
name="$1"; shift
region=()
if [ $# -eq 4 ]; then region=(-offset_x "$1" -offset_y "$2" -video_size "$3x$4"); fi
ff -f gdigrab "${region[@]}" -i desktop -frames:v 1 "$SHOTS/$name.png"
echo "$SHOTS/$name.png"
