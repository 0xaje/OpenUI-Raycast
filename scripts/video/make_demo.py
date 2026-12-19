"""Build the ~1-minute demo video from the recordings in evidence/ (text only, no voice).

    python scripts/video/make_demo.py            # → evidence/demo.mp4
    python scripts/video/make_demo.py 3 5        # rebuild only segments 3 and 5, then join

Everything is drawn with FFmpeg: the burn opening, cards, word-by-word captions (key words in
ember), key caps, zooms and the sound effects (synthesised here, no third-party audio).
Inputs and outputs stay in the git-ignored evidence/ folder. See docs/BRAND.md for the colours.
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
EV = ROOT / "evidence"
CLIPS = EV / "clips"
SHOTS = EV / "screens"
OUT = EV / "demo"
OUT.mkdir(parents=True, exist_ok=True)
TXT = OUT / "text"
TXT.mkdir(exist_ok=True)

W, H, FPS = 1920, 1080, 30
COAL, EMBER, SPARK, PAPER, ASH = "0x16120F", "0xFF5A1F", "0xFFC24B", "0xFBF7F2", "0x8C847D"
BOX, EDGE = "0x221C18", "0x3A322C"
BOLD = "C:/Windows/Fonts/seguisb.ttf"
REG = "C:/Windows/Fonts/segoeui.ttf"
SYM = "C:/Windows/Fonts/seguisym.ttf"
X264 = ["-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p", "-r", str(FPS)]

# The Raycast window inside a 1920×1080 frame (recordings are 938×594).
WIN_W, WIN_H, WIN_X, WIN_Y = 1407, 891, 256, 36


def fpath(p: str | Path) -> str:
    """A path ready for a filter option: forward slashes, colon escaped, quoted."""
    return "'" + str(p).replace("\\", "/").replace(":", "\\:") + "'"


def ff(*args: str) -> None:
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *args], check=True)


_n = 0


def textfile(s: str) -> str:
    global _n
    _n += 1
    p = TXT / f"t{_n}.txt"
    p.write_text(s, encoding="utf-8")
    return fpath(p)


# ─── Measuring text (no PIL here): draw it, then let cropdetect find its right edge ───

CACHE = OUT / "widths.json"
_widths: dict[str, int] = json.loads(CACHE.read_text()) if CACHE.exists() else {}


def right_edge(text: str, font: str, size: int) -> int:
    key = f"{font}|{size}|{text}"
    if key not in _widths:
        f = Path(tempfile.mkstemp(suffix=".txt", dir=TXT)[1])
        f.write_text(text, encoding="utf-8")
        r = subprocess.run(
            ["ffmpeg", "-hide_banner", "-f", "lavfi", "-i", "color=black:s=3600x300:d=0.2", "-vf",
             f"drawtext=fontfile={fpath(font)}:textfile={fpath(f)}:fontsize={size}:fontcolor=white:x=100:y=60,"
             "cropdetect=limit=0.08:round=1:reset=0", "-frames:v", "2", "-f", "null", "-"],
            capture_output=True, text=True)
        x2 = [int(m) for m in re.findall(r"x2:(\d+)", r.stderr)]
        _widths[key] = (x2[-1] - 100 + 1) if x2 and x2[-1] > 100 else -1
        if _widths[key] <= 0:
            raise ValueError(f"can't measure {text!r}: use a bigger glyph")
        CACHE.write_text(json.dumps(_widths))
    return _widths[key]


def words_line(text: str, t0: float, y: int, size: int, keys: set[str] = frozenset(), *, font: str = BOLD,
               color: str = PAPER, key_color: str = EMBER, step: float = 0.11, until: float | None = None,
               x0: int | None = None, rise: int = 10) -> list[str]:
    """drawtext filters revealing a line word by word (centred unless x0), key words in ember."""
    words = [w for w in text.split(" ") if w]
    full = right_edge(text, font, size)
    left = x0 if x0 is not None else (W - full) // 2
    out = []
    for i, w in enumerate(words):
        at = 0
        for k in range(i + 1):
            at = text.index(words[k], at) + len(words[k])
        prefix = text[:at]
        x = left + right_edge(prefix, font, size) - right_edge(w, font, size)
        ts = t0 + i * step
        a = f"clip((t-{ts:.3f})/0.16\\,0\\,1)"
        col = key_color if w.strip(".,:;!?").lower() in keys else color
        en = f"gte(t\\,{ts:.3f})" + (f"*lt(t\\,{until:.3f})" if until is not None else "")
        out.append(
            f"drawtext=fontfile={fpath(font)}:textfile={textfile(w)}:fontsize={size}:fontcolor={col}"
            f":x={x}:y={y}+{rise}*(1-{a}):y_align=font:alpha='{a}':enable='{en}'")
    return out


def keycap(label: str, t0: float, dur: float = 1.3, *, x: int | None = None, y: int | None = None) -> list[str]:
    size = 40
    tw = right_edge(label, BOLD, size)
    bw, bh = tw + 64, 84
    x = x if x is not None else WIN_X + WIN_W - bw - 36
    y = y if y is not None else WIN_Y + WIN_H - bh - 90
    en = f"enable='between(t\\,{t0:.3f}\\,{t0 + dur:.3f})'"
    return [
        f"drawbox=x={x + 4}:y={y + 8}:w={bw}:h={bh}:color=black@0.55:t=fill:{en}",
        f"drawbox=x={x}:y={y}:w={bw}:h={bh}:color={BOX}:t=fill:{en}",
        f"drawbox=x={x}:y={y}:w={bw}:h={bh}:color={EMBER}:t=3:{en}",
        f"drawbox=x={x}:y={y + bh - 10}:w={bw}:h=10:color={EMBER}@0.35:t=fill:{en}",
        f"drawtext=fontfile={fpath(BOLD)}:textfile={textfile(label)}:fontsize={size}:fontcolor={PAPER}"
        f":x={x + 32}:y={y + (bh - size) // 2 - 6}:{en}",
    ]


def caption(text: str, t0: float, keys: set[str] = frozenset(), until: float | None = None) -> list[str]:
    return words_line(text, t0, 960, 52, keys, until=until)


# ─── Segments ───

SEGMENTS: list[dict] = []
CUES: list[tuple[str, float, float]] = []  # (sound, time within segment, volume) — made absolute later


def seg(fn):
    SEGMENTS.append({"name": fn.__name__, "fn": fn})
    return fn


WALL = (
    "Great question! When choosing a lightweight laptop under €1,300 there are many factors to consider, "
    "including weight, battery life, display quality, processor performance, memory, storage, port selection, "
    "keyboard comfort, build quality and after-sales support. Let's break each of these down in detail. "
    "First, weight: most ultraportables today weigh between 1.1 and 1.4 kg, although some models go lighter. "
    "Second, battery life varies widely depending on the chip, the screen and how you use the machine, so "
    "manufacturer claims should be taken with a grain of salt. Third, the display: OLED panels offer deeper "
    "blacks and richer colours, while IPS panels are often brighter and cheaper. Fourth, the processor: Apple "
    "M-series, Intel Core Ultra, AMD Ryzen and Snapdragon X chips all have different strengths. It is also "
    "important to think about memory, because 8 GB can feel limiting, and 16 GB is now a sensible minimum for "
    "most people. Storage is another consideration: 512 GB is comfortable for most users. In conclusion, the best "
    "laptop for you depends on your needs, your budget and your preferences. Here are three options you might "
    "consider, each with its own pros and cons, which I will now describe in several more paragraphs below. "
    "Option one offers excellent battery life and a premium build, but it may not suit everyone. Option two "
    "has a beautiful screen, though its battery is shorter. Option three is the most affordable, but there are "
    "some trade-offs you should be aware of before you decide. Would you like me to go into more detail?"
)


def wall_png() -> Path:
    p = OUT / "wall.png"
    lines, cur = [], ""
    for w in WALL.split(" "):
        if len(cur) + len(w) + 1 > 96:
            lines.append(cur)
            cur = w
        else:
            cur = f"{cur} {w}".strip()
    lines.append(cur)
    lines = (lines * 3)[:22]
    vf = [f"drawtext=fontfile={fpath(REG)}:textfile={textfile(l)}:fontsize=33:fontcolor={ASH}:x=110:y={70 + i * 44}"
          for i, l in enumerate(lines)]
    ff("-f", "lavfi", "-i", f"color=c={COAL}:s={W}x{H}", "-vf", ",".join(vf), "-frames:v", "1", str(p))
    return p


@seg
def s01_burn():
    """The wall of AI text, then it burns away from the bottom up."""
    d, b0, b1 = 5.0, 2.55, 4.55
    wall = wall_png()
    band = [f"drawbox=x=0:y=430:w={W}:h=170:color={COAL}@0.92:t=fill:enable='gte(t\\,0.25)'"]
    cap = words_line("AI still answers you with walls of text.", 0.35, 480, 64, {"walls"}, step=0.13)
    edge = (f"(270*1.12-270*1.24*clip((T-{b0})/{b1 - b0}\\,0\\,1)"
            "+9*sin(X/23+T*2)+5*sin(X/9.3-T*4)+2.2*sin(X/3.1+T*7)+1.2*sin(X/1.3-T*11))")
    g = (
        f"[0:v]{','.join(band + cap)},format=yuv444p[wall];"
        f"color=c=black:s=480x270:r={FPS}:d={d},format=gray,geq=lum='255*clip(({edge}-Y)/2.5\\,0\\,1)',"
        f"scale={W}:{H}:flags=bicubic[keep];"
        f"color=c=black:s=480x270:r={FPS}:d={d},format=gray,geq=lum='255*clip(1-abs(Y-{edge}+2)/7\\,0\\,1)+90*clip(1-abs(Y-{edge}-12)/22\\,0\\,1)',"
        f"scale={W}:{H}:flags=bicubic,split[g1][g2];"
        f"[g2]lut=y='val*val*val/65025'[core];"
        f"[wall][keep]alphamerge[wallA];"
        f"color=c={COAL}:s={W}x{H}:r={FPS}:d={d},format=yuv444p[bg];"
        f"color=c={EMBER}:s={W}x{H}:r={FPS}:d={d},format=yuv444p[em];[em][g1]alphamerge[emA];"
        f"color=c={SPARK}:s={W}x{H}:r={FPS}:d={d},format=yuv444p[sp];[sp][core]alphamerge[spA];"
        f"[bg][wallA]overlay=format=auto[a];[a][emA]overlay=format=auto[b];[b][spA]overlay=format=auto,"
        f"fade=t=in:st=0:d=0.25[v]"
    )
    CUES.extend([("crackle", b0 - 0.1, 0.9), ("whoosh", b1 - 0.35, 0.7)])
    return ["-loop", "1", "-framerate", str(FPS), "-t", str(d), "-i", str(wall)], g, d


@seg
def s02_title():
    d = 3.4
    vf = words_line("So I burned the chat.", 0.05, 470, 72, {"burned"}, step=0.14, until=1.35)
    tw = right_edge("openui-raycast", BOLD, 132)
    vf += [
        f"drawtext=fontfile={fpath(BOLD)}:textfile={textfile('openui-raycast')}:fontsize=132:fontcolor={PAPER}"
        f":x=(w-text_w)/2:y=360:alpha='clip((t-1.4)/0.25\\,0\\,1)':enable='gte(t\\,1.4)'",
        f"drawbox=x={(W - tw) // 2}:y=540:w='{tw}*clip((t-1.55)/0.45\\,0\\,1)':h=10:color={EMBER}:t=fill"
        f":enable='gte(t\\,1.56)'",
    ]
    vf += words_line("OpenUI Lang, drawn as native Raycast UI while it streams.", 2.0, 600, 46, {"native", "streams"},
                     font=REG, color=SPARK, key_color=PAPER, step=0.09)
    CUES.extend([("boom", 1.38, 0.9)])
    g = f"color=c={COAL}:s={W}x{H}:r={FPS}:d={d},{','.join(vf)},fade=t=out:st={d - 0.2}:d=0.2[v]"
    return [], g, d


@seg
def s03_how():
    d = 5.7
    bw, bh, gap, y = 360, 170, 80, 330
    x0 = (W - (4 * bw + 3 * gap)) // 2
    boxes = [("You ask", "in Raycast"), ("Nebius", "writes OpenUI Lang"),
             ("openui-raycast", "renders while it streams"), ("Raycast UI", "lists, forms, actions")]
    vf = words_line("How the pieces fit", 0.1, 190, 50, set(), color=SPARK, step=0.1)

    def box(x, yy, title, sub, t, accent=EMBER):
        en = f"enable='gte(t\\,{t:.2f})'"
        a = f"alpha='clip((t-{t:.2f})/0.18\\,0\\,1)'"
        return [
            f"drawbox=x={x}:y={yy}:w={bw}:h={bh}:color={BOX}:t=fill:{en}",
            f"drawbox=x={x}:y={yy}:w={bw}:h={bh}:color={EDGE}:t=2:{en}",
            f"drawbox=x={x}:y={yy}:w={bw}:h=6:color={accent}:t=fill:{en}",
            f"drawtext=fontfile={fpath(BOLD)}:textfile={textfile(title)}:fontsize=40:fontcolor={PAPER}"
            f":x={x}+({bw}-text_w)/2:y={yy + 46}:{a}:{en}",
            f"drawtext=fontfile={fpath(REG)}:textfile={textfile(sub)}:fontsize=30:fontcolor=0xC9C0B8"
            f":x={x}+({bw}-text_w)/2:y={yy + 104}:{a}:{en}",
        ]

    for i, (title, sub) in enumerate(boxes):
        t = 0.55 + i * 0.6
        x = x0 + i * (bw + gap)
        vf += box(x, y, title, sub, t)
        CUES.append(("pop", t, 0.55))
        if i:
            vf.append(f"drawtext=fontfile={fpath(BOLD)}:text='→':fontsize=64:fontcolor={EMBER}"
                      f":x={x - gap}+({gap}-text_w)/2:y={y + bh // 2 - 44}:enable='gte(t\\,{t - 0.12:.2f})'")
    mx = x0 + 2 * (bw + gap)
    vf += box(mx, y + bh + 90, "Monid", "live posts from X", 3.05, accent=SPARK)
    vf.append(f"drawtext=fontfile={fpath(SYM)}:text='↕':fontsize=64:fontcolor={SPARK}"
              f":x={mx}+({bw}-text_w)/2:y={y + bh + 8}:enable='gte(t\\,2.95)'")
    CUES.append(("pop", 3.05, 0.55))
    vf += words_line("Nebius writes it. openui-raycast draws it. Monid brings live data.", 3.5, 920, 48,
                     {"nebius", "openui-raycast", "monid"}, step=0.1)
    g = f"color=c={COAL}:s={W}x{H}:r={FPS}:d={d},{','.join(vf)},fade=t=in:st=0:d=0.2[v]"
    CUES.append(("whoosh", 0.0, 0.5))
    return [], g, d


def clip_seg(parts, zooms=(), captions=(), keys=(), still: Path | None = None, still_d: float = 0.0, extra=()):
    """A recording in its window: parts are (file, start, end); zooms are (t0, t1, z0, z1, (fx0, fy0), (fx1, fy1))."""
    inputs, labels = [], []
    if still:
        inputs += ["-loop", "1", "-framerate", str(FPS), "-t", str(still_d), "-i", str(still)]
        labels.append("[0:v]")
        d = still_d
    else:
        d = 0.0
        for i, (f, a, b) in enumerate(parts):
            inputs += ["-ss", str(a), "-t", str(b - a), "-i", str(CLIPS / f)]
            labels.append(f"[{i}:v]")
            d += b - a
    n = round(d * FPS)
    # Zoom: later keyframes take over from earlier ones; between them the view holds.
    zexpr, xexpr, yexpr = "1", "0.5", "0.5"
    for (t0, t1, z0, z1, (fx0, fy0), (fx1, fy1)) in zooms:
        p = f"clip((on/{FPS}-{t0})/{t1 - t0}\\,0\\,1)"
        e = f"({p}*{p}*(3-2*{p}))"
        cond = f"gte(on/{FPS}\\,{t0})"
        zexpr = f"if({cond}\\,{z0}+({z1}-{z0})*{e}\\,{zexpr})"
        xexpr = f"if({cond}\\,{fx0}+({fx1}-{fx0})*{e}\\,{xexpr})"
        yexpr = f"if({cond}\\,{fy0}+({fy1}-{fy0})*{e}\\,{yexpr})"
    cat = f"{''.join(labels)}concat=n={len(labels)}:v=1:a=0," if len(labels) > 1 else f"{labels[0]}"
    pre = "delogo=x=796:y=406:w=26:h=30," if still else ""
    win = (
        f"{cat}{pre}fps={FPS},scale={WIN_W * 2}:{WIN_H * 2}:flags=lanczos,"
        f"zoompan=z='{zexpr}':x='clip(({xexpr})*iw-iw/zoom/2\\,0\\,iw-iw/zoom)'"
        f":y='clip(({yexpr})*ih-ih/zoom/2\\,0\\,ih-ih/zoom)':d=1:s={WIN_W}x{WIN_H}:fps={FPS}[win]"
    )
    vf = []
    caps = list(captions)
    for j, (t, text, ks) in enumerate(caps):
        vf += caption(text, t, ks, until=caps[j + 1][0] - 0.02 if j + 1 < len(caps) else None)
    for (t, label) in keys:
        vf += keycap(label, t)
        CUES.append(("click", t, 0.8))
    vf += list(extra)
    g = (
        f"{win};color=c={COAL}:s={W}x{H}:r={FPS}:d={d:.3f},"
        f"drawbox=x={WIN_X + 10}:y={WIN_Y + 18}:w={WIN_W}:h={WIN_H}:color=black@0.6:t=fill[bg];"
        f"[bg][win]overlay={WIN_X}:{WIN_Y}:shortest=1,"
        f"drawbox=x={WIN_X - 1}:y={WIN_Y - 1}:w={WIN_W + 2}:h={WIN_H + 2}:color=0x4A403A:t=1"
        + ("," + ",".join(vf) if vf else "") + "[v]"
    )
    CUES.append(("tick", 0.0, 0.35))
    return inputs, g, d


LIST = (0.30, 0.30)
PANEL = (0.70, 0.45)


@seg
def s04_ask():
    return clip_seg(
        [("02-edit-answer.mp4", 5.4, 7.7), ("02-edit-answer.mp4", 8.0, 8.9)],
        zooms=[(0, 0.01, 1.0, 1.0, (0.5, 0.5), (0.5, 0.5))],
        captions=[(0.15, "Ask anything in Raycast.", {"anything"})],
        keys=[(1.75, "Enter")],
    )


@seg
def s05_stream():
    return clip_seg(
        [("02-edit-answer.mp4", 22.9, 27.4)],
        zooms=[(0.0, 1.2, 1.0, 1.3, (0.5, 0.5), LIST)],
        captions=[(0.1, "The screen builds itself while the answer streams in.", {"builds", "streams"})],
    )


@seg
def s06_details():
    return clip_seg(
        [("02-edit-answer.mp4", 27.4, 30.7)],
        zooms=[(0.0, 1.0, 1.3, 1.45, LIST, PANEL)],
        captions=[(0.1, "Real Raycast details, tables and actions. No chat bubble.", {"real", "no"})],
    )


@seg
def s07_edit():
    return clip_seg(
        [("02-edit-answer.mp4", 34.8, 38.2), ("02-edit-answer.mp4", 41.0, 43.8)],
        zooms=[(0.0, 0.01, 1.0, 1.0, (0.5, 0.5), (0.5, 0.5)), (3.3, 4.3, 1.0, 1.45, (0.5, 0.5), LIST)],
        captions=[(0.15, "Change it in plain words.", {"plain"}),
                  (3.4, "Only that part is rewritten, in place.", {"only", "place"})],
        keys=[(0.25, "Ctrl + E"), (2.75, "Ctrl + Enter")],
    )


@seg
def s08_added():
    return clip_seg(
        [("02-edit-answer.mp4", 62.7, 65.7)],
        zooms=[(0.0, 1.2, 1.45, 1.5, LIST, PANEL)],
        captions=[(0.1, "A fourth laptop under €900, added to the same screen.", {"fourth", "same"})],
    )


@seg
def s09_monid():
    return clip_seg(
        [("03-monid-live-posts.mp4", 4.3, 6.1), ("03-monid-live-posts.mp4", 42.2, 46.8)],
        zooms=[(0.0, 0.01, 1.0, 1.0, (0.5, 0.5), (0.5, 0.5)), (2.0, 3.2, 1.0, 1.3, (0.5, 0.5), (0.38, 0.2))],
        captions=[(0.15, "Live data: Monid pulls real posts from X.", {"monid", "real"})],
        keys=[(1.2, "Enter")],
    )


@seg
def s10_cost():
    return clip_seg(
        [], still=SHOTS / "05-inspect-monid-cost.png", still_d=3.8,
        zooms=[(0.0, 0.01, 1.0, 1.0, (0.5, 0.5), (0.5, 0.5)), (0.6, 2.0, 1.0, 1.7, (0.5, 0.5), (0.82, 0.76))],
        captions=[(0.15, "The price is checked before every call. This one: $0.0076.", {"checked", "$0.0076"})],
    )


@seg
def s11_form():
    return clip_seg(
        [("04-form-submit.mp4", 7.9, 9.5), ("04-form-submit.mp4", 13.7, 15.6),
         ("04-form-submit.mp4", 31.2, 33.2), ("05-form-result.mp4", 0.4, 4.4)],
        zooms=[(0.0, 0.01, 1.0, 1.0, (0.5, 0.5), (0.5, 0.5)), (1.7, 2.6, 1.0, 1.15, (0.5, 0.5), (0.5, 0.36)),
               (4.85, 5.45, 1.15, 1.0, (0.5, 0.36), (0.5, 0.5))],
        captions=[(0.15, "Ask for a meeting, get a real form.", {"real"}),
                  (5.55, "What you type goes straight back to the model.", {"straight", "back"})],
        keys=[(1.25, "Enter"), (5.05, "Enter")],
    )


@seg
def s12_close():
    d = 5.6
    vf = [
        f"drawtext=fontfile={fpath(BOLD)}:textfile={textfile('openui-raycast')}:fontsize=120:fontcolor={PAPER}"
        f":x=(w-text_w)/2:y=300:alpha='clip(t/0.3\\,0\\,1)'",
    ]
    tw = right_edge("openui-raycast", BOLD, 120)
    vf.append(f"drawbox=x={(W - tw) // 2}:y=470:w='{tw}*clip((t-0.15)/0.45\\,0\\,1)':h=9:color={EMBER}:t=fill"
              f":enable='gte(t\\,0.16)'")
    vf += words_line("59/59 spec\u00a0programs  •  325 tests  •  built on @openuidev/lang-core", 0.8, 540, 46,
                     {"59/59", "325"}, font=REG, step=0.1)
    vf += words_line("github.com/0xaje/OpenUI-Raycast", 1.9, 640, 44, {"github.com/0xaje/openui-raycast"}, font=BOLD,
                     key_color=SPARK, step=0.08)
    vf += words_line("Burn The Chat 2026  •  Renderer track", 2.4, 730, 34, set(), font=REG, color=ASH, step=0.08)
    g = f"color=c={COAL}:s={W}x{H}:r={FPS}:d={d},{','.join(vf)},fade=t=out:st={d - 0.9}:d=0.9[v]"
    CUES.extend([("whoosh", 0.0, 0.6), ("boom", 0.05, 0.8)])
    return [], g, d


# ─── Sounds (made here) ───

SOUNDS = {
    "click": ("aevalsrc='0.7*sin(2*PI*2100*t)*exp(-t*90)+0.35*(random(0)*2-1)*exp(-t*160)':s=48000:d=0.09", ""),
    "tick": ("aevalsrc='0.25*(random(0)*2-1)*exp(-t*200)':s=48000:d=0.05", ""),
    "pop": ("aevalsrc='0.6*sin(2*PI*(420+900*t)*t)*exp(-t*28)':s=48000:d=0.18", ""),
    "boom": ("aevalsrc='0.9*sin(2*PI*(38+50*exp(-t*6))*t)*exp(-t*3.2)':s=48000:d=1.4", ",lowpass=f=400"),
    "whoosh": ("anoisesrc=color=pink:r=48000:d=0.7:a=0.5", ",highpass=f=350,lowpass=f=2600,"
               "afade=t=in:d=0.35:curve=qsin,afade=t=out:st=0.35:d=0.35:curve=qsin"),
    "crackle": ("aevalsrc='(gt(random(0)\\,0.993))*(random(1)*2-1)*0.9+0.08*(random(2)*2-1)':s=48000:d=2.3",
                ",highpass=f=900,lowpass=f=6000,afade=t=in:d=0.3,afade=t=out:st=1.7:d=0.6"),
}


def build_audio(total: float, offsets: dict[str, float]) -> Path:
    sounds = {}
    for name, (src, post) in SOUNDS.items():
        p = OUT / f"sfx-{name}.wav"
        ff("-f", "lavfi", "-i", src, "-af", f"aformat=channel_layouts=mono{post}", str(p))
        sounds[name] = p
    drone = OUT / "drone.wav"
    ff("-f", "lavfi", "-i",
       f"aevalsrc='0.06*(sin(2*PI*55*t)+0.6*sin(2*PI*82.41*t)+0.35*sin(2*PI*110*t))*(0.75+0.25*sin(2*PI*0.18*t))'"
       f":s=48000:d={total:.2f}",
       "-af", f"lowpass=f=600,afade=t=in:d=2,afade=t=out:st={total - 2.5:.2f}:d=2.5", str(drone))
    inputs, chains = ["-i", str(drone)], ["[0:a]volume=0.8[a0]"]
    labels = ["[a0]"]
    for i, (name, at, vol) in enumerate(ABS_CUES, start=1):
        inputs += ["-i", str(sounds[name])]
        ms = max(0, int(at * 1000))
        chains.append(f"[{i}:a]volume={vol},adelay={ms}:all=1[a{i}]")
        labels.append(f"[a{i}]")
    graph = ";".join(chains) + f";{''.join(labels)}amix=inputs={len(labels)}:normalize=0:duration=first," \
                               f"volume=4,alimiter=limit=0.89,aformat=channel_layouts=stereo[out]"
    gfile = OUT / "audio.graph"
    gfile.write_text(graph, encoding="utf-8")
    out = OUT / "audio.wav"
    ff(*inputs, "-/filter_complex", str(gfile), "-map", "[out]", "-ar", "48000", str(out))
    return out


ABS_CUES: list[tuple[str, float, float]] = []


def main(only: set[int]) -> None:
    files, t = [], 0.0
    offsets = {}
    for i, s in enumerate(SEGMENTS, start=1):
        start = len(CUES)
        inputs, graph, d = s["fn"]()
        out = OUT / f"{i:02d}-{s['name']}.mp4"
        if not only or i in only or not out.exists():
            gfile = OUT / f"{i:02d}.graph"
            gfile.write_text(graph, encoding="utf-8")
            ff(*inputs, "-/filter_complex", str(gfile), "-map", "[v]", "-t", f"{d:.3f}", "-an", *X264, str(out))
            print(f"built {out.name} ({d:.1f} s)", flush=True)
        offsets[s["name"]] = t
        ABS_CUES.extend((n, t + at, v) for (n, at, v) in CUES[start:])
        files.append(out)
        t += d
    lst = OUT / "list.txt"
    lst.write_text("".join(f"file '{f.as_posix()}'\n" for f in files), encoding="utf-8")
    video = OUT / "video.mp4"
    ff("-f", "concat", "-safe", "0", "-i", str(lst), "-c", "copy", str(video))
    audio = build_audio(t, offsets)
    final = EV / "demo.mp4"
    ff("-i", str(video), "-i", str(audio), "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a",
       "192k", "-shortest", "-movflags", "+faststart", str(final))
    print(f"{final} — {t:.1f} s")


if __name__ == "__main__":
    main({int(a) for a in sys.argv[1:]})
