#!/usr/bin/env bash
# Brand card: card.sh <name> <title> [subtitle] [seconds]   → evidence/cards/<name>.mp4 (+ .png)
source "$(dirname "$0")/lib.sh"
name="$1"; title="$2"; sub="${3:-}"; secs="${4:-4}"
t="$(textfile "$title")"
vf="drawbox=x=(iw-120)/2:y=ih/2-170:w=120:h=10:color=$EMBER:t=fill"
vf+=",drawtext=fontfile=$FONT_BOLD:textfile=$t:expansion=none:fontcolor=$PAPER:fontsize=76:x=(w-text_w)/2:y=h/2-120"
if [ -n "$sub" ]; then
  s="$(textfile "$sub")"
  vf+=",drawtext=fontfile=$FONT:textfile=$s:expansion=none:fontcolor=$SPARK:fontsize=40:x=(w-text_w)/2:y=h/2+10"
fi
vf+=",fade=t=in:st=0:d=0.4,fade=t=out:st=$(awk "BEGIN{print $secs-0.4}"):d=0.4"
ff -f lavfi -i "color=c=$COAL:s=${W}x${H}:r=$FPS:d=$secs" -f lavfi -i "anullsrc=r=48000:cl=stereo" -t "$secs" \
  -vf "$vf" "${X264[@]}" -c:a aac -shortest "$CARDS/$name.mp4"
ff -ss "$(awk "BEGIN{print $secs/2}")" -i "$CARDS/$name.mp4" -frames:v 1 "$CARDS/$name.png"
echo "$CARDS/$name.mp4"
