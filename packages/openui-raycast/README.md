# openui-raycast

**Render [OpenUI Lang](https://openui.com) as native Raycast UI while it streams.**

A model writes OpenUI Lang; this package turns it into a real Raycast `List`, `Grid`, `Detail` or `Form`, with
action panels, keyboard shortcuts and pushed screens. Rows appear as the model writes them, the selection never
jumps, and what the user types survives every update.

Parsing, state, queries, mutations and actions run on the official
[`@openuidev/lang-core`](https://www.npmjs.com/package/@openuidev/lang-core) runtime, so they behave like
OpenUI's reference renderer. Checked against the official OpenUI Lang 1.0 fixtures: 59/59 Level-1 cases, 12/12
interactions, and all 58 renderable programs drawn as Raycast UI.

## Install

The package is not on npm yet. Build it from this repository and add it to your extension by path:

```sh
git clone https://github.com/0xaje/OpenUI-Raycast.git openui-raycast
cd openui-raycast
export OPENUI_TELEMETRY_DISABLED=1   # optional: keeps lang-core's anonymous install stats off
npm install && npm run build
cd /path/to/your-extension
npm install /path/to/openui-raycast/packages/openui-raycast @openuidev/lang-core@1.3.1 zod
```

`@raycast/api` (2.x) and `react` (19) come with your Raycast extension. The example extension in
`examples/ui-answers` is wired up exactly this way (`"openui-raycast": "file:../../packages/openui-raycast"`).

## Quick start

```tsx
import { getPreferenceValues } from "@raycast/api";
import { OpenUIView, openUIGateway, useOpenUIStream } from "openui-raycast";

export default function Command() {
  const { apiKey } = getPreferenceValues<{ apiKey: string }>(); // a password preference in your manifest
  const answer = useOpenUIStream({
    source: openUIGateway({ apiKey }), // OpenUI's own service; free model by default
    messages: [{ role: "user", content: "Compare three light laptops" }],
  });
  return <OpenUIView response={answer.response} isStreaming={answer.isStreaming} isWaiting={answer.isWaiting} />;
}
```

`useOpenUIStream` builds the system prompt for you (`raycastPrompt()`), streams the answer, and flushes it at
most every 100 ms so Raycast stays smooth.

## Components

**`raycastLibrary`** (the default) has components shaped like Raycast, so every program maps one to one:

| Group | Components |
|---|---|
| Screens (one is the root) | `List`, `Grid`, `Detail`, `Form` |
| Rows and tiles | `Section`, `Item`, `GridSection`, `Tile`, `Empty`, `Tag`, `Note` |
| Actions | `Button` (with `@ToAssistant`, `@OpenUrl`, `@Run`, `@Set`, `@Copy`, `@Paste`) |
| Detail blocks | `Markdown`, `Heading`, `Callout`, `Stat`, `Table`, `BarChart`, `LineChart`, `Image`, `Code` |
| Detail metadata | `Label`, `TagList`, `Link`, `Separator` |
| Form fields | `TextField`, `TextArea`, `PasswordField`, `Dropdown`, `Checkbox`, `DatePicker`, `TagPicker`, `Description` |

An `Item` or `Tile` can carry a `screen`: pressing ↵ pushes it, and it keeps filling in while the answer streams.
Charts are drawn as SVG images that match Raycast's light or dark theme.

**`standardLibrary`** is OpenUI's general components (`Stack`, `Card`, `Table`, `Input`, `Select`, …), matching
the official fixture library. They are mapped onto Raycast screens by fixed rules, listed in `docs/lowering.md`
in the repository. Pass `library={standardLibrary}` to use it.

## Model sources

A source turns a request into a stream of text. Keys are only sent to that provider and never appear in errors.

| Source | Needs |
|---|---|
| `openUIGateway({ apiKey, model? })` | An OpenUI Cloud key. OpenUI's own service, free model by default, output corrected against the library while it streams (its free models failed upstream for us on 19 Dec 2026) |
| `raycastAI({ model?, creativity? })` | Raycast Pro or the AI add-on; without it, a plain message says to pick another source |
| `nebius({ apiKey, model? })` | A Nebius Token Factory key. Every live answer in our demo came from here |
| `openAICompatible({ baseUrl, apiKey, model })` | Any OpenAI-compatible chat completions API |
| `replay(text, { chunkSize?, intervalMs? })` | Nothing: plays back recorded text at model speed |

## Live data with Monid

```tsx
import { createMonid, MONID_TOOL_SPECS } from "openui-raycast";

const monid = createMonid({ apiKey, maxCostUsd: 0.05 });
const answer = useOpenUIStream({ source, messages, toolSpecs: MONID_TOOL_SPECS });
return <OpenUIView {...answer} tools={monid.tools} />;
```

The model can then write `Query("search_x_posts", {query: "raycast"}, {items: []})`. The tools are
`search_x_posts`, `monid_discover` and `monid_run`. Every run is priced with Monid's `/v1/inspect` first and
refused if it would cost more than `maxCostUsd`, because Monid's API has no spending cap of its own. If live data
fails, the screen says so and offers **Try Again**; the query's placeholder values are never shown as real data.

## Edit mode

```tsx
const edited = useOpenUIStream({
  source,
  messages: [...history, { role: "assistant", content: program }, { role: "user", content: editMessage("add a price column") }],
  edit: { base: program },
});
```

The model answers with only the statements that change. They are merged into `program` by name with lang-core's
`mergeStatements`, so the screen updates in place. While the patch streams, only whole statements are merged, so
the screen is never broken by a half-written line. `edited.patch` holds the patch as the model wrote it.

## Remembering what the user typed

`onStateUpdate` gives the form values and `$variables`; `initialState` puts them back. `persistableState(state)`
removes anything typed into a `PasswordField`, so secrets are never saved.

## Your own actions

`hostActions` adds your Raycast actions as the last section of every action panel, on pushed screens too:

```tsx
<OpenUIView {...answer} hostActions={<Action title="Regenerate" onAction={answer.restart} />} />
```

The model's buttons come first. The first two get ↵ and ⌘↵, and the next ones get ⌘1 to ⌘9 (Ctrl on Windows).
A button that runs a `Mutation` shows its progress, then success or the tool's reason for failing.

## Safety

Model output is treated as untrusted:

- `@OpenUrl` opens only `http(s)` links.
- Model text is escaped before it reaches Raycast's markdown.
- Pushed screens stop at a safe depth.
- A screen that throws while drawing shows a message instead of crashing the command. It is also reported to
  `onError` as a `render-error`.

## Lower-level API

- `useOpenUI(options)` returns the live Screen model, the lang-core view and tree, and the session.
- `lower(tree)` is the pure compiler from an evaluated OpenUI tree to a Screen model, which is plain data you can
  snapshot.
- `ScreenView` draws a Screen model.

## License

MIT. The OpenUI Lang fixtures used in the tests are from [thesysdev/openui](https://github.com/thesysdev/openui)
(MIT).
