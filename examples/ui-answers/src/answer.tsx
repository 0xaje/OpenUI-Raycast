import {
  Action, ActionPanel, Detail, Icon, Keyboard, openExtensionPreferences, showToast, Toast, useNavigation,
} from "@raycast/api";
import type { Library, OpenUIError } from "@openuidev/lang-core";
import { followUpMessage, ScreenView, useOpenUI, useOpenUIStream, type ChatMessage, type StreamSource } from "openui-raycast";
import { useEffect, useMemo, useRef, useState } from "react";
import { monidFromPrefs, saveAnswer, sourceFromPrefs } from "./lib/config";

const SOURCE_SHORTCUT: Keyboard.Shortcut = { macOS: { modifiers: ["cmd"], key: "u" }, Windows: { modifiers: ["ctrl"], key: "u" } };

export interface AnswerProps {
  messages: ChatMessage[];
  /** A fixed source (Browse Examples replays); default: the model from preferences. */
  source?: { source: StreamSource; label: string; model: string };
  library?: Library<any, any>;
  /** Shown in the navigation title of pushed follow-ups. */
  title?: string;
}

/** One answer: streams from the model, renders the live Raycast screen, and follows up on actions. */
export function Answer({ messages, source, library, title }: AnswerProps) {
  const { push } = useNavigation();
  const src = useMemo(() => source ?? sourceFromPrefs(), [source]);
  const cost = useRef({ usd: 0, calls: 0 });
  const monid = useMemo(() => monidFromPrefs(undefined, (usd) => ((cost.current.usd += usd), (cost.current.calls += 1))), []);
  const stream = useOpenUIStream({ source: src.source, messages, toolSpecs: monid?.specs, library });
  const [errors, setErrors] = useState<OpenUIError[]>([]);

  const response = stream.response;
  const ui = useOpenUI({
    response,
    isStreaming: stream.isStreaming,
    isWaiting: stream.isWaiting,
    library,
    tools: monid?.tools ?? null,
    onError: setErrors,
    onAction: (event) => {
      if (event.type !== "continue_conversation") return;
      push(
        <Answer
          messages={[...messages, { role: "assistant", content: response ?? "" }, { role: "user", content: followUpMessage(event) }]}
          source={source}
          library={library}
          title={event.humanFriendlyMessage}
        />,
      );
    },
    hostActions: (
      <>
        <Action.Push title="Show Source" icon={Icon.Code} shortcut={SOURCE_SHORTCUT} target={<SourceView text={response ?? ""} errors={errors} />} />
        <Action title="Regenerate" icon={Icon.ArrowClockwise} shortcut={Keyboard.Shortcut.Common.Refresh} onAction={stream.restart} />
      </>
    ),
  });

  // Tell the user about a failed request once, in plain words.
  useEffect(() => {
    if (stream.error && response) void showToast({ style: Toast.Style.Failure, title: "The answer stopped early", message: stream.error.message });
  }, [stream.error]);

  // Save the finished answer for Inspect Answer.
  useEffect(() => {
    if (stream.isStreaming || response == null) return;
    const question = [...messages].reverse().find((m) => m.role === "user")?.content ?? "";
    void saveAnswer({
      question,
      sourceLabel: src.label,
      model: src.model,
      response,
      firstChunkMs: stream.timing.firstChunkMs,
      totalMs: stream.timing.totalMs,
      rule: ui.lowered.rule,
      unsupported: ui.lowered.unsupported,
      errors: errors.map((e) => ({ code: e.code, message: e.message, statementId: e.statementId })),
      monidCostUsd: cost.current.usd,
      monidCalls: cost.current.calls,
      at: new Date().toISOString(),
    });
  }, [stream.isStreaming, response, errors, ui.tree.isQueryLoading]);

  if (stream.error && !response) {
    return (
      <Detail
        navigationTitle={title}
        markdown={`## ${src.label} couldn't answer\n\n${stream.error.message}`}
        actions={
          <ActionPanel>
            <Action title="Try Again" icon={Icon.ArrowClockwise} onAction={stream.restart} />
            <Action title="Open Extension Preferences" icon={Icon.Gear} onAction={openExtensionPreferences} />
          </ActionPanel>
        }
      />
    );
  }

  // The model answered in prose instead of a screen: show what it said, honestly labelled.
  if (!stream.isStreaming && response != null && !ui.tree.root) {
    return (
      <Detail
        navigationTitle={title}
        markdown={`> The model answered without a screen, so here is its text as it came.\n\n${response}`}
        actions={
          <ActionPanel>
            <Action title="Regenerate" icon={Icon.ArrowClockwise} onAction={stream.restart} />
            <Action.CopyToClipboard title="Copy Text" content={response} />
          </ActionPanel>
        }
      />
    );
  }

  const screen = title && !ui.lowered.screen.title ? { ...ui.lowered.screen, title } : ui.lowered.screen;
  return <ScreenView screen={screen} session={ui.session} snapshot={ui} />;
}

/** The OpenUI Lang behind the screen, with any errors the runtime reported. */
export function SourceView({ text, errors }: { text: string; errors: OpenUIError[] }) {
  const problems = errors.length
    ? `\n\n## Reported by OpenUI\n\n${errors.map((e) => `- \`${e.code}\`${e.statementId ? ` in \`${e.statementId}\`` : ""}: ${e.message}`).join("\n")}`
    : "";
  return (
    <Detail
      navigationTitle="OpenUI Lang Source"
      markdown={`\`\`\`\n${text}\n\`\`\`${problems}`}
      actions={
        <ActionPanel>
          <Action.CopyToClipboard title="Copy Source" content={text} />
        </ActionPanel>
      }
    />
  );
}
