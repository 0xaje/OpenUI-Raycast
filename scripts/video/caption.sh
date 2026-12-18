#!/usr/bin/env bash
# Fit a clip to 1920×1080 on coal and add a caption bar: caption.sh <in.mp4> <out-name> <caption> [start s] [end s]
#   → evidence/clips/<out-name>.mp4 (trimmed to start–end when given; silent audio added so clips join cleanly)
source "$(dirname "$0")/lib.sh"
in="$1"; name="$2"; text="$3"; start="${4:-}"; end="${5:-}"
trim=(); [ -n "$start" ] && trim+=(-ss "$start"); [ -n "$end" ] && trim+=(-to "$end")
c="$(textfile "$text")"
vf="scale=w=$W:h=$((H-120)):force_original_aspect_ratio=decrease,pad=$W:$H:(ow-iw)/2:(oh-ih-120)/2:color=$COAL"
vf+=",drawbox=x=0:y=ih-120:w=iw:h=120:color=$COAL:t=fill,drawbox=x=0:y=ih-120:w=8:h=120:color=$EMBER:t=fill"
vf+=",drawtext=fontfile=$FONT_BOLD:textfile=$c:expansion=none:fontcolor=$PAPER:fontsize=44:x=60:y=h-60-text_h/2"
ff "${trim[@]}" -i "$in" -f lavfi -i "anullsrc=r=48000:cl=stereo" -vf "$vf" -map 0:v -map 1:a -shortest "${X264[@]}" -c:a aac "$CLIPS/$name.mp4"
echo "$CLIPS/$name.mp4"
