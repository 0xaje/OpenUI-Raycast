/**
 * useOpenUIRuntime: lang-core's renderer runtime (createRendererRuntime) driven from React.
 *
 * Follows lang-core's reference port (runtime/renderer/__tests__/headless.ts): getters for state and
 * tools, a permanent subscription that renders again, render → mount (first time) or commit, and a
 * new runtime for a new library. State, queries, mutations and action plans are lang-core's.
 */
import type { OpenUILibrary } from "../library/types";
import type { ActionEvent, OpenUIError, ParseResult } from "@openuidev/lang-core";
import {
  createRendererRuntime,
  type RendererRuntime,
  type RendererTree,
  type RendererView,
  type ToolProviderInput,
} from "@openuidev/lang-core/runtime";
import { useEffect, useLayoutEffect, useReducer, useRef } from "react";
import { settledPrefix } from "./settled";

export interface RuntimeInputs {
  library: OpenUILibrary;
  /** OpenUI Lang text so far. */
  response: string | null;
  isStreaming: boolean;
  tools?: ToolProviderInput;
  initialState?: Record<string, unknown>;
  onAction?: (event: ActionEvent) => void;
  onStateUpdate?: (state: Record<string, unknown>) => void;
  onError?: (errors: OpenUIError[]) => void;
  onParseResult?: (result: ParseResult | null) => void;
}

export interface RuntimeOutput {
  view: RendererView;
  tree: RendererTree;
  runtime: RendererRuntime;
}

export function useOpenUIRuntime(inputs: RuntimeInputs): RuntimeOutput {
  // Latest inputs, read live by the runtime's getters.
  const latest = useRef(inputs);
  latest.current = inputs;

  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const holder = useRef<{ runtime: RendererRuntime; library: OpenUILibrary; mounted: boolean; stop: () => void } | null>(null);

  // A new library needs a new runtime.
  if (!holder.current || holder.current.library !== inputs.library) {
    holder.current?.stop();
    holder.current?.runtime.unmount();
    const runtime = createRendererRuntime({
      library: inputs.library,
      initialState: () => latest.current.initialState,
      toolProvider: () => latest.current.tools,
      callbacks: () => ({
        onAction: (e) => latest.current.onAction?.(e),
        onStateUpdate: (s) => latest.current.onStateUpdate?.(s),
        onError: (errs) => latest.current.onError?.(errs),
        onParseResult: (r) => latest.current.onParseResult?.(r),
      }),
    });
    holder.current = { runtime, library: inputs.library, mounted: false, stop: runtime.subscribe(rerender) };
  }
  const h = holder.current;

  // render() is memoized: it returns the same objects while nothing changed. While streaming, a cut-off
  // expression at the very end is held back, so half-written values never flash on screen (settled.ts).
  const text = inputs.isStreaming && inputs.response ? settledPrefix(inputs.response) : inputs.response;
  const out = h.runtime.render(text, inputs.isStreaming);

  // After every render: mount the first time, commit afterwards (keyed inside; repeats are no-ops).
  useLayoutEffect(() => {
    if (!h.mounted) {
      h.mounted = true;
      h.runtime.mount();
    } else {
      h.runtime.commit();
    }
  });

  useEffect(
    () => () => {
      const cur = holder.current;
      cur?.stop();
      cur?.runtime.unmount();
      holder.current = null;
    },
    [],
  );

  return { view: out.view, tree: out.tree, runtime: h.runtime };
}
