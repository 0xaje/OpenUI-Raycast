/**
 * Every official program renders as Raycast UI: no crash, no React error, and streaming it in small
 * chunks ends on exactly the screen a one-shot render gives (spec section 4: streaming equals parsing).
 * The lowered Screen of each case is snapshotted so every mapping change shows up in review.
 */
import fs from "node:fs";
import path from "node:path";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { OpenUIView } from "../src/components/OpenUIView";
import { standardLibrary } from "../src/library/standard";
import type { Lowered } from "../src/lower/types";
import { ScreenView } from "../src/render/screens";
import { useOpenUI } from "../src/runtime/useOpenUI";
import { MockRaycast, mock } from "./raycast-mock";

const FIXTURES = path.join(__dirname, "fixtures/1.0");
const dirs = (...p: string[]) =>
  fs.readdirSync(path.join(FIXTURES, ...p), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
const cases = dirs().flatMap((a) => dirs(a).map((n) => `${a}/${n}`)).filter((id) => !fs.existsSync(path.join(FIXTURES, id, "validation.json")));

/** The program text of a case: chunks joined, or input (with patch merged by lang-core's rules elsewhere). */
function programOf(id: string): { text: string; chunks: string[] } {
  const dir = path.join(FIXTURES, id);
  if (fs.existsSync(path.join(dir, "chunks.json"))) {
    const chunks = JSON.parse(fs.readFileSync(path.join(dir, "chunks.json"), "utf8")) as string[];
    return { text: chunks.join(""), chunks };
  }
  const text = fs.readFileSync(path.join(dir, "input.oui"), "utf8");
  const chunks: string[] = [];
  for (let i = 0; i < text.length; i += 7) chunks.push(text.slice(i, i + 7));
  return { text, chunks };
}

const errors = vi.spyOn(console, "error");
beforeAll(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
});
afterEach(() => {
  cleanup();
  mock.reset();
  errors.mockClear();
});

async function settle() {
  for (let k = 0; k < 3; k++) await act(async () => void (await new Promise((r) => setTimeout(r, 0))));
}

const view = (text: string, streaming: boolean) => (
  <MockRaycast>
    <OpenUIView response={text} isStreaming={streaming} library={standardLibrary} onError={() => {}} />
  </MockRaycast>
);

describe("every official program renders as Raycast UI", () => {
  it("covers the 58 program cases", () => expect(cases.length).toBe(58));

  for (const id of cases) {
    it(`${id}: renders, and streaming ends on the one-shot screen`, async () => {
      const { text, chunks } = programOf(id);

      const once = render(view(text, false));
      await settle();
      const oneShot = canonical(once.container);
      once.unmount();

      let acc = "";
      const streamed = render(view("", true));
      for (const c of chunks) {
        acc += c;
        streamed.rerender(view(acc, true));
      }
      streamed.rerender(view(acc, false));
      await settle();
      expect(canonical(streamed.container)).toBe(oneShot);
      expect(errors.mock.calls.filter((c) => !String(c[0]).startsWith("[openui]"))).toEqual([]);
      expect(oneShot).toMatch(/data-rc="(List|Grid|Detail|Form)"/);
      // Never show raw expressions: everything on screen is evaluated.
      // Parser AST nodes carry a capitalised kind ("k":"BinOp"); plain data with a "k" key is fine.
      expect(oneShot).not.toMatch(/"k":"[A-Z][A-Za-z]+"|\[object Object\]/);
    });
  }
});

describe("lowering snapshots (evaluated by the runtime, as rendered)", () => {
  for (const id of cases) {
    it(id, async () => {
      let lowered: Lowered | null = null;
      const Capture = () => {
        const r = useOpenUI({ response: programOf(id).text, isStreaming: false, library: standardLibrary, onError: () => {} });
        lowered = r.lowered;
        return <ScreenView screen={r.lowered.screen} session={r.session} snapshot={r} />;
      };
      render(
        <MockRaycast>
          <Capture />
        </MockRaycast>,
      );
      await settle();
      const l = lowered as unknown as Lowered;
      expect({ rule: l.rule, unsupported: l.unsupported, screen: strip(l.screen) }).toMatchSnapshot();
    });
  }
});

/** The DOM as text with attributes sorted (the DOM keeps insertion order; Raycast props have none). */
function canonical(node: Node): string {
  if (node.nodeType === 3) return node.textContent ?? "";
  if (!(node instanceof Element)) return "";
  const attrs = [...node.attributes].map((a) => `${a.name}="${a.value}"`).sort().join(" ");
  const value = node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement ? ` value="${node.value}"` : "";
  return `<${node.tagName.toLowerCase()} ${attrs}${value}>${[...node.childNodes].map(canonical).join("")}</>`;
}

/** Drop evaluated action plans and bindings from snapshots (they hold ASTs); keep their presence. */
function strip(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(strip);
  if (v && typeof v === "object") {
    return Object.fromEntries(
      Object.entries(v).map(([k, x]) => [k, k === "plan" || k === "value" ? (x == null ? x : typeof x === "object" ? "[plan]" : x) : strip(x)]),
    );
  }
  return v;
}
