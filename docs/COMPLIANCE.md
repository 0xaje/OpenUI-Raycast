# Compliance checklist: Burn The Chat 2026, Renderer track

Checked 18 Dec 2026 (rules re-read 19 Dec) against burnthechat.com (home, rules, FAQ, Monid panel, leaderboard), openui.com/docs/integrations,
the OpenUI Lang 1.0 spec and fixtures (github.com/thesysdev/openui/spec), the official cookbook
(github.com/thesysdev/burn-the-chat-cookbook) and the OpenUI agent skill (github.com/thesysdev/skills).
Status key: ✅ done · 🔨 to build · 🔑 needs the user (account/key) · ⏳ at submission.

## 1. Eligibility and entry

| Rule (source: burnthechat.com rules) | Status |
|---|---|
| Free; 18 or older; solo or team; online from anywhere; old projects welcome | ✅ |
| Join the buildathon (name + email or Google) | 🔑 user registers on burnthechat.com |
| Renderer: a stack OpenUI does not render in yet; anything on openui.com/integrations is taken | ✅ Raycast is not among the 21 listed renderers; leaderboard search "raycast" returns nothing (18 Dec) |
| "OpenUI has to do real work in your build" | ✅ lang-core parses, evaluates, generates the prompt, drives state, queries, mutations and actions (`createRendererRuntime`), and merges edits (`mergeStatements`) |
| AI coding tools and open-source code are fine | ✅ |

## 2. What the Renderer track must deliver

| Requirement | Status |
|---|---|
| Reads OpenUI Lang and draws **native** UI in the stack | ✅ List, Grid, Detail, Form, action panels, pushed screens |
| Renders **while the answer streams**, not only at the end | ✅ 58/58 programs streamed in chunks end on the one-shot screen; probes 1, 2, 5 in Raycast |
| Others can **install it and run your example**; **install steps** included | ✅ fresh clone following only the README installs, builds and passes every test |
| Judged 1–5 each, equal weight: **Spec coverage** ("how much of OpenUI Lang works"), **Streaming**, **Code quality** ("native to the platform and easy to pick up") | ✅ 59/59 · 12/12 · 58/58, 393 tests; ✅ checked in Raycast for Windows with the samples; ✅ live with Nebius and Monid (19 Dec) |

Spec coverage is measured against the language, so the official suite is the yardstick:
**59 Level-1 cases** (58 programs and 1 library check) across 8 areas (actions, editing, entry, errors, evaluation, grammar, state, streaming)
and **12 Level-2 interaction cases** in `spec/fixtures/1.0`. Result: 59/59 and 12/12, with a runnable harness (`npm run coverage:spec`).

## 3. Submission (⏳)

- Name, one line on what it does, track, repo or package link, **~1-minute demo video on YouTube or Loom**.
- Public post on **X or LinkedIn tagging @openuidev / OpenUI** with the link; the build counts once the post is verified.
- Edits are allowed until submissions close (**Dec 20**). A new repo or package link needs a new post and review: freeze both first.
- Select **Best Use of Monid** on the entry if we use Monid, and show it in the demo.
- Keep **Leaderboard** selected (Hottest Build; on 18 Dec openui-solid led with 1,263 upvotes, so this is not a realistic target).

## 4. Sponsor and platform technology

| Technology | Role in the rules | Our use | Installed? |
|---|---|---|---|
| **OpenUI `@openuidev/lang-core` 1.3.1** | Mandatory | Parser, streaming parser, evaluator, `library.prompt()`, `createRendererRuntime` (state, queries, mutations, actions) | ✅ installed (probe) |
| **OpenUI Lang 1.0 conformance fixtures** | The spec | Conformance harness (Level 1 + Level 2) | ✅ vendored unchanged in `test/fixtures/1.0` |
| **OpenUI Gateway** (`https://api.thesys.dev/v1`, OpenAI-compatible, `THESYS_API_KEY`) | Organiser's own inference; free model `google/gemini-4-hydrogen-free`, free plan 3,000 calls/month; `cloud: true` prompts are **validated and corrected against the library while streaming** | ✅ `openUIGateway()` source with the cloud prompt; 🟡 key valid, free models failed upstream on 19 Dec (PROGRESS.md, A7) | ✅ key created by the owner |
| **OpenUI agent skill** (`npx skills add thesysdev/skills`) | Recommended on "Get started" | Reference for us while building (already read from the repo) | ❌ not installed (optional) |
| **Raycast** `@raycast/api` 2.18.0 + Raycast for Windows 2.18 | The platform | Native UI target | ✅ both installed and verified |
| **Raycast AI** (`AI.ask`) | Platform | Zero-key model for Pro users | ✅ verified streaming (Pro trial) |
| **Monid** (tool layer: 4,500+ tools, REST `https://api.monid.ai`, MCP `https://mcp.monid.ai/v1`, `MONID_API_KEY`) | **$1,500 Best Use of Monid** bonus, any track; $10 credits for new accounts | ✅ `createMonid()` tools (`search_x_posts`, `monid_discover`, `monid_run`), priced first; ✅ live X search, $0.0076 | no package needed (REST); ✅ key created, $10 claimed |
| **Nebius Token Factory** (`NEBIUS_API_KEY`, model `deepseek-ai/DeepSeek-V4.1-Flash-1017`) | Credits partner: $50 to every participant + up to $50 via AI Builder Program | ✅ `nebius()` source; ✅ every live answer in the demo | no package needed; ✅ key created |
| `@raycast/utils` 2.3.3 | Platform helper | Not needed yet | ❌ add only if used |

## 5. Tools on this machine

| Tool | Status |
|---|---|
| Node 26.14, npm 11.21, git 2.45 | ✅ |
| GitHub CLI (`gh`) | not needed: the owner created the repo on github.com; pushed over HTTPS |
| npm account for publishing `openui-raycast` | ✅ owner's account (two-step login on); 0.1.0 and 0.1.1 published 19 Dec: https://www.npmjs.com/package/openui-raycast |
| API keys | typed by the owner into Raycast's preferences; never in the repo, environment files or chat |

## 6. Privacy and safety notes

- lang-core's postinstall sends pseudonymous install telemetry unless `OPENUI_TELEMETRY_DISABLED=1` or `DO_NOT_TRACK=1`.
  npm 11 blocks install scripts by default. The README and GUIDE say so.
- All keys live in Raycast preferences (`password` type), never in the repo.
- Monid `run` calls are billed per call from the user's wallet. The client prices each run with `/v1/inspect` and
  refuses it above the user's limit; Mutations need an explicit user action; Queries run only after streaming ends.
- lang-core also has runtime telemetry for prompt generation and parsing. Checked in the published 1.3.1 code: it
  is opt-in only (`OPENUI_RUNTIME_TELEMETRY_ENABLED=1`), which the extension never sets, so nothing is sent.
