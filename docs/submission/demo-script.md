# Demo video (59.6 seconds)

The final cut is built by `scripts/video/make_demo.py` from live recordings made in Raycast for Windows on
19 Dec 2026. Every Raycast screen in it is a real answer from Nebius, with live data from Monid. Nothing is mocked,
and no bug was cut around. It's told in captions: words appear one by one, key words in ember, and key caps show
every shortcut. The sound effects are synthesised by the script, so the video uses no third-party audio.

| # | Length | On screen | Caption |
|---|---|---|---|
| 1 | 5.0 s | A wall of AI chat text catches fire and burns away | AI still answers you with walls of text. |
| 2 | 3.4 s | Title: openui-raycast | So I burned the chat. · OpenUI Lang, drawn as native Raycast UI while it streams. |
| 3 | 5.7 s | Diagram: Raycast → model → lang-core → `lower()` → native UI, with Monid | Nebius writes it. openui-raycast draws it. Monid brings live data. |
| 4 | 3.2 s | Ask with UI: "Compare three light laptops under €1,300", Enter | Ask anything in Raycast. |
| 5 | 4.5 s | The List fills in row by row while the answer streams | The screen builds itself while the answer streams in. |
| 6 | 3.3 s | The side panel and details, with a table | Real Raycast details, tables and actions. No chat bubble. |
| 7 | 6.2 s | Ctrl + E, "Add a fourth laptop under €900", Ctrl + Enter | Change it in plain words. · Only that part is rewritten, in place. |
| 8 | 3.0 s | The same List, now with a fourth laptop | A fourth laptop under €900, added to the same screen. |
| 9 | 6.4 s | "What are people saying about Raycast on X?": a real post, through Monid | Live data: Monid pulls real posts from X. |
| 10 | 3.8 s | Inspect Answer: 1 Monid call, $0.0076 | The price is checked before every call. This one: $0.0076. |
| 11 | 9.5 s | A meeting form: typed, picked, submitted; the model drafts the invite from it | Ask for a meeting, get a real form. · What you type goes straight back to the model. |
| 12 | 5.6 s | Closing card | 59/59 spec programs · 326 tests (393 since) · built on @openuidev/lang-core · github.com/0xaje/OpenUI-Raycast · Burn The Chat 2026 · Renderer track |

Rebuild everything with `python scripts/video/make_demo.py`, or a few parts with `python scripts/video/make_demo.py 7 12`.
The recordings stay in the git-ignored `evidence/` folder.

## How it changed from the first plan

- **Nebius answered instead of the OpenUI Gateway**, whose free models failed upstream when the demo was recorded. The Gateway answered live later the same day (PROGRESS.md, A7).
- **The end card shows the results and the repo link**, not `npm i`: the video was made before the npm release.
- **The theme comparison and the coverage card were left out** to stay under a minute. Both are proven in the repo
  (PROGRESS.md, A11, and `npm run coverage:spec`).
