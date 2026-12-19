/**
 * useOpenUIStream: ask a source, collect OpenUI Lang as it streams, and hand it to <OpenUIView>.
 *
 * Text is flushed to React at most every 100 ms (≤ 10 renders a second, smooth in Raycast) and
 * immediately when the stream ends, so the last render always has the full text.
 */
import type { OpenUILibrary } from "../library/types";
import { generateSystemPrompt, mergeStatements, type ActionEvent, type PromptOptions } from "@openuidev/lang-core";
import { useCallback, useEffect, useRef, useState } from "react";
import { raycastLibrary, raycastPrompt } from "../library/raycast";
import { RAYCAST_EDIT_RULES, RAYCAST_EXAMPLES, RAYCAST_PREAMBLE, RAYCAST_RULES, RAYCAST_TOOL_EXAMPLES } from "../library/prompt";
import type { ChatMessage, StreamSource } from "./sources";

export interface StreamState {
  /** OpenUI Lang so far. In edit mode: the earlier program with the patch merged in. */
  response: string | null;
  /** Edit mode only: the patch as the model wrote it. */
  patch: string | null;
  isStreaming: boolean;
  /** Asked, nothing received yet. */
  isWaiting: boolean;
  error: Error | null;
  /** Time to first chunk and to the end, in ms (shown in Inspect Answer). */
  timing: { firstChunkMs?: number; totalMs?: number };
}

export interface UseOpenUIStreamOptions {
  source: StreamSource;
  messages: ChatMessage[];
  /** Start right away (default true). */
  enabled?: boolean;
  library?: OpenUILibrary;
  system?: string;
  /** Tools the model may call through Query()/Mutation() (printed in the prompt). */
  toolSpecs?: PromptOptions["tools"];
  flushMs?: number;
  /**
   * Edit mode (spec 9): the model answers with only the statements that change, and they are merged
   * into `base` by name with lang-core's mergeStatements. The screen updates in place.
   */
  edit?: { base: string };
}

/**
 * The part of a streaming patch made of whole statements: up to the last line break outside any
 * string or bracket. Merging a half-written statement (`root = List([a`) would break the screen.
 */
export function completeStatements(text: string): string {
  let depth = 0;
  let quote: string | null = null;
  let cut = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'") quote = c;
    else if (c === "(" || c === "[" || c === "{") depth++;
    else if (c === ")" || c === "]" || c === "}") depth = Math.max(0, depth - 1);
    else if (c === "\n" && depth === 0) cut = i + 1;
  }
  return text.slice(0, cut);
}

/** The earlier program with a patch merged in; while streaming, only the patch's whole statements. */
export function applyEdit(base: string, patch: string, options: { streaming?: boolean } = {}): string {
  const usable = options.streaming ? completeStatements(patch) : patch;
  if (!usable.trim()) return base;
  try {
    return mergeStatements(base, usable);
  } catch {
    return base;
  }
}

/** The user message that asks for an edit of the screen above. */
export function editMessage(instruction: string): string {
  return `Change the screen you wrote above: ${instruction.trim()}\n\nReply with only the statements that change or are new, using the same statement names.`;
}

/** The prompts for raycastLibrary: full local prompt and OpenUI Cloud's config block. */
export function raycastPrompts(tools?: PromptOptions["tools"], options: { editMode?: boolean } = {}) {
  const extra = [tools?.length ? toolInstructions(tools) : "", options.editMode ? RAYCAST_EDIT_RULES : ""].filter(Boolean).join("\n\n");
  return {
    system: raycastPrompt({ tools, editMode: options.editMode }),
    cloudSystem: generateSystemPrompt({
      cloud: true,
      library: raycastLibrary.toSpec() as never,
      promptOptions: { preamble: RAYCAST_PREAMBLE, additionalRules: RAYCAST_RULES, examples: RAYCAST_EXAMPLES },
      // Cloud's config block has no tools or edit fields, so they travel as its extra instructions.
      ...(extra ? { instructions: extra } : {}),
    }),
  };
}

function toolInstructions(tools: NonNullable<PromptOptions["tools"]>): string {
  const lines = tools.map((t) => {
    const spec = t as { name: string; description?: string; inputSchema?: unknown; outputSchema?: unknown };
    return `- ${spec.name}: ${spec.description ?? ""}\n  input: ${JSON.stringify(spec.inputSchema ?? {})}\n  output: ${JSON.stringify(spec.outputSchema ?? {})}`;
  });
  return [
    "Tools you can call with Query(tool, args, defaults) to show live data (they run after your answer finishes), or Mutation(tool, args) run by a Button:",
    ...lines,
    `Example:\n${RAYCAST_TOOL_EXAMPLES[0]}`,
  ].join("\n");
}

export function useOpenUIStream(options: UseOpenUIStreamOptions): StreamState & { restart: () => void; stop: () => void } {
  // An edit keeps the screen it edits from the very first frame (starting empty flashed "Nothing to
  // show"). A new answer starts idle on purpose: Raycast for Windows draws a List that is loading from
  // its first render blank, without its "Building the answer…" empty view (seen live, 19 Dec 2026).
  const [state, setState] = useState<StreamState>(() => {
    const editing = options.enabled !== false && !!options.edit;
    return { response: editing ? options.edit!.base : null, patch: null, isStreaming: editing, isWaiting: false, error: null, timing: {} };
  });
  const [run, setRun] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const latest = useRef(options);
  latest.current = options;
  const key = JSON.stringify(options.messages);

  useEffect(() => {
    if (options.enabled === false) return;
    const { source, system, toolSpecs, flushMs = 100, edit } = latest.current;
    const prompts = system ? { system, cloudSystem: undefined } : raycastPrompts(toolSpecs, { editMode: !!edit });
    const shown = (t: string, streaming: boolean) => (edit ? applyEdit(edit.base, t, { streaming }) : t);
    const patchOf = (t: string) => (edit ? t : null);
    const controller = new AbortController();
    abortRef.current = controller;
    const started = Date.now();
    let text = "";
    let first: number | undefined;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const flush = () => {
      timer = null;
      setState((s) => ({ ...s, response: shown(text, true), patch: patchOf(text), isWaiting: false }));
    };
    // In edit mode the earlier screen stays up while the patch streams in.
    setState({ response: edit ? edit.base : null, patch: patchOf(""), isStreaming: true, isWaiting: !edit, error: null, timing: {} });
    (async () => {
      try {
        for await (const chunk of source({ ...prompts, messages: latest.current.messages, signal: controller.signal })) {
          if (controller.signal.aborted) return;
          if (first === undefined) first = Date.now() - started;
          text += chunk;
          if (!timer) timer = setTimeout(flush, flushMs);
        }
        if (timer) clearTimeout(timer);
        if (!controller.signal.aborted)
          setState({ response: shown(text, false), patch: patchOf(text), isStreaming: false, isWaiting: false, error: null, timing: { firstChunkMs: first, totalMs: Date.now() - started } });
      } catch (error) {
        if (timer) clearTimeout(timer);
        if (controller.signal.aborted) return;
        // A broken stream keeps what arrived; in edit mode only the patch's whole statements are merged.
        const kept = edit ? applyEdit(edit.base, text, { streaming: true }) : text || null;
        setState({ response: kept, patch: patchOf(text), isStreaming: false, isWaiting: false, error: error as Error, timing: { firstChunkMs: first, totalMs: Date.now() - started } });
      }
    })();
    return () => {
      controller.abort();
      if (timer) clearTimeout(timer);
    };
  }, [key, run, options.enabled, options.edit?.base]);

  const restart = useCallback(() => setRun((n) => n + 1), []);
  const stop = useCallback(() => {
    abortRef.current?.abort();
    setState((s) => ({ ...s, isStreaming: false, isWaiting: false }));
  }, []);
  return { ...state, restart, stop };
}

/**
 * The user message a follow-up action sends: the action's message, plus what the user entered and
 * any context, so the model can answer with the next screen.
 */
export function followUpMessage(event: ActionEvent): string {
  const parts = [event.humanFriendlyMessage || "Continue"];
  const state = event.formState && Object.keys(event.formState).length ? event.formState : null;
  if (state) parts.push(`Values the user entered${event.formName ? ` in "${event.formName}"` : ""}:\n${JSON.stringify(plainState(state), null, 2)}`);
  const context = (event.params as Record<string, unknown> | undefined)?.context;
  if (context !== undefined) parts.push(`Context:\n${JSON.stringify(context, null, 2)}`);
  return parts.join("\n\n");
}

/** Form state without the componentType wrappers: `{ email: "a@b.co" }`. */
function plainState(state: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(state)) {
    if (v && typeof v === "object" && "value" in v && "componentType" in v) out[k] = (v as { value: unknown }).value;
    else if (v && typeof v === "object" && !Array.isArray(v)) out[k] = plainState(v as Record<string, unknown>);
    else out[k] = v;
  }
  return out;
}
