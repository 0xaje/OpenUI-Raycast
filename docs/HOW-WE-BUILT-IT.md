# How we built it

This is the story of openui-raycast, from the first question to the last frame of the video. It is told in order, with
what we planned, what broke, what we changed and why. Every number in it comes from a test run or a live recording.

## The one-line idea

**AI still answers you with walls of text. We wanted the answer to arrive as the app itself.**

Raycast is where people already go with a question: one hotkey, then type. But an AI answer in Raycast is a block
of markdown. OpenUI Lang lets a model write a user interface instead of prose. Nobody had made OpenUI render in
Raycast (we checked openui.com/integrations and the Burn The Chat leaderboard: zero mentions). So the goal was
clear: ask in Raycast, and get a real Raycast List, Grid, Form or report back, built row by row while the model is
still writing.

## Why this was hard

Raycast is not a browser. There is no free layout, no `div`, no CSS. An extension can show exactly four kinds of
screen: `List`, `Grid`, `Detail` and `Form`, plus action panels and pushed screens. OpenUI Lang can describe almost
anything. So the core of the work is a **compiler**: it takes whatever the model wrote and turns it into the closest
honest Raycast screen, while the text is still arriving, without the selection jumping or a typed letter being lost.

We gave ourselves three rules from the start, taken from how the Renderer track is judged:

1. **Spec coverage** is measured by the official OpenUI Lang 1.0 test suite, not by our own examples.
2. **Streaming** has to be real: the screen fills in as the model writes, and streaming must end on exactly the
   screen a one-shot render gives.
3. **Code quality** means native to Raycast and easy to pick up: one install, one component, one hook.

And one rule for ourselves: **nothing faked.** Every screen in the video is a live recording. Test pictures never
count as evidence.

## The plan

| Phase | Goal | Done when |
|---|---|---|
| 0. Prove it can work | Five small probes inside Raycast for Windows | All five pass on screen |
| 1. One complete journey | Package, conformance harness, example extension | The official suite passes through our renderer |
| 2. Sponsors and depth | Every model source, Monid live data, Inspect Answer, charts | Each one has tests |
| 3. Everything without keys | Failures shown honestly, safety net, edit mode, docs | Checked by hand in Raycast |
| 4. Live round | Real keys, real answers, recordings | Every fault the camera finds is fixed with a test |
| 5. Launch | Repo, npm, video, post, submission | Only with the owner's yes |

## Step by step

### Step 0. Five probes before a single line of the product (18 Dec)

We didn't want to build on a guess, so we first wrote a throwaway extension (`spikes/raycast-probe`) and drove
it in Raycast for Windows 2.18:

- **Streaming List:** 40 rows at 100 ms each. No flicker, and a row selected mid-stream stayed selected while 29
  more arrived.
- **Form focus:** a sentence typed across 8 seconds while five more fields arrived (208 re-renders). Every
  character and the cursor survived.
- **Charts:** SVG and PNG images render in Detail markdown through `file://` URLs. Raw paths render nothing,
  silently. That became a rule.
- **Raycast AI:** `AI.ask` streamed 83 chunks.
- **lang-core inside Raycast:** the official streaming parser ran in Raycast's Node runtime and filled a List section
  by section.

Verdict: **go.** The probes also gave us the renderer's rules. For example, never show a placeholder row first,
because Raycast selects it and then follows it down the list (`spikes/raycast-probe/FINDINGS.md`).

### Step 1. Stand on OpenUI's own runtime

The easy path would have been our own little parser. We chose the opposite: `@openuidev/lang-core`'s
`createRendererRuntime`, the framework-free runtime OpenUI wrote for ports. Parsing, evaluation, `$variables`,
queries, mutations and action plans therefore behave exactly like OpenUI's reference renderer. OpenUI does the
real work, as the rules require. Our part is the part nobody else can do: mapping onto Raycast.

### Step 2. Let the official suite judge us

We copied OpenUI's conformance fixtures into the repo unchanged (MIT, with their licence). Then we ran them
through our whole pipeline: 59 Level-1 cases and 12 Level-2 interaction cases, typed and clicked through our
Raycast renderer (in tests, against a stand-in for Raycast's components). We never edited a fixture to make it pass. Result: **59/59, 59/59 through our standard
library, 12/12, and 58/58** programs streamed in chunks ending on the identical screen.

### Step 3. The compiler: `lower()`

Between lang-core and React sits a pure function. It takes the evaluated tree and returns a plain-data **Screen
model**: which Raycast screen, which sections, rows, fields, markdown and actions. It is pure, so every official
fixture has a snapshot of its screen, and the rules are written down in [lowering.md](lowering.md).

Two component libraries feed it:
- **`raycastLibrary`:** 34 components shaped like Raycast (List, Section, Item, Grid, Tile, Detail, Form fields,
  Tag, Stat, Table, BarChart, LineChart, …). It's the model's default because it gives the best screens.
- **`standardLibrary`:** OpenUI's general components (`Stack`, `Card`, `Table`, …), lowered onto Raycast by rule.
  It proves general OpenUI programs render too.

### Step 4. Streaming that feels native

- **Statement ids are the keys.** OpenUI statement ids become React keys and Raycast item ids, so the selection
  and the text being typed hold still while new rows stream in.
- **No fake rows.** The spec says an unresolved reference is left out, "not shown as a hole or skeleton". So we
  show Raycast's own loading bar and only real content.
- **Charts drawn to match the theme.** Bar and line charts are SVG files, written under the extension's support
  folder, in dark or light colours.

### Step 5. Models and live data

- **Model sources:** OpenUI Gateway, Nebius Token Factory, Raycast AI, any OpenAI-compatible API, and a replay
  source for samples. All are plain `fetch` plus server-sent events, with no SDK.
- **Monid:** live data reaches the screen only through OpenUI's own `Query()` and `Mutation()`. Monid's API has no
  spending cap, so every run is priced first with `/v1/inspect` and refused above the user's per-call limit.
  Mutations always need a user action.

### Step 6. Features that make it a product

- **Edit mode:** "Add a fourth laptop under €900". The model sends only the statements that change. lang-core's
  `mergeStatements` merges them, and the screen updates in place.
- **Honest failures:** if live data fails, the screen says so and offers Try Again. Placeholder values are never
  shown as real data. A screen that throws shows a message instead of crashing the command.
- **Remembered values:** reopen an answer with what you typed. Passwords are never saved.
- **UI Answers, the example extension:** *Ask with UI*, *Browse Examples* (hand-written samples replayed at model
  speed, no key needed) and *Inspect Answer* (source, timing, errors, edits and Monid cost).

### Step 7. Check it by hand, in the real app (18 Dec)

Tests passed, but we drove Raycast ourselves anyway, with every sample, in dark and light. That found **seven
faults** no test had caught. A dropdown ignored the answer's default (Raycast fixes a dropdown as controlled or
not on its first draw). Colour tiles were drawn as squares in a 4:3 grid. A table under a heading hid its column
names. Each was fixed, and each fix got a test where a test could show it.

### Step 8. The live round: real keys, real answers (18 and 19 Dec)

The owner typed the keys into Raycast's preferences. They never appeared in chat, in the repo or in a recording.
Then real answers:

- **Nebius** compared three light laptops: the list streamed in row by row, then the details and a side-by-side
  table.
- **Edit in place:** "Add a fourth laptop under €900" added exactly one laptop and kept the rest.
- **A meeting form:** what was typed and picked went back to the model, which drafted the invite from it.
- **Monid:** "What are people saying about Raycast on X?" showed a real post. Inspect Answer showed the cost:
  **$0.0076**, under the $0.01 limit.

Then we watched every recording frame by frame, at a quarter of a second per frame. The camera found **eight more
faults**:
- an edit flashed "Nothing to show" for a split second;
- a list inside a list drew nothing;
- the model copied the made-up laptops from our prompt's example;
- an item's details landed in the wrong slot and left the side panel nearly empty;
- and four smaller ones.

We fixed every one in the code, each with a test that fails without the fix. Then we checked again in Raycast. We
didn't hide any of them by cutting the video around them.

Not everything worked, and we wrote that down too. The **OpenUI Gateway**'s free models failed upstream that
day: a 403 from the provider's billing account, then an internal server error. Our key was valid. The rules say
"Any LLM", so Nebius answered the demo. Later that day we tried again and the Gateway answered live, a native
list of three laptops from its free model, so all three model services have now drawn a real screen.

### Step 9. The video, built like the product (19 Dec)

The video is told in captions. Words appear one by one, key words in ember, with
key caps for every shortcut. It opens on a wall of AI text that **burns away**, because the hackathon is called Burn
The Chat. The whole video is drawn by a script (`scripts/video/make_demo.py`) with FFmpeg, and the click, whoosh,
crackle and boom are synthesised there too. Any change is a rebuild, and nothing in it belongs to anyone else. It
runs 59.6 seconds.

### Step 10. Release (19 Dec)

The repo went public on GitHub, and the package went to npm as `openui-raycast` 0.1.0. The owner created the
npm account, turned on two-step login and approved the publish with a security key. A publish always reruns the
type check, every test and the build first. To prove it, we copied UI Answers into an empty folder, pointed it
at the npm package instead of the local one, and built it with Raycast's own tool. It built.

## What makes it special

- **First OpenUI renderer for Raycast**, and a native one: Raycast's own List, Grid, Detail, Form and action
  panels, not a web view.
- **Passes the official suite:** 59/59 and 12/12, with interactions typed and clicked through our rendered screens, plus
  58/58 streamed programs that end on the one-shot screen.
- **Streaming that respects the user:** the selection never jumps and typed text is never lost, proven in Raycast,
  not just in tests.
- **Edit in place** with OpenUI's own `mergeStatements`.
- **Live data with a hard limit:** every Monid call is priced first and refused above your per-call limit.
- **Honest by design:** failures are shown as failures, placeholders are never shown as data, and every screen in
  the demo is real.
- **Tested hard:** 393 tests, including adversarial ones (garbage input, unknown components, failing tools, a
  dropped stream, deep nesting, markdown injection).

## By the numbers

| | |
|---|---|
| Official Level-1 cases | 59/59 (and 59/59 through `standardLibrary`) |
| Official interaction cases | 12/12 |
| Programs streamed in chunks, ending on the one-shot screen | 58/58 |
| Tests | 393, all passing (19 Dec 2026) |
| Faults found by hand and by camera, all fixed | 7 + 8 |
| Package source / tests / example | about 3,300 / 2,000 / 630 lines of TypeScript |
| Live spend | Monid $0.0076; Nebius from free credits; Gateway $0 |

## What it felt like

Honestly? Like a race we wanted to win properly. Every time the tests went green, we opened Raycast anyway,
because a judge will open Raycast, not our test runner. And every time we watched a recording frame by frame, we
found something. That stung for a minute. Then it was the best part, because each fault became a fix and a test,
and the product got sturdier with each one. We said no to shortcuts that would have looked good: no mocked
screens, no edited fixtures, no cutting around a bug. We wanted to be able to stand behind every frame.

## How it was built

Designed and built by the owner with Claude (Anthropic) as engineering partner, through Claude Code. Commits Claude
wrote say so with a `Co-Authored-By` line. Working rules for humans and agents are in [AGENTS.md](../AGENTS.md).
Decisions and their reasons are in [DECISIONS.md](../DECISIONS.md), and status and proof in
[PROGRESS.md](../PROGRESS.md).
