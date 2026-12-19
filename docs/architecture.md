# How it works

```mermaid
flowchart LR
  Q["Question in Raycast"] --> S["Model source<br/>Raycast AI · OpenUI Gateway · Nebius"]
  S -- "OpenUI Lang, streamed" --> R["lang-core runtime<br/>parse · state · queries · actions"]
  R -- "evaluated tree" --> L["lower()<br/>tree → Screen model"]
  L --> V["Native Raycast UI<br/>List · Grid · Detail · Form"]
  V -- "button pressed" --> R
  R -- "Query / Mutation" --> M["Monid<br/>live data, priced first"]
  M --> R
  R -- "@ToAssistant / Edit Answer" --> S
```

1. **The model writes OpenUI Lang.** `useOpenUIStream` sends the question with a system prompt generated from
   the component library, then collects the answer as it streams. It hands the text on at most every 100 ms.
2. **lang-core runs it.** While the answer streams, a cut-off expression at the very end (`m[`, `o.`, `1 +`) is
   held back until its next characters arrive, so half-written values never flash on screen
   ([settled.ts](../packages/openui-raycast/src/runtime/settled.ts)). The official runtime parses the text so far, evaluates it, keeps form state and
   `$variables`, runs queries once streaming ends, and runs action plans when a button is pressed.
3. **`lower()` compiles it.** The evaluated tree becomes a Screen model: plain data saying which Raycast screen
   to draw, with its sections, rows, fields, markdown and actions. It is pure and deterministic, so every official
   fixture has a snapshot of its screen.
4. **Raycast draws it.** `ScreenView` turns the Screen model into `@raycast/api` elements. Rows keep their
   statement ids, so Raycast keeps the selection and the typed text while new rows stream in.
5. **Actions come back.**
   - A button runs its action plan in lang-core.
   - `@ToAssistant` asks the model for the next screen.
   - **Edit Answer** asks for a patch, which `mergeStatements` merges into the current program.
   - `Query` and `Mutation` call Monid. Each run is priced first and refused above the user's limit.

Pushed screens are drawn outside the parent's React tree, so they read the live answer from a shared session by
screen id. That way they keep filling in too.
