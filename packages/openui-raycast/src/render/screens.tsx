/** Screen model → @raycast/api elements. */
import { parseStructuredRules, resolveStateField, validate } from "@openuidev/lang-core";
import { Action, ActionPanel, Detail, Form, Grid, Icon, List } from "@raycast/api";
import { Component, useEffect, useState, useSyncExternalStore, type ReactElement, type ReactNode } from "react";
import type {
  Accessory, DetailBody, DetailScreen, FieldSpec, FormScreen, GridScreen, ListScreen, MetaSpec, Screen,
} from "../lower/types";
import { actionPanel, type ActionHooks } from "./actions";
import { colorTileFile, withCharts } from "./charts";
import { color, icon } from "./icons";
import type { Session, SessionSnapshot } from "./session";
import { escapeMd } from "../lower/util";

interface ViewProps<S extends Screen> {
  screen: S;
  session: Session;
  snapshot: SessionSnapshot;
}

// ─── Fields: values through lang-core's state rules ───

const unwrap = (v: unknown) =>
  v && typeof v === "object" && "value" in v && "componentType" in v ? (v as { value: unknown }).value : v;

function fieldState(field: FieldSpec, snapshot: SessionSnapshot) {
  const { view } = snapshot;
  return resolveStateField<unknown>(
    field.name,
    field.value,
    view.store,
    view.evaluationContext,
    (name) => unwrap(view.getFieldValue(field.formName, name)),
    (name, next) => view.setFieldValue(field.formName, field.componentType, name, next),
  );
}

const asString = (v: unknown) => (v == null ? "" : typeof v === "string" ? v : String(v));
const asList = (v: unknown) => (Array.isArray(v) ? v.map(asString) : v == null || v === "" ? [] : [asString(v)]);
const asDate = (v: unknown) => {
  if (v instanceof Date) return v;
  if (typeof v !== "string" || !v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

function FieldView({ field, snapshot, error, clearError }: {
  field: FieldSpec;
  snapshot: SessionSnapshot;
  error?: string;
  clearError: (id: string) => void;
}): ReactElement | null {
  const state = fieldState(field, snapshot);
  const { view, isStreaming } = snapshot;
  const existing = state.isReactive ? undefined : unwrap(view.getFieldValue(field.formName, field.name));
  const literalDefault = state.isReactive ? undefined : field.value;
  // A Raycast dropdown always shows a choice: record the first one, as the user sees it.
  const dropdownDefault =
    field.kind === "dropdown" && literalDefault === undefined && !state.isReactive ? field.options?.[0]?.value : undefined;
  const defaultValue = literalDefault ?? dropdownDefault;

  // Persist a literal default once streaming ends, unless the user already set one (react-lang's rule).
  useEffect(() => {
    if (isStreaming || state.isReactive || existing !== undefined || defaultValue === undefined) return;
    view.applyDefault({ formName: field.formName, componentType: field.componentType, name: field.name, existingValue: existing, defaultValue });
  }, [isStreaming, state.isReactive, existing, defaultValue, view, field.formName, field.componentType, field.name]);

  const set = (v: unknown) => {
    clearError(field.id);
    state.setValue(v);
  };
  const common = { id: field.id, title: field.title, info: field.info, error };
  switch (field.kind) {
    case "text":
      return <Form.TextField {...common} placeholder={field.placeholder} value={asString(state.value)} onChange={set} />;
    case "textarea":
      return <Form.TextArea {...common} placeholder={field.placeholder} value={asString(state.value)} onChange={set} />;
    case "password":
      return <Form.PasswordField {...common} placeholder={field.placeholder} value={asString(state.value)} onChange={set} />;
    case "dropdown": {
      const options = field.options ?? [];
      // Raycast decides on its first render whether a dropdown is controlled: draw it only once it
      // has an option, so it always starts with a value ("uncontrolled to controlled" otherwise).
      if (!options.length) return null;
      const current = asString(state.value ?? defaultValue);
      const value = options.some((o) => o.value === current) ? current : options[0]?.value;
      // Raycast reports the option it shows when a dropdown appears and keeps showing it, so: ignore
      // reports that change nothing, and draw it again when its options or default arrive mid-stream.
      const redraw = `${options.map((o) => o.value).join("|")}=${asString(defaultValue)}`;
      return (
        <Form.Dropdown {...common} key={redraw} value={value} onChange={(v) => v !== value && set(v)}>
          {options.map((o) => (
            <Form.Dropdown.Item key={o.value} value={o.value} title={o.title} icon={icon(o.icon)} />
          ))}
        </Form.Dropdown>
      );
    }
    case "tags":
      return (
        <Form.TagPicker {...common} value={asList(state.value)} onChange={set}>
          {(field.options ?? []).map((o) => (
            <Form.TagPicker.Item key={o.value} value={o.value} title={o.title} icon={icon(o.icon)} />
          ))}
        </Form.TagPicker>
      );
    case "checkbox":
      return <Form.Checkbox {...common} label={field.label ?? field.name} value={state.value === true} onChange={set} />;
    case "date":
      return (
        <Form.DatePicker
          {...common}
          type={field.dateOnly ? Form.DatePicker.Type.Date : Form.DatePicker.Type.DateTime}
          value={asDate(state.value)}
          onChange={(d) => set(d ? (field.dateOnly ? d.toISOString().slice(0, 10) : d.toISOString()) : null)}
        />
      );
    case "description":
      return <Form.Description title={field.title} text={field.text ?? ""} />;
    case "separator":
      return <Form.Separator />;
  }
}

/** Field errors, keyed by field id; a submit runs only when every field's rules pass (spec 5.4). */
function useValidation(screen: FormScreen, snapshot: SessionSnapshot) {
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const validateAll = () => {
    const next: Record<string, string | undefined> = {};
    let ok = true;
    for (const f of screen.fields) {
      if (!f.rules) continue;
      const error = validate(fieldState(f, snapshot).value, parseStructuredRules(f.rules));
      next[f.id] = error;
      if (error) ok = false;
    }
    setErrors(next);
    return ok;
  };
  const clearError = (id: string) => setErrors((prev) => (prev[id] === undefined ? prev : { ...prev, [id]: undefined }));
  return { errors, validateAll, clearError };
}

export function FormView({ screen, session, snapshot }: ViewProps<FormScreen>) {
  const { errors, validateAll, clearError } = useValidation(screen, snapshot);
  const hooks: ActionHooks = { session, beforeSubmit: validateAll };
  return (
    <Form isLoading={snapshot.isLoading} navigationTitle={screen.title} actions={actionPanel(screen.actions, [], hooks)}>
      {screen.fields.map((f) => (
        <FieldView key={f.id} field={f} snapshot={snapshot} error={errors[f.id]} clearError={clearError} />
      ))}
    </Form>
  );
}

// ─── Detail ───

function metadataElements(meta: MetaSpec[], M: typeof Detail.Metadata): ReactElement[] {
  return meta.map((m, i) => {
    switch (m.kind) {
      case "label":
        return <M.Label key={i} title={m.title} text={m.text} icon={icon(m.icon)} />;
      case "tags":
        return (
          <M.TagList key={i} title={m.title}>
            {m.tags.map((t, j) => (
              <M.TagList.Item key={j} text={t.text} color={color(t.color)} />
            ))}
          </M.TagList>
        );
      case "link":
        return <M.Link key={i} title={m.title} text={m.text} target={m.url} />;
      case "separator":
        return <M.Separator key={i} />;
    }
  });
}

function markdownOf(body: DetailBody, session: Session): string {
  const { supportPath, appearance } = session.handlers;
  return body.charts.length ? withCharts(body.markdown, body.charts, supportPath, appearance) : body.markdown;
}

export function DetailView({ screen, session, snapshot }: ViewProps<DetailScreen>) {
  const meta = screen.metadata.length ? <Detail.Metadata>{metadataElements(screen.metadata, Detail.Metadata)}</Detail.Metadata> : undefined;
  return (
    <Detail
      isLoading={snapshot.isLoading}
      navigationTitle={screen.title}
      markdown={markdownOf(screen, session)}
      metadata={meta}
      actions={actionPanel(screen.actions, [], { session })}
    />
  );
}

// ─── List ───

function accessories(list: Accessory[]): List.Item.Accessory[] {
  return list.map((a) =>
    a.tag
      ? { tag: { value: a.tag.value, color: color(a.tag.color) }, tooltip: a.tooltip }
      : { text: a.text, icon: icon(a.icon), tooltip: a.tooltip },
  );
}

/** A List or Grid dropdown, bound like a form field (usually to a $variable that filters). */
function SearchDropdown({ field, snapshot, kind }: { field: FieldSpec; snapshot: SessionSnapshot; kind: "list" | "grid" }) {
  const state = fieldState(field, snapshot);
  const options = field.options ?? [];
  if (!options.length) return null; // see FieldView: Raycast fixes controlled or not on first render
  const current = asString(state.value);
  const value = options.some((o) => o.value === current) ? current : options[0]?.value;
  const D = kind === "list" ? List.Dropdown : Grid.Dropdown;
  return (
    <D tooltip={field.title ?? field.name} value={value} onChange={(v: string) => v !== current && state.setValue(v)}>
      {options.map((o) => (
        <D.Item key={o.value} value={o.value} title={o.title} icon={icon(o.icon)} />
      ))}
    </D>
  );
}

export function ListView({ screen, session, snapshot }: ViewProps<ListScreen>) {
  const hooks: ActionHooks = { session };
  const count = screen.sections.reduce((n, s) => n + s.items.length, 0);
  return (
    <List
      isLoading={snapshot.isLoading}
      navigationTitle={screen.title}
      searchBarPlaceholder={screen.placeholder}
      isShowingDetail={screen.showDetail && count > 0}
      searchBarAccessory={screen.dropdown ? <SearchDropdown field={screen.dropdown} snapshot={snapshot} kind="list" /> : undefined}
      actions={actionPanel(screen.actions, [], hooks)}
    >
      {/* While the answer builds, say so: an empty list otherwise reads "No Results" in Raycast for Windows. */}
      {count === 0 && snapshot.isLoading ? <List.EmptyView title={BUILDING} icon={Icon.Stars} actions={actionPanel(screen.actions, [], hooks)} /> : null}
      {count === 0 && !snapshot.isLoading ? (
        <List.EmptyView
          title={screen.empty?.title ?? "Nothing to show"}
          description={screen.empty?.description}
          icon={icon(screen.empty?.icon)}
          actions={actionPanel(screen.actions, [], hooks)}
        />
      ) : null}
      {screen.sections.map((s) => (
        <List.Section key={s.id} title={s.title} subtitle={s.subtitle}>
          {s.items.map((it) => (
            <List.Item
              key={it.id}
              id={it.id}
              title={it.title}
              subtitle={screen.showDetail ? undefined : it.subtitle}
              icon={icon(it.icon)}
              keywords={it.keywords}
              accessories={screen.showDetail ? undefined : accessories(it.accessories)}
              detail={
                screen.showDetail ? (
                  <List.Item.Detail
                    markdown={it.detail ? markdownOf(it.detail, session) : `## ${it.title}${it.subtitle ? `\n\n${it.subtitle}` : ""}`}
                    metadata={
                      it.detail?.metadata.length ? (
                        <List.Item.Detail.Metadata>{metadataElements(it.detail.metadata, List.Item.Detail.Metadata as unknown as typeof Detail.Metadata)}</List.Item.Detail.Metadata>
                      ) : undefined
                    }
                  />
                ) : undefined
              }
              actions={actionPanel(it.actions, screen.actions, hooks)}
            />
          ))}
        </List.Section>
      ))}
    </List>
  );
}

// ─── Grid ───

/** Shown in an empty List or Grid while the answer or its live data is still arriving. */
const BUILDING = "Building the answer…";

function tileContent(content: GridScreen["sections"][number]["items"][number]["content"], aspect: string | undefined, folder: string) {
  if ("image" in content) return { source: content.image };
  if (!("color" in content)) return content.emoji;
  let file: string | null = null;
  try {
    file = colorTileFile(content.color, aspect, folder);
  } catch {
    file = null; // no writable folder: a square colour is still better than nothing
  }
  return file ? { source: file } : { color: content.color };
}

export function GridView({ screen, session, snapshot }: ViewProps<GridScreen>) {
  const hooks: ActionHooks = { session };
  const count = screen.sections.reduce((n, s) => n + s.items.length, 0);
  return (
    <Grid
      isLoading={snapshot.isLoading}
      navigationTitle={screen.title}
      columns={screen.columns}
      aspectRatio={screen.aspectRatio}
      searchBarPlaceholder={screen.placeholder}
      searchBarAccessory={screen.dropdown ? <SearchDropdown field={screen.dropdown} snapshot={snapshot} kind="grid" /> : undefined}
      actions={actionPanel(screen.actions, [], hooks)}
    >
      {count === 0 && snapshot.isLoading ? <Grid.EmptyView title={BUILDING} icon={Icon.Stars} /> : null}
      {count === 0 && !snapshot.isLoading ? (
        <Grid.EmptyView title={screen.empty?.title ?? "Nothing to show"} description={screen.empty?.description} icon={icon(screen.empty?.icon)} />
      ) : null}
      {screen.sections.map((s) => (
        <Grid.Section key={s.id} title={s.title}>
          {s.items.map((it) => (
            <Grid.Item
              key={it.id}
              id={it.id}
              title={it.title}
              subtitle={it.subtitle}
              keywords={it.keywords}
              content={tileContent(it.content, screen.aspectRatio, session.handlers.supportPath)}
              actions={actionPanel(it.actions, screen.actions, hooks)}
            />
          ))}
        </Grid.Section>
      ))}
    </Grid>
  );
}

// ─── Dispatch ───

export function ScreenView(props: ViewProps<Screen>): ReactElement {
  const { screen, snapshot } = props;
  // Spec 6: a failed query's fallback values must not be shown as if they were current data.
  if (snapshot.tree.queryErrors.length && !snapshot.tree.isQueryLoading) return <QueryFailedView {...props} />;
  return (
    <ScreenBoundary session={props.session} screen={screen} resetKey={snapshot.lowered}>
      <ScreenSwitch {...props} />
    </ScreenBoundary>
  );
}

function ScreenSwitch(props: ViewProps<Screen>): ReactElement {
  const { screen } = props;
  switch (screen.kind) {
    case "list":
      return <ListView {...props} screen={screen} />;
    case "grid":
      return <GridView {...props} screen={screen} />;
    case "detail":
      return <DetailView {...props} screen={screen} />;
    case "form":
      return <FormView {...props} screen={screen} />;
  }
}

/** Some live data didn't load: say so, offer Try Again, and keep the host's actions. */
export function QueryFailedView({ screen, session, snapshot }: ViewProps<Screen>) {
  const errors = snapshot.tree.queryErrors;
  const lines = errors.map((e) => `- **${escapeMd(e.toolName ?? e.statementId ?? "Query")}**: ${escapeMd(e.message)}`);
  const markdown = [
    "## Live data didn't load",
    lines.join("\n"),
    "The screen is hidden so its placeholder values aren't mistaken for real data.",
  ].join("\n\n");
  return (
    <Detail
      navigationTitle={screen.title}
      markdown={markdown}
      actions={
        <ActionPanel>
          <Action title="Try Again" icon={Icon.ArrowClockwise} onAction={session.retry} />
          {session.hostActions ? <ActionPanel.Section>{session.hostActions}</ActionPanel.Section> : null}
        </ActionPanel>
      }
    />
  );
}

/**
 * The safety net: if drawing a screen throws, show what happened instead of crashing the command,
 * and report it to lang-core (onError, code "render-error"). Tries again when the answer changes.
 */
class ScreenBoundary extends Component<
  { session: Session; screen: Screen; resetKey: unknown; children: ReactNode },
  { error: unknown; key: unknown }
> {
  override state = { error: null as unknown, key: this.props.resetKey };

  static getDerivedStateFromError(error: unknown) {
    return { error };
  }

  static getDerivedStateFromProps(props: { resetKey: unknown }, state: { error: unknown; key: unknown }) {
    return props.resetKey !== state.key ? { error: null, key: props.resetKey } : null;
  }

  override componentDidCatch(error: unknown) {
    this.props.session.runtime?.setRenderError(this, { component: this.props.screen.source, error });
  }

  override componentDidUpdate(_: unknown, prev: { error: unknown }) {
    if (prev.error && !this.state.error) this.props.session.runtime?.setRenderError(this, null);
  }

  override componentWillUnmount() {
    this.props.session.runtime?.setRenderError(this, null);
  }

  override render() {
    if (!this.state.error) return this.props.children;
    const message = this.state.error instanceof Error ? this.state.error.message : String(this.state.error);
    const host = this.props.session.hostActions;
    return (
      <Detail
        navigationTitle={this.props.screen.title}
        markdown={`## This screen couldn't be drawn\n\n${escapeMd(message)}\n\nThe rest of Raycast is fine. Try regenerating the answer.`}
        actions={host ? <ActionPanel><Quiet>{host}</Quiet></ActionPanel> : undefined}
      />
    );
  }
}

/** Renders nothing if its children throw (the host's actions, inside the safety net's own screen). */
class Quiet extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** A screen opened with Action.Push: reads the live answer from the session, by screen id. */
export function PushedScreen({ session, id, fallback }: { session: Session; id: string; fallback: Screen }) {
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
  const [last, setLast] = useState(fallback);
  const live = snapshot ? session.find(id) : null;
  useEffect(() => {
    if (live && live !== last) setLast(live);
  }, [live, last]);
  if (!snapshot) return <Detail isLoading markdown="" />;
  const screen = live ? { ...live, title: live.title ?? fallback.title } : last;
  return <ScreenView screen={screen} session={session} snapshot={snapshot} />;
}
