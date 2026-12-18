// Probe 3: can a locally generated chart image (PNG and SVG in environment.supportPath)
// be shown in Detail markdown on this platform? Unicode bars are shown as the fallback.
// What to check: which of the three charts actually appear.
import { Detail, environment } from "@raycast/api";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { useMemo } from "react";
import { Canvas } from "./png";

const DATA = [
  { label: "Laptop A", value: 42 },
  { label: "Laptop B", value: 67 },
  { label: "Laptop C", value: 31 },
  { label: "Laptop D", value: 55 },
];

function writeCharts() {
  mkdirSync(environment.supportPath, { recursive: true });
  const max = Math.max(...DATA.map((d) => d.value));

  // PNG
  const W = 640, H = 320, pad = 24, gap = 24;
  const c = new Canvas(W, H);
  const bw = (W - pad * 2 - gap * (DATA.length - 1)) / DATA.length;
  DATA.forEach((d, i) => {
    const h = ((H - pad * 2) * d.value) / max;
    c.fillRect(pad + i * (bw + gap), H - pad - h, bw, h, [255, 106, 43, 255]);
  });
  c.fillRect(pad, H - pad, W - pad * 2, 2, [128, 128, 128, 255]);
  const pngPath = join(environment.supportPath, `chart-${Date.now()}.png`);
  writeFileSync(pngPath, c.toPNG());

  // SVG
  const bars = DATA.map((d, i) => {
    const h = ((H - pad * 2) * d.value) / max;
    const x = pad + i * (bw + gap);
    return `<rect x="${x}" y="${H - pad - h}" width="${bw}" height="${h}" rx="6" fill="#FF6A2B"/><text x="${x + bw / 2}" y="${H - pad - h - 6}" font-family="sans-serif" font-size="14" text-anchor="middle" fill="#888">${d.value}</text>`;
  }).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${bars}</svg>`;
  const svgPath = join(environment.supportPath, `chart-${Date.now()}.svg`);
  writeFileSync(svgPath, svg);

  return { pngPath, svgPath };
}

function unicodeBars() {
  const max = Math.max(...DATA.map((d) => d.value));
  const width = Math.max(...DATA.map((d) => d.label.length));
  return DATA.map((d) => `${d.label.padEnd(width)}  ${"█".repeat(Math.round((d.value / max) * 24)).padEnd(24)}  ${d.value}`).join("\n");
}

export default function Command() {
  const { pngPath, svgPath } = useMemo(writeCharts, []);
  const pngUrl = pathToFileURL(pngPath).href;
  const svgUrl = pathToFileURL(svgPath).href;

  const markdown = [
    "## A · PNG via file:// URL",
    `![png chart](${pngUrl})`,
    "## B · PNG via raw path",
    `![png chart raw](${encodeURI(pngPath.replace(/\\/g, "/"))})`,
    "## C · SVG via file:// URL",
    `![svg chart](${svgUrl})`,
    "## D · Unicode fallback",
    "```\n" + unicodeBars() + "\n```",
  ].join("\n\n");

  return (
    <Detail
      markdown={markdown}
      metadata={
        <Detail.Metadata>
          <Detail.Metadata.Label title="supportPath" text={environment.supportPath} />
          <Detail.Metadata.Label title="PNG url" text={pngUrl} />
          <Detail.Metadata.Label title="SVG url" text={svgUrl} />
          <Detail.Metadata.Separator />
          <Detail.Metadata.TagList title="Expected">
            <Detail.Metadata.TagList.Item text="4 charts" color="#FF6A2B" />
          </Detail.Metadata.TagList>
        </Detail.Metadata>
      }
    />
  );
}
