import { Action, ActionPanel, Detail, Icon } from "@raycast/api";
import { useEffect, useState } from "react";
import { loadAnswer, type SavedAnswer } from "./lib/config";

const ms = (v?: number) => (v == null ? "n/a" : v < 1000 ? `${v} ms` : `${(v / 1000).toFixed(2)} s`);

export default function InspectAnswer() {
  const [answer, setAnswer] = useState<SavedAnswer | null | undefined>(undefined);
  useEffect(() => void loadAnswer().then(setAnswer), []);

  if (answer === undefined) return <Detail isLoading markdown="" />;
  if (answer === null) return <Detail markdown={"## No answer yet\n\nRun **Ask with UI** or **Browse Examples** first."} />;

  const errors = answer.errors.length
    ? answer.errors.map((e) => `- \`${e.code}\`${e.statementId ? ` in \`${e.statementId}\`` : ""}: ${e.message}`).join("\n")
    : "None.";
  const markdown = [
    `## ${answer.question.replace(/\n[\s\S]*/, "")}`,
    "### OpenUI Lang",
    "```",
    answer.response,
    "```",
    "### Reported by OpenUI",
    errors,
  ].join("\n\n");

  return (
    <Detail
      markdown={markdown}
      metadata={
        <Detail.Metadata>
          <Detail.Metadata.Label title="Model Source" text={answer.sourceLabel} />
          <Detail.Metadata.Label title="Model" text={answer.model} />
          <Detail.Metadata.Label title="First Chunk" text={ms(answer.firstChunkMs)} icon={Icon.Clock} />
          <Detail.Metadata.Label title="Complete" text={ms(answer.totalMs)} icon={Icon.Clock} />
          <Detail.Metadata.Separator />
          <Detail.Metadata.Label title="Raycast Screen Rule" text={answer.rule} />
          <Detail.Metadata.Label title="Unsupported Components" text={answer.unsupported.join(", ") || "None"} />
          <Detail.Metadata.Label title="Statements" text={String(answer.response.split("\n").filter((l) => /^\$?\w+\s*=/.test(l)).length)} />
          <Detail.Metadata.Separator />
          <Detail.Metadata.Label title="Monid Calls" text={String(answer.monidCalls)} />
          <Detail.Metadata.Label title="Monid Cost" text={`$${answer.monidCostUsd.toFixed(4)}`} />
          <Detail.Metadata.Label title="Answered" text={new Date(answer.at).toLocaleString()} />
        </Detail.Metadata>
      }
      actions={
        <ActionPanel>
          <Action.CopyToClipboard title="Copy OpenUI Lang" content={answer.response} />
        </ActionPanel>
      }
    />
  );
}
