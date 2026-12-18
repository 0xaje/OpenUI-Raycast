/** Markdown building blocks shared by the Raycast and standard lowerings. */
import type { ChartSpec } from "./types";
import { escapeMd, isHttpUrl, paragraphs, text } from "./util";

export function mdTable(columns: string[], rows: unknown[][]): string {
  if (!columns.length) return "";
  const cell = (v: unknown) => escapeMd(text(v)).replace(/\n/g, " ") || " ";
  const head = `| ${columns.map(cell).join(" | ")} |`;
  const rule = `| ${columns.map(() => "---").join(" | ")} |`;
  const body = rows.map((r) => `| ${columns.map((_, i) => cell(r?.[i])).join(" | ")} |`);
  return [head, rule, ...body].join("\n");
}

export function mdHeading(t: string, level = 2): string {
  const l = Math.min(3, Math.max(1, Math.round(level)));
  return `${"#".repeat(l)} ${escapeMd(t)}`;
}

const TONE: Record<string, string> = { info: "ℹ️", success: "✅", warning: "⚠️", danger: "⛔" };

export function mdCallout(t: string, tone = "info"): string {
  return paragraphs(`> ${TONE[tone] ?? TONE.info} ${t}`).replace(/\n\n(?!>)/g, "\n>\n> ");
}

export function mdStat(label: string, value: unknown, change?: string): string {
  const c = change ? `  ${change.trim().startsWith("-") ? "▼" : "▲"} ${escapeMd(change)}` : "";
  return `**${escapeMd(label)}**  \n# ${escapeMd(text(value))}${c}`;
}

export function mdCode(code: string, language = ""): string {
  const fence = code.includes("```") ? "````" : "```";
  return `${fence}${language}\n${code}\n${fence}`;
}

export function mdImage(url: string, alt = ""): string {
  return isHttpUrl(url) ? `![${escapeMd(alt)}](${url})` : "";
}

/** A chart placeholder; render/ swaps it for a file:// SVG and keeps a Unicode fallback below it. */
export function mdChart(chart: ChartSpec): string {
  return `![${escapeMd(chart.title ?? "Chart")}](openui-chart:${chart.id})`;
}

/** Unicode bars for when an image can't be shown (and for Inspect Answer). */
export function unicodeBars(chart: Pick<ChartSpec, "labels" | "values" | "unit">, width = 24): string {
  const max = Math.max(0, ...chart.values.map((v) => Math.abs(v)));
  const pad = Math.max(...chart.labels.map((l) => l.length), 1);
  const rows = chart.labels.map((l, i) => {
    const v = chart.values[i] ?? 0;
    const n = max ? Math.round((Math.abs(v) / max) * width) : 0;
    return `${l.padEnd(pad)}  ${"█".repeat(n).padEnd(width)}  ${v}${chart.unit ? ` ${chart.unit}` : ""}`;
  });
  return mdCode(rows.join("\n"));
}

export const joinBlocks = (blocks: string[]) => blocks.filter((b) => b.trim() !== "").join("\n\n");
