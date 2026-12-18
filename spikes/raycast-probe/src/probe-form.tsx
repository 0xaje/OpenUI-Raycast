// Probe 2: when later fields stream in, does a field the user is typing in keep its
// value and the cursor? Fields are added one at a time, every 1.5 s, with stable ids.
// What to check: start typing in "Title" at once and keep typing while the other fields appear.
// Also tested: a controlled field (Notes), whose value lives in React state, and an uncontrolled one.
import { Action, ActionPanel, Form, showToast, Toast } from "@raycast/api";
import { useEffect, useRef, useState } from "react";

const STEP_MS = 1500;

export default function Command() {
  const [shown, setShown] = useState(1);
  const [notes, setNotes] = useState("");
  const renders = useRef(0);
  renders.current++;

  useEffect(() => {
    const t = setInterval(() => setShown((n) => (n >= 6 ? n : n + 1)), STEP_MS);
    return () => clearInterval(t);
  }, []);

  // Also re-render often (like a streaming parser would), without changing fields.
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 100);
    const stop = setTimeout(() => clearInterval(t), STEP_MS * 7);
    return () => {
      clearInterval(t);
      clearTimeout(stop);
    };
  }, []);

  const done = shown >= 6;

  return (
    <Form
      isLoading={!done}
      navigationTitle={`fields ${shown}/6 · renders ${renders.current}`}
      actions={
        <ActionPanel>
          <Action.SubmitForm
            title="Submit"
            onSubmit={async (values) => {
              await showToast({ style: Toast.Style.Success, title: "Submitted", message: JSON.stringify(values) });
            }}
          />
        </ActionPanel>
      }
    >
      <Form.Description text="Type in Title right away. Fields 2–6 arrive every 1.5 s." />
      <Form.TextField id="title" title="Title (uncontrolled)" placeholder="Start typing now…" />
      {shown >= 2 && <Form.TextArea id="notes" title="Notes (controlled)" value={notes} onChange={setNotes} />}
      {shown >= 3 && (
        <Form.Dropdown id="duration" title="Duration" defaultValue="30">
          <Form.Dropdown.Item value="15" title="15 minutes" />
          <Form.Dropdown.Item value="30" title="30 minutes" />
          <Form.Dropdown.Item value="60" title="1 hour" />
        </Form.Dropdown>
      )}
      {shown >= 4 && <Form.DatePicker id="when" title="When" />}
      {shown >= 5 && <Form.Checkbox id="video" label="Add video call" defaultValue={true} />}
      {shown >= 6 && (
        <Form.TagPicker id="people" title="People">
          <Form.TagPicker.Item value="sam" title="Sam" />
          <Form.TagPicker.Item value="alex" title="Alex" />
        </Form.TagPicker>
      )}
    </Form>
  );
}
