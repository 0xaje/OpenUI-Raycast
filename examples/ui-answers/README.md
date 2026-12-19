# UI Answers

Ask anything in Raycast and get a native Raycast screen back. A list to compare options, a grid of places, a form
to fill in, a report with charts: it fills in live while the answer streams. Built with
[openui-raycast](../../packages/openui-raycast) on [OpenUI](https://openui.com).

## Commands

- **Ask with UI.** Type a question and press ↵. Your last answer and recent questions are listed, so you can open
  them again.
- **Browse Examples.** Sample answers written by hand and replayed at model speed, labelled that way. No key is
  needed to play them; a follow-up from a sample asks your chosen model.
- **Inspect Answer.** The last answer's OpenUI Lang, how fast it came, any problems, the edit the model wrote,
  and what live data cost.

On every answer:

| Action | Shortcut |
|---|---|
| The answer's own buttons | ↵, ⌘↵, then ⌘1 to ⌘9 |
| Show Source | ⌘U |
| Edit Answer: say what to change, and the model changes only that part | ⌘E |
| Regenerate | ⌘R |

On Windows, use Ctrl instead of ⌘.

## Preferences

| Preference | What it does |
|---|---|
| Model | OpenUI Gateway (the default: OpenUI's own service, free model), Raycast AI (needs Raycast Pro) or Nebius |
| OpenUI Gateway Key | Free, from console.thesys.dev. Leave the model empty for the free one |
| Nebius Key | From tokenfactory.nebius.com |
| Monid Key | From app.monid.ai. Lets answers show live data, such as recent posts on X |
| Monid Limit per Call | Calls priced above this, in US dollars (default 0.05), are refused before they run. 0 means no paid calls |

No key yet? **Browse Examples** works with no key at all.

If the OpenUI Gateway's free model is unavailable (on the morning of 19 Dec 2026 it failed upstream for us, with our valid key; it worked again later that day),
pick **Nebius** as the Model and add a Nebius key: every live answer in our demo came from Nebius.

Keys are stored by Raycast as passwords and sent only to their own provider. What you type into an answer's
fields is saved with the answer so you can open it again; passwords are never saved.

## Develop

From the repository root:

```sh
npm install
npm run build
cd examples/ui-answers
npm install
npm run dev
```
