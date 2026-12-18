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

Follow `docs/submission/demo-script.md`. Record each shot as its own clip, caption it with
`scripts/video/caption.sh`, and join the parts with `scripts/video/build.sh`. The cards come from
`scripts/video/card.sh`. Check the final cut with `frames.sh` and keep it to about a minute. The owner reviews
it before uploading.
