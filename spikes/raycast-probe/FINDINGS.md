# Raycast probe findings: Windows, 18 Dec 2026

Environment: Windows 11 Pro x64, Raycast for Windows 2.18.0.0 (Microsoft Store), `@raycast/api` 2.18.0,
`@openuidev/lang-core` 1.3.1, Node 26.14. Extension run with `npx ray develop`. Each probe was driven in
Raycast and checked on screen (screenshots taken by Claude through desktop control).

**Verdict: GO on Windows.** All four go/no-go tests from the brief pass, plus the lang-core smoke test.

| # | Test | Result | Evidence |
|---|---|---|---|
| 1 | Streaming List, 40 items at 100 ms | **Pass** | No flicker seen. Selection is kept by item `id`: a row selected mid-stream (item_4) stayed selected while 29 more rows arrived (98 renders). `Action.Push` opened a native Detail; Esc returned with the selection intact. |
| 2 | Form focus survival | **Pass** | Typed "Meet Sam about the laptop budget review" across ~8 s while fields 2–6 arrived (208 renders). Every character and the cursor were kept. Controlled TextArea also fine. Submit (Ctrl+Enter) returned all values. |
| 3 | Chart images in Detail markdown | **Pass with a rule** | PNG via `file://` URL: renders. SVG via `file://` URL: renders, text labels included. **PNG via raw path: does not render (silently blank).** Unicode bars in a code block: render. |
| 4 | `AI.ask` streaming | **Pass** | `canAccess(AI)` true (account on a Pro trial). 83 chunks, first chunk at 2,760 ms, done at 3,658 ms; text visibly streamed. |
| 5 | lang-core streaming parser → List | **Pass** | Runs in Raycast's Node runtime. The 456-char program was fed 3 chars per 15 ms and rendered at most 10 times a second (54 renders). Rows appeared section by section with stable statement-id keys. `meta.unresolved` reported pending refs (`d, e`) mid-stream; `partial` flags flipped to false on completion. |

## Rules this sets for the renderer

1. **Never render a selectable placeholder as the first row.** If a placeholder row is the only row, Raycast
   selects it and the selection then follows it down the list. When it disappears, the selection resets to row 1.
   Use `isLoading` on the root, and put placeholders after real rows (or not selectable as the first thing shown).
2. **Item ids = OpenUI statement ids.** Raycast keeps the selection by id, so stable statement ids make it hold.
3. **Images: always `file://` URLs** (`pathToFileURL`), written under `environment.supportPath`. Raw paths fail
   silently on Windows.
4. **Charts: SVG first.** SVG renders with text and is cheaper to generate than raster images. The pure-JS PNG
   encoder is a working fallback. Unicode bars are the last fallback.
5. **Show something early.** At 84/456 chars the screen was empty, because no section had resolved yet. The
   renderer should show the root title and a loading state as soon as `root` exists, then fill in sections.
6. **Single newlines collapse in Detail markdown** (AI output shown as one paragraph). Paragraph breaks need
   blank lines, so text props must be normalised before going into markdown.
7. **Cross-platform shortcuts work:** `{ macOS: {...}, Windows: {...} }` showed as Ctrl+D on Windows.
8. **lang-core telemetry:** its postinstall sends install telemetry unless `OPENUI_TELEMETRY_DISABLED=1` or
   `DO_NOT_TRACK=1` is set. npm 11 blocks install scripts by default, so it did not run here. Document this for users.
