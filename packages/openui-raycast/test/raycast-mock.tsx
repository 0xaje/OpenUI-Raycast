/**
 * A stand-in for @raycast/api in tests: the components and functions openui-raycast uses, drawn as
 * plain DOM so tests can read screens and drive them (type into fields, run actions, push, pop).
 *
 * It mirrors Raycast's props, not its looks. Calls to Clipboard, open, showHUD and showToast are
 * recorded in `mock.calls`. Raycast itself is covered by live checks in the real app.
 */
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createContext, useContext, useEffect, useRef, useSyncExternalStore, type ReactElement, type ReactNode } from "react";

type Props = Record<string, any> & { children?: ReactNode };

// ─── Recording and navigation ───

export const mock = {
  calls: [] as { fn: string; args: unknown[] }[],
  stack: [] as ReactElement[],
  listeners: new Set<() => void>(),
  reset() {
    this.calls.length = 0;
    this.stack.length = 0;
    this.notify();
  },
  notify() {
    for (const l of [...this.listeners]) l();
  },
  push(el: ReactElement) {
    this.stack.push(el);
    this.notify();
  },
  pop() {
    this.stack.pop();
    this.notify();
  },
};
const record = (fn: string, ...args: unknown[]) => {
  mock.calls.push({ fn, args });
};

/** Wrap a command's root: shows the top of the navigation stack, like Raycast does. */
export function MockRaycast({ children }: { children: ReactNode }) {
  const depth = useSyncExternalStore(
    (l) => (mock.listeners.add(l), () => mock.listeners.delete(l)),
    () => mock.stack.length,
  );
  const top = depth ? mock.stack[depth - 1] : null;
  return <div data-rc="root" data-depth={depth}>{top ?? children}</div>;
}

// ─── Enums ───

const names = [
  "Star", "Clock", "Globe", "Monitor", "Switch", "Calendar", "Person", "Document", "Link", "Bolt", "ArrowUp",
  "Pencil", "Sidebar", "Upload", "Checkmark", "Dot", "MagnifyingGlass", "Info", "Warning", "Heart", "Tag", "ArrowClockwise", "ArrowCounterClockwise", "Code", "Gear", "Stars", "LightBulb", "Play",
];
export const Icon = Object.fromEntries(names.map((n) => [n, `icon:${n}`])) as Record<string, string>;
export const Color = {
  Red: "red", Orange: "orange", Yellow: "yellow", Green: "green", Blue: "blue", Purple: "purple",
  Magenta: "magenta", PrimaryText: "primary", SecondaryText: "secondary",
} as const;
export const Keyboard = { Shortcut: { Common: {} } };

export const environment = {
  supportPath: join(tmpdir(), "openui-raycast-test-support"),
  appearance: "dark" as "dark" | "light",
  commandName: "test",
  extensionName: "test",
  raycastVersion: "2.18.0",
  isDevelopment: true,
  /** Raycast Pro features (Raycast AI): tests switch this off to check the no-Pro message. */
  aiAccess: true,
  canAccess(_api: unknown) {
    return this.aiAccess;
  },
};

// ─── Functions ───

export const Clipboard = {
  copy: async (...a: unknown[]) => record("Clipboard.copy", ...a),
  paste: async (...a: unknown[]) => record("Clipboard.paste", ...a),
};
export const open = async (...a: unknown[]) => record("open", ...a);
export const showHUD = async (...a: unknown[]) => record("showHUD", ...a);
export const Toast = { Style: { Success: "success", Failure: "failure", Animated: "animated" } };
/** The toast object is returned and recorded as one, so tests see later style/title changes. */
export const showToast = async (...a: unknown[]) => {
  const toast = Object.assign((a[0] ?? {}) as Record<string, unknown>, { hide: async () => undefined });
  record("showToast", toast);
  return toast;
};
export const getPreferenceValues = () => ({});
export const openExtensionPreferences = async () => record("openExtensionPreferences");
export const useNavigation = () => ({ push: (el: ReactElement) => mock.push(el), pop: () => mock.pop() });
export const LocalStorage = {
  data: new Map<string, string>(),
  async getItem(k: string) {
    return this.data.get(k);
  },
  async setItem(k: string, v: string) {
    this.data.set(k, v);
  },
  async removeItem(k: string) {
    this.data.delete(k);
  },
};
/** Like Raycast's AI.ask: a promise with .on("data"). Tests have no model, so it fails. */
export const AI = {
  ask: () => Object.assign(Promise.reject(new Error("AI is not available in tests")), { on: () => undefined }),
  Model: {},
};

// ─── Helpers ───

const FormCtx = createContext(false);
const label = (v: unknown) => (v == null ? "" : typeof v === "string" ? v : JSON.stringify(v));
function Box({ rc, props, children, attrs }: { rc: string; props: Props; children?: ReactNode; attrs?: Record<string, unknown> }) {
  const data: Record<string, string> = { "data-rc": rc };
  for (const [k, v] of Object.entries(attrs ?? {})) if (v !== undefined && v !== null && v !== false) data[`data-${k}`] = String(v);
  if (props.isLoading) data["data-loading"] = "true";
  if (props.navigationTitle) data["data-title"] = props.navigationTitle;
  return <div {...data}>{children}</div>;
}

// ─── Actions ───

/** "cmd+1" for { macOS: { modifiers: ["cmd"], key: "1" }, Windows: … } (the macOS half). */
const shortcutText = (s: any): string | undefined => {
  const k = s?.macOS ?? s;
  return k?.key ? [...(k.modifiers ?? []), k.key].join("+") : undefined;
};

function ActionImpl(p: Props) {
  return (
    <button data-rc="Action" data-action-id={p.id} data-title={p.title} data-shortcut={shortcutText(p.shortcut)} onClick={() => p.onAction?.()}>
      {p.title}
    </button>
  );
}
const builtIn = (rc: string, run: (p: Props) => void) =>
  function BuiltIn(p: Props) {
    return (
      <button data-rc={rc} data-title={p.title} data-shortcut={shortcutText(p.shortcut)} onClick={() => run(p)}>
        {p.title}
      </button>
    );
  };
export const Action = Object.assign(ActionImpl, {
  Style: { Regular: "regular", Destructive: "destructive" },
  Push: builtIn("Action.Push", (p) => mock.push(p.target)),
  CopyToClipboard: builtIn("Action.CopyToClipboard", (p) => record("Clipboard.copy", p.content)),
  Paste: builtIn("Action.Paste", (p) => record("Clipboard.paste", p.content)),
  OpenInBrowser: builtIn("Action.OpenInBrowser", (p) => record("open", p.url)),
  SubmitForm: builtIn("Action.SubmitForm", (p) => p.onSubmit?.({})),
});
export const ActionPanel = Object.assign((p: Props) => <div data-rc="ActionPanel">{p.children}</div>, {
  Section: (p: Props) => <div data-rc="ActionPanel.Section">{p.children}</div>,
});

// ─── Metadata (Detail and List.Item.Detail) ───

const Metadata = Object.assign((p: Props) => <div data-rc="Metadata">{p.children}</div>, {
  Label: (p: Props) => <div data-rc="Metadata.Label" data-title={p.title}>{p.title}: {label(p.text)}</div>,
  TagList: Object.assign((p: Props) => <div data-rc="Metadata.TagList" data-title={p.title}>{p.children}</div>, {
    Item: (p: Props) => <span data-rc="Metadata.TagList.Item" data-color={p.color}>{p.text}</span>,
  }),
  Link: (p: Props) => <a data-rc="Metadata.Link" href={p.target}>{p.text}</a>,
  Separator: () => <hr data-rc="Metadata.Separator" />,
});

// ─── Detail ───

export const Detail = Object.assign(
  (p: Props) => (
    <Box rc="Detail" props={p}>
      <pre data-rc="markdown">{p.markdown}</pre>
      {p.metadata}
      {p.actions}
    </Box>
  ),
  { Metadata },
);

// ─── List and Grid ───

function dropdown(rc: string) {
  return Object.assign(
    (p: Props) => (
      <select data-rc={rc} value={p.value} onChange={(e) => p.onChange?.(e.target.value)}>
        {p.children}
      </select>
    ),
    { Item: (p: Props) => <option value={p.value}>{p.title}</option>, Section: (p: Props) => <>{p.children}</> },
  );
}

function accessoryText(a: any): string {
  if (a.tag) return `[${label(typeof a.tag === "object" ? a.tag.value : a.tag)}]`;
  if (a.text) return label(typeof a.text === "object" ? a.text.value : a.text);
  return "";
}

const ListItem = Object.assign(
  (p: Props) => (
    <div data-rc="List.Item" data-id={p.id} data-title={p.title}>
      <span data-rc="title">{label(p.title)}</span>
      {p.subtitle ? <span data-rc="subtitle">{label(p.subtitle)}</span> : null}
      {(p.accessories ?? []).map((a: any, i: number) => (
        <span key={i} data-rc="accessory">{accessoryText(a)}</span>
      ))}
      {p.detail}
      {p.actions}
    </div>
  ),
  {
    Detail: Object.assign(
      (p: Props) => (
        <div data-rc="List.Item.Detail">
          <pre data-rc="markdown">{p.markdown}</pre>
          {p.metadata}
        </div>
      ),
      { Metadata },
    ),
  },
);

export const List = Object.assign(
  (p: Props) => (
    <Box rc="List" props={p} attrs={{ detail: p.isShowingDetail, placeholder: p.searchBarPlaceholder }}>
      {p.searchBarAccessory}
      {p.children}
      {p.actions}
    </Box>
  ),
  {
    Item: ListItem,
    Section: (p: Props) => (
      <section data-rc="List.Section" data-title={p.title} data-subtitle={p.subtitle}>
        {p.title ? <h2>{p.title}</h2> : null}
        {p.children}
      </section>
    ),
    Dropdown: dropdown("List.Dropdown"),
    EmptyView: (p: Props) => (
      <div data-rc="List.EmptyView" data-title={p.title}>
        {p.title}
        {p.actions}
      </div>
    ),
  },
);

export const Grid = Object.assign(
  (p: Props) => (
    <Box rc="Grid" props={p} attrs={{ columns: p.columns }}>
      {p.searchBarAccessory}
      {p.children}
      {p.actions}
    </Box>
  ),
  {
    Item: (p: Props) => (
      <div data-rc="Grid.Item" data-id={p.id} data-title={p.title}>
        <span data-rc="content">{label(p.content)}</span>
        {p.actions}
      </div>
    ),
    Section: (p: Props) => <section data-rc="Grid.Section" data-title={p.title}>{p.children}</section>,
    Dropdown: dropdown("Grid.Dropdown"),
    EmptyView: (p: Props) => <div data-rc="Grid.EmptyView" data-title={p.title}>{p.title}</div>,
    Inset: { Small: "sm", Medium: "md", Large: "lg" },
    Fit: { Contain: "contain", Fill: "fill" },
  },
);

// ─── Form ───

/**
 * Like Raycast's Form.Dropdown (seen in Raycast for Windows 2.18): it decides on its first render
 * whether it is controlled. Drawn first with no value, it keeps showing its own choice and ignores
 * a value given later ("changing from an uncontrolled input to be controlled"). When it appears,
 * it also reports the option it shows through onChange, although the user picked nothing.
 */
function MountReportingSelect(p: Props) {
  const ref = useRef<HTMLSelectElement>(null);
  const controlled = useRef(p.value !== undefined).current;
  useEffect(() => {
    const shown = p.value ?? ref.current?.value;
    if (shown !== undefined && shown !== "") p.onChange?.(shown);
    // Only on mount, like Raycast.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return controlled ? (
    <select ref={ref} value={p.value ?? ""} onChange={(e) => p.onChange?.(e.target.value)}>
      {p.children}
    </select>
  ) : (
    <select ref={ref} onChange={(e) => p.onChange?.(e.target.value)}>
      {p.children}
    </select>
  );
}

function field(rc: string, render: (p: Props) => ReactElement) {
  return function Field(p: Props) {
    return (
      <label data-rc={rc} data-field-id={p.id} data-title={p.title} data-error={p.error}>
        {p.title}
        {render(p)}
        {p.error ? <em data-rc="error">{p.error}</em> : null}
      </label>
    );
  };
}
const textInput = (p: Props) => <input value={p.value ?? ""} placeholder={p.placeholder} onChange={(e) => p.onChange?.(e.target.value)} />;

export const Form = Object.assign(
  (p: Props) => (
    <FormCtx.Provider value>
      <Box rc="Form" props={p}>
        {p.children}
        {p.actions}
      </Box>
    </FormCtx.Provider>
  ),
  {
    TextField: field("Form.TextField", textInput),
    PasswordField: field("Form.PasswordField", textInput),
    TextArea: field("Form.TextArea", (p) => <textarea value={p.value ?? ""} onChange={(e) => p.onChange?.(e.target.value)} />),
    Checkbox: field("Form.Checkbox", (p) => (
      <input type="checkbox" checked={!!p.value} onChange={(e) => p.onChange?.(e.target.checked)} />
    )),
    Dropdown: Object.assign(
      field("Form.Dropdown", (p) => <MountReportingSelect {...p} />),
      { Item: (p: Props) => <option value={p.value}>{p.title}</option>, Section: (p: Props) => <>{p.children}</> },
    ),
    TagPicker: Object.assign(
      field("Form.TagPicker", (p) => (
        <select multiple value={p.value ?? []} onChange={(e) => p.onChange?.(Array.from(e.target.selectedOptions).map((o) => o.value))}>
          {p.children}
        </select>
      )),
      { Item: (p: Props) => <option value={p.value}>{p.title}</option> },
    ),
    DatePicker: Object.assign(
      field("Form.DatePicker", (p) => (
        <input value={p.value ? (p.value as Date).toISOString() : ""} onChange={(e) => p.onChange?.(e.target.value ? new Date(e.target.value) : null)} />
      )),
      { Type: { Date: "date", DateTime: "date_time" } },
    ),
    Description: (p: Props) => {
      useContext(FormCtx);
      return <p data-rc="Form.Description" data-title={p.title}>{p.title ? `${p.title}: ` : ""}{p.text}</p>;
    },
    Separator: () => <hr data-rc="Form.Separator" />,
  },
);
