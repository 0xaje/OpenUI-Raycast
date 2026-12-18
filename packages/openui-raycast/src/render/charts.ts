/**
 * Charts for Detail markdown: an SVG file in the extension's support folder, shown through a
 * file:// URL (verified in Raycast for Windows: raw paths do not render, file:// URLs do).
 */
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { unicodeBars } from "../lower/markdown";
import type { ChartSpec } from "../lower/types";

export interface ChartTheme {
  text: string;
  muted: string;
  grid: string;
  bar: string;
  barAlt: string;
}

/** Ember brand on Raycast's own light and dark backgrounds (docs/BRAND.md). */
export const CHART_THEMES: Record<"light" | "dark", ChartTheme> = {
  light: { text: "#16120F", muted: "#6B635C", grid: "#E7E1DA", bar: "#FF5A1F", barAlt: "#FF8A3D" },
  dark: { text: "#FBF7F2", muted: "#A39B94", grid: "#3A332E", bar: "#FF6A33", barAlt: "#FFC24B" },
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function fmt(v: number): string {
  const a = Math.abs(v);
  if (a >= 1e9) return `${+(v / 1e9).toFixed(1)}B`;
  if (a >= 1e6) return `${+(v / 1e6).toFixed(1)}M`;
  if (a >= 1e4) return `${+(v / 1e3).toFixed(1)}k`;
  return Number.isInteger(v) ? String(v) : String(+v.toFixed(2));
}

/** A clean SVG for a bar or line chart. Pure: same input, same bytes. */
export function chartSvg(chart: ChartSpec, theme: ChartTheme, width = 720, height = 320): string {
  const n = Math.min(chart.labels.length, chart.values.length);
  const labels = chart.labels.slice(0, n);
  const values = chart.values.slice(0, n).map((v) => (Number.isFinite(v) ? v : 0));
  const pad = { top: 24, right: 24, bottom: 48, left: 56 };
  const w = width - pad.left - pad.right;
  const h = height - pad.top - pad.bottom;
  const max = Math.max(0, ...values);
  const min = Math.min(0, ...values);
  const span = max - min || 1;
  const y = (v: number) => pad.top + h - ((v - min) / span) * h;
  const ticks = 4;
  const out: string[] = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Inter, Segoe UI, system-ui, sans-serif">`);
  for (let i = 0; i <= ticks; i++) {
    const v = min + (span * i) / ticks;
    const yy = y(v).toFixed(1);
    out.push(`<line x1="${pad.left}" x2="${width - pad.right}" y1="${yy}" y2="${yy}" stroke="${theme.grid}" stroke-width="1"/>`);
    out.push(`<text x="${pad.left - 8}" y="${yy}" fill="${theme.muted}" font-size="12" text-anchor="end" dominant-baseline="middle">${esc(fmt(v))}</text>`);
  }
  const step = n ? w / n : w;
  const showEvery = Math.max(1, Math.ceil(n / 12));
  labels.forEach((l, i) => {
    if (i % showEvery) return;
    const x = pad.left + step * i + step / 2;
    const t = l.length > 12 ? `${l.slice(0, 11)}…` : l;
    out.push(`<text x="${x.toFixed(1)}" y="${height - pad.bottom + 20}" fill="${theme.muted}" font-size="12" text-anchor="middle">${esc(t)}</text>`);
  });
  if (chart.type === "bar") {
    const bw = Math.max(2, step * 0.62);
    values.forEach((v, i) => {
      const x = pad.left + step * i + (step - bw) / 2;
      const top = Math.min(y(v), y(0));
      const bh = Math.max(1, Math.abs(y(v) - y(0)));
      out.push(`<rect x="${x.toFixed(1)}" y="${top.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="4" fill="${v < 0 ? theme.barAlt : theme.bar}"/>`);
    });
  } else {
    const pts = values.map((v, i) => `${(pad.left + step * i + step / 2).toFixed(1)},${y(v).toFixed(1)}`);
    if (pts.length) {
      out.push(`<polyline points="${pts.join(" ")}" fill="none" stroke="${theme.bar}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`);
      for (const p of pts) {
        const [cx, cy] = p.split(",");
        out.push(`<circle cx="${cx}" cy="${cy}" r="4" fill="${theme.bar}"/>`);
      }
    }
  }
  if (chart.unit) out.push(`<text x="${pad.left}" y="14" fill="${theme.muted}" font-size="12">${esc(chart.unit)}</text>`);
  out.push("</svg>");
  return out.join("");
}

/** Write the chart (once per content) and return its file:// URL. */
export function chartFile(chart: ChartSpec, folder: string, appearance: "light" | "dark"): string {
  const svg = chartSvg(chart, CHART_THEMES[appearance]);
  const name = `${createHash("sha1").update(svg).digest("hex").slice(0, 16)}.svg`;
  const dir = join(folder, "openui-charts");
  const file = join(dir, name);
  if (!existsSync(file)) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, svg);
  }
  return pathToFileURL(file).href;
}

/**
 * Raycast for Windows draws a colour tile as a square, even in a wide or tall Grid. A colour drawn
 * as an image of the Grid's shape fills the whole cell. Returns null for anything but a #hex colour.
 */
export function colorTileFile(hex: string, aspectRatio: string | undefined, folder: string): string | null {
  if (!/^#[0-9a-f]{3,8}$/i.test(hex)) return null;
  const [w, h] = (aspectRatio ?? "1").split("/").map(Number);
  const width = 120 * (w || 1);
  const height = 120 * (h || 1);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="${width}" height="${height}" fill="${hex}"/></svg>`;
  const name = `tile-${createHash("sha1").update(svg).digest("hex").slice(0, 16)}.svg`;
  const dir = join(folder, "openui-charts");
  const file = join(dir, name);
  if (!existsSync(file)) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, svg);
  }
  return pathToFileURL(file).href;
}

/** Replace `openui-chart:<id>` placeholders in markdown with drawn chart URLs. */
export function withCharts(markdown: string, charts: ChartSpec[], folder: string, appearance: "light" | "dark"): string {
  let md = markdown;
  for (const c of charts) {
    const image = new RegExp(`!\\[[^\\]]*\\]\\(openui-chart:${c.id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\)`, "g");
    let url: string | null = null;
    try {
      url = chartFile(c, folder, appearance);
    } catch {
      url = null;
    }
    // Never crash a screen for a chart: if it can't be drawn, show Unicode bars instead.
    md = md.replace(image, (m) => (url ? m.replace(`(openui-chart:${c.id})`, `(${url})`) : unicodeBars(c)));
  }
  return md.replace(/!\[[^\]]*\]\(openui-chart:[^)]*\)/g, "");
}
