/**
 * useOpenUIStream: ask a source, collect OpenUI Lang as it streams, and hand it to <OpenUIView>.
 *
 * Text is flushed to React at most every 100 ms (≤ 10 renders a second, smooth in Raycast) and
 * immediately when the stream ends, so the last render always has the full text.
 */
import { generateSystemPrompt, type ActionEvent, type Library, type PromptOptions } from "@openuidev/lang-core";
import { useCallback, useEffect, useRef, useState } from "react";
import { raycastLibrary, raycastPrompt } from "../library/raycast";
import { RAYCAST_EXAMPLES, RAYCAST_PREAMBLE, RAYCAST_RULES, RAYCAST_TOOL_EXAMPLES } from "../library/prompt";
import type { ChatMessage, StreamSource } from "./sources";

export interface StreamState {
  response: string | null;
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
  library?: Library<any, any>;
  system?: string;
  /** Tools the model may call through Query()/Mutation() (printed in the prompt). */
  toolSpecs?: PromptOptions["tools"];
  flushMs?: number;
}

/** The prompts for raycastLibrary: full local prompt and OpenUI Cloud's config block. */
export function raycastPrompts(tools?: PromptOptions["tools"]) {
  return {
    system: raycastPrompt({ tools }),
    cloudSystem: generateSystemPrompt({
      cloud: true,
      library: raycastLibrary.toSpec() as never,
      promptOptions: { preamble: RAYCAST_PREAMBLE, additionalRules: RAYCAST_RULES, examples: RAYCAST_EXAMPLES },
      // Cloud's config block has no tools field, so tools travel as its extra instructions.
      ...(tools?.length ? { instructions: toolInstructions(tools) } : {}),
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
  const [state, setState] = useState<StreamState>({ response: null, isStreaming: false, isWaiting: false, error: null, timing: {} });
  const [run, setRun] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const latest = useRef(options);
  latest.current = options;
  const key = JSON.stringify(options.messages);

  useEffect(() => {
    if (options.enabled === false) return;
    const { source, system, toolSpecs, flushMs = 100 } = latest.current;
    const prompts = system ? { system, cloudSystem: undefined } : raycastPrompts(toolSpecs);
    const controller = new AbortController();
    abortRef.current = controller;
    const started = Date.now();
    let text = "";
    let first: number | undefined;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const flush = () => {
      timer = null;
      setState((s) => ({ ...s, response: text, isWaiting: false }));
    };
    setState({ response: null, isStreaming: true, isWaiting: true, error: null, timing: {} });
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
          setState({ response: text, isStreaming: false, isWaiting: false, error: null, timing: { firstChunkMs: first, totalMs: Date.now() - started } });
      } catch (error) {
        if (timer) clearTimeout(timer);
        if (controller.signal.aborted) return;
        setState({ response: text || null, isStreaming: false, isWaiting: false, error: error as Error, timing: { firstChunkMs: first, totalMs: Date.now() - started } });
      }
    })();
    return () => {
      controller.abort();
      if (timer) clearTimeout(timer);
    };
  }, [key, run, options.enabled]);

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
