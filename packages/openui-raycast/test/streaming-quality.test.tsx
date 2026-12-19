/**
 * Streaming quality, measured: every official program and every Browse Examples sample is streamed one
 * character at a time, and the screen is read after every character. For each program this records:
 *
 *   - first content: how much of the text had arrived when the first row, field or text appeared
 *   - rows removed:  a row or field that was on screen and then vanished before the stream ended
 *   - reorders:      two rows or fields that swapped places while streaming
 *   - screen changes: the screen type (List, Grid, Detail, Form) switching after the first one appeared
 *
 * The test fails on any removal or reorder. With STREAMING_REPORT=<file> set, the numbers are also written as
 * JSON (scripts/streaming-report.mjs prints them as the README table).
 */
import fs from "node:fs";
import path from "node:path";
import { act, cleanup, render } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { SAMPLES } from "../../../examples/ui-answers/src/lib/samples";
import { OpenUIView } from "../src/components/OpenUIView";
import { raycastLibrary } from "../src/library/raycast";
import { settledPrefix } from "../src/runtime/settled";
import { standardLibrary } from "../src/library/standard";
import { MockRaycast, mock } from "./raycast-mock";

const FIXTURES = path.join(__dirname, "fixtures/1.0");
const dirs = (...p: string[]) =>
  fs.readdirSync(path.join(FIXTURES, ...p), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
const fixtureIds = dirs()
  .flatMap((a) => dirs(a).map((n) => `${a}/${n}`))
  .filter((id) => !fs.existsSync(path.join(FIXTURES, id, "validation.json")));

function fixtureText(id: string): string {
  const dir = path.join(FIXTURES, id);
  if (fs.existsSync(path.join(dir, "chunks.json"))) return (JSON.parse(fs.readFileSync(path.join(dir, "chunks.json"), "utf8")) as string[]).join("");
  return fs.readFileSync(path.join(dir, "input.oui"), "utf8");
}

interface Result {
  id: string;
  group: "official" | "sample";
  chars: number;
  firstContentAt: number | null;
  removed: string[];
  reorders: number;
  screenChanges: number;
  screens: string[];
}
const results: Result[] = [];

beforeAll(() => void ((globalThis as any).IS_REACT_ACT_ENVIRONMENT = true));
afterEach(() => (cleanup(), mock.reset()));
afterAll(() => {
  const out = process.env.STREAMING_REPORT;
  if (out) fs.writeFileSync(out, JSON.stringify(results, null, 2));
});

/** What is on screen: the screen type, and the ids of rows, tiles and fields in order. */
function read(container: HTMLElement): { screen: string | null; ids: string[]; hasContent: boolean } {
  const screen = container.querySelector('[data-rc="List"],[data-rc="Grid"],[data-rc="Detail"],[data-rc="Form"]')?.getAttribute("data-rc") ?? null;
  const ids = [...container.querySelectorAll("[data-id],[data-field-id]")].map((e) => e.getAttribute("data-id") ?? e.getAttribute("data-field-id")!);
  const text = [...container.querySelectorAll('[data-rc="markdown"]')].some((e) => (e.textContent ?? "").trim().length > 0);
  const other = container.querySelector('[data-rc^="Metadata."],[data-rc="Action"]') !== null;
  return { screen, ids, hasContent: ids.length > 0 || text || other };
}

const tools = { search_x_posts: async () => ({ items: [] }) };
const view = (text: string, streaming: boolean, library: typeof raycastLibrary | typeof standardLibrary) => (
  <MockRaycast>
    <OpenUIView response={text} isStreaming={streaming} library={library} tools={tools} onError={() => {}} />
  </MockRaycast>
);

async function measure(id: string, group: Result["group"], text: string, library: typeof raycastLibrary | typeof standardLibrary): Promise<Result> {
  const r = render(view("", true, library));
  const seenOrder: string[] = []; // every id in the order it first appeared
  const shown = new Set<string>();
  const removed = new Set<string>();
  let reorders = 0;
  let firstContentAt: number | null = null;
  const screens: string[] = [];
  for (let i = 1; i <= text.length; i++) {
    r.rerender(view(text.slice(0, i), true, library));
    const now = read(r.container);
    // Only screens with something on them count: the empty loading screen before the first row is not a change.
    if (now.screen && now.hasContent && screens[screens.length - 1] !== now.screen) screens.push(now.screen);
    if (firstContentAt === null && now.hasContent) firstContentAt = i / text.length;
    const present = new Set(now.ids);
    for (const s of shown) if (!present.has(s)) removed.add(s);
    // Rows that were already shown must keep their relative order.
    const known = now.ids.filter((x) => shown.has(x));
    const expected = seenOrder.filter((x) => present.has(x));
    if (known.join("\u0000") !== expected.join("\u0000")) reorders++;
    for (const x of now.ids) if (!shown.has(x)) (shown.add(x), seenOrder.push(x));
  }
  r.rerender(view(text, false, library));
  for (let k = 0; k < 3; k++) await act(async () => void (await new Promise((res) => setTimeout(res, 0))));
  r.unmount();
  return { id, group, chars: text.length, firstContentAt, removed: [...removed], reorders, screenChanges: Math.max(0, screens.length - 1), screens };
}

describe("settledPrefix: what is safe to show while streaming", () => {
  it("holds back a cut-off expression, and nothing inside a string or comment", () => {
    expect(settledPrefix("c = Col(\"d\", [m[")).toBe('c = Col("d", [m');
    expect(settledPrefix("x = o.")).toBe("x = o");
    expect(settledPrefix("a = 1 + ")).toBe("a = 1");
    expect(settledPrefix("t = Text(\"Hello, ")).toBe('t = Text("Hello, ');
    expect(settledPrefix("u = Text('it\\'s [")).toBe("u = Text('it\\'s [");
    expect(settledPrefix("root = Stack([t]) // note, ")).toBe("root = Stack([t]) // note, ");
    expect(settledPrefix("# a note.")).toBe("# a note.");
    expect(settledPrefix('v = Text("one\ntwo, ')).toBe('v = Text("one\ntwo, ');
    expect(settledPrefix("root = List([a])")).toBe("root = List([a])");
  });
});

describe("streaming quality, one character at a time", () => {
  for (const id of fixtureIds) {
    it(`official ${id}: no row removed or reordered while streaming`, async () => {
      const res = await measure(id, "official", fixtureText(id), standardLibrary);
      results.push(res);
      expect(res.removed).toEqual([]);
      expect(res.reorders).toBe(0);
    }, 60_000);
  }
  for (const s of SAMPLES) {
    it(`sample ${s.title}: no row removed or reordered while streaming`, async () => {
      const res = await measure(s.title, "sample", s.program, s.standard ? standardLibrary : raycastLibrary);
      results.push(res);
      expect(res.removed).toEqual([]);
      expect(res.reorders).toBe(0);
    }, 60_000);
  }
});
