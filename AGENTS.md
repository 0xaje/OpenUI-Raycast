# AGENTS.md

Permanent instructions for anyone (human or agent) working on this repo.

## Objective
Win the Burn The Chat 2026 **Renderer** track with a real product: `openui-raycast` renders OpenUI Lang as native
Raycast UI while it streams. Judged 1–5 each on **spec coverage** (how much of OpenUI Lang works), **streaming
quality** and **code quality** (native to the platform, easy to pick up). Entry needs install steps, a working
example and a ~1-minute video on YouTube or Loom. Rules and sources are in `docs/COMPLIANCE.md`.

## Non-negotiables
- OpenUI does the real work: parsing, evaluation, state, actions come from `@openuidev/lang-core` (pinned 1.3.1).
- The official conformance suite (`packages/openui-raycast/test/fixtures/1.0`) must pass: 59 program + 12 interaction.
  Never edit a fixture to make it pass.
- Lowering stays pure (`src/lower`): no React, no Raycast imports, no I/O. Every rule has a snapshot test.
- Ids are OpenUI statement ids. Never use array indexes as keys for items, fields or sections.
- No secrets in git, logs, tests, screenshots or chat. Keys are Raycast `password` preferences.
- The model never changes anything alone: mutations need a user action. Paid reads (Monid queries) are priced
  first and refused above the user's per-call limit; 0 means none run.
- No fabricated results: samples are hand-written and labelled as samples; live recordings are real model output;
  numbers in docs come from scripts and test runs.
- Ask the owner before every push, public release, publish or submission.

## Layout
```
packages/openui-raycast/   the package (src/{library,lower,runtime,render,stream,tools,components}, test/)
examples/ui-answers/       the Raycast extension that uses it
docs/                      GUIDE, HOW-WE-BUILT-IT, architecture, lowering rules, COMPLIANCE, BRAND, submission drafts
scripts/video/             screen recording and the demo video builder
spikes/raycast-probe/      the go/no-go probes and their findings (evidence; don't delete)
```

## Commands
```
npm install                  # root; telemetry off: set OPENUI_TELEMETRY_DISABLED=1
npm run build                # the package (tsup); first, because the type check and tests load it
npm test                     # vitest (the package's tests)
npm run typecheck
npm run coverage:spec        # the official OpenUI Lang 1.0 suite
npm run report:streaming     # streaming quality: no row removed or reordered, one character at a time
cd examples/ui-answers && npm install && npm run dev    # run the extension in Raycast
python scripts/video/make_demo.py                      # rebuild the demo video (FFmpeg, evidence/)
```

## Coding standards
TypeScript strict, ESM, no `any` in public API. Small modules with one job. Raycast UX rules: Title Case actions,
verb-noun command titles, placeholders on every text input, `EmptyView` instead of blank lists, no flicker
(loading state instead of an empty list). Comments explain why, not what.

## Docs to keep current
`SPEC.md` (what and why), `PROGRESS.md` (status, verified vs. not), `DECISIONS.md` (choices and reasons),
`README.md` (public), `docs/lowering.md` (rules).
