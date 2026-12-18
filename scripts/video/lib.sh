# Shared settings for the video scripts. Source this file; don't run it.
# Everything is written under evidence/ (git-ignored: screen captures can show private things).
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
EVIDENCE="$ROOT/evidence"
SHOTS="$EVIDENCE/screens"
CLIPS="$EVIDENCE/clips"
CARDS="$EVIDENCE/cards"
REVIEW="$EVIDENCE/review"
mkdir -p "$SHOTS" "$CLIPS" "$CARDS" "$REVIEW"

# Brand (docs/BRAND.md). Segoe UI stands in for Inter, which isn't installed.
COAL="0x16120F"; EMBER="0xFF5A1F"; SPARK="0xFFC24B"; PAPER="0xFBF7F2"; ASH="0x8C847D"
# Filter-ready (quoted, colon escaped) font paths.
FONT_BOLD="'C\\:/Windows/Fonts/seguisb.ttf'"
FONT="'C\\:/Windows/Fonts/segoeui.ttf'"
W=1920; H=1080; FPS=30
X264=(-c:v libx264 -preset veryfast -crf 18 -pix_fmt yuv420p -r "$FPS")

# Write text to a temp file for drawtext (no escaping problems with quotes, colons or commas).
# Prints a filter-ready path: Windows form (C:/…), colon escaped, quoted.
textfile() {
  local f w; f="$(mktemp "$REVIEW/text.XXXXXX")"; printf '%s' "$1" > "$f"
  w="$(cygpath -m "$f" 2>/dev/null || printf '%s' "$f")"
  printf "'%s'" "${w//:/\\:}"
}

ff() { ffmpeg -hide_banner -loglevel error -y "$@"; }
