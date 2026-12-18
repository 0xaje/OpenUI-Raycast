import { Action, ActionPanel, Icon, LaunchProps, List, LocalStorage } from "@raycast/api";
import { useEffect, useState } from "react";
import { Answer, ReopenedAnswer } from "./answer";
import { loadAnswer, onAnswerSaved, sourceFromPrefs, type SavedAnswer } from "./lib/config";

const RECENT = "recent-questions";
const IDEAS = [
  "Compare three light laptops under €1,300",
  "Plan a 3-day trip to Lisbon",
  "Help me book a meeting with my team",
  "Explain how HTTPS works with a diagram of the steps",
  "What are people saying about Raycast on X?",
];

export default function AskWithUI(props: LaunchProps<{ arguments: { question?: string } }>) {
  const initial = props.arguments.question?.trim();
  if (initial) return <AskAndRemember question={initial} />;
  return <AskList />;
}

function AskAndRemember({ question }: { question: string }) {
  useEffect(() => void remember(question), [question]);
  return <Answer messages={[{ role: "user", content: question }]} />;
}

async function remember(q: string) {
  const list = JSON.parse((await LocalStorage.getItem<string>(RECENT)) ?? "[]") as string[];
  await LocalStorage.setItem(RECENT, JSON.stringify([q, ...list.filter((x) => x !== q)].slice(0, 8)));
}

/** Type a question in the search bar; Enter asks. Recent questions and ideas fill the list. */
function AskList() {
  const [text, setText] = useState("");
  const [recent, setRecent] = useState<string[]>([]);
  const [last, setLast] = useState<SavedAnswer | null>(null);
  useEffect(() => {
    void LocalStorage.getItem<string>(RECENT).then((r) => setRecent(r ? JSON.parse(r) : []));
    void loadAnswer().then(setLast);
    // Coming back from an answer: show it as the last one without reopening the command.
    return onAnswerSaved(setLast);
  }, []);
  const { label } = sourceFromPrefs();
  const ask = (q: string) => (
    <ActionPanel>
      <Action.Push title="Ask" icon={Icon.Stars} target={<AskAndRemember question={q} />} />
    </ActionPanel>
  );
  const q = text.trim();
  return (
    <List searchBarPlaceholder="Ask anything, then press Enter" onSearchTextChange={setText} filtering={false}>
      {q ? (
        <List.Section title="Ask">
          <List.Item title={q} icon={Icon.Stars} accessories={[{ text: label }]} actions={ask(q)} />
        </List.Section>
      ) : null}
      {!q && last ? (
        <List.Section title="Last Answer">
          <List.Item
            title={firstLine(last.question)}
            icon={Icon.ArrowCounterClockwise}
            accessories={[{ text: last.sourceLabel }, { date: new Date(last.at) }]}
            actions={
              <ActionPanel>
                <Action.Push title="Open Again" icon={Icon.ArrowCounterClockwise} target={<ReopenedAnswer saved={last} />} />
              </ActionPanel>
            }
          />
        </List.Section>
      ) : null}
      {recent.length ? (
        <List.Section title="Recent">
          {recent.filter((r) => !q || r.toLowerCase().includes(q.toLowerCase())).map((r) => (
            <List.Item key={r} title={r} icon={Icon.Clock} actions={ask(r)} />
          ))}
        </List.Section>
      ) : null}
      {!q ? (
        <List.Section title="Ideas">
          {IDEAS.map((i) => (
            <List.Item key={i} title={i} icon={Icon.LightBulb} actions={ask(i)} />
          ))}
        </List.Section>
      ) : null}
    </List>
  );
}

const firstLine = (s: string) => s.replace(/\n[\s\S]*/, "").slice(0, 80);
