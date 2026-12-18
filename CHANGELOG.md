# Changelog

## 0.1.0 (unreleased)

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
- Conformance: 59/59 programs, 59/59 through `standardLibrary`, 12/12 interactions, 58/58 rendered.
