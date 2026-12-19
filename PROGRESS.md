# Progress

Last updated 19 Dec 2026. Status against SPEC.md, section 8. "Verified" means checked by a test or in Raycast,
never assumed. "Live" means a real model answered with a real key; every live screen in the docs and the video
comes from that round.

## Acceptance criteria

| # | Promise | Status | Proof |
|---|---|---|---|
| A1 | All of OpenUI Lang 1.0 parses and evaluates | ✅ verified | 59/59 Level-1 cases (58 programs + 1 library check), with the reference setup and with `standardLibrary` (`test/conformance.test.ts`) |
| A2 | Interactions match the reference renderer | ✅ verified | 12/12 Level 2, typed and clicked through the rendered Raycast UI (`test/interactions.test.tsx`) |
| A3 | Lowering is predictable | ✅ verified | Rules in `docs/lowering.md`; a snapshot of every fixture's evaluated screen |
| A4 | Streaming equals one-shot | ✅ verified | All 58 programs streamed in chunks end on the identical screen (`test/render-fixtures.test.tsx`) |
| A5 | Typed values survive streaming | ✅ test, ✅ probe | Form tests; Windows probe 2 kept text and cursor through 208 renders |
| A6 | Selection never jumps | ✅ test, ✅ probe, ✅ live | Rows only append under stable ids (`test/raycast-library.test.tsx`); Windows probe 1; live Nebius answers |
| A7 | Every model source streams | ✅ Nebius live · ✅ Gateway live · ✅ Raycast AI probe | **Nebius** streamed every live answer (19 Dec). **Raycast AI** streamed in probe 4 (Pro trial). **OpenUI Gateway**: our key is valid (the models list answers), but on 19 Dec its free models failed upstream (`google/gemini-4-hydrogen-free`: 403 from the provider's billing account; `google/gemini-3.6-flash-free`: internal server error; `:free` models ask for credits or your own provider key). **Later on 19 Dec the Gateway answered live**: the free model `google/gemini-4-hydrogen-free` streamed a native list for "Compare three light laptops under €1,300", confirmed in Inspect Answer. The adapter is also covered by SSE tests |
| A8 | Monid powers real data | ✅ live | "What are people saying about Raycast on X?" showed a real post through `Query()`; Inspect Answer: 1 call, **$0.0076**, under the $0.01 limit |
| A9 | Errors never crash the screen | ✅ verified | `test/adversarial.test.tsx`: garbage, unknown component, failing tool, stream drop, bad URL, deep nesting, markdown injection |
| A10 | Others can install and run it | ✅ verified | Fresh clone, README steps only: install, build, all tests and `ray build` of the example pass (19 Dec) |
| A11 | Looks right in both themes | ✅ verified | Checked by hand in Raycast for Windows, dark and Raycast Light (18 Dec): every sample, details, the form, the chart (drawn in its light colours), Show Source and Inspect Answer |
| A12 | Failed live data is shown as failed | ✅ verified | Placeholder values hidden, reason shown, Try Again refetches (`test/adversarial.test.tsx`); a failed X search throws instead of returning an empty list (`test/monid.test.ts`) |
| A13 | Edit mode | ✅ test, ✅ live | "Add a fourth laptop under €900" added one laptop and kept the other rows, in place (Nebius, twice). Tests: `test/features.test.tsx`, `test/example-answer.test.tsx` |
| A14 | Typed values survive reopening | ✅ test | `initialState` restores fields; passwords never saved (`test/features.test.tsx`) |
| A15 | A broken screen never crashes the command | ✅ test | Safety net shows a message and reports `render-error`; Raycast AI without Pro asks for another source (`test/features.test.tsx`) |
| A16 | Checked by hand in Raycast for Windows, samples only | ✅ verified | Seven faults found and fixed (18 Dec): a form dropdown showed its first option, not the answer's default; colour tiles were squares in a 4:3 grid; a table under a heading hid its column names; live data with no Monid key showed an empty list; a missing key's screen opened Try Again first; a long label was cut off; Inspect Answer counted one failed query twice |
| A17 | Live round with real keys | ✅ verified | Nebius: laptop comparison (List, details, side-by-side table), edit in place, meeting form whose submitted values came back to the model. Monid: live X post and its cost. Eight faults found and fixed, listed below |

### Faults the live round found (all fixed, each with a test that fails without the fix unless noted)

1. A List waiting for its first row said "No Results". It now says "Building the answer…".
2. Ask with UI's "Last Answer" stayed on the previous answer. It now updates when an answer is saved.
3. An edit flashed "Nothing to show" for a moment. The edited screen now stays until the patch arrives.
4. Children written as a list inside a list (`List([$sort == "price" ? [a, b] : [c]])`) drew nothing. They are now
   flattened in order.
5. The model copied the made-up laptops from our prompt's example. The rules now say the example names are
   placeholders, and the next answers used real laptops.
6. Fix 3 at first made new answers start blank (Raycast for Windows draws a List that is loading from its first
   render without its empty view). New answers start idle again; only edits keep their screen. Checked in Raycast.
7. After an edit, "Last Answer" showed the instruction sent to the model. It now shows the question, "(edited)".
8. The model put each item's Detail in the `screen` slot, so the side panel showed one line. When the List asks for
   a side panel, that Detail now fills it.

## Milestones

1. **One complete journey.** Package core, conformance harness and the example extension: ✅ built and tested.
2. **Sponsors and depth.** Nebius, Gateway, OpenAI-compatible, Monid tools, Inspect Answer, charts, coverage
   script, adversarial tests: ✅ built and tested.
3. **Finish everything that needs no keys.** ✅ built, tested, and checked by hand in Raycast for Windows.
4. **Live testing with keys, then recording.** ✅ Nebius and Monid live, recorded, faults fixed (393 tests now).
   ✅ The demo video is built from those recordings (`scripts/video/make_demo.py`, 59.6 s, told in captions).
   ✅ OpenUI Gateway live (later on 19 Dec, after failing upstream that morning). Not done: the Monid limit-refusal test with a real key
   (B6; covered by unit tests), extra Monid tools (B5).
5. **Launch.** ✅ Public repo: github.com/0xaje/OpenUI-Raycast (pushed with the owner's yes, 19 Dec). ⏳ Video
   upload, post tagging @openuidev, submission with Best Use of Monid: each needs the owner. ✅ npm: openui-raycast 0.1.1 (after 0.1.0) published by the owner (19 Dec), checked by building UI Answers against the npm copy.

## Money spent on the live round

Monid about $0.008 (one X search, $0.0076). Nebius about a dozen short answers from the free credits. OpenUI
Gateway $0 (the account refuses overage, so it cannot charge).

## Needed from the owner

- The video uploaded to YouTube or Loom, the post on X or LinkedIn, and the submission.
