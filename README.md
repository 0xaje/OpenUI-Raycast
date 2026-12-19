# openui-raycast

**OpenUI Lang, rendered as native Raycast UI while it streams.**

**59/59** official Level-1 cases · **12/12** interactions · **58/58** streamed programs end on the one-shot screen ·
**325** tests · built on OpenUI's own [`@openuidev/lang-core`](https://www.npmjs.com/package/@openuidev/lang-core)

> Burn The Chat 2026 · Renderer track · Best Use of Monid. 1-minute demo: [VIDEO]

---

AI still answers you with walls of text. **openui-raycast burns the chat.** Ask a question in Raycast, and the
answer arrives as a real Raycast screen:
- a **List** to compare options;
- a **Grid** of places;
- a **Form** to fill in;
- a **Detail** report with tables and charts.

The screen builds itself row by row while the model is still writing. The selection never jumps, and what you
type is never lost. Buttons do real things: follow up with the model, edit the answer in place, open links, copy,
paste, or pull live data through Monid.

It is the first OpenUI renderer for Raycast. Before we started, openui.com/integrations and the Burn The Chat
leaderboard had zero mentions of Raycast. It's also native: Raycast's own components, not a web view.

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

The model writes OpenUI Lang. OpenUI's official runtime parses and runs it. Our compiler, `lower()`, turns the
result into one of Raycast's four screen types. Raycast draws it, and keeps redrawing it as more text arrives.
Details: [docs/architecture.md](docs/architecture.md).

## Try it

You need Node 22.22.2 or newer and Raycast (macOS, or Raycast for Windows 2.18 or newer).

```sh
export OPENUI_TELEMETRY_DISABLED=1   # optional: lang-core's install script sends anonymous stats otherwise
git clone https://github.com/0xaje/OpenUI-Raycast.git
cd OpenUI-Raycast
npm install
npm run build
cd examples/ui-answers
npm install
npm run dev
```

Raycast opens the example extension, **UI Answers**:
- **Browse Examples**: hand-written samples replayed at model speed. No key needed: start here.
- **Ask with UI**: ask anything. Add a key in the extension preferences first. Nebius gave every live answer in
  our demo; the OpenUI Gateway is the default, and Raycast AI works with Raycast Pro.
- **Inspect Answer**: the last answer's OpenUI Lang, timing, errors, edits and Monid cost.

On every answer: ⌘E edits it in place, ⌘U shows the source, ⌘R regenerates (Ctrl on Windows). Step-by-step
guides for each area are in [docs/GUIDE.md](docs/GUIDE.md).

## Use it in your extension

```tsx
import { getPreferenceValues } from "@raycast/api";
import { OpenUIView, nebius, useOpenUIStream } from "openui-raycast";

export default function Command() {
  const { apiKey } = getPreferenceValues<{ apiKey: string }>(); // a password preference in your manifest
  const answer = useOpenUIStream({ source: nebius({ apiKey }), messages: [{ role: "user", content: "Plan a trip to Lisbon" }] });
  return <OpenUIView response={answer.response} isStreaming={answer.isStreaming} isWaiting={answer.isWaiting} />;
}
```

That's the whole integration: one hook, one component. The package isn't on npm yet; build it from this repo and
add it by path (see the [package README](packages/openui-raycast/README.md#install)).

- **Two libraries.** `raycastLibrary` (the default) has 34 components shaped like Raycast. `standardLibrary` is
  OpenUI's general components, mapped onto Raycast by the rules in [docs/lowering.md](docs/lowering.md).
- **Any model.** `nebius()`, `openUIGateway()`, `raycastAI()`, `openAICompatible()`, and `replay()`. All are plain
  `fetch` plus server-sent events, with no SDK.
- **Live data that can't overspend.** `createMonid()` gives `Query()` and `Mutation()` tools backed by
  [Monid](https://monid.ai). Every run is priced first and refused above your limit, and mutations need a button
  press.
- **Edit mode.** Say what to change, and the model sends only the statements that change. lang-core's
  `mergeStatements` merges them, so the screen updates in place.
- **Honest failures.** Failed live data says so and offers Try Again. Placeholder values are never shown as real
  data. A screen that throws shows a message instead of crashing the command.

## Spec coverage

From `npm run coverage:spec`, against the official OpenUI Lang 1.0 fixtures:

| Check | Result |
|---|---|
| Level 1 cases (58 programs + 1 library check), reference setup | **59/59** |
| Level 1 cases through this package's `standardLibrary` | **59/59** |
| Level 2 interactions, typed and clicked through the Raycast renderer | **12/12** |
| Every program rendered as Raycast UI; streaming ends on the one-shot screen | **58/58** |

All 325 tests pass (`npm test`, 19 Dec 2026). The fixtures are copied unchanged from
[thesysdev/openui](https://github.com/thesysdev/openui/tree/b8aa7986387325157c811a0bf2cb11e50ce156a0/spec/fixtures/1.0)
(MIT, licence included) and are never edited to make a test pass.

## Proven live, not just in tests

On 18 and 19 Dec 2026, in Raycast for Windows, with real keys:
- **Nebius** compared three light laptops, streaming the list, then the details and a side-by-side table.
- **Edit in place**: "Add a fourth laptop under €900" added one laptop and kept the rest.
- **A meeting form**: the typed values went back to the model, which drafted the invite from them.
- **Monid**: a real post from X, at a cost of **$0.0076**, under a $0.01 limit.

Every recording was checked frame by frame. That found eight faults no test had caught, and each was fixed with a
test that fails without the fix. Seven more were found by hand before that. The full story, step by step:
**[docs/HOW-WE-BUILT-IT.md](docs/HOW-WE-BUILT-IT.md)**.

## Status

Working and tested: the renderer, both libraries, every model source, Monid tools, edit mode, and the example
extension (it builds with Raycast's CLI and runs in Raycast for Windows). Verified live: Nebius and Monid.
Raycast AI was verified in a probe. The OpenUI Gateway's free models failed upstream on 19 Dec 2026, even though
our key was valid. Not done: npm release. Details and proof: [PROGRESS.md](PROGRESS.md).

## Docs

| | |
|---|---|
| [docs/GUIDE.md](docs/GUIDE.md) | Step-by-step guides: run, keys, Monid, your own extension, libraries, edits, coverage, video, troubleshooting |
| [docs/HOW-WE-BUILT-IT.md](docs/HOW-WE-BUILT-IT.md) | The build story: plan, every step, what broke, what's special |
| [docs/architecture.md](docs/architecture.md) | How the pieces fit |
| [docs/lowering.md](docs/lowering.md) | The rules that map OpenUI onto Raycast's screens |
| [SPEC.md](SPEC.md) · [DECISIONS.md](DECISIONS.md) · [PROGRESS.md](PROGRESS.md) | What we promised, why we chose what we chose, and what's proven |
| [docs/COMPLIANCE.md](docs/COMPLIANCE.md) | The hackathon rules, checked one by one |

## Thanks

[OpenUI](https://openui.com) by Thesys for the language, runtime and fixtures; [Raycast](https://raycast.com) for
the API; [Monid](https://monid.ai) and [Nebius Token Factory](https://tokenfactory.nebius.com) for live data and
models. Built for Burn The Chat 2026, with Claude (Anthropic) as engineering partner through Claude Code. Commits it
wrote are marked `Co-Authored-By`.

## License

MIT
