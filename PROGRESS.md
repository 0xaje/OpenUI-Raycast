# Progress

Last updated 18 Dec 2026. Status against SPEC.md, section 8. "Verified" means checked by a test or in Raycast,
never assumed.

## Acceptance criteria

| # | Promise | Status | Proof |
|---|---|---|---|
| A1 | All of OpenUI Lang 1.0 parses and evaluates | ✅ verified | 59/59 Level 1, with the reference setup and with `standardLibrary` (`test/conformance.test.ts`) |
| A2 | Interactions match the reference renderer | ✅ verified | 12/12 Level 2, typed and clicked through the rendered Raycast UI (`test/interactions.test.tsx`) |
| A3 | Lowering is predictable | ✅ verified | Rules in `docs/lowering.md`; a snapshot of every fixture's evaluated screen |
| A4 | Streaming equals one-shot | ✅ verified | All 58 programs streamed in chunks end on the identical screen (`test/render-fixtures.test.tsx`) |
| A5 | Typed values survive streaming | ✅ test, ✅ probe | Form tests; Windows probe 2 kept text and cursor through 208 renders |
| A6 | Selection never jumps | ✅ test, ✅ probe | Rows only append under stable ids (`test/raycast-library.test.tsx`); Windows probe 1 |
| A7 | Every model source streams | 🟡 partly | Adapter tests on SSE for Gateway and Nebius; Raycast AI streamed live in probe 4. Live runs with the Gateway and Nebius keys not done yet (no keys) |
| A8 | Monid powers real data | 🟡 partly | Unit tests for discover, price check, async polling, errors. No live call yet (no key) |
| A9 | Errors never crash the screen | ✅ verified | `test/adversarial.test.tsx`: garbage, unknown component, failing tool, stream drop, bad URL, deep nesting, markdown injection |
| A10 | Others can install and run it | ✅ verified | Fresh clone, README steps only: install, build, `ray build` of the example and all 295 tests pass. The example also loads with `ray develop` |
| A11 | Looks right in both themes | ✅ verified | Checked by hand in Raycast for Windows, dark and Raycast Light (18 Dec 2026): every sample, details, the form, the chart (drawn in its light colours), Show Source and Inspect Answer read clearly. Screenshots for the README come from the live round |
| A12 | Failed live data is shown as failed | ✅ verified | Placeholder values hidden, reason shown, Try Again refetches (`test/adversarial.test.tsx`); a failed X search throws instead of returning an empty list (`test/monid.test.ts`) |
| A13 | Edit mode | ✅ test | Patches merged with `mergeStatements`; only whole statements while streaming; the screen never goes blank (`test/features.test.tsx`, `test/example-answer.test.tsx`). Live run needs a key |
| A14 | Typed values survive reopening | ✅ test | `initialState` restores fields; passwords never saved (`test/features.test.tsx`) |
| A16 | Checked by hand in Raycast for Windows, samples only | ✅ verified | Found and fixed in Raycast: a form dropdown showed its first option, not the answer's default (Raycast fixes a dropdown as controlled or not on its first draw); colour tiles were squares in a 4:3 grid (now drawn as images of the grid's shape); a table under a heading hid its column names; live data with no Monid key showed an empty list (now says to add a key); a missing key's screen opened Try Again first (now Preferences); a long label was cut off; Inspect Answer counted one failed query twice. Tests added for all but the dropdown, which is checked in Raycast only |
| A15 | A broken screen never crashes the command | ✅ test | Safety net shows a message and reports `render-error`; Raycast AI without Pro asks for another source (`test/features.test.tsx`) |

## Milestones

1. **One complete journey.** Package core, conformance harness and the example extension: ✅ built and tested.
2. **Sponsors and depth.** Nebius, Gateway, OpenAI-compatible, Monid tools, Inspect Answer, charts, coverage
   script, adversarial tests: ✅ built and tested; live runs need keys.
3. **Finish everything that needs no keys.** Failed live data, safety net, edit mode, remembered values, action
   status, shortcuts, Inspect Answer, package and example READMEs, changelogs, architecture diagram, demo script
   and submission drafts: ✅ built and tested (320 tests).
   Checked by hand in Raycast for Windows with the samples (18 Dec 2026): every sample streams, the action
   menu, shortcuts, details, Show Source, typing during a stream, charts, the missing-key messages and Inspect
   Answer work. Seven faults found there and fixed (see A16).
4. **Live testing with keys, then recording.** ⏳ next: Raycast AI, OpenUI Gateway, Nebius and Monid live, both
   themes, then the demo clips (`docs/submission/demo-script.md`).
5. **Launch.** npm publish, public repo, video upload, posts, submission: ⏳ each needs the owner's approval.

## Needed from the owner

- Keys typed into Raycast's UI Answers preferences (never in chat): OpenUI Gateway, Monid (claim the $10), Nebius.
- Your Raycast username (for the manifest `author`) and the name for the MIT copyright line.
- An npm account, and a decision on where the public repository lives, before any push or publish.
