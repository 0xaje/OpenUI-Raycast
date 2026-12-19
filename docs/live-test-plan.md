# Live test plan

Every step leaves evidence. Screenshots go to `evidence/screens/<step>.png` (`scripts/video/shot.sh`), clips to
`evidence/clips/<step>.mp4` (`scripts/video/record.sh`), and each clip is checked with
`scripts/video/frames.sh`. `evidence/` is git-ignored. Only screenshots the owner has reviewed are copied into
`docs/media/` for the README.

A step passes only when the screenshot shows it. Any failure is fixed, retested and written in PROGRESS.md.

## Part A: in Raycast, no keys (Browse Examples replays samples)

| # | Check | Evidence |
|---|---|---|
| A1 | Browse Examples: every sample plays and streams in (List, Grid, Detail with chart, Form, standard-library dashboard) | one shot each, one clip of a List streaming |
| A2 | Selection stays put while rows stream; text typed into a Form while it streams is kept | clip |
| A3 | ↵ pushes a detail screen that keeps filling in | shot |
| A4 | Shortcuts: ⌘U Show Source, ⌘E Edit Answer, ⌘R Regenerate, Ctrl+1… on the model's actions; no clash with Raycast's own | shot of the action panel |
| A5 | Charts appear as images on Windows, in dark and in light | two shots |
| A6 | The whole set again in the light theme | shots |
| A7 | Ask with UI with no Gateway key: "OpenUI Gateway needs an API key", with Open Extension Preferences | shot |
| A8 | Model set to Raycast AI: answers with Pro, or the "needs Raycast Pro" message without it | shot |
| A9 | Inspect Answer and Open Again after a sample | shots |

## Part B: with keys (typed into UI Answers' preferences by the owner, never in chat)

| # | Check | Evidence |
|---|---|---|
| B1 | OpenUI Gateway (free model): the five Ideas questions, one each | shot each, clips for the demo |
| B2 | Edit Answer on a live answer: the screen updates in place | clip |
| B3 | Form submit sends the values; the next screen arrives | clip |
| B4 | Monid: "What are people saying about Raycast on X?" shows real posts; Inspect Answer shows the cost | shot of posts, shot of cost |
| B5 | Monid: inspect `apify /harvestapi/linkedin-post-search` and `apify /damilo/google-maps-scraper` (free); add them as tools only if their output fields and result limit are confirmed; retest | inspect output saved, shots |
| B6 | Monid limit: set the limit to $0.001 and check that a run is refused before it spends anything | shot |
| B7 | Nebius: one answer | shot |
| B8 | Raycast AI (Pro trial): one answer | shot |

## Part C: the demo video

Follow `docs/submission/demo-script.md`. Record each shot as its own clip with `scripts/video/record.sh`, then
build the cut with `scripts/video/make_demo.py` (it replaced the first toolkit: `caption.sh`, `card.sh`,
`build.sh`, kept for quick one-off clips). Check the final cut with `frames.sh` and keep it under a minute. The
owner reviews it before uploading.

## Results (18 and 19 Dec 2026, Raycast for Windows 2.18)

| # | Result |
|---|---|
| A1–A9 | ✅ Passed with the samples, in dark and light. Seven faults found and fixed first (PROGRESS.md, A16) |
| B1 | ✅ OpenUI Gateway, live later on 19 Dec: `google/gemini-4-hydrogen-free` streamed a native list, confirmed in Inspect Answer. Earlier that day its free models failed upstream (a 403 from the provider's billing account, then an internal server error; the `:free` models ask for credits or your own key). Nebius was used for every live answer instead |
| B2 | ✅ Edit Answer, "Add a fourth laptop under €900": one laptop added, the other rows kept, in place |
| B3 | ✅ The meeting form: values typed and picked were submitted, and the model drafted the invite from them |
| B4 | ✅ Monid: a real X post through `Query()`; Inspect Answer showed 1 call, $0.0076 (limit $0.01) |
| B5 | Not run (extra Monid tools are optional) |
| B6 | Not run with a real key; the refusal above the limit is covered by `test/monid.test.ts` |
| B7 | ✅ Nebius (`deepseek-ai/DeepSeek-V4.1-Flash-1017`): every live answer in the video |
| B8 | Raycast AI streamed in probe 4 (Pro trial); not repeated in the live round |
| C | ✅ The video is built by `scripts/video/make_demo.py` from these recordings (59.6 s) |

Eight more faults surfaced in the live round, all fixed (PROGRESS.md, A17). Screenshots and clips stay in the
git-ignored `evidence/` folder until the owner approves copying some into `docs/media/`.
