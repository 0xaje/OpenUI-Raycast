/**
 * Lowering for OpenUI's general components (standardLibrary: Stack, Card, Text, Tag, Metric, Button,
 * Form, Input, Select, SelectItem, Table, Col) onto Raycast's four screen types.
 *
 * Raycast has no free layout, so the root screen is chosen by rule, in this order:
 *   S0 page   Inputs or Selects outside any Form           → Form screen, page-level fields
 *   S1 form   one Form (and fewer than two Cards)          → Form screen
 *   S2 list   two or more Cards / Forms side by side       → List, one row per Card
 *   S3 table  one Table carries the answer (≤ 6 columns)   → List, one row per table row
 *   S4 detail anything else                                → Detail: markdown + metadata
 * Every rule is pure and has a snapshot test (test/lower.standard.test.ts, docs/lowering.md).
 */
import type { ElementNode } from "@openuidev/lang-core";
import { joinBlocks, mdHeading, mdTable } from "./markdown";
import { fallbackBlock, type LowerCtx, MAX_DEPTH } from "./raycast";
import type {
  ActionSpec, DetailScreen, FieldSpec, FormScreen, ListItem, ListScreen, ListSection, MetaSpec, Screen,
} from "./types";
import { els, idOf, isEl, paragraphs, str, text } from "./util";

const MAX_TABLE_COLUMNS = 6;

// ─── Walking ───

/** Children of layout containers, with nested Stacks flattened (Raycast can't nest layout). */
function flatten(nodes: ElementNode[]): ElementNode[] {
  return nodes.flatMap((n) => (n.typeName === "Stack" ? flatten(els(n.props.children)) : [n]));
}

function topLevel(root: ElementNode): ElementNode[] {
  return root.typeName === "Stack" ? flatten(els(root.props.children)) : [root];
}

/** Every descendant of `el` (not crossing into Forms unless asked). */
function descendants(el: ElementNode, intoForms = true): ElementNode[] {
  const kids = el.typeName === "Form" && !intoForms ? [] : els(el.props.children);
  return kids.flatMap((k) => [k, ...descendants(k, intoForms)]);
}

// ─── Buttons ───

function button(el: ElementNode, fallbackId: string, formName?: string): ActionSpec[] {
  const p = el.props;
  const id = idOf(el, fallbackId);
  const title = text(p.label) || "Run";
  const out: ActionSpec[] = [
    { kind: "openui", id, title, message: str(p.label) ?? "", plan: p.action, formName, style: "default" },
  ];
  // `share` is a second, restricted action slot (@CopyToClipboard or @OpenUrl): its own entry.
  if (p.share != null) out.push({ kind: "openui", id: `${id}.share`, title: title === "Share" ? "Share…" : `Share ${title}`, message: str(p.label) ?? "", icon: "Upload", plan: p.share, formName });
  return out;
}

const buttonsIn = (nodes: ElementNode[], owner: string, formName?: string) =>
  nodes.filter((n) => n.typeName === "Button").flatMap((b, i) => button(b, `${owner}.button${i}`, formName));

// ─── Markdown and metadata ───

function tableMd(el: ElementNode): string {
  const cols = els(el.props.columns).filter((c) => c.typeName === "Col");
  const labels = cols.map((c) => text(c.props.label));
  const data = cols.map((c) => (Array.isArray(c.props.data) ? c.props.data : []));
  const n = Math.max(0, ...data.map((d) => d.length));
  const rows = Array.from({ length: n }, (_, r) => data.map((d) => d[r]));
  return mdTable(labels, rows);
}

/** Markdown for content nodes; Forms and Buttons are handled by the caller. */
function markdownOf(nodes: ElementNode[], ctx: LowerCtx, depth = 2): string {
  return joinBlocks(
    nodes.map((n) => {
      const p = n.props;
      switch (n.typeName) {
        case "Text":
          return p.variant === "heading" ? mdHeading(text(p.text), depth) : paragraphs(text(p.text));
        case "Card":
          return joinBlocks([mdHeading(text(p.title), Math.min(3, depth + 1)), markdownOf(flatten(els(p.children)), ctx, depth + 1)]);
        case "Table":
          return tableMd(n);
        case "Metric":
          return `**${text(p.label)}:** ${text(p.value)}`;
        case "Tag":
          return `\`${text(p.text)}\``;
        case "Button":
        case "Form":
        case "Input":
        case "Select":
        case "SelectItem":
        case "Col":
          return "";
        default:
          return fallbackBlock(n, ctx);
      }
    }),
  );
}

function metadataOf(nodes: ElementNode[]): MetaSpec[] {
  const meta: MetaSpec[] = [];
  for (const n of nodes) {
    if (n.typeName === "Metric") meta.push({ kind: "label", title: text(n.props.label), text: text(n.props.value) });
  }
  const tags = nodes.filter((n) => n.typeName === "Tag");
  if (tags.length) {
    if (meta.length) meta.push({ kind: "separator" });
    meta.push({ kind: "tags", title: "Tags", tags: tags.map((t) => ({ text: text(t.props.text), color: str(t.props.color) })) });
  }
  return meta;
}

// ─── Forms ───

function field(el: ElementNode, fallbackId: string, formName: string | undefined): FieldSpec | null {
  const p = el.props;
  const id = idOf(el, fallbackId);
  const f = (spec: Omit<FieldSpec, "formName">): FieldSpec => ({ ...spec, formName });
  switch (el.typeName) {
    case "Input":
      return f({
        id, kind: "text", name: str(p.name) ?? id, value: p.value, title: str(p.name) ? titleCase(String(p.name)) : undefined,
        placeholder: str(p.placeholder), rules: isRules(p.rules) ? p.rules : undefined, componentType: "input",
      });
    case "Select":
      return f({
        id, kind: "dropdown", name: str(p.name) ?? id, value: p.value, title: str(p.name) ? titleCase(String(p.name)) : undefined,
        options: els(p.items).filter((i) => i.typeName === "SelectItem").map((i) => ({ value: text(i.props.value), title: text(i.props.label) })),
        componentType: "select",
      });
    case "Text":
      return f({ id, kind: "description", name: id, text: text(p.text), title: p.variant === "heading" ? text(p.text) : undefined, componentType: "text" });
    case "Metric":
      return f({ id, kind: "description", name: id, title: text(p.label), text: text(p.value), componentType: "metric" });
    case "Tag":
      return f({ id, kind: "description", name: id, text: text(p.text), componentType: "tag" });
    default:
      return null;
  }
}

const isRules = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v) && !isEl(v);
const titleCase = (s: string) => s.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

/** Fields of a form, walking through Cards and Stacks (each Card title becomes a description). */
function formFields(nodes: ElementNode[], owner: string, ctx: LowerCtx, formName: string | undefined, fields: FieldSpec[] = []): FieldSpec[] {
  for (const [i, n] of nodes.entries()) {
    if (n.typeName === "Card") {
      fields.push({ id: idOf(n, `${owner}.card${i}`), kind: "description", name: `${owner}.card${i}`, title: text(n.props.title), text: " ", componentType: "card" });
      formFields(flatten(els(n.props.children)), idOf(n, `${owner}.card${i}`), ctx, formName, fields);
      continue;
    }
    if (n.typeName === "Button") continue;
    if (n.typeName === "Form") {
      // A form inside page content: its fields join this screen under their own form name.
      formFields(flatten(els(n.props.children)), idOf(n, `${owner}.form${i}`), ctx, str(n.props.name), fields);
      continue;
    }
    if (n.typeName === "Table") {
      fields.push({ id: idOf(n, `${owner}.t${i}`), kind: "description", name: `${owner}.t${i}`, text: tableMd(n), componentType: "table" });
      continue;
    }
    const spec = field(n, `${owner}.f${i}`, formName);
    if (spec) fields.push(spec);
    else {
      ctx.unsupported.add(n.typeName);
      fields.push({ id: idOf(n, `${owner}.f${i}`), kind: "description", name: `${owner}.f${i}`, text: `${n.typeName} isn't supported in forms.`, componentType: n.typeName });
    }
  }
  return fields;
}

function formScreen(form: ElementNode, ctx: LowerCtx, before: ElementNode[] = [], after: ElementNode[] = []): FormScreen {
  const formName = str(form.props.name);
  const id = idOf(form, "form");
  const inner = flatten(els(form.props.children));
  const innerButtons = [...inner, ...inner.flatMap((n) => descendants(n))].filter((n) => n.typeName === "Button");
  const actions = [
    ...innerButtons.flatMap((b, i) => button(b, `${id}.button${i}`, formName)),
    ...buttonsIn([...before, ...after], id),
  ];
  // The form's first own button submits it (⌘↵), like the primary button of a web form.
  if (actions[0]?.kind === "openui" && actions[0].formName === formName) actions[0] = { ...actions[0], submit: true };
  return {
    kind: "form",
    id,
    source: form.typeName,
    formName,
    fields: [
      ...formFields(before, `${id}.before`, ctx, undefined),
      ...formFields(inner, id, ctx, formName),
      ...formFields(after, `${id}.after`, ctx, undefined),
    ],
    actions,
  };
}

/** Buttons anywhere under `nodes`, each with the name of the nearest form around it. */
function buttonsWithForms(nodes: ElementNode[], owner: string, formName?: string): ActionSpec[] {
  const out: ActionSpec[] = [];
  const visit = (n: ElementNode, form: string | undefined) => {
    if (n.typeName === "Button") out.push(...button(n, `${owner}.button${out.length}`, form));
    const next = n.typeName === "Form" ? str(n.props.name) : form;
    for (const k of els(n.props.children)) visit(k, next);
  };
  for (const n of nodes) visit(n, formName);
  return out;
}

const PAGE_FIELDS = new Set(["Input", "Select"]);

/** Inputs or Selects outside any Form: page-level state (spec 5.3). */
function hasPageFields(top: ElementNode[]): boolean {
  return top.some((n) => PAGE_FIELDS.has(n.typeName) || descendants(n, false).some((d) => PAGE_FIELDS.has(d.typeName)));
}

/** A whole page with page-level fields: one Raycast Form, page fields with no form name. */
function pageFormScreen(root: ElementNode, top: ElementNode[], ctx: LowerCtx): FormScreen {
  const id = idOf(root, "form");
  const actions = buttonsWithForms(top, id);
  if (actions[0]?.kind === "openui") actions[0] = { ...actions[0], submit: true };
  return { kind: "form", id, source: root.typeName, fields: formFields(top, id, ctx, undefined), actions };
}

// ─── Lists ───

function cardItem(card: ElementNode, fallbackId: string, ctx: LowerCtx, shared: ActionSpec[]): ListItem {
  const id = idOf(card, fallbackId);
  const kids = flatten(els(card.props.children));
  const all = [...kids, ...kids.flatMap((k) => descendants(k, false))];
  const firstText = kids.find((k) => k.typeName === "Text" && k.props.variant !== "heading");
  const forms = all.filter((n) => n.typeName === "Form");
  const accessories = [
    ...all.filter((n) => n.typeName === "Tag").map((t) => ({ tag: { value: text(t.props.text), color: str(t.props.color) } })),
    ...all.filter((n) => n.typeName === "Metric").slice(0, 2).map((m) => ({ text: text(m.props.value), tooltip: text(m.props.label) })),
  ];
  const body = markdownOf(kids, ctx, 2);
  const push: ActionSpec[] =
    ctx.depth < MAX_DEPTH
      ? forms.map((f, i) => ({ kind: "push", id: `${id}.form${i}`, title: `Open ${titleCase(text(f.props.name) || "Form")}`, icon: "Pencil", screen: { ...formScreen(f, { ...ctx, depth: ctx.depth + 1 }), title: text(card.props.title) } }))
      : [];
  return {
    id,
    title: text(card.props.title) || " ",
    subtitle: firstText ? text(firstText.props.text) : undefined,
    accessories,
    detail: body ? { markdown: joinBlocks([mdHeading(text(card.props.title), 2), body]), metadata: metadataOf(all), charts: [] } : undefined,
    actions: [...push, ...buttonsIn(all.filter((n) => !forms.some((f) => descendants(f).includes(n))), id), ...shared],
  };
}

function cardsList(root: ElementNode, top: ElementNode[], ctx: LowerCtx): ListScreen {
  const id = idOf(root, "list");
  const shared = buttonsIn(top, id);
  const sections: ListSection[] = [];
  let current: ListSection = { id: `${id}.section0`, items: [] };
  sections.push(current);
  for (const [i, n] of top.entries()) {
    if (n.typeName === "Text" && n.props.variant === "heading") {
      current = { id: idOf(n, `${id}.section${i}`), title: text(n.props.text), items: [] };
      sections.push(current);
    } else if (n.typeName === "Text") {
      current.subtitle = text(n.props.text);
    } else if (n.typeName === "Card") {
      current.items.push(cardItem(n, `${id}.card${i}`, ctx, shared));
    } else if (n.typeName === "Form") {
      const fid = idOf(n, `${id}.form${i}`);
      current.items.push({
        id: fid, title: titleCase(text(n.props.name) || "Form"), icon: "Pencil", accessories: [],
        actions: [{ kind: "push", id: `${fid}.open`, title: "Open Form", icon: "Pencil", screen: formScreen(n, { ...ctx, depth: ctx.depth + 1 }) }, ...shared],
      });
    } else if (n.typeName === "Metric") {
      current.items.push({ id: idOf(n, `${id}.metric${i}`), title: text(n.props.label), accessories: [{ text: text(n.props.value) }], actions: shared });
    } else if (n.typeName === "Tag") {
      current.items.push({ id: idOf(n, `${id}.tag${i}`), title: text(n.props.text), accessories: [{ tag: { value: text(n.props.text), color: str(n.props.color) } }], actions: shared });
    } else if (n.typeName === "Table") {
      current.items.push({ id: idOf(n, `${id}.table${i}`), title: "Table", accessories: [], detail: { markdown: tableMd(n), metadata: [], charts: [] }, actions: shared });
    } else if (n.typeName !== "Button") {
      ctx.unsupported.add(n.typeName);
    }
  }
  const visible = sections.filter((s) => s.items.length || s.title);
  return {
    kind: "list", id, source: root.typeName, sections: visible,
    showDetail: visible.some((s) => s.items.some((it) => it.detail)), actions: shared,
  };
}

function tableList(root: ElementNode, table: ElementNode, top: ElementNode[], ctx: LowerCtx): ListScreen {
  const id = idOf(root, "list");
  const tid = idOf(table, `${id}.table`);
  const shared = buttonsIn(top, id);
  const cols = els(table.props.columns).filter((c) => c.typeName === "Col");
  const data = cols.map((c) => (Array.isArray(c.props.data) ? c.props.data : []));
  const n = Math.max(0, ...data.map((d) => d.length));
  const heading = top.find((t) => t.typeName === "Text" && t.props.variant === "heading");
  const intro = top.find((t) => t.typeName === "Text" && t.props.variant !== "heading");
  const items: ListItem[] = Array.from({ length: n }, (_, r) => ({
    id: `${tid}.row${r}`,
    title: text(data[0]?.[r]) || " ",
    accessories: cols.slice(1).map((c, k) => ({ text: text(data[k + 1]?.[r]), tooltip: text(c.props.label) })),
    actions: shared,
  }));
  // Metrics and tags beside the table stay visible as a summary section above it.
  const summary: ListItem[] = top
    .filter((t) => t.typeName === "Metric" || t.typeName === "Tag")
    .map((t, i) =>
      t.typeName === "Metric"
        ? { id: idOf(t, `${id}.metric${i}`), title: text(t.props.label), accessories: [{ text: text(t.props.value) }], actions: shared }
        : { id: idOf(t, `${id}.tag${i}`), title: text(t.props.text), accessories: [{ tag: { value: text(t.props.text), color: str(t.props.color) } }], actions: shared },
    );
  for (const t of top) {
    if (!["Table", "Text", "Metric", "Tag", "Button"].includes(t.typeName)) ctx.unsupported.add(t.typeName);
  }
  // The column names are always on screen: in the title, or next to the heading when there is one
  // (a tooltip alone only shows them on hover).
  const columns = cols.map((c) => text(c.props.label)).join(" · ");
  const tableSection: ListSection = {
    id: tid,
    title: heading ? text(heading.props.text) : columns,
    subtitle: [intro ? text(intro.props.text) : "", heading ? columns : ""].filter(Boolean).join(" — ") || undefined,
    items,
  };
  return {
    kind: "list", id, source: root.typeName, showDetail: false, actions: shared,
    sections: summary.length ? [{ id: `${id}.summary`, title: "Summary", items: summary }, tableSection] : [tableSection],
  };
}

// ─── Detail ───

function detailScreen(root: ElementNode, top: ElementNode[], ctx: LowerCtx): DetailScreen {
  const id = idOf(root, "detail");
  const all = [...top, ...top.flatMap((t) => descendants(t, false))];
  const forms = all.filter((n) => n.typeName === "Form");
  const metricsAndTags = top.filter((n) => n.typeName === "Metric" || n.typeName === "Tag");
  const content = top.filter((n) => !metricsAndTags.includes(n));
  const push: ActionSpec[] =
    ctx.depth < MAX_DEPTH
      ? forms.map((f, i) => ({ kind: "push", id: `${id}.form${i}`, title: `Open ${titleCase(text(f.props.name) || "Form")}`, icon: "Pencil", screen: formScreen(f, { ...ctx, depth: ctx.depth + 1 }) }))
      : [];
  const outsideForms = all.filter((n) => !forms.some((f) => descendants(f).includes(n)));
  return {
    kind: "detail",
    id,
    source: root.typeName,
    markdown: markdownOf(content.length ? content : top, ctx),
    metadata: metadataOf(metricsAndTags.length ? metricsAndTags : []),
    charts: [],
    actions: [...push, ...buttonsIn(outsideForms, id)],
  };
}

// ─── Entry ───

export function lowerStandard(root: ElementNode, ctx: LowerCtx): { screen: Screen; rule: string } {
  const top = topLevel(root);
  const forms = top.filter((n) => n.typeName === "Form");
  const cards = top.filter((n) => n.typeName === "Card");
  const tables = top.filter((n) => n.typeName === "Table");

  if (hasPageFields(top)) return { rule: "S0 page form", screen: pageFormScreen(root, top, ctx) };
  if (forms.length === 1 && cards.length < 2) {
    const at = top.indexOf(forms[0]);
    return { rule: "S1 form", screen: formScreen(forms[0], ctx, top.slice(0, at), top.slice(at + 1)) };
  }
  if (cards.length + forms.length >= 2) return { rule: "S2 list", screen: cardsList(root, top, ctx) };
  if (tables.length === 1 && cards.length === 0) {
    const cols = els(tables[0].props.columns).length;
    if (cols > 0 && cols <= MAX_TABLE_COLUMNS) return { rule: "S3 table", screen: tableList(root, tables[0], top, ctx) };
  }
  // A lone Card is a Detail of its contents.
  if (top.length === 1 && cards.length === 1) {
    const card = cards[0];
    const kids = flatten(els(card.props.children));
    const inner = detailScreen(card, kids, ctx);
    inner.markdown = joinBlocks([mdHeading(text(card.props.title), 1), inner.markdown]);
    return { rule: "S4 detail", screen: inner };
  }
  return { rule: "S4 detail", screen: detailScreen(root, top, ctx) };
}
