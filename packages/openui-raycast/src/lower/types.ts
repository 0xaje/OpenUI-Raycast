/**
 * The Screen model: plain data that says exactly what Raycast should draw.
 *
 * lower() turns an evaluated OpenUI tree into this; render/ turns it into @raycast/api elements.
 * Nothing here references React or Raycast, so it can be snapshot-tested and inspected.
 */

export type Screen = ListScreen | GridScreen | DetailScreen | FormScreen;

interface ScreenBase {
  /** Statement id of the OpenUI component this screen came from. */
  id: string;
  /** The OpenUI component name, e.g. "List" or "Stack". */
  source: string;
  /** Screen-level actions (⌘K), in order; the first is primary. */
  actions: ActionSpec[];
  /** Short title for pushed screens. Root screens leave Raycast's own title alone. */
  title?: string;
}

export interface ListScreen extends ScreenBase {
  kind: "list";
  sections: ListSection[];
  placeholder?: string;
  dropdown?: FieldSpec;
  showDetail: boolean;
  empty?: EmptySpec;
}

export interface ListSection {
  id: string;
  title?: string;
  subtitle?: string;
  items: ListItem[];
}

export interface ListItem {
  id: string;
  title: string;
  subtitle?: string;
  icon?: string;
  accessories: Accessory[];
  keywords?: string[];
  /** Side-panel content when the list shows details. */
  detail?: DetailBody;
  actions: ActionSpec[];
}

export interface Accessory {
  text?: string;
  tag?: { value: string; color?: string };
  icon?: string;
  tooltip?: string;
}

export interface GridScreen extends ScreenBase {
  kind: "grid";
  sections: GridSection[];
  columns?: number;
  aspectRatio?: "1" | "3/2" | "2/3" | "4/3" | "3/4" | "16/9" | "9/16";
  placeholder?: string;
  dropdown?: FieldSpec;
  empty?: EmptySpec;
}

export interface GridSection {
  id: string;
  title?: string;
  items: GridItem[];
}

export interface GridItem {
  id: string;
  title?: string;
  subtitle?: string;
  content: { image: string } | { color: string } | { emoji: string };
  keywords?: string[];
  actions: ActionSpec[];
}

export interface DetailBody {
  markdown: string;
  metadata: MetaSpec[];
  charts: ChartSpec[];
}

export interface DetailScreen extends ScreenBase, DetailBody {
  kind: "detail";
}

export interface FormScreen extends ScreenBase {
  kind: "form";
  formName?: string;
  fields: FieldSpec[];
}

export type MetaSpec =
  | { kind: "label"; title: string; text: string; icon?: string }
  | { kind: "tags"; title: string; tags: { text: string; color?: string }[] }
  | { kind: "link"; title: string; text: string; url: string }
  | { kind: "separator" };

export interface ChartSpec {
  /** Placeholder token in markdown: `openui-chart:<id>`, replaced with a file:// URL when drawn. */
  id: string;
  type: "bar" | "line";
  title?: string;
  unit?: string;
  labels: string[];
  values: number[];
}

export interface EmptySpec {
  title: string;
  description?: string;
  icon?: string;
}

export type FieldKind =
  | "text"
  | "textarea"
  | "password"
  | "dropdown"
  | "checkbox"
  | "date"
  | "tags"
  | "description"
  | "separator";

export interface FieldSpec {
  /** Statement id: Raycast's field id, stable while streaming. */
  id: string;
  kind: FieldKind;
  /** OpenUI field name (the form-state key). */
  name: string;
  /** The OpenUI form this field belongs to; absent for page-level state. */
  formName?: string;
  /** Raw evaluated value prop: a binding ({__reactive}) or a literal. Read through resolveStateField. */
  value?: unknown;
  title?: string;
  placeholder?: string;
  info?: string;
  label?: string;
  text?: string;
  options?: { value: string; title: string; icon?: string }[];
  rules?: Record<string, unknown>;
  dateOnly?: boolean;
  /** The OpenUI component type, recorded in form state as `componentType`. */
  componentType: string;
}

export type ActionSpec = OpenUIAction | PushAction | CopyAction | PasteAction | OpenUrlAction;

interface ActionBase {
  /** Statement id of the OpenUI Button (or a derived id for built-in actions). */
  id: string;
  title: string;
  icon?: string;
  style?: "default" | "destructive";
}

/** Runs an OpenUI action plan through the runtime (triggerAction). */
export interface OpenUIAction extends ActionBase {
  kind: "openui";
  /** The message a default action sends (the component's own label, unchanged). */
  message: string;
  /** The evaluated action prop (an ActionPlan), or undefined for the default action. */
  plan: unknown;
  /** The nearest enclosing form, if any. */
  formName?: string;
  /** Submit the Raycast form (⌘↵) rather than a plain action. */
  submit?: boolean;
}

export interface PushAction extends ActionBase {
  kind: "push";
  screen: Screen;
}

export interface CopyAction extends ActionBase {
  kind: "copy";
  content: string;
}

export interface PasteAction extends ActionBase {
  kind: "paste";
  content: string;
}

export interface OpenUrlAction extends ActionBase {
  kind: "open-url";
  url: string;
}

/** What lower() returns. */
export interface Lowered {
  screen: Screen;
  /** Components that had no Raycast mapping and were shown as labelled fallbacks. */
  unsupported: string[];
  /** Which rule chose the root screen, for Inspect Answer and docs. */
  rule: string;
}
