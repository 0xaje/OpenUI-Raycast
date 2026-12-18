import { Action, ActionPanel, Icon, showToast, Toast } from "@raycast/api";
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

/** Run an OpenUI action plan through the runtime. Errors become a toast, never a crash. */
export async function runOpenUI(spec: OpenUIAction, session: Session): Promise<void> {
  const view = session.getSnapshot()?.view;
  if (!view) return;
  try {
    await view.triggerAction(spec.message, spec.formName, spec.plan as never);
  } catch (error) {
    await showToast({ style: Toast.Style.Failure, title: `${spec.title} failed`, message: String(error) });
  }
}

export function actionElement(spec: ActionSpec, hooks: ActionHooks): ReactElement {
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
          onAction={() => void runOpenUI(spec, hooks.session)}
        />
      );
    case "push":
      return (
        <Action.Push
          key={spec.id}
          title={spec.title}
          icon={ic}
          target={<PushedScreen session={hooks.session} id={spec.screen.id} fallback={spec.screen} />}
        />
      );
    case "copy":
      return <Action.CopyToClipboard key={spec.id} title={spec.title} icon={ic} content={spec.content} />;
    case "paste":
      return <Action.Paste key={spec.id} title={spec.title} icon={ic} content={spec.content} />;
    case "open-url":
      return <Action.OpenInBrowser key={spec.id} title={spec.title} icon={ic} url={spec.url} />;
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
      {first.length ? <ActionPanel.Section>{first.map((a) => actionElement(a, hooks))}</ActionPanel.Section> : null}
      {rest.length ? <ActionPanel.Section>{rest.map((a) => actionElement(a, hooks))}</ActionPanel.Section> : null}
      {host ? <ActionPanel.Section>{host}</ActionPanel.Section> : null}
    </ActionPanel>
  );
}
