# CLAUDE.md

Read `AGENTS.md` first; it is the source of truth. Claude-specific notes:

- The owner wants plain language, no time estimates, and to be asked before every push, release or submission.
  Never ask for API keys in chat.
- Raycast can be driven with desktop control (computer use, Raycast app only) to verify screens; the dev server is
  `npx ray develop` in `examples/ui-answers`. Raycast's launcher hotkey on this machine is Alt+Space.
- Install with `OPENUI_TELEMETRY_DISABLED=1` set. npm 11 blocks install scripts by default; esbuild and lang-core
  work without them.
- Reference material (not in the repo): the OpenUI repo's `packages/lang-core/src/runtime/renderer/__tests__`
  (headless driver, interaction runner) and `spec/` (language, prompt, fixtures).
- Commits Claude makes end with the `Co-Authored-By` line given in the session.
