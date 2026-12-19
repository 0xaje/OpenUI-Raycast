import {
  Action, ActionPanel, Detail, Form, Icon, Keyboard, openExtensionPreferences, showToast, Toast, useNavigation,
} from "@raycast/api";
import type { Library, OpenUIError } from "@openuidev/lang-core";
import {
  editMessage, followUpMessage, persistableState, replay, ScreenView, standardLibrary, useOpenUI, useOpenUIStream,
  type ChatMessage, type StreamSource,
} from "openui-raycast";
import { useEffect, useMemo, useRef, useState } from "react";
import { missingMonidTools, monidFromPrefs, saveAnswer, sourceFromPrefs, type SavedAnswer } from "./lib/config";

const SOURCE_SHORTCUT: Keyboard.Shortcut = { macOS: { modifiers: ["cmd"], key: "u" }, Windows: { modifiers: ["ctrl"], key: "u" } };
const EDIT_SHORTCUT: Keyboard.Shortcut = { macOS: { modifiers: ["cmd"], key: "e" }, Windows: { modifiers: ["ctrl"], key: "e" } };

export interface AnswerProps {
  messages: ChatMessage[];
  /** A fixed source (Browse Examples, a reopened answer); default: the model from preferences. */
  source?: { source: StreamSource; label: string; model: string };
  library?: Library<any, any>;
  /** Shown in the navigation title of pushed follow-ups. */
  title?: string;
  /** Edit mode: the model patches this program instead of writing a new one. */
  edit?: { base: string };
  /** Values to restore into the screen's fields. */
  initialState?: Record<string, unknown>;
  /** Opening a saved answer again: keep its saved source, timing and question. */
  reopened?: SavedAnswer;
}

/**
 * One answer: streams from the model, renders the live Raycast screen, and follows up on actions.
 * Follow-ups and edits always ask the model chosen in preferences, even from a replayed sample.
 */
export function Answer({ messages, source, library, title, edit, initialState, reopened }: AnswerProps) {
  const { push, pop } = useNavigation();
  const src = useMemo(() => source ?? sourceFromPrefs(), [source]);
  const cost = useRef({ usd: 0, calls: 0 });
  const monid = useMemo(() => monidFromPrefs(undefined, (usd) => ((cost.current.usd += usd), (cost.current.calls += 1))), []);
  const stream = useOpenUIStream({ source: src.source, messages, toolSpecs: monid?.specs, library, edit });
  const [errors, setErrors] = useState<OpenUIError[]>([]);
  // What the user typed, without passwords; saved with the answer and carried into edits.
  const state = useRef<Record<string, unknown>>(initialState ?? {});
  const record = useRef<SavedAnswer | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (saveTimer.current && clearTimeout(saveTimer.current)), []);

  const response = stream.response;
  const canEdit = !library && response != null && !stream.isStreaming;
  const ui = useOpenUI({
    response,
    isStreaming: stream.isStreaming,
    isWaiting: stream.isWaiting,
    library,
    tools: monid?.tools ?? missingMonidTools,
    initialState,
    onError: setErrors,
    onStateUpdate: (next) => {
      state.current = persistableState(next);
      if (!record.current) return;
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        if (record.current) void saveAnswer((record.current = { ...record.current, state: state.current }));
      }, 300);
    },
    onAction: (event) => {
      if (event.type !== "continue_conversation") return;
      push(
        <Answer
          messages={[...messages, { role: "assistant", content: response ?? "" }, { role: "user", content: followUpMessage(event) }]}
          title={event.humanFriendlyMessage}
        />,
      );
    },
    hostActions: (
      <>
        <Action.Push title="Show Source" icon={Icon.Code} shortcut={SOURCE_SHORTCUT} target={<SourceView text={response ?? ""} errors={errors} />} />
        {canEdit ? (
          <Action.Push
            title="Edit Answer"
            icon={Icon.Pencil}
            shortcut={EDIT_SHORTCUT}
            target={
              <EditAnswer
                onSubmit={(change) => {
                  pop();
                  push(
                    <Answer
                      messages={[...messages, { role: "assistant", content: response ?? "" }, { role: "user", content: editMessage(change) }]}
                      edit={{ base: response ?? "" }}
                      initialState={state.current}
                      title={title ?? "Edited Answer"}
                    />,
                  );
                }}
              />
            }
          />
        ) : null}
        <Action title="Regenerate" icon={Icon.ArrowClockwise} shortcut={Keyboard.Shortcut.Common.Refresh} onAction={stream.restart} />
        {/* Without a Monid key, live data can't load; this is where the key goes. */}
        {monid ? null : <Action title="Open Extension Preferences" icon={Icon.Gear} onAction={openExtensionPreferences} />}
      </>
    ),
  });

  // Tell the user about a failed request once, in plain words.
  useEffect(() => {
    if (stream.error && response) void showToast({ style: Toast.Style.Failure, title: "The answer stopped early", message: stream.error.message });
  }, [stream.error]);

  // An edit that changed nothing (the model answered in prose, or repeated the screen).
  useEffect(() => {
    if (edit && !stream.isStreaming && !stream.error && response === edit.base && stream.patch != null)
      void showToast({ style: Toast.Style.Failure, title: "Nothing changed", message: "Try saying what to change another way." });
  }, [stream.isStreaming]);

  // Save the finished answer for Inspect Answer and for opening it again.
  useEffect(() => {
    if (stream.isStreaming || response == null) return;
    // An edit's last message is the instruction sent to the model; title it by the question it edits.
    const asked = messages.filter((m) => m.role === "user").map((m) => m.content);
    const question = edit && asked.length > 1 ? `${asked[asked.length - 2]} (edited)` : (asked[asked.length - 1] ?? "");
    const fresh: SavedAnswer = {
      question,
      messages,
      standard: !!library,
      sourceLabel: src.label,
      model: src.model,
      response,
      patch: stream.patch,
      firstChunkMs: stream.timing.firstChunkMs,
      totalMs: stream.timing.totalMs,
      rule: ui.lowered.rule,
      unsupported: ui.lowered.unsupported,
      errors: [],
      monidCostUsd: cost.current.usd,
      monidCalls: cost.current.calls,
      at: new Date().toISOString(),
    };
    record.current = {
      ...(reopened ?? fresh),
      rule: ui.lowered.rule,
      unsupported: ui.lowered.unsupported,
      errors: errors.map((e) => ({ code: e.code, message: e.message, statementId: e.statementId })),
      queryErrors: ui.tree.queryErrors.map((e) => ({ message: e.message, toolName: e.toolName, statementId: e.statementId })),
      monidCostUsd: (reopened?.monidCostUsd ?? 0) + cost.current.usd,
      monidCalls: (reopened?.monidCalls ?? 0) + cost.current.calls,
      state: state.current,
    };
    void saveAnswer(record.current);
  }, [stream.isStreaming, response, errors, ui.tree.isQueryLoading, ui.tree.queryErrors]);

  if (stream.error && !response) {
    return (
      <Detail
        navigationTitle={title}
        markdown={`## ${src.label} couldn't answer\n\n${stream.error.message}\n\n${otherModels(src.label)}`}
        actions={
          <ActionPanel>
            {/* A missing or refused key is fixed in the preferences, so that comes first. */}
            {needsSettings(stream.error) ? (
              <>
                <Action title="Open Extension Preferences" icon={Icon.Gear} onAction={openExtensionPreferences} />
                <Action title="Try Again" icon={Icon.ArrowClockwise} onAction={stream.restart} />
              </>
            ) : (
              <>
                <Action title="Try Again" icon={Icon.ArrowClockwise} onAction={stream.restart} />
                <Action title="Open Extension Preferences" icon={Icon.Gear} onAction={openExtensionPreferences} />
              </>
            )}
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

/** Say what should change; the model patches only those statements (OpenUI edit mode). */
function EditAnswer({ onSubmit }: { onSubmit: (change: string) => void }) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string>();
  return (
    <Form
      navigationTitle="Edit Answer"
      actions={
        <ActionPanel>
          <Action.SubmitForm
            title="Apply Edit"
            icon={Icon.Pencil}
            onSubmit={() => (text.trim() ? onSubmit(text) : setError("Say what should change"))}
          />
        </ActionPanel>
      }
    >
      <Form.Description text="Say what to change. The model rewrites only those parts, and the screen updates in place." />
      <Form.TextArea
        id="change"
        title="Change"
        placeholder="Add a weight column, keep only the two cheapest, …"
        value={text}
        error={error}
        onChange={(v) => (setText(v), setError(undefined))}
      />
    </Form>
  );
}

/** A saved answer, opened again: replayed from storage (no model call) with its typed values restored. */
export function ReopenedAnswer({ saved }: { saved: SavedAnswer }) {
  const source = useMemo(
    () => ({ source: replay(saved.response, { chunkSize: 48, intervalMs: 8 }), label: saved.sourceLabel, model: saved.model }),
    [saved],
  );
  return (
    <Answer
      messages={saved.messages ?? [{ role: "user", content: saved.question }]}
      source={source}
      library={saved.standard ? standardLibrary : undefined}
      initialState={saved.state}
      reopened={saved}
    />
  );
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

const MODEL_CHOICES = ["OpenUI Gateway", "Nebius Token Factory", "Raycast AI (with Raycast Pro)"];

/** Points to the other model sources, so whoever is testing can pick one they have a key or credit for. */
export function otherModels(current: string): string {
  const others = MODEL_CHOICES.filter((m) => !m.startsWith(current));
  return `**Try another model:** in the extension preferences, set **Model** to ${others.join(" or ")}. **Browse Examples** works with no key at all.`;
}

/** Errors fixed in the extension preferences: a missing, wrong or not-allowed key or model. */
export function needsSettings(error: unknown): boolean {
  const e = error as { code?: string; status?: number } | null;
  return !!e && (e.code === "missing-key" || e.code === "no-raycast-ai" || e.status === 401 || e.status === 403);
}
