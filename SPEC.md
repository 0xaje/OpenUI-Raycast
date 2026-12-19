# openui-raycast: build specification

> Your launcher answers with real UI.

openui-raycast renders OpenUI Lang as **native Raycast UI while the model is still writing**. A model answers in
OpenUI Lang; the package parses it with OpenUI's own `@openuidev/lang-core`, lowers the tree onto Raycast's
screens (List, Grid, Detail, Form, ActionPanel, push navigation) and keeps those screens live: forms you can type
into before the answer ends, selection that never jumps, actions that run OpenUI's action plans, and queries
backed by real tools.

Facts come from official sources read on 18 Dec 2026 (see `docs/COMPLIANCE.md`). This is the plan we built
from; what is proven, and how, is in `PROGRESS.md`. Where the build differs from the plan, this file now
describes the build.

---

## 1. Product story

**The problem.** Raycast is where people already go for quick answers, and developers extend it with their own commands.
But when an AI command answers, it answers in paragraphs. A question that needs "three options to compare, with
actions" gets a wall of markdown. Extension developers who want better have to hand-code every screen for every
possible answer, which is impossible for open-ended AI output.

**Who has it.**
1. *Raycast extension developers* (primary) who add AI to an extension and want answers that look and behave like
   the rest of Raycast. Today they render `AI.ask` output into a `Detail` and stop there.
2. *Raycast users* who ask AI questions all day and act on the answers: copy a value, open a link, fill in a form,
   compare items.
3. *The OpenUI ecosystem*, which gains a renderer on a surface with a strict, native component model and a
   reusable pattern for other constrained surfaces (launchers, command palettes).

**Current workaround.** Markdown in `Detail`, or a hand-built view per use case. Neither streams structure, and
neither lets the model choose the screen.

**Our advantage.** The model chooses the screen and Raycast draws it natively. Rules are deterministic and
tested, so a developer can predict exactly what any OpenUI program becomes. Streaming is stable: ids come from
OpenUI statement ids, so rows, selection and typed values survive every chunk.

**Shortest path to value.** `npm i openui-raycast` (once it is on npm; until then, install from the repo by path,
see the package README), then one component:

```tsx
const answer = useOpenUIStream({ source: nebius({ apiKey }), messages });
return <OpenUIView response={answer.response} isStreaming={answer.isStreaming} isWaiting={answer.isWaiting} />;
```

## 2. Scope: what we build and what we leave out

| In scope (essential) | Left out on purpose |
|---|---|
| npm package `openui-raycast` (renderer, lowering compiler, runtime hook, model adapters, tool providers) | Wallets, payments, transactions: not part of the product |
| Example extension **"UI Answers"** that anyone can install from the repo | A hosted web app: Raycast is the product surface |
| Official OpenUI 1.0 conformance: 59 program cases + 12 interaction cases, run through our pipeline and our renderer | Analytics or telemetry: Raycast Store forbids external analytics; we collect nothing |
| Model sources: Raycast AI, OpenUI Gateway, Nebius Token Factory, any OpenAI-compatible endpoint, recorded replays | Mobile layouts: Raycast extensions are desktop-only |
| Monid-backed `Query()` / `Mutation()` tools | A custom light/dark theme: Raycast draws native UI in the user's theme; we verify both themes |
| README as the landing page, coverage table, architecture docs | Raycast Store submission (after the competition) |

## 3. Users, use cases and flows

### 3.1 Developer flow (package)
1. Install: `npm i openui-raycast @openuidev/lang-core zod` inside a Raycast extension (before the npm
   release: build this repo and install `packages/openui-raycast` by path).
2. Render: `useOpenUIStream({ source, messages })` streams the answer and `<OpenUIView response={…} />` draws it,
   optionally with `library`, `tools`, `hostActions` and `onError`.
3. Customise: pick `raycastLibrary` or `standardLibrary`, add host actions, or call the pure `lower()` and draw
   the Screen model with `ScreenView`.
4. Test: `lower(tree)` is pure, so they snapshot-test their screens without Raycast.

### 3.2 End-user flow (example extension "UI Answers")
Commands (Raycast naming: verb + noun):

| Command | What it does |
|---|---|
| **Ask with UI** | Type a question; the answer streams in as a native screen. Follow-ups (`@ToAssistant`) stream the next screen in place, with Esc to go back. |
| **Browse Examples** | Gallery of hand-written sample answers, labelled as samples and replayed at model speed, with no key needed. Shows every screen type and interaction. |
| **Inspect Answer** | The last answer's OpenUI Lang, with metadata: model, timing, health, the Raycast screen rule chosen, unsupported components, saved values, the edit, and Monid calls and cost. Makes the renderer verifiable. |

Each command has: loading (`isLoading` + placeholder after real rows), empty (`EmptyView` with a next step), error
(toast plus a recoverable screen showing what failed and a Retry action), disconnected/no-key (a screen that
explains which model is selected and opens preferences), and success states.

### 3.3 Major workflows (acceptance-tested)
- **Compare** "three laptops under €1,500" → sectioned `List` with accessories and a detail side panel; Enter
  pushes a full `Detail` with metadata; ⌘K lists generated actions.
- **Book** "a meeting with Sam next week" → `Form` streams field by field; typing in field 1 survives fields 2–6;
  submit runs the program's action plan (`@ToAssistant` with form state, or a `Mutation`).
- **Explore** "photos of …" / any image-led answer → `Grid`.
- **Report** "Q4 numbers" → `Detail` with markdown, an SVG chart, a table and a metadata panel.
- **Live data** with Monid: a `Query("monid", …)` statement fetches real data through Monid and fills the screen;
  re-runs when bound `$state` changes (e.g. a search-bar dropdown).

## 4. Architecture

```
model source ─▶ text chunks ─▶ lang-core renderer runtime ─▶ evaluated tree ─▶ lower() ─▶ Screen model ─▶ Raycast React
(AI.ask | Gateway | Nebius |      (parse, $state, Query,        (ElementNode)    (pure)    (List|Grid|      (@raycast/api)
 OpenAI-compatible | replay)       Mutation, actions)                                      Detail|Form)
                                         ▲                                                      │
                                         └──────── field changes, clicks (triggerAction) ◀──────┘
```

**Layers (one folder each in `packages/openui-raycast/src`):**

| Layer | Responsibility | Pure? |
|---|---|---|
| `library/` | `raycastLibrary` (Raycast-shaped components, the model's default) and `standardLibrary` (Stack, Card, Text, Tag, Metric, Button, Form, Input, Select, SelectItem, Table, Col: the OpenUI conformance library). Zod schemas plus prompt text from `library.prompt()`. | yes |
| `lower/` | The compiler: evaluated `ElementNode` tree → `Screen` model. Root selection, item extraction, markdown composition, metadata, actions, fields, push targets, placeholders, coverage bookkeeping. | yes |
| `runtime/` | `useOpenUI()` React hook around lang-core's `createRendererRuntime` (state, queries, mutations, action plans, errors): render → mount/commit, subscribe → re-render, unmount. | no |
| `render/` | Screen model → `@raycast/api` components. Field components bind through `resolveStateField`; actions call `triggerAction`; Raycast-native actions (copy, paste, open) run locally. | no |
| `stream/` | Model sources returning `AsyncIterable<string>`: `raycastAI()`, `openAICompatible()`, `openUIGateway()`, `nebius()`, `replay()`. Throttled accumulation (≤10 renders/s), abort on unmount. | mostly |
| `tools/` | `ToolProvider`s: `createMonid()` (discover / inspect / run; every run priced with inspect first and refused above the user's limit; async runs polled) and plain function maps. | no |
| `components/` | `<OpenUIView>`: wires source → runtime → lower → render, conversation turns, errors, retry. | no |

**Key rule set (lowering).** Deterministic and documented in `docs/lowering.md`; each row has a snapshot test.

| OpenUI | Raycast |
|---|---|
| `List(…)` / standard root whose children are Cards or a Table | `List` (sections, items, accessories, optional detail panel) |
| `Grid(…)` / image-led items | `Grid` (columns, aspect ratio, fit) |
| `Detail(…)` / text, metrics, charts, tables | `Detail` markdown + `Detail.Metadata` |
| `Form(…)` / standard `Form` with `Input` / `Select` | `Form` with TextField, TextArea, PasswordField, Dropdown, Checkbox, DatePicker, TagPicker |
| `Button` / standard `Button` | `ActionPanel` entries; first = primary (↵ / ⌘↵ in forms) |
| An item's `screen` / nested containers past one screen | `Action.Push` to a lowered child screen (Esc pops) |
| `$state` dropdown (`searchBarDropdown`) | `List.Dropdown` / `Grid.Dropdown` bound to the variable |
| Charts | SVG written to `environment.supportPath`, shown with a `file://` URL; Unicode bars as fallback |
| Unknown component | Labelled fallback block in Detail markdown, counted as unsupported in coverage |
| Streaming placeholders | `isLoading` on the screen; placeholder rows only after real rows, never selectable first |

**Ids.** Every item, field and section id is the OpenUI `statementId` (or `componentId` for inline calls).
Verified in the probe: Raycast keeps selection by id, and form fields keep value and focus across re-renders.

## 5. Data model

No database. State lives in lang-core's `Store` per message (`$variables` and form fields), which the runtime
seeds from `stateDeclarations`. The example extension keeps recent questions and the last answer (with its saved form
values, never passwords) in Raycast `LocalStorage`, local to the user's machine. Samples are OpenUI Lang text
written by hand, replayed with `replay()` and labelled as samples in the UI.

## 6. Integrations (all verified in official docs on 18 Dec 2026)

| Integration | Endpoint / API | Key | Used for |
|---|---|---|---|
| OpenUI lang-core 1.3.1 | `@openuidev/lang-core`, `@openuidev/lang-core/runtime` | none | parsing, evaluation, prompts, state, actions |
| Raycast AI | `AI.ask(prompt, { creativity })`, `answer.on("data")` | Raycast Pro (checked with `environment.canAccess(AI)`) | zero-key model |
| OpenUI Gateway | `POST https://api.thesys.dev/v1/chat/completions`, `stream: true`; system prompt from `generateSystemPrompt({ cloud: true, library })` so Gateway corrects output against our library while it streams | `THESYS_API_KEY` (Raycast password preference) | default for non-Pro users; free model `google/gemini-4-hydrogen-free` (about 100 calls/day, 3,000/month) |
| Nebius Token Factory | `https://api.tokenfactory.nebius.com/v1`, OpenAI-compatible, streaming | `NEBIUS_API_KEY` | open models; default `deepseek-ai/DeepSeek-V4.1-Flash-1017` |
| Any OpenAI-compatible | user-set base URL + model | user key | flexibility |
| Monid | `POST https://api.monid.ai/v1/discover`, `/v1/inspect`, `/v1/run`, `GET /v1/runs/:id` (Bearer). No server-side cost cap, so the client prices each run first (docs.monid.ai, 18 Dec 2026) | `MONID_API_KEY` | live data behind `Query()` / `Mutation()` |

## 7. Security and privacy

- Keys are Raycast `password` preferences: stored by Raycast, never in the repo, never logged, never in screenshots.
  `.env.example` holds no keys, only the telemetry opt-out.
- The model can't trigger side effects alone. `Mutation()` runs only after an explicit user action (a button or
  submit). `Query()` runs when the answer has finished streaming, with read-only tools only. Monid has no
  server-side cost cap, so every run is priced with `/v1/inspect` first and refused above the user's per-call
  limit (preference, default $0.05). Costs are shown in Inspect Answer.
- URLs from `@OpenUrl` are opened only for `http(s)`; anything else is refused with a toast.
- Untrusted model output is data: unknown components and invalid props fall back to labelled blocks; parse errors
  become a toast, never a crash. Markdown from the model is escaped where it is used as plain text.
- No telemetry. lang-core's install telemetry is documented with its opt-out (`OPENUI_TELEMETRY_DISABLED=1`).

## 8. Acceptance criteria (each mapped to proof)

| # | Promise | Proof |
|---|---|---|
| A1 | Parses and evaluates all of OpenUI Lang 1.0 | Official fixtures, Level 1: **59/59** through our pipeline (`npm test`) |
| A2 | Interactions behave like the reference renderer | Official fixtures, Level 2: **12/12** through our Raycast renderer (mock `@raycast/api`) |
| A3 | Every lowering rule is predictable | One snapshot per rule in `docs/lowering.md` |
| A4 | Streaming equals one-shot | Char-by-char streaming test: final screen equals the one-shot screen; ids never reorder |
| A5 | Typed values survive streaming | Renderer test + live check in Raycast (probe 2 passed) |
| A6 | Selection never jumps | Renderer test + live check (probe 1 passed) |
| A7 | Every model source streams | Adapter tests on recorded SSE; live runs for Raycast AI and the user's keys |
| A8 | Monid powers real data | Live Query in the demo; unit tests for discover, price check, async polling and errors (401, 402) |
| A9 | Errors never crash the screen | Adversarial tests: malformed program, unknown component, tool failure, network drop mid-stream, bad URL |
| A10 | Others can install and run it | Clean clone → `npm install` → `npm run dev` in `examples/ui-answers`, following the README only |
| A11 | Looks right in both themes | Screenshots in Raycast light and dark |

## 9. Delivery order

1. **Milestone 1: one complete journey.** Package core (libraries, lowering for all four screens, runtime hook,
   renderer, Raycast AI + Gateway + replay sources), conformance harness, example extension with *Ask with UI* and
   *Browse Examples*, verified live in Raycast.
2. **Milestone 2: sponsors and depth.** Nebius and OpenAI-compatible adapters, Monid tool provider and a live-data
   example, *Inspect Answer*, charts, coverage generator, adversarial tests.
3. **Milestone 3: launch.** README with pictures and install steps, coverage and conformance tables, public repo,
   demo video, submission (each with approval). npm publish comes after judging.

## 10. Maintenance

The fixtures are vendored with their MIT notice and a script to refresh them from `thesysdev/openui`. lang-core is
pinned; a weekly check against new releases runs the conformance suite before we bump it. The lowering rules are
pure and versioned: a change to a rule changes a snapshot, so it shows up in review.
