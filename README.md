<div align="center">

<img src="examples/ui-answers/assets/icon.png" width="96" alt="openui-raycast icon: three ember rows arriving one after another" />

# openui-raycast

### AI answers, rendered as native Raycast UI, while they stream.

**Built for [Burn The Chat 2026](https://burnthechat.com), the OpenUI buildathon** · Renderer track *(Firestarter)* · Best Use of Monid

![Spec](https://img.shields.io/badge/OpenUI%20Lang%201.0-59%2F59%20%C2%B7%2012%2F12-FF5A1F)
[![CI](https://github.com/0xaje/OpenUI-Raycast/actions/workflows/ci.yml/badge.svg)](https://github.com/0xaje/OpenUI-Raycast/actions/workflows/ci.yml)
![Tests](https://img.shields.io/badge/tests-393%20passing-2FBF71)
[![npm](https://img.shields.io/npm/v/openui-raycast?color=FF5A1F&label=npm)](https://www.npmjs.com/package/openui-raycast)
![Built on](https://img.shields.io/badge/built%20on-%40openuidev%2Flang--core%201.3.1-16120F)
![Raycast](https://img.shields.io/badge/tested%20on-Raycast%20for%20Windows%202.18-FF6363)
![License](https://img.shields.io/badge/license-MIT-8C847D)

**[▶ Watch the 1-minute demo](https://youtu.be/P37s8ca5dy4)** · **[Try it with no key](#try-it-in-two-minutes)** · **[How we built it](docs/HOW-WE-BUILT-IT.md)** · **[Guides](docs/GUIDE.md)**

<br />

<img src="docs/media/streaming.gif" width="720" alt="A live answer from Nebius: the question is typed into Raycast, 'Building the answer…' shows, then a native list of three laptops and its side panel fill in while the model is still writing" />

<sub>A live, unedited answer from Nebius in Raycast for Windows: a native List and side panel, built row by row while the model is still writing. Only the waiting time before the first row is cut.</sub>

</div>

---

## The problem

AI still answers you with **walls of text**. Ask "which laptop should I buy?" and you get paragraphs to read,
compare in your head and copy from. Raycast is where many people already go with a quick question: one hotkey,
then type. Yet even there, an AI answer is a block of markdown.

[OpenUI Lang](https://openui.com) fixes the language side: a model writes a *user interface* instead of prose.
But somebody has to **draw** that interface on each platform. When we started, Raycast had no OpenUI renderer: it
wasn't on [openui.com/integrations](https://openui.com/docs/integrations), and the Burn The Chat leaderboard had
zero mentions of it (18 Dec 2026).

## What we built

**openui-raycast** is a renderer. A model writes OpenUI Lang; openui-raycast turns it into **real Raycast
screens** while the text is still arriving:

| You ask | You get, natively | Shown |
|---|---|---|
| "Compare three light laptops under €1,300" | A **List** with price tags and a side panel, plus a side-by-side table | live, below |
| "Help me book a meeting with my team" | A **Form** with real fields; what you type goes back to the model | live, below |
| "What are people saying about Raycast on X?" | **Live posts** pulled through Monid, priced before the call | live, below |
| "Plan a 3-day trip to Lisbon" | A **Grid** of tiles that open details | sample in Browse Examples |
| A quarterly report | A **Detail** with a chart drawn to match your theme, a table and metadata | sample in Browse Examples |

It's two things in one repo:
1. **[`openui-raycast`](https://www.npmjs.com/package/openui-raycast)**, a TypeScript package on npm that any Raycast extension can use: one hook and
   one component.
2. **UI Answers**, a complete Raycast extension built on it, with three commands: *Ask with UI*, *Browse
   Examples* and *Inspect Answer*.

## Why it's special

- **First OpenUI renderer for Raycast**, as far as we could find, and a *native* one. It draws Raycast's own
  List, Grid, Detail, Form and action panels, not a web view in a box.
- **It passes OpenUI's own exam.** The official OpenUI Lang 1.0 suite gives **59/59** Level-1 cases and
  **12/12** interactions, and **58/58** programs, streamed in chunks, end on exactly the one-shot screen. No
  fixture was ever edited.
- **Streaming that respects you.** Rows append in place, the selection never jumps, and text you type is never
  lost, even while the form is still arriving. Proven in Raycast, not just in tests.
- **Edit in place.** Say "add a fourth laptop under €900". The model sends only the statements that change,
  OpenUI's `mergeStatements` merges them, and the same screen updates.
- **Live data with a hard limit.** Every Monid call is priced before it runs and refused above your per-call
  limit (set it to 0 for no paid calls). Mutations need a button press.
- **Honest by design.** Failures are shown as failures. Placeholder values are never passed off as data. A
  broken screen shows a message instead of crashing the command.
- **Nothing faked.** Every screen in the demo and in this README is a real, live answer. Every fault the camera
  found was fixed with a test, never cut around.

## See it

<table>
<tr>
<td width="50%"><img src="docs/media/edit.gif" alt="Edit Answer: 'Add a fourth laptop under €900' is typed and applied; the same list keeps its three laptops and gains a fourth, the Acer Aspire 14 AI at €849" /><br /><sub><b>Edit in place, live.</b> "Add a fourth laptop under €900": the same screen gains one row, and the rest stay put.</sub></td>
<td width="50%"><img src="docs/media/form.gif" alt="A meeting form streams in field by field, a title is typed, and the form is submitted; the model drafts the invite from the typed values" /><br /><sub><b>A form, live.</b> The fields stream in, you type, and what you typed goes back to the model.</sub></td>
</tr>
</table>

<table>
<tr>
<td width="50%"><img src="docs/media/list.png" alt="A native Raycast list of three light laptops with price tags and battery life, from a live Nebius answer" /><br /><sub><b>Compare.</b> A native List with tags and a "Decide" section, from a live Nebius answer.</sub></td>
<td width="50%"><img src="docs/media/comparison.png" alt="A side-by-side table of three laptops: price, weight, chip, RAM, display, battery" /><br /><sub><b>Go deeper.</b> Enter pushes a Detail: a side-by-side table with metadata.</sub></td>
</tr>
<tr>
<td><img src="docs/media/edit.png" alt="The same laptop list after an edit, now with a fourth laptop, the Acer Aspire 14 AI at €849, and its details in the side panel" /><br /><sub><b>Edit in place.</b> Ctrl+E, "Add a fourth laptop under €900": one row added, the rest kept.</sub></td>
<td><img src="docs/media/monid.png" alt="A Raycast list showing a real, recent post about Raycast on X, fetched through Monid" /><br /><sub><b>Live data.</b> A real post from X, fetched through Monid by an OpenUI <code>Query()</code>.</sub></td>
</tr>
<tr>
<td><img src="docs/media/inspect.png" alt="Inspect Answer: the OpenUI Lang the model wrote, with metadata showing 1 Monid call costing $0.0076" /><br /><sub><b>Inspect.</b> The exact OpenUI Lang the model wrote, and what it cost: 1 Monid call, $0.0076.</sub></td>
<td><img src="docs/media/form-result.png" alt="A meeting invite drafted by the model from the values typed into a form: time, duration, location and agenda" /><br /><sub><b>Forms.</b> The values you type go back to the model, which drafts the invite from them.</sub></td>
</tr>
</table>

<sub>All screenshots and GIFs: Raycast for Windows 2.18, dark theme, 18–19 Dec 2026, live answers from Nebius
(`deepseek-ai/DeepSeek-V4.1-Flash-1017`) and Monid. The GIFs are cut from the same recordings, with only waiting time
removed. The only other change: the mouse pointer was removed from the Inspect picture.</sub>

## Demo

<a href="https://youtu.be/P37s8ca5dy4"><img src="docs/media/video.png" width="640" alt="Watch the 1-minute demo on YouTube: Burn the chat. AI answers as native Raycast UI" /></a>

**[▶ Watch on YouTube](https://youtu.be/P37s8ca5dy4)**: 59.6 seconds, told in captions, every Raycast screen a live recording. The video is built from the
recordings by [`scripts/video/make_demo.py`](scripts/video/make_demo.py), with the shot list in
[docs/submission/demo-script.md](docs/submission/demo-script.md).

## How it works

```mermaid
flowchart LR
  Q["You ask in Raycast"] --> S["Model<br/>Nebius · OpenUI Gateway · Raycast AI"]
  S -- "OpenUI Lang, streamed" --> R["lang-core runtime<br/>parse · state · queries · actions"]
  R -- "evaluated tree" --> L["lower()<br/>tree → Screen model"]
  L --> V["Native Raycast UI<br/>List · Grid · Detail · Form"]
  V -- "button pressed" --> R
  R -- "Query / Mutation" --> M["Monid<br/>live data, priced first"]
  M --> R
  R -- "@ToAssistant / Edit Answer" --> S
```

1. **The model writes OpenUI Lang.** `useOpenUIStream` sends your question with a system prompt generated from the
   component library, and collects the answer as it streams.
2. **OpenUI's runtime runs it.** `@openuidev/lang-core` parses the text so far, evaluates it, and keeps form state,
   `$variables`, queries and action plans, exactly like OpenUI's reference renderer.
3. **Our compiler, `lower()`, maps it onto Raycast.** Raycast has no free layout, only four kinds of screen. So
   a pure function turns the evaluated tree into a plain-data *Screen model*: which screen, which sections, rows,
   fields, markdown and actions. The rules are in [docs/lowering.md](docs/lowering.md).
4. **Raycast draws it, again and again.** Rows keep their OpenUI statement ids, so Raycast keeps your selection
   and your typed text as new rows arrive, at most 10 redraws a second.
5. **Actions come back.** A button runs its action plan. `@ToAssistant` asks the model for the next screen, Edit
   Answer asks for a patch, and `Query`/`Mutation` reach Monid.

This is the kind of program the model writes. It's the real one behind the Monid screenshot, shortened:

```
root = List([results], "Search Raycast posts on X")
posts = Query("search_x_posts", {query: "Raycast", maxItems: 20}, {items: []})
results = Section("Latest on X", @Each(posts.items, "p",
  Item(p.text, "@" + p.author, [Note(p.likes + "", "Heart")], "Person",
    [Button("Open Post", @OpenUrl(p.url)), Button("Copy Text", @Copy(p.text))])))
```

## What we used, and why it matters

| Technology | What it is | Why it matters here |
|---|---|---|
| **[OpenUI Lang 1.0](https://openui.com)** | A compact language for models to write user interfaces instead of prose | The input. Everything the model says becomes UI |
| **[`@openuidev/lang-core`](https://www.npmjs.com/package/@openuidev/lang-core) 1.3.1** | OpenUI's official, framework-free parser and runtime (`createRendererRuntime`, `mergeStatements`) | OpenUI does the real work, so state, queries and actions behave exactly like the reference. We didn't write our own parser |
| **OpenUI Lang 1.0 conformance fixtures** | OpenUI's official test programs, copied unchanged (MIT) | The judge's yardstick for "spec coverage", run through our whole pipeline |
| **[Raycast](https://raycast.com) + `@raycast/api` 2.18** | The launcher, and its React API for native screens | The platform. Native List, Grid, Detail and Form, with action panels and shortcuts |
| **React 19 + TypeScript 5.9** | The UI runtime Raycast uses; a strictly typed codebase | Raycast extensions are React. Types keep the package easy to pick up |
| **Zod 4** | Schemas for each component's props | Defines both libraries, and the prompt that teaches the model is generated from them |
| **[Nebius Token Factory](https://tokenfactory.nebius.com)** | Hosted open models with an OpenAI-compatible API | Answered every live screen in the demo, quickly and every time |
| **[OpenUI Gateway](https://openui.com)** | OpenUI's own model service, which can correct output against the library while it streams | The default source. Supported and tested (its free models failed upstream on 19 Dec, see [Status](#status)) |
| **Raycast AI** | Raycast's built-in models (`AI.ask`) | A no-key option for Raycast Pro users |
| **[Monid](https://monid.ai)** | A tool layer: one API for thousands of live-data tools | Live data behind OpenUI's `Query()`/`Mutation()`, priced with `/v1/inspect` before every run |
| **Vitest + Testing Library + jsdom** | Test runner, rendering helpers and a browser-like environment | 393 tests, including the official suite and adversarial cases |
| **tsup** | A small bundler | Builds the package (ESM plus type definitions) |
| **FFmpeg + Python** | Video tools | The demo video is drawn by a script: captions, key caps and self-made sound effects |
| **Claude Code** (Anthropic) | An AI engineering partner | Built with the owner; Claude's commits say so with `Co-Authored-By` |

## Try it in two minutes

You need **Node 22.22.2+** and **Raycast** (Raycast for Windows 2.18+, where we tested everything, or macOS,
which uses the same extension API but which we haven't tested ourselves).

```sh
git clone https://github.com/0xaje/OpenUI-Raycast.git
cd OpenUI-Raycast
export OPENUI_TELEMETRY_DISABLED=1   # optional: lang-core's install script sends anonymous stats otherwise
npm install
npm run build
cd examples/ui-answers
npm install
npm run dev
```

Raycast opens **UI Answers**:

| Command | What it does | Key needed? |
|---|---|---|
| **Browse Examples** | Hand-written sample answers, labelled as samples and replayed at model speed: List, Grid, Form, a report with a chart | **No. Start here** |
| **Ask with UI** | Ask anything; the answer arrives as a Raycast screen | A model key in the preferences. Nebius gave every live answer in our demo |
| **Inspect Answer** | The last answer's OpenUI Lang, timing, problems, the edit, and the Monid cost | No |

On every answer: **⌘E** edits it in place, **⌘U** shows the source, **⌘R** regenerates. On Windows, use Ctrl.
Step-by-step guides for keys, Monid and the rest: **[docs/GUIDE.md](docs/GUIDE.md)**.

## Use it in your own extension

```tsx
import { getPreferenceValues } from "@raycast/api";
import { OpenUIView, nebius, useOpenUIStream } from "openui-raycast";

export default function Command() {
  const { apiKey } = getPreferenceValues<{ apiKey: string }>(); // a password preference in your manifest
  const answer = useOpenUIStream({ source: nebius({ apiKey }), messages: [{ role: "user", content: "Plan a trip to Lisbon" }] });
  return <OpenUIView response={answer.response} isStreaming={answer.isStreaming} isWaiting={answer.isWaiting} />;
}
```

That's the whole integration: one hook, one component. Install it from [npm](https://www.npmjs.com/package/openui-raycast) inside your extension:

```sh
npm install openui-raycast @openuidev/lang-core@1.3.1 zod
```

- **Two libraries.** `raycastLibrary` (the default) has 34 components shaped like Raycast. `standardLibrary` holds
  OpenUI's general components, mapped onto Raycast by rule.
- **Any model.** `nebius()`, `openUIGateway()`, `raycastAI()`, `openAICompatible()` and `replay()`. All are plain
  `fetch` plus server-sent events, with no SDK.
- **Live data.** `createMonid({ apiKey, maxCostUsd })` gives tools for `Query()` and `Mutation()`.
- **Your own actions.** `hostActions` adds your buttons to every action panel.
- **Testable.** `lower(tree)` is pure, so you can snapshot your screens without Raycast.

## Spec coverage: the evidence

From `npm run coverage:spec`, against the official OpenUI Lang 1.0 fixtures:

| Check | Result |
|---|---|
| Level 1 cases (58 programs + 1 library check), reference setup | **59/59** |
| Level 1 cases through this package's `standardLibrary` | **59/59** |
| Level 2 interactions, typed and clicked through the Raycast renderer | **12/12** |
| Every program rendered as Raycast UI; streaming ends on the one-shot screen | **58/58** |

The 59 Level-1 cases cover all 8 areas of the spec: actions, editing, entry, errors, evaluation, grammar, state and
streaming. All **393 tests** pass (`npm test`, 19 Dec 2026). The fixtures are copied unchanged from
[thesysdev/openui](https://github.com/thesysdev/openui/tree/b8aa7986387325157c811a0bf2cb11e50ce156a0/spec/fixtures/1.0)
(MIT, licence included) and are never edited to make a test pass.

## Streaming quality: measured, not just shown

From `npm run report:streaming`. Every official program and every Browse Examples sample is streamed **one
character at a time**, and the screen is read after every character: about 10,000 screens in all.

| Measure | Official programs (58) | Samples shaped like real answers (6) |
|---|---|---|
| A row or field removed while streaming | **0** | **0** |
| Rows or fields reordered while streaming | **0** | **0** |
| Screen type switched while streaming | 3 | 1 |
| First content on screen, median | after **50%** of the text | after **12%** of the text |

How we got the zeros: the first run of this report found 5 official programs whose rows flickered. A half-written
expression such as `m[` was briefly read as empty values, so rows appeared, vanished and came back. While an
answer streams, a cut-off expression at the very end is now held back until its next characters arrive. Text
inside a string is never held back, so words still appear as they are written. The test fails if any row is ever
removed or reordered again.

The screen switches are honest too. They only happen with the general components, where the screen type is chosen
from what has arrived so far (a text-only start shows as a page, then becomes a list when the list arrives).
Answers written for Raycast name their screen first (`List`, `Grid`, `Detail`, `Form`), so they never switch.

### For the judges: where to look

| Criterion | What to check | Where |
|---|---|---|
| **Spec coverage** | The four results above, reproducible with one command | `npm run coverage:spec` · [conformance.test.ts](packages/openui-raycast/test/conformance.test.ts) · [interactions.test.tsx](packages/openui-raycast/test/interactions.test.tsx) |
| **Streaming** | Stable ids, no fake rows, no flicker (measured), stream equals one-shot, typed text survives | `npm run report:streaming` · [streaming-quality.test.tsx](packages/openui-raycast/test/streaming-quality.test.tsx) · [render-fixtures.test.tsx](packages/openui-raycast/test/render-fixtures.test.tsx) · the GIF above · [probe findings](spikes/raycast-probe/FINDINGS.md) |
| **Code quality** | A pure compiler, one hook, one component, strict TypeScript, adversarial tests | [src/lower](packages/openui-raycast/src/lower) · [docs/lowering.md](docs/lowering.md) · [adversarial.test.tsx](packages/openui-raycast/test/adversarial.test.tsx) |
| **Install and example** | Clone, install and run, following this README only (checked on a fresh clone) | [Try it](#try-it-in-two-minutes) · [examples/ui-answers](examples/ui-answers) |
| **Best Use of Monid** | Live data only through `Query`/`Mutation`, priced first, shown in the demo | [src/tools/monid.ts](packages/openui-raycast/src/tools/monid.ts) · [monid.test.ts](packages/openui-raycast/test/monid.test.ts) |

## Proven live, not just in tests

On 18 and 19 Dec 2026, in Raycast for Windows, with real keys:

- **Nebius** compared three light laptops: the list streamed in, then the details and a side-by-side table.
- **Edit in place:** "Add a fourth laptop under €900" added one laptop and kept the rest.
- **A meeting form:** the typed values went back to the model, which drafted the invite from them.
- **Monid:** a real post from X, at a cost of **$0.0076**, under a $0.01 limit.
- **OpenUI Gateway:** later on 19 Dec, the Gateway's free model (`google/gemini-4-hydrogen-free`) answered the
  same laptop question with a native list of three laptops and a comparison, confirmed in Inspect Answer.

Then we watched every recording frame by frame. It found **eight faults** no test had caught. Before that, a
check by hand in Raycast had found **seven**. All fifteen were fixed, each with a test where a test could show it.
The full list is in [PROGRESS.md](PROGRESS.md).

## How we built it

| Step | What happened |
|---|---|
| 0. Probe | Five throwaway probes inside Raycast for Windows before any product code. All passed, and they set the renderer's rules |
| 1. Foundation | Built on OpenUI's own runtime instead of a homemade parser |
| 2. The exam | The official suite through our pipeline: 59/59, 12/12, 58/58 |
| 3. The compiler | `lower()`: a pure function from OpenUI to Raycast's four screens, with a snapshot per fixture |
| 4. Streaming | Statement ids as keys, no placeholder rows, charts drawn to the theme |
| 5. Models and data | Nebius, Gateway, Raycast AI, any OpenAI-compatible API; Monid priced before every call |
| 6. Product | Edit mode, honest failures, remembered values, and the UI Answers extension |
| 7. Hand check | Every sample, dark and light, in the real app: 7 faults found and fixed |
| 8. Live round | Real keys, real answers, frame-by-frame review: 8 more faults found and fixed |
| 9. Video | A script draws the whole video from live recordings, in under a minute |
| 10. Release | Public repo, then npm with two-step login, proven by building UI Answers against the npm copy |

The full story, with what broke and how it felt: **[docs/HOW-WE-BUILT-IT.md](docs/HOW-WE-BUILT-IT.md)**.

## Safety and privacy

- Keys are Raycast password preferences. They're sent only to their own provider, and never logged, committed
  or shown in errors.
- The model can't change anything on its own: mutations need a button press. Queries only fetch data, and run
  after the answer finishes. A Monid query is still a paid call, so every run is priced first and refused above
  your per-call limit. The limit is per call: a query that runs again (say, when you change a filter) is a
  new call.
- `@OpenUrl` opens only `http(s)` links. Model text is escaped before it reaches markdown. Pushed screens stop at
  a safe depth.
- No analytics. lang-core's install telemetry is turned off with `OPENUI_TELEMETRY_DISABLED=1`; its runtime
  telemetry is opt-in and never enabled.

## Status

**Working and tested:** the renderer, both libraries, every model source, the Monid tools, edit mode and the
example extension. The extension builds with Raycast's CLI and runs in Raycast for Windows. **Verified live:**
Nebius, Monid and the OpenUI Gateway. Raycast AI was verified in a probe. **Honest note:** the Gateway's free
models failed upstream on the morning of 19 Dec 2026, when the demo was recorded, so Nebius answered the demo. The
same day, after the provider recovered, the Gateway answered live too. **On npm:**
[openui-raycast 0.1.1](https://www.npmjs.com/package/openui-raycast) (19 Dec 2026; 0.1.0 came first the same day), checked by building UI Answers against the npm copy. Details and proof: [PROGRESS.md](PROGRESS.md).

## Roadmap

- **macOS, tested by hand.** Every push already runs the tests, the official suite and the Raycast build on
  macOS, Windows and Linux ([CI](.github/workflows/ci.yml)). What's left is someone clicking through UI Answers in
  Raycast on a Mac. **Have a Mac?** Run the example and
  [tell us how it went](https://github.com/0xaje/OpenUI-Raycast/issues/new?title=macOS%20test%20report).
- **More live-data tools through Monid,** such as LinkedIn posts and Google Maps places, each priced before it runs.
- **The Raycast Store.** Submit UI Answers once the buildathon is judged.
- **Follow OpenUI.** Track new lang-core releases, and run the official suite before every upgrade.

## Docs

| | |
|---|---|
| [docs/GUIDE.md](docs/GUIDE.md) | Step-by-step guides: run, keys, Monid, your own extension, libraries, edits, coverage, video, troubleshooting |
| [docs/HOW-WE-BUILT-IT.md](docs/HOW-WE-BUILT-IT.md) | The build story: plan, every step, what broke, what's special |
| [docs/architecture.md](docs/architecture.md) · [docs/lowering.md](docs/lowering.md) | How the pieces fit, and the rules that map OpenUI onto Raycast |
| [packages/openui-raycast/README.md](packages/openui-raycast/README.md) | The package API |
| [SPEC.md](SPEC.md) · [DECISIONS.md](DECISIONS.md) · [PROGRESS.md](PROGRESS.md) | What we set out to build, why we chose what we chose, and what's proven |
| [docs/COMPLIANCE.md](docs/COMPLIANCE.md) | The buildathon rules, checked one by one |

## Credits

Built by **[Aje Oluwaseun Isaac](https://github.com/0xaje)** for **Burn The Chat 2026**, the OpenUI buildathon,
with Claude (Anthropic) as engineering partner through Claude Code. Commits Claude wrote are marked
`Co-Authored-By`.

Thanks to [OpenUI](https://openui.com) by Thesys for the language, the runtime and the conformance fixtures;
[Raycast](https://raycast.com) for the API; [Monid](https://monid.ai) for live data; and
[Nebius Token Factory](https://tokenfactory.nebius.com) for the models. Their names are used for credit only;
nothing here implies endorsement.

## License

[MIT](LICENSE) © 2026 Aje Oluwaseun Isaac. The OpenUI conformance fixtures in `packages/openui-raycast/test/fixtures`
are © Thesys Inc., MIT ([LICENSE-openui](packages/openui-raycast/test/fixtures/LICENSE-openui)).
