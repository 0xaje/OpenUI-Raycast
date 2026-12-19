# Guide

Everything you need, one area at a time. Each guide is a few steps you can follow in order.

1. [Run the example in Raycast](#1-run-the-example-in-raycast)
2. [Pick a model and add keys](#2-pick-a-model-and-add-keys)
3. [Live data with Monid](#3-live-data-with-monid)
4. [Use openui-raycast in your own extension](#4-use-openui-raycast-in-your-own-extension)
5. [Choose a component library](#5-choose-a-component-library)
6. [Follow-ups, edits and forms](#6-follow-ups-edits-and-forms)
7. [Check spec coverage yourself](#7-check-spec-coverage-yourself)
8. [Rebuild the demo video](#8-rebuild-the-demo-video)
9. [Troubleshooting](#9-troubleshooting)

---

## 1. Run the example in Raycast

You need Node 22.22.2 or newer and Raycast. Everything was tested on Raycast for Windows 2.18. macOS uses the
same extension API, but we haven't tested it ourselves.

```sh
export OPENUI_TELEMETRY_DISABLED=1   # optional: lang-core's install script sends anonymous stats otherwise
npm install
npm run build
cd examples/ui-answers
npm install
npm run dev
```

Raycast opens **UI Answers** in development mode. Start with **Browse Examples**: hand-written samples,
replayed at model speed, with no key needed. You see Lists, Grids, Forms and a report with a chart fill in as they
stream.

## 2. Pick a model and add keys

Open Raycast's settings for UI Answers (search "UI Answers" in Raycast Settings, or press the **Open Extension
Preferences** action that every missing-key screen offers). Type the key yourself; it is stored by Raycast as a
password and sent only to that provider.

| Model | Key | Notes |
|---|---|---|
| OpenUI Gateway (default) | console.thesys.dev | OpenUI's own service. Its prompt lets the Gateway correct output against the library while it streams. On 19 Dec 2026 its free models failed upstream for us; if that happens, use Nebius |
| Nebius | tokenfactory.nebius.com | Default model `deepseek-ai/DeepSeek-V4.1-Flash-1017`. Every live answer in our demo came from here |
| Raycast AI | none | Needs Raycast Pro. Without Pro, the screen asks you to pick another model |

Then open **Ask with UI**, type a question and press ↵. Try "Compare three light laptops under €1,300".

## 3. Live data with Monid

1. Create an account at app.monid.ai and make an API key. New accounts get $10 of credit.
2. Paste it into **Monid Key (Live Data)** in the preferences, and set **Monid Limit per Call** in US dollars.
   We used 0.01. Empty means the default, $0.05; 0 means no paid calls at all.
3. Ask "What are people saying about Raycast on X?". The model writes a `Query()` that calls Monid's X search,
   and the posts appear as a native List.
4. Open **Inspect Answer** to see what it cost. Ours: 1 call, $0.0076.

How it stays safe: every run is priced with Monid's `/v1/inspect` first and refused above your limit. Queries run
only after the answer has finished streaming. Mutations run only when you press a button.

## 4. Use openui-raycast in your own extension

Install it from [npm](https://www.npmjs.com/package/openui-raycast) inside your extension:

```sh
npm install openui-raycast @openuidev/lang-core@1.3.1 zod
```

The smallest command:

```tsx
import { getPreferenceValues } from "@raycast/api";
import { OpenUIView, nebius, useOpenUIStream } from "openui-raycast";

export default function Command() {
  const { apiKey } = getPreferenceValues<{ apiKey: string }>(); // a password preference in your manifest
  const answer = useOpenUIStream({
    source: nebius({ apiKey }),
    messages: [{ role: "user", content: "Plan a trip to Lisbon" }],
  });
  return <OpenUIView response={answer.response} isStreaming={answer.isStreaming} isWaiting={answer.isWaiting} />;
}
```

- `useOpenUIStream` sends the question with a system prompt generated from the library and streams the answer.
- `OpenUIView` draws it as a Raycast screen and keeps updating it.
- Swap the source for `openUIGateway({ apiKey })`, `raycastAI()`, `openAICompatible({...})` or `replay(text)`.
- Add live data: `const monid = createMonid({ apiKey, maxCostUsd: 0.05 })`, give the stream
  `toolSpecs: MONID_TOOL_SPECS`, and the view `tools={monid.tools}`.

The full API is in the [package README](../packages/openui-raycast/README.md), and how the pieces fit is in
[architecture.md](architecture.md).

## 5. Choose a component library

- **`raycastLibrary`** (the default): 34 components shaped like Raycast. These are `List`, `Section`, `Item`, `Grid`,
  `Tile`, `Detail`, the Form fields, `Tag`, `Note`, `Stat`, `Table`, `BarChart`, `LineChart`, `Callout`, `Code`, and
  more. Models produce the best screens with it.
- **`standardLibrary`**: OpenUI's general components (`Stack`, `Card`, `Table`, …). They are mapped onto Raycast by
  the rules in [lowering.md](lowering.md). Use it when your prompts or programs already target standard OpenUI.

`raycastPrompt()` gives the system prompt for the default library, with its rules and examples.

## 6. Follow-ups, edits and forms

- **Buttons** run OpenUI actions: `@ToAssistant("...")` asks the model for the next screen, and `@OpenUrl`,
  `@Copy` and `@Paste` do what they say. The first button is the main action (↵). The rest get ⌘1 to ⌘9 (Ctrl on
  Windows).
- **Edit Answer** (⌘E): say what to change. The model sends only the statements that change, and lang-core's
  `mergeStatements` merges them, so the same screen updates in place.
- **Forms**: field values travel with the submit button's `@ToAssistant`, so the model's next screen is built
  from what you typed. Typed text survives streaming and reopening; passwords are never saved.

## 7. Check spec coverage yourself

```sh
npm test               # all 328 tests
npm run coverage:spec  # the official OpenUI Lang 1.0 suite
npm run report:streaming  # streaming quality, one character at a time
```

`coverage:spec` prints the four results in the README: 59/59 Level-1 cases, 59/59 through `standardLibrary`,
12/12 interactions, and 58/58 programs streamed in chunks ending on the one-shot screen. The fixtures in
`packages/openui-raycast/test/fixtures/1.0` are OpenUI's own, copied unchanged with their MIT licence, and never
edited to make a test pass.

`report:streaming` streams every official program and every sample one character at a time and reads the screen
after each character. It prints how many rows were removed or reordered mid-stream (0 is required; the test fails
otherwise), how often the screen type switched, and how early the first content appeared.

## 8. Rebuild the demo video

The video is drawn by a script, from recordings in the git-ignored `evidence/` folder. You need FFmpeg and
Python 3.

```sh
python scripts/video/make_demo.py        # builds evidence/demo.mp4
python scripts/video/make_demo.py 5 7    # rebuild only parts 5 and 7, then join
```

Recordings are made with `scripts/video/record.sh` (FFmpeg screen capture of the Raycast window), and checked
frame by frame with `scripts/video/frames.sh`. Screenshots and clips never go into git: they can show private
things.

## 9. Troubleshooting

| What you see | Why, and what to do |
|---|---|
| "OpenUI Gateway needs an API key" | Add the key in preferences, or switch the Model to Nebius |
| The Gateway answers with an error | Its free models can fail on the provider's side. The screen says so; switch the Model to Nebius or Raycast AI |
| "Needs Raycast Pro" | Raycast AI needs Pro. Pick the Gateway or Nebius |
| "Live data needs a Monid API key" | Add a Monid key, then press Try Again |
| A Monid call is refused | It was priced above your limit. Raise **Monid Limit per Call** if you want it to run |
| `ray develop` shows old behaviour after changing the package | Rebuild the package (`npm run build`) and save any file in the extension, so Raycast reloads it |
| A "Request to run" dialog | Raycast asks once when a command is opened by a deep link. Choose Run Command |
