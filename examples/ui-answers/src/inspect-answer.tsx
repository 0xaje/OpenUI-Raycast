import { Action, ActionPanel, Color, Detail, Icon } from "@raycast/api";
import { useEffect, useState } from "react";
import { ReopenedAnswer } from "./answer";
import { loadAnswer, type SavedAnswer } from "./lib/config";

const ms = (v?: number) => (v == null ? "n/a" : v < 1000 ? `${v} ms` : `${(v / 1000).toFixed(2)} s`);
const fence = (code: string) => `\`\`\`\n${code.replace(/```/g, "ˋˋˋ")}\n\`\`\``;

/** The last answer, opened up: its OpenUI Lang, how fast it came, what went wrong, what live data cost. */
export default function InspectAnswer() {
  const [answer, setAnswer] = useState<SavedAnswer | null | undefined>(undefined);
  useEffect(() => void loadAnswer().then(setAnswer), []);

  if (answer === undefined) return <Detail isLoading markdown="" />;
  if (answer === null) return <Detail markdown={"## No answer yet\n\nRun **Ask with UI** or **Browse Examples** first."} />;

  const queryErrors = answer.queryErrors ?? [];
  const problems = [
    ...queryErrors.map((e) => `- **Live data** \`${e.toolName ?? e.statementId ?? "query"}\`: ${e.message}`),
    // A failed query is also reported as a tool-error; list it once, as live data.
    ...answer.errors.filter((e) => !(e.code === "tool-error" && queryErrors.some((q) => q.message === e.message))).map((e) => `- \`${e.code}\`${e.statementId ? ` in \`${e.statementId}\`` : ""}: ${e.message}`),
  ];
  const statements = answer.response.split("\n").filter((l) => /^\$?\w+\s*=/.test(l)).length;
  const markdown = [
    `## ${answer.question.replace(/\n[\s\S]*/, "")}`,
    problems.length ? `### Problems\n\n${problems.join("\n")}` : "",
    answer.patch != null ? `### Edit the model wrote\n\nMerged into the earlier screen by statement name.\n\n${fence(answer.patch)}` : "",
    `### OpenUI Lang${answer.patch != null ? " after the edit" : ""}`,
    fence(answer.response),
  ]
    .filter(Boolean)
    .join("\n\n");

  const fields = Object.keys(answer.state ?? {}).length;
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
          <Detail.Metadata.TagList title="Health">
            <Detail.Metadata.TagList.Item
              text={problems.length ? `${problems.length} problem${problems.length > 1 ? "s" : ""}` : "No problems"}
              color={problems.length ? Color.Red : Color.Green}
            />
            {answer.patch != null ? <Detail.Metadata.TagList.Item text="Edited" color={Color.Orange} /> : null}
          </Detail.Metadata.TagList>
          <Detail.Metadata.Label title="Raycast Screen Rule" text={answer.rule} />
          <Detail.Metadata.Label title="Unsupported Components" text={answer.unsupported.join(", ") || "None"} />
          <Detail.Metadata.Label title="Statements" text={String(statements)} />
          <Detail.Metadata.Label title="Saved Values" text={fields ? `${fields} (passwords never saved)` : "None"} />
          <Detail.Metadata.Separator />
          <Detail.Metadata.Label title="Monid Calls" text={String(answer.monidCalls)} />
          <Detail.Metadata.Label title="Monid Cost" text={`$${answer.monidCostUsd.toFixed(4)}`} />
          <Detail.Metadata.Label title="Answered" text={new Date(answer.at).toLocaleString()} />
        </Detail.Metadata>
      }
      actions={
        <ActionPanel>
          <Action.Push title="Open Answer Again" icon={Icon.ArrowCounterClockwise} target={<ReopenedAnswer saved={answer} />} />
          <Action.CopyToClipboard title="Copy OpenUI Lang" content={answer.response} />
          {answer.patch != null ? <Action.CopyToClipboard title="Copy Edit" content={answer.patch} /> : null}
        </ActionPanel>
      }
    />
  );
}
