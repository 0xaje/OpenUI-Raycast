# Demo video script (about 1 minute)

**Built.** The final cut is made by `scripts/video/make_demo.py` (59.6 s, text only, word-by-word captions,
self-made sound effects) from the live recordings. The plan below was the starting point; the cut follows it
except where noted in the script: Nebius answered instead of the Gateway, and the end card shows the test
results instead of `npm i` (the package is not on npm yet); the repo link goes on it once the repo is public.


Recorded in Raycast with real model answers. Every shot is a real screen; nothing is mocked. Captions on screen,
no voice needed. Each shot is recorded as its own clip, so one retake doesn't need a new session.

Before recording:
- Raycast in the dark theme, a clean desktop, and notifications off.
- The UI Answers preferences set: OpenUI Gateway model, and the Monid key with a limit of $0.05.
- Run each question once beforehand, so the recording never shows a first-time setup screen.

| # | Length | What happens on screen | Caption |
|---|---|---|---|
| 1 | 4 s | Title card in ember on dark | openui-raycast: OpenUI Lang, rendered as native Raycast UI |
| 2 | 12 s | Ask with UI: "Compare three light laptops under €1,300". Rows stream into a native List with price tags. Press ↵ and the pushed Detail is still filling in | Native List, built while the answer streams |
| 3 | 8 s | ⌘E Edit Answer: "keep only the two lightest". The same screen updates in place | Edit mode: the model sends a patch, merged by statement name |
| 4 | 10 s | "Help me book a meeting with my team". Type a name while the form is still streaming; the text stays. ⌘↵ submits and the next screen arrives | Forms keep what you type; submit sends the values back |
| 5 | 12 s | "What are people saying about Raycast on X?". Posts load through Monid. Open Inspect Answer: Monid cost $0.003 | Live data from Monid, priced before every call |
| 6 | 6 s | A Detail report with a bar chart and table, in dark, then the same in light | Charts drawn to match Raycast's theme |
| 7 | 6 s | ⌘U Show Source on one answer, then the coverage card: 59/59 · 12/12 · 58/58 | Checked against the official OpenUI Lang 1.0 fixtures |
| 8 | 4 s | End card | npm i openui-raycast · Renderer track · Burn The Chat 2026 |

Backup clips, if a live shot fails on camera:
- Browse Examples replays. These must be captioned "sample replay", never shown as live.
- The failure screen: "Live data didn't load", with Try Again.
