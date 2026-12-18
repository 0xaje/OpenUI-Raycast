// Probe 1: does a List whose items arrive every ~100 ms re-render smoothly,
// without flicker or losing the user's selection?
// What to check: arrow down to item 3 while items keep arriving. Selection must stay on item 3.
import { Action, ActionPanel, Detail, Icon, List } from "@raycast/api";
import { useEffect, useRef, useState } from "react";

const TOTAL = 40;
const INTERVAL_MS = 100;

type Row = { id: string; title: string; subtitle: string; price: number };

const ROWS: Row[] = Array.from({ length: TOTAL }, (_, i) => ({
  id: `item_${i}`,
  title: `Item ${i + 1}`,
  subtitle: i % 2 ? "arrived on an odd tick" : "arrived on an even tick",
  price: 900 + ((i * 137) % 600),
}));

export default function Command() {
  const [count, setCount] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const renders = useRef(0);
  renders.current++;

  useEffect(() => {
    const t = setInterval(() => setCount((c) => (c >= TOTAL ? c : c + 1)), INTERVAL_MS);
    return () => clearInterval(t);
  }, []);

  const done = count >= TOTAL;
  const visible = ROWS.slice(0, count);

  return (
    <List
      isLoading={!done}
      navigationTitle={`${count}/${TOTAL} items · renders ${renders.current} · selected ${selected ?? "none"}`}
      onSelectionChange={(id) => setSelected(id ?? null)}
      searchBarPlaceholder="Filter while streaming"
    >
      <List.Section title="Section A (even items)">
        {visible
          .filter((_, i) => i % 2 === 0)
          .map((r) => (
            <Item key={r.id} row={r} />
          ))}
      </List.Section>
      <List.Section title="Section B (odd items)">
        {visible
          .filter((_, i) => i % 2 === 1)
          .map((r) => (
            <Item key={r.id} row={r} />
          ))}
      </List.Section>
      {/* Skeleton row while incomplete: tests placeholder rendering */}
      {!done && (
        <List.Section title="Streaming">
          <List.Item id="__skeleton" title="…" subtitle="waiting for the next statement" icon={Icon.CircleProgress} />
        </List.Section>
      )}
    </List>
  );
}

function Item({ row }: { row: Row }) {
  return (
    <List.Item
      id={row.id}
      title={row.title}
      subtitle={row.subtitle}
      icon={Icon.Box}
      accessories={[{ tag: `€${row.price}` }, { text: row.id }]}
      actions={
        <ActionPanel>
          <Action.CopyToClipboard title="Copy ID" content={row.id} />
          <Action.Push
            title="Push Detail"
            shortcut={{ macOS: { modifiers: ["cmd"], key: "d" }, Windows: { modifiers: ["ctrl"], key: "d" } }}
            target={<Detail markdown={`# ${row.title}\n\nPushed screen. Press Esc to go back; selection should be kept.`} />}
          />
        </ActionPanel>
      }
    />
  );
}
