/**
 * useOpenUI: OpenUI Lang text in, a live Raycast Screen model out.
 *
 * lang-core's renderer runtime parses, evaluates, keeps state and runs queries and actions;
 * lower() turns the evaluated tree into a Screen; the Session shares it with pushed screens.
 */
import type { OpenUILibrary } from "../library/types";
import type { ActionEvent, OpenUIError } from "@openuidev/lang-core";
import { Clipboard, environment, open, showHUD, showToast, Toast } from "@raycast/api";
import { useLayoutEffect, useMemo, useRef, type ReactElement } from "react";
import { lower } from "../lower";
import type { Lowered } from "../lower/types";
import { isHttpUrl } from "../lower/util";
import { raycastLibrary } from "../library/raycast";
import { Session, type SessionSnapshot } from "../render/session";
import { useOpenUIRuntime, type RuntimeInputs } from "./useOpenUIRuntime";

export interface UseOpenUIOptions extends Omit<RuntimeInputs, "library" | "response" | "isStreaming"> {
  response: string | null;
  isStreaming: boolean;
  library?: OpenUILibrary;
  /** The model hasn't sent anything yet (shows Raycast's loading bar). */
  isWaiting?: boolean;
  /**
   * Built-in Raycast handling of events: @OpenUrl opens the browser (http and https only; anything else is refused with a toast), @Copy and
   * @CopyToClipboard copy, @Paste pastes. Default true. onAction is called either way.
   */
  builtins?: boolean;
  /** Your own Raycast actions, shown last in every action panel (e.g. Show Source, Regenerate). */
  hostActions?: ReactElement | null;
}

export interface UseOpenUIResult extends SessionSnapshot {
  session: Session;
  errors: OpenUIError[];
}

/** What Raycast does with an event before the host sees it. Returns true if it handled it. */
export async function handleBuiltin(event: ActionEvent): Promise<boolean> {
  const params = (event.params ?? {}) as Record<string, unknown>;
  switch (event.type) {
    case "open_url":
      if (isHttpUrl(params.url)) await open(params.url);
      else await showToast({ style: Toast.Style.Failure, title: "Link not opened", message: "Only http and https links open." });
      return true;
    case "Copy":
    case "CopyToClipboard":
      if (params.text != null) {
        await Clipboard.copy(String(params.text));
        await showHUD("Copied to Clipboard");
      }
      return true;
    case "Paste":
      if (params.text != null) await Clipboard.paste(String(params.text));
      return true;
    default:
      return false;
  }
}

export function useOpenUI(options: UseOpenUIOptions): UseOpenUIResult {
  const library = options.library ?? raycastLibrary;
  const latest = useRef(options);
  latest.current = options;
  const errorsRef = useRef<OpenUIError[]>([]);

  const session = useMemo(
    () =>
      new Session({
        onEvent: () => {},
        supportPath: environment.supportPath,
        appearance: environment.appearance === "light" ? "light" : "dark",
      }),
    [],
  );
  session.hostActions = options.hostActions ?? null;

  const { view, tree, runtime } = useOpenUIRuntime({
    ...options,
    library,
    onAction: (event) => {
      const o = latest.current;
      if (o.builtins !== false) void handleBuiltin(event).catch(() => undefined);
      o.onAction?.(event);
    },
    onError: (errors) => {
      errorsRef.current = errors;
      latest.current.onError?.(errors);
    },
  });

  session.runtime = runtime;

  const lowered: Lowered = useMemo(() => lower(tree.root), [tree.root]);
  const isLoading = options.isStreaming || !!options.isWaiting || tree.isQueryLoading;
  const snapshot: SessionSnapshot = { view, tree, lowered, isStreaming: options.isStreaming, isLoading };

  useLayoutEffect(() => {
    session.publish(snapshot);
  });

  return { ...snapshot, session, errors: errorsRef.current };
}
