# Changelog

## 0.1.1 (19 Dec 2026)

- When a provider fails on its own side (a 403 about its billing or quota, or a 5xx), the error says your key
  may be fine and suggests another model, instead of asking you to check the key.
- CI: type check, tests, the official suite and the builds on macOS, Windows and Linux.
- Monid: a run with two result limits is priced by the larger one, and a limit that isn't a plain positive
  number means the cost is unknown, so the run is refused.
- Monid results are fully typed (`MonidEndpoint`, `MonidInspection`, `MonidRunResult`).
- Streaming: a cut-off expression at the very end of a streaming answer (`m[`, `o.`, `1 +`) is held back until
  its next characters arrive. Before, rows built from it could appear, vanish and come back (5 of the 58 official
  programs). Text inside strings is never held back.
- `npm run report:streaming`: every official program and sample streamed one character at a time, measured for
  removed rows, reordered rows, screen switches and time to first content.
- Public types: `OpenUILibrary` names the library type, so the public API has no `any` at all. The unused
  `open-url` action kind was removed (links go through `@OpenUrl`, which checks the address).
- A refused `@OpenUrl` (not http or https) now shows a toast instead of doing nothing.
- UI Answers: the Monid limit is never raised by mistake. 0 means no paid calls, "$0.01" and "0,01" read as
  0.01, and unreadable input allows no paid calls (it used to fall back to $0.05).

## 0.1.0 (19 Dec 2026)

First version of `openui-raycast`.

- Renders OpenUI Lang as native Raycast `List`, `Grid`, `Detail` and `Form` screens while it streams, on the
  official `@openuidev/lang-core` runtime.
- Two component libraries: `raycastLibrary` (shaped like Raycast) and `standardLibrary` (OpenUI's general
  components, mapped by the rules in `docs/lowering.md`).
- Model sources: Raycast AI, OpenUI Gateway, Nebius, any OpenAI-compatible API, and replay.
- Monid live-data tools, with each run priced first and refused above a limit.
- Failed live data is shown as failed, with Try Again; its placeholder values are never shown as real data.
- Edit mode: patches are merged into the current screen with `mergeStatements`.
- Restored form values (`initialState`); `persistableState` never keeps passwords.
- Progress and failure reasons for mutations; ⌘1 to ⌘9 for the model's actions.
- A safety net: a screen that throws shows a message instead of crashing the command.
- Conformance: 59/59 Level-1 cases, 59/59 through `standardLibrary`, 12/12 interactions, 58/58 rendered.

Fixed after checking in Raycast for Windows and in the live round (18–19 Dec 2026):

- "Building the answer…" while a List or Grid waits for its first row (it said "No Results").
- An edit keeps its screen until the patch arrives (it flashed "Nothing to show").
- Children written as a list inside a list are drawn, in order.
- When a List asks for a side panel, an item's Detail in its `screen` slot fills the panel.
- The prompt says its example names are placeholders, so answers use real products.
- A form dropdown starts on the answer's default; colour tiles keep the grid's shape; a table under a heading
  keeps its column names.
