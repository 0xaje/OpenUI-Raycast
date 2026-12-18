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
| A11 | Looks right in both themes | ⏳ to do | Screenshots in Raycast light and dark |

## Milestones

1. **One complete journey.** Package core, conformance harness and the example extension: ✅ built and tested.
   The live check of UI Answers in Raycast is the next step.
2. **Sponsors and depth.** Nebius, Gateway, OpenAI-compatible, Monid tools, Inspect Answer, charts, coverage
   script, adversarial tests: ✅ built and tested; live runs need keys.
3. **Launch.** README GIFs, npm publish, demo video, submission: ⏳ not started (each needs the owner's approval).

## Needed from the owner

- Keys typed into Raycast's UI Answers preferences (never in chat): OpenUI Gateway, Monid (claim the $10), Nebius.
- Your Raycast username (for the manifest `author`) and the name for the MIT copyright line.
- An npm account, and a decision on where the public repository lives, before any push or publish.
