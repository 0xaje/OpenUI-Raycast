import type { ElementNode } from "@openuidev/lang-core";

export const isEl = (v: unknown): v is ElementNode =>
  !!v && typeof v === "object" && (v as ElementNode).type === "element";

/**
 * Elements in a prop, in order. Unresolved references and nulls are already left out by lang-core.
 * Nested lists are flattened: `List([$sort == "price" ? [a, b] : [c]])` puts a list inside the list,
 * and models write it (seen live from Nebius, 19 Dec 2026).
 */
export const els = (v: unknown): ElementNode[] =>
  Array.isArray(v) ? v.flatMap((x) => (Array.isArray(x) ? els(x) : isEl(x) ? [x] : [])) : isEl(v) ? [v] : [];

/** Stable id: statement id, else the component call id, else a fallback derived from the parent. */
export const idOf = (el: ElementNode, fallback: string): string => el.statementId ?? el.componentId ?? fallback;

export const str = (v: unknown): string | undefined => {
  if (v == null) return undefined;
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  return undefined;
};

/** A value as display text: numbers formatted, objects summarized, never "[object Object]". */
export function text(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "string") return v;
  if (typeof v === "number") return Number.isInteger(v) ? v.toLocaleString("en-US") : String(v);
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (Array.isArray(v)) return v.map(text).join(", ");
  if (isEl(v)) return v.typeName;
  try {
    return JSON.stringify(v);
  } catch {
    return "";
  }
}

export const num = (v: unknown): number | undefined => {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  return undefined;
};

/** Escape text that goes into markdown as plain text (model output is data, not markup). */
export function escapeMd(s: string): string {
  return s.replace(/([\\`*_[\]<>#|])/g, "\\$1");
}

/** Single newlines collapse in Raycast markdown (verified); make them paragraph breaks. */
export function paragraphs(s: string): string {
  return s.replace(/\r\n/g, "\n").replace(/([^\n])\n(?!\n)/g, "$1\n\n");
}

export const isHttpUrl = (u: unknown): u is string => {
  if (typeof u !== "string") return false;
  try {
    const p = new URL(u);
    return p.protocol === "https:" || p.protocol === "http:";
  } catch {
    return false;
  }
};

export const isHexColor = (s: string) => /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(s);
