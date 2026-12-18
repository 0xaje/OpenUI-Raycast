#!/usr/bin/env bash
# Contact sheet of a clip, to check it by eye: frames.sh <clip.mp4> [one frame every N s]
#   → evidence/review/<clip>-sheet.png (up to 4×4 frames with timestamps)
source "$(dirname "$0")/lib.sh"
clip="$1"; every="${2:-1}"
base="$(basename "${clip%.*}")"
stamp="drawtext=fontfile=$FONT:text='%{pts\\:hms}':x=8:y=8:fontsize=28:fontcolor=white:box=1:boxcolor=black@0.6"
ff -i "$clip" -vf "fps=1/$every,scale=640:-2,$stamp,tile=4x4:padding=6:color=$COAL" -frames:v 1 "$REVIEW/$base-sheet.png"
echo "$REVIEW/$base-sheet.png"
