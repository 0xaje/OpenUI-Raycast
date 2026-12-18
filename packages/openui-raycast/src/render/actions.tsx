import { Action, ActionPanel, Icon, Keyboard, showToast, Toast } from "@raycast/api";
import type { ReactElement } from "react";
import type { ActionSpec, OpenUIAction } from "../lower/types";
import { icon } from "./icons";
import type { Session } from "./session";
import { PushedScreen } from "./screens";

export interface ActionHooks {
  session: Session;
  /** Runs before a submit action; false blocks it (form validation). */
  beforeSubmit?: () => boolean;
}

/** The mutations an action plan runs (@Run of a Mutation statement). */
export function mutationsIn(plan: unknown): string[] {
  const steps = (plan as { steps?: unknown[] } | null | undefined)?.steps;
  if (!Array.isArray(steps)) return [];
  return steps.flatMap((s) => {
    const step = s as { type?: string; refType?: string; statementId?: string };
    return step?.type === "run" && step.refType === "mutation" && step.statementId ? [step.statementId] : [];
  });
}

const errorText = (e: unknown) => (e instanceof Error ? e.message : typeof e === "string" ? e : JSON.stringify(e) ?? String(e));

/**
 * Run an OpenUI action plan through the runtime. Errors become a toast, never a crash. An action
 * that runs a Mutation shows its progress: "Running…", then done or failed with the tool's reason.
 */
export async function runOpenUI(spec: OpenUIAction, session: Session): Promise<void> {
  const view = session.getSnapshot()?.view;
  if (!view) return;
  const mutations = mutationsIn(spec.plan);
  const toast = mutations.length ? await showToast({ style: Toast.Style.Animated, title: `${spec.title}…` }) : null;
  try {
    await view.triggerAction(spec.message, spec.formName, spec.plan as never);
  } catch (error) {
    if (toast) await toast.hide();
    await showToast({ style: Toast.Style.Failure, title: `${spec.title} failed`, message: errorText(error) });
    return;
  }
  if (!toast) return;
  const failed = mutations.map((id) => view.queryManager.getMutationResult(id)).find((r) => r?.status === "error");
  if (failed) {
    toast.style = Toast.Style.Failure;
    toast.title = `${spec.title} failed`;
    toast.message = errorText(failed.error);
  } else {
    toast.style = Toast.Style.Success;
    toast.title = `${spec.title}: done`;
  }
}

/** ⌘1…⌘9 (Ctrl on Windows) for the model's actions after the first two, which have ↵ and ⌘↵. */
function numberShortcut(n: number): Keyboard.Shortcut | undefined {
  if (n < 1 || n > 9) return undefined;
  const key = String(n) as Keyboard.KeyEquivalent;
  return { macOS: { modifiers: ["cmd"], key }, Windows: { modifiers: ["ctrl"], key } };
}

export function actionElement(spec: ActionSpec, hooks: ActionHooks, shortcut?: Keyboard.Shortcut): ReactElement {
  const ic = icon(spec.icon);
  const style = spec.style === "destructive" ? Action.Style.Destructive : undefined;
  switch (spec.kind) {
    case "openui":
      if (spec.submit) {
        // A plain Action keeps the statement id; a Form's first action gets ⌘↵ either way, and values
        // come from the runtime, not from Raycast's collected form values.
        return (
          <Action
            key={spec.id}
            id={spec.id}
            title={spec.title}
            icon={ic ?? Icon.Checkmark}
            style={style}
            shortcut={shortcut}
            onAction={() => {
              if (hooks.beforeSubmit && !hooks.beforeSubmit()) return;
              void runOpenUI(spec, hooks.session);
            }}
          />
        );
      }
      return (
        <Action
          key={spec.id}
          id={spec.id}
          title={spec.title}
          icon={ic}
          style={style}
          shortcut={shortcut}
          onAction={() => void runOpenUI(spec, hooks.session)}
        />
      );
    case "push":
      return (
        <Action.Push
          key={spec.id}
          title={spec.title}
          icon={ic}
          shortcut={shortcut}
          target={<PushedScreen session={hooks.session} id={spec.screen.id} fallback={spec.screen} />}
        />
      );
    case "copy":
      return <Action.CopyToClipboard key={spec.id} title={spec.title} icon={ic} shortcut={shortcut} content={spec.content} />;
    case "paste":
      return <Action.Paste key={spec.id} title={spec.title} icon={ic} shortcut={shortcut} content={spec.content} />;
    case "open-url":
      return <Action.OpenInBrowser key={spec.id} title={spec.title} icon={ic} shortcut={shortcut} url={spec.url} />;
  }
}

/** Raycast's action panel: own actions first, then the screen's, with duplicates (same id) dropped. */
export function actionPanel(own: ActionSpec[], shared: ActionSpec[], hooks: ActionHooks): ReactElement | undefined {
  const seen = new Set<string>();
  const all = [...own, ...shared].filter((a) => (seen.has(a.id) ? false : (seen.add(a.id), true)));
  const host = hooks.session.hostActions;
  if (!all.length && !host) return undefined;
  const sharedStart = own.filter((a) => all.includes(a)).length;
  const first = all.slice(0, sharedStart);
  const rest = all.slice(sharedStart);
  return (
    <ActionPanel>
      {first.length ? <ActionPanel.Section>{first.map((a, i) => actionElement(a, hooks, numberShortcut(i - 1)))}</ActionPanel.Section> : null}
      {rest.length ? <ActionPanel.Section>{rest.map((a, i) => actionElement(a, hooks, numberShortcut(first.length + i - 1)))}</ActionPanel.Section> : null}
      {host ? <ActionPanel.Section>{host}</ActionPanel.Section> : null}
    </ActionPanel>
  );
}
