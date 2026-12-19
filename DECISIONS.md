# Decisions

Newest last. Each entry: the decision, why, and what would change it.

### D1. Target Raycast, on Windows (18 Dec 2026)
Raycast has no OpenUI renderer (checked on openui.com/integrations and the leaderboard). It has a large extension
community and a strictly native UI model, so a renderer here is new work, not a port of the React DOM renderer.
All five probes passed on Raycast for Windows 2.18 (`spikes/raycast-probe/FINDINGS.md`), so we build and demo on
Windows. *Would change if:* a Raycast renderer appears on the integrations page.

### D2. Build on lang-core's renderer runtime, not a hand-rolled state layer
`@openuidev/lang-core/runtime` exports `createRendererRuntime`, the framework-free runtime OpenUI wrote for ports
(state, queries, mutations, action plans, errors). Using it makes our interaction behaviour match the reference
and lets us run the official interaction cases through our renderer. Our own work is the part no one else can do:
lowering onto Raycast's fixed screen types.

### D3. Spec coverage = the official conformance suite
The judges define spec coverage as "how much of OpenUI Lang works". The yardstick is `spec/fixtures/1.0`: 59
program cases and 12 interaction cases. We vendor the fixtures (MIT) and run Level 1 through our pipeline and Level 2
through our Raycast renderer. Parsing is lang-core's, and we say so.

### D4. Two libraries
`raycastLibrary` (List, Section, Item, Grid, Detail, Form fields, Button, metadata) is the model's default because
Raycast-shaped components give the best screens. `standardLibrary` (the 12 components of the conformance library)
proves we lower general OpenUI programs too. More standard components are added by lowering rule, each counted in
the coverage table.

### D5. Pure lowering compiler between runtime and React
Raycast allows four root screen types and no free layout, so mapping is a compile step: evaluated tree → `Screen`
model (plain data) → React. Pure functions mean snapshot tests, predictable output and a public `lower()` API.

### D6. Statement ids are React keys and Raycast ids
Raycast keeps selection by item id, and form fields keep value and focus across re-renders when their ids are
stable (verified live). Statement ids are stable while text streams in.

### D7. No placeholder rows: the loading bar instead
OpenUI Lang 1.0, section 4.5: an unresolved reference is left out, "not shown as a hole or skeleton". Probe 1
also showed that Raycast selects a placeholder row when it is the only row and then follows it. So while text
streams, screens show Raycast's `isLoading` bar and only real, resolved content. (This replaces the brief's
skeleton-row idea.)

### D8. Charts as SVG in `supportPath` with `file://` URLs
Verified: SVG and PNG render through `file://` URLs; raw paths render nothing. SVG is text, small and crisp.

### D9. Model sources: OpenUI Gateway first, Raycast AI as an option
Changed 18 Dec 2026 (owner's decision). The rules allow "Any LLM" and never mention Raycast AI. OpenUI Gateway is the
organiser's own inference: it has a free model, works without Raycast Pro, and corrects output against our library
while it streams (`cloud: true`). So it is the default in UI Answers and in the demo. Raycast AI stays as a no-key
option for Pro users. Nebius and any OpenAI-compatible endpoint are also offered. All are plain `fetch` + SSE, with
no SDK dependency.

### D10. Monid behind Query/Mutation, never on its own
Monid tools are exposed as an OpenUI `ToolProvider`, so the model reaches live data only through `Query()` (read)
and `Mutation()` (after a user action). Monid's API has no cost cap or idempotency key (docs.monid.ai, read 18 Dec
2026; earlier notes said otherwise and were wrong), so every run is priced with `/v1/inspect` first and refused
above the user's per-call limit.

### D11. No hosted web app, no analytics
Raycast is the product surface. The Store forbids external analytics and we don't need them. The README is the
landing page.

### D12. Product names
Package `openui-raycast` (says exactly what it is; the name was free on npm on 18 Dec 2026). Example extension **UI Answers** (a noun, per
Raycast naming), with commands *Ask with UI*, *Browse Examples* and *Inspect Answer*. Sponsors are credited in the
README; no sponsor logos in the extension, and nothing implies endorsement.

### D13. Nebius answers the live demo; the Gateway stays the default (19 Dec 2026)
On 19 Dec the Gateway's free models failed upstream: a 403 from the provider's billing account, then an
internal server error. The `:free` models ask for credits or your own provider key. Our key itself was valid. The
rules say "Any LLM", so every live answer in the video comes from Nebius, which worked every time. The Gateway
stays the default in UI Answers because it is the organiser's service and a refused request (401 or 403) opens
the preferences first, where Nebius is one choice away. Later that day the Gateway's free model answered live, so the default works as intended. *Would change if:* the
owner prefers Nebius as the default.

### D14. Only real recordings, and fix what the camera finds
Every screen in the video is a live recording; nothing is mocked or edited to look better. Recordings were checked
frame by frame, and each fault found that way (eight in total) was fixed in the code with a test, not cut around.
Test pictures from before the live round were never used as evidence.

### D15. A video told in captions, built by a script
Captions reveal word by word, key words in ember, with key caps for the shortcuts. The video is drawn
by `scripts/video/make_demo.py` with FFmpeg, and the sound effects are synthesised there, so there is no
third-party audio and any change is a rebuild. Kept under 60 seconds because the rules ask for "about a minute".

### D16. Tolerant of how models really write
Live answers used shapes the examples never showed: a list inside a list, and an Item's Detail in its `screen`
slot. The renderer accepts both (flattening, and using that Detail as the side panel when the List asks for one)
instead of failing quietly, and the prompt now says the example names are placeholders.
