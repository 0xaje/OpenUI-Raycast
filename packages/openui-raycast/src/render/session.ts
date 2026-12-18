/**
 * The live state of one rendered answer, shared by the root screen and every screen pushed from it.
 *
 * Raycast renders a pushed screen outside the parent's React tree (Action.Push), so React context
 * can't reach it. Pushed screens subscribe here instead and find their live screen by id, so they
 * keep filling in while the answer streams and update when state changes.
 */
import type { ActionEvent } from "@openuidev/lang-core";
import type { RendererRuntime, RendererTree, RendererView } from "@openuidev/lang-core/runtime";
import type { ReactElement } from "react";
import type { Lowered, Screen } from "../lower/types";

export interface SessionSnapshot {
  view: RendererView;
  tree: RendererTree;
  lowered: Lowered;
  /** Text is still arriving. */
  isStreaming: boolean;
  /** Anything is loading: streaming, the model hasn't answered yet, or a query is fetching. */
  isLoading: boolean;
}

export interface SessionHandlers {
  /** Built-in Raycast handling of OpenUI events, then the host's own callback. */
  onEvent: (event: ActionEvent) => void;
  /** Folder for drawn charts (Raycast's environment.supportPath). */
  supportPath: string;
  appearance: "light" | "dark";
}

export class Session {
  private snapshot: SessionSnapshot | null = null;
  private listeners = new Set<() => void>();
  handlers: SessionHandlers;
  /** The host's own actions, added as the last section of every action panel. */
  hostActions: ReactElement | null = null;
  /** lang-core's runtime for this answer (set by useOpenUI). */
  runtime: RendererRuntime | null = null;

  constructor(handlers: SessionHandlers) {
    this.handlers = handlers;
  }

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly getSnapshot = () => this.snapshot;

  publish(next: SessionSnapshot) {
    const prev = this.snapshot;
    if (
      prev &&
      prev.view === next.view &&
      prev.tree === next.tree &&
      prev.lowered === next.lowered &&
      prev.isStreaming === next.isStreaming &&
      prev.isLoading === next.isLoading
    )
      return;
    this.snapshot = next;
    for (const l of [...this.listeners]) l();
  }

  /** Refetch the queries that failed (lang-core's retry). */
  readonly retry = () => this.runtime?.retry();

  /** The live version of a pushed screen, by id (depth-first through push actions). */
  find(id: string): Screen | null {
    const root = this.snapshot?.lowered.screen;
    return root ? findScreen(root, id) : null;
  }
}

export function findScreen(screen: Screen, id: string): Screen | null {
  if (screen.id === id) return screen;
  for (const a of allActions(screen)) {
    if (a.kind === "push") {
      const hit = findScreen(a.screen, id);
      if (hit) return hit;
    }
  }
  return null;
}

function allActions(screen: Screen) {
  const out = [...screen.actions];
  if (screen.kind === "list") for (const s of screen.sections) for (const i of s.items) out.push(...i.actions);
  if (screen.kind === "grid") for (const s of screen.sections) for (const i of s.items) out.push(...i.actions);
  return out;
}
