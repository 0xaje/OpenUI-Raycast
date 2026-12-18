# openui-raycast

**OpenUI Lang, rendered as native Raycast UI while it streams.**

Ask a question in Raycast and the answer arrives as a real Raycast screen: a List to compare options, a Grid of
places, a Form to fill in, a Detail report with charts. Rows appear as the model writes them, the selection never
jumps, and what you type survives every update. Buttons do real things: follow up with the model, open links,
copy, paste, or fetch live data.

Built on the official [`@openuidev/lang-core`](https://www.npmjs.com/package/@openuidev/lang-core) runtime, so
parsing, state, queries, mutations and actions behave exactly like OpenUI's reference renderer.

## Spec coverage

From a real test run (`npm run coverage:spec`), against the official OpenUI Lang 1.0 fixtures:

| Check | Result |
|---|---|
| Level 1, programs (reference setup) | **59/59** |
| Level 1, programs through this package's `standardLibrary` | **59/59** |
| Level 2, interactions typed and clicked through the Raycast renderer | **12/12** |
| Every program rendered as Raycast UI; streaming ends on the one-shot screen | **58/58** |

All 325 tests pass (`npm test`, 19 Dec 2026). The fixtures are vendored unchanged from
[thesysdev/openui](https://github.com/thesysdev/openui/tree/b8aa7986387325157c811a0bf2cb11e50ce156a0/spec/fixtures/1.0)
(MIT).

## Use it in your extension

```tsx
import { getPreferenceValues } from "@raycast/api";
import { OpenUIView, openUIGateway, useOpenUIStream } from "openui-raycast";

export default function Command() {
  const { apiKey } = getPreferenceValues<{ apiKey: string }>(); // a password preference in your manifest
  const answer = useOpenUIStream({ source: openUIGateway({ apiKey }), messages: [{ role: "user", content: "Plan a trip to Lisbon" }] });
  return <OpenUIView response={answer.response} isStreaming={answer.isStreaming} isWaiting={answer.isWaiting} />;
}
```

- **Libraries.** `raycastLibrary` (the default) has components shaped like Raycast: `List`, `Grid`, `Detail`,
  `Form` and their parts. `standardLibrary` is OpenUI's general components (`Stack`, `Card`, `Table`, …), mapped
  onto Raycast by the rules in [docs/lowering.md](docs/lowering.md). `raycastPrompt()` gives the system prompt.
- **Model sources.** `openUIGateway({ apiKey })` (OpenUI's own service and the default: free model, corrects
  output against the library while it streams), `raycastAI()` (Raycast Pro, no key), `nebius({ apiKey })`,
  `openAICompatible({...})`, and `replay(text)`.
- **Live data.** `createMonid({ apiKey })` gives `Query()` and `Mutation()` tools backed by
  [Monid](https://monid.ai). Every run is priced first and refused above your limit.
- **Edit mode.** Say what to change, and the model sends only the statements that change. They are merged into
  the screen with lang-core's `mergeStatements`, so it updates in place.
- **Honest failures.** If live data fails, the screen says why and offers Try Again; placeholder values are never
  shown as real data. A screen that throws shows a message instead of crashing the command.
- **Lower level.** `useOpenUI()` returns the live Screen model and session; `lower()` is the pure compiler from an
  OpenUI tree to a Screen. See [docs/architecture.md](docs/architecture.md) for how the pieces fit, and the
  [package README](packages/openui-raycast/README.md) for the full API.

## Try the example extension

`examples/ui-answers` is a complete Raycast extension, **UI Answers**, with three commands: *Ask with UI*,
*Browse Examples* (samples written by hand, replayed at model speed, no key needed) and *Inspect Answer* (source,
timing, errors, edits and Monid cost of the last answer). Every answer can be edited (⌘E), regenerated, opened
again with what you typed, or shown as source (⌘U).

Needs Node 22.22.2 or newer and Raycast (macOS or Windows).

```sh
export OPENUI_TELEMETRY_DISABLED=1   # optional: lang-core's install script sends anonymous install stats otherwise
npm install
npm run build
cd examples/ui-answers
npm install
npm run dev
```

Raycast opens the extension in development mode. The default model is the OpenUI Gateway: get a free key at
console.thesys.dev and type it into the extension preferences. You can switch to Raycast AI (needs Raycast Pro, no
key) or Nebius. Keys for the Gateway, Nebius and Monid are stored by Raycast and sent only to that provider.

## Status

Working now and covered by tests: the renderer, both libraries, all model sources, Monid tools, edit mode and the
example extension (it builds with Raycast's CLI and loads in Raycast for Windows). Not yet done: live answers with
real keys, screenshots in both themes, and npm release. See [PROGRESS.md](PROGRESS.md).

## Thanks

[OpenUI](https://openui.com) by Thesys for the language, runtime and fixtures; [Raycast](https://raycast.com) for
the API; [Monid](https://monid.ai) and [Nebius Token Factory](https://tokenfactory.nebius.com) for live data and
models. Built for Burn The Chat 2026.

## License

MIT
