/**
 * Lowering for raycastLibrary: each component maps onto one Raycast primitive.
 * Pure: evaluated ElementNode in, Screen model out.
 */
import type { ElementNode } from "@openuidev/lang-core";
import {
  joinBlocks, mdCallout, mdChart, mdCode, mdHeading, mdImage, mdStat, mdTable,
} from "./markdown";
import type {
  Accessory, ActionSpec, ChartSpec, DetailBody, DetailScreen, EmptySpec, FieldSpec, FormScreen, GridItem,
  GridScreen, GridSection, ListItem, ListScreen, ListSection, MetaSpec, Screen,
} from "./types";
import { els, idOf, isEl, isHexColor, num, paragraphs, str, text } from "./util";

export interface LowerCtx {
  /** Components with no mapping, reported by lower(). */
  unsupported: Set<string>;
  /** Push-screen nesting depth, to stop runaway recursion. */
  depth: number;
}

export const MAX_DEPTH = 6;

// ─── Actions ───

export function buttonAction(el: ElementNode, fallbackId: string, formName?: string, submit = false): ActionSpec {
  const p = el.props;
  return {
    kind: "openui",
    id: idOf(el, fallbackId),
    title: str(p.title) ?? str(p.label) ?? "Run",
    message: str(p.title) ?? str(p.label) ?? "",
    icon: str(p.icon),
    style: p.style === "destructive" ? "destructive" : "default",
    plan: p.action,
    formName,
    submit,
  };
}

const buttons = (v: unknown, owner: string, formName?: string) =>
  els(v).filter((b) => b.typeName === "Button").map((b, i) => buttonAction(b, `${owner}.button${i}`, formName));

// ─── Detail ───

export function detailBody(el: ElementNode, ctx: LowerCtx): DetailBody {
  const charts: ChartSpec[] = [];
  const owner = idOf(el, "detail");
  const blocks = els(el.props.content).map((b, i) => block(b, `${owner}.${i}`, charts, ctx));
  return {
    markdown: joinBlocks(blocks),
    metadata: els(el.props.metadata).flatMap((m) => meta(m, ctx)),
    charts,
  };
}

function block(b: ElementNode, fallbackId: string, charts: ChartSpec[], ctx: LowerCtx): string {
  const p = b.props;
  switch (b.typeName) {
    case "Markdown":
      return paragraphs(text(p.text));
    case "Heading":
      return mdHeading(text(p.text), num(p.level) ?? 2);
    case "Callout":
      return mdCallout(text(p.text), str(p.tone));
    case "Stat":
      return mdStat(text(p.label), p.value, str(p.change));
    case "Table":
      return mdTable(
        (Array.isArray(p.columns) ? p.columns : []).map(text),
        Array.isArray(p.rows) ? (p.rows as unknown[]).map((r) => (Array.isArray(r) ? r : [r])) : [],
      );
    case "BarChart":
    case "LineChart": {
      const labels = (Array.isArray(p.labels) ? p.labels : []).map(text);
      const values = (Array.isArray(p.values) ? p.values : []).map((v) => num(v) ?? 0);
      if (!labels.length || !values.length) return "";
      const chart: ChartSpec = {
        id: idOf(b, fallbackId),
        type: b.typeName === "BarChart" ? "bar" : "line",
        title: str(p.title),
        unit: str(p.unit),
        labels,
        values,
      };
      charts.push(chart);
      return joinBlocks([chart.title ? `**${text(chart.title)}**` : "", mdChart(chart)]);
    }
    case "Image":
      return mdImage(text(p.url), str(p.alt));
    case "Code":
      return mdCode(text(p.code), str(p.language));
    default:
      return fallbackBlock(b, ctx);
  }
}

function meta(m: ElementNode, ctx: LowerCtx): MetaSpec[] {
  const p = m.props;
  switch (m.typeName) {
    case "Label":
      return [{ kind: "label", title: text(p.title), text: text(p.text), icon: str(p.icon) }];
    case "TagList":
      return [{ kind: "tags", title: text(p.title), tags: els(p.tags).map((t) => ({ text: text(t.props.text), color: str(t.props.color) })) }];
    case "Link":
      return typeof p.url === "string" && /^https?:\/\//.test(p.url)
        ? [{ kind: "link", title: text(p.title), text: text(p.text), url: p.url }]
        : [{ kind: "label", title: text(p.title), text: text(p.text) }];
    case "Separator":
      return [{ kind: "separator" }];
    default:
      ctx.unsupported.add(m.typeName);
      return [{ kind: "label", title: m.typeName, text: "not shown in metadata" }];
  }
}

/** A component with no Raycast mapping: a labelled, honest fallback instead of blank space. */
export function fallbackBlock(el: ElementNode, ctx: LowerCtx): string {
  ctx.unsupported.add(el.typeName);
  const shown = Object.entries(el.props)
    .filter(([, v]) => v != null && !isEl(v))
    .map(([k, v]) => `${k}: ${text(v)}`)
    .slice(0, 6);
  return `> **${el.typeName}** isn't supported in Raycast yet.${shown.length ? `  \n> ${shown.join(" · ")}` : ""}`;
}

export function lowerDetail(el: ElementNode, ctx: LowerCtx): DetailScreen {
  return {
    kind: "detail",
    id: idOf(el, "detail"),
    source: el.typeName,
    ...detailBody(el, ctx),
    actions: buttons(el.props.actions, idOf(el, "detail")),
  };
}

// ─── Fields ───

export function lowerField(el: ElementNode, fallbackId: string, formName?: string): FieldSpec | null {
  const p = el.props;
  const base = {
    id: idOf(el, fallbackId),
    formName,
    name: str(p.name) ?? idOf(el, fallbackId),
    value: p.value,
    title: str(p.title),
    placeholder: str(p.placeholder),
    info: str(p.info),
    rules: p.rules && typeof p.rules === "object" ? (p.rules as Record<string, unknown>) : undefined,
    componentType: el.typeName,
  };
  const options = () =>
    els(p.options).map((o) => ({ value: text(o.props.value), title: text(o.props.title), icon: str(o.props.icon) }));
  switch (el.typeName) {
    case "TextField":
      return { ...base, kind: "text" };
    case "TextArea":
      return { ...base, kind: "textarea" };
    case "PasswordField":
      return { ...base, kind: "password", value: undefined };
    case "Dropdown":
      return { ...base, kind: "dropdown", options: options() };
    case "TagPicker":
      return { ...base, kind: "tags", options: options() };
    case "Checkbox":
      return { ...base, kind: "checkbox", label: str(p.label) ?? base.name };
    case "DatePicker":
      return { ...base, kind: "date", dateOnly: p.dateOnly === true };
    case "Description":
      return { ...base, kind: "description", name: base.id, text: text(p.text) };
    default:
      return null;
  }
}

export function lowerForm(el: ElementNode, ctx: LowerCtx): FormScreen {
  const formName = str(el.props.name);
  const id = idOf(el, "form");
  const fields: FieldSpec[] = [];
  for (const [i, f] of els(el.props.fields).entries()) {
    const spec = lowerField(f, `${id}.field${i}`, formName);
    if (spec) fields.push(spec);
    else {
      ctx.unsupported.add(f.typeName);
      fields.push({ id: idOf(f, `${id}.field${i}`), kind: "description", name: `${id}.field${i}`, text: `${f.typeName} isn't supported in forms.`, componentType: f.typeName });
    }
  }
  const actions: ActionSpec[] = [];
  const submit = els(el.props.submit)[0];
  if (submit) actions.push(buttonAction(submit, `${id}.submit`, formName, true));
  actions.push(...buttons(el.props.actions, id, formName));
  return { kind: "form", id, source: el.typeName, formName, fields, actions };
}

// ─── List ───

function accessory(a: ElementNode): Accessory | null {
  const p = a.props;
  if (a.typeName === "Tag") return { tag: { value: text(p.text), color: str(p.color) } };
  if (a.typeName === "Note") return { text: text(p.text), icon: str(p.icon) };
  return null;
}

function pushTarget(el: ElementNode, owner: string, ctx: LowerCtx): ActionSpec[] {
  const target = els(el.props.screen)[0];
  if (!target || ctx.depth >= MAX_DEPTH) return [];
  const screen = lowerScreen(target, { ...ctx, depth: ctx.depth + 1 });
  if (!screen) return [];
  screen.title = str(el.props.title);
  return [{ kind: "push", id: `${owner}.open`, title: screen.kind === "form" ? "Open Form" : "Show Details", icon: screen.kind === "form" ? "Pencil" : "Sidebar", screen }];
}

function lowerItem(el: ElementNode, fallbackId: string, ctx: LowerCtx, panel = false): ListItem {
  const id = idOf(el, fallbackId);
  const p = el.props;
  // Models often write Item(..., actions, someDetail, ["keywords"]), so the Detail lands in `screen`
  // (seen live from Nebius, 19 Dec 2026). When the List asked for a side panel, that Detail doubles as it.
  const screenEl = els(p.screen)[0];
  const detailEl = els(p.detail)[0] ?? (panel && screenEl?.typeName === "Detail" ? screenEl : undefined);
  return {
    id,
    title: text(p.title) || " ",
    subtitle: str(p.subtitle),
    icon: str(p.icon),
    accessories: els(p.accessories).map(accessory).filter((a): a is Accessory => !!a),
    keywords: Array.isArray(p.keywords) ? p.keywords.map(text) : undefined,
    detail: detailEl ? detailBody(detailEl, ctx) : undefined,
    // Opening the item's screen comes first: Enter should go deeper, like every Raycast list.
    actions: [...pushTarget(el, id, ctx), ...buttons(p.actions, id)],
  };
}

function empty(v: unknown): EmptySpec | undefined {
  const e = els(v)[0];
  return e ? { title: text(e.props.title), description: str(e.props.description), icon: str(e.props.icon) } : undefined;
}

function dropdown(v: unknown, owner: string): FieldSpec | undefined {
  const d = els(v)[0];
  return d && d.typeName === "Dropdown" ? lowerField(d, `${owner}.dropdown`) ?? undefined : undefined;
}

export function lowerList(el: ElementNode, ctx: LowerCtx): ListScreen {
  const id = idOf(el, "list");
  const panel = el.props.showDetail === true;
  const sections: ListSection[] = [];
  let loose: ListSection | null = null;
  for (const [i, c] of els(el.props.children).entries()) {
    if (c.typeName === "Section") {
      loose = null;
      const sid = idOf(c, `${id}.section${i}`);
      sections.push({
        id: sid,
        title: str(c.props.title),
        subtitle: str(c.props.subtitle),
        items: els(c.props.items).map((it, j) => lowerItem(it, `${sid}.item${j}`, ctx, panel)),
      });
    } else if (c.typeName === "Item") {
      // Consecutive loose items share one untitled section, so order is kept exactly.
      if (!loose) sections.push((loose = { id: `${id}.loose${i}`, items: [] }));
      loose.items.push(lowerItem(c, `${id}.item${i}`, ctx, panel));
    } else {
      ctx.unsupported.add(c.typeName);
    }
  }
  return {
    kind: "list",
    id,
    source: el.typeName,
    sections,
    placeholder: str(el.props.placeholder),
    dropdown: dropdown(el.props.dropdown, id),
    showDetail: panel || sections.some((s) => s.items.some((it) => it.detail)),
    empty: empty(el.props.empty),
    actions: buttons(el.props.actions, id),
  };
}

// ─── Grid ───

function tileContent(image: string): GridItem["content"] {
  if (isHexColor(image)) return { color: image };
  if (/^https?:\/\//.test(image)) return { image };
  return { emoji: image };
}

function lowerTile(el: ElementNode, fallbackId: string, ctx: LowerCtx): GridItem {
  const id = idOf(el, fallbackId);
  const p = el.props;
  return {
    id,
    title: str(p.title),
    subtitle: str(p.subtitle),
    content: tileContent(text(p.image)),
    keywords: Array.isArray(p.keywords) ? p.keywords.map(text) : undefined,
    actions: [...pushTarget(el, id, ctx), ...buttons(p.actions, id)],
  };
}

export function lowerGrid(el: ElementNode, ctx: LowerCtx): GridScreen {
  const id = idOf(el, "grid");
  const sections: GridSection[] = [];
  let loose: GridSection | null = null;
  for (const [i, c] of els(el.props.children).entries()) {
    if (c.typeName === "GridSection") {
      loose = null;
      const sid = idOf(c, `${id}.section${i}`);
      sections.push({ id: sid, title: str(c.props.title), items: els(c.props.tiles).map((t, j) => lowerTile(t, `${sid}.tile${j}`, ctx)) });
    } else if (c.typeName === "Tile") {
      if (!loose) sections.push((loose = { id: `${id}.loose${i}`, items: [] }));
      loose.items.push(lowerTile(c, `${id}.tile${i}`, ctx));
    } else {
      ctx.unsupported.add(c.typeName);
    }
  }
  const columns = num(el.props.columns);
  return {
    kind: "grid",
    id,
    source: el.typeName,
    sections,
    columns: columns ? Math.min(8, Math.max(1, Math.round(columns))) : undefined,
    aspectRatio: str(el.props.aspect) as GridScreen["aspectRatio"],
    placeholder: str(el.props.placeholder),
    dropdown: dropdown(el.props.dropdown, id),
    empty: empty(el.props.empty),
    actions: buttons(el.props.actions, id),
  };
}

/** Lower a raycastLibrary screen component; null if `el` is not one. */
export function lowerScreen(el: ElementNode, ctx: LowerCtx): Screen | null {
  switch (el.typeName) {
    case "List":
      return lowerList(el, ctx);
    case "Grid":
      return lowerGrid(el, ctx);
    case "Detail":
      return lowerDetail(el, ctx);
    case "Form":
      return lowerForm(el, ctx);
    default:
      return null;
  }
}
