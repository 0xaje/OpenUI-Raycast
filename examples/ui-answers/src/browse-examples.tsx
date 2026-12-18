import { Action, ActionPanel, Icon, List } from "@raycast/api";
import { replay, standardLibrary } from "openui-raycast";
import { Answer } from "./answer";
import { prefs } from "./lib/config";
import { SAMPLES, type Sample } from "./lib/samples";

const LABEL = "Sample written by hand, replayed at model speed";

export default function BrowseExamples() {
  const hasMonid = !!prefs().monidApiKey;
  return (
    <List searchBarPlaceholder="Filter examples">
      <List.Section title="Examples" subtitle={LABEL}>
        {SAMPLES.map((s) => (
          <List.Item
            key={s.id}
            title={s.title}
            subtitle={s.subtitle}
            icon={(Icon as Record<string, Icon>)[s.icon] ?? Icon.Dot}
            accessories={[
              ...(s.standard ? [{ tag: "General components" }] : []),
              ...(s.live ? [{ tag: hasMonid ? "Live data" : "Needs Monid key" }] : []),
            ]}
            actions={
              <ActionPanel>
                <Action.Push title="Play Example" icon={Icon.Play} target={<Replay sample={s} />} />
                <Action.CopyToClipboard title="Copy OpenUI Lang" content={s.program} />
              </ActionPanel>
            }
          />
        ))}
      </List.Section>
    </List>
  );
}

function Replay({ sample }: { sample: Sample }) {
  return (
    <Answer
      title={sample.title}
      messages={[{ role: "user", content: sample.title }]}
      library={sample.standard ? standardLibrary : undefined}
      source={{ source: replay(sample.program, { chunkSize: 5, intervalMs: 30 }), label: "Replayed sample", model: "none, written by hand" }}
    />
  );
}
