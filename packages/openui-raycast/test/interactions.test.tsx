/**
 * OpenUI Lang 1.0 conformance, Level 2: the 12 interaction cases, driven through the Raycast UI this
 * package renders (not the headless runtime). Each step types into the rendered Raycast form field
 * or runs the rendered Raycast action whose id is the statement id. Events, state and tool calls
 * are compared exactly as lang-core's interaction runner compares them.
 */
import fs from "node:fs";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import type { ActionEvent } from "@openuidev/lang-core";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { standardLibrary } from "../src/library/standard";
import { ScreenView } from "../src/render/screens";
import { useOpenUI, type UseOpenUIOptions, type UseOpenUIResult } from "../src/runtime/useOpenUI";
import { MockRaycast, mock } from "./raycast-mock";

type Dict = Record<string, unknown>;
const FIXTURES = path.join(__dirname, "fixtures/1.0");
const read = (...p: string[]) => fs.readFileSync(path.join(FIXTURES, ...p), "utf8");
const dirs = (...p: string[]) =>
  fs.readdirSync(path.join(FIXTURES, ...p), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();

const json = (v: unknown) => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
const same = (a: unknown, b: unknown) => isDeepStrictEqual(json(a), json(b));
const str = JSON.stringify;

beforeAll(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
});
afterEach(() => {
  cleanup();
  mock.reset();
});

/** The same pipeline as <OpenUIView>, exposing the session to the test. */
function Harness(props: UseOpenUIOptions & { onResult: (r: UseOpenUIResult) => void }) {
  const r = useOpenUI(props);
  props.onResult(r);
  return <ScreenView screen={r.lowered.screen} session={r.session} snapshot={r} />;
}

async function settle() {
  for (let k = 0; k < 5; k++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
  }
}

export async function runInteractions(program: string, { interactions: steps, expected }: { interactions: Dict[]; expected: Dict }) {
  const events: Dict[] = [];
  const toolCalls: Dict[] = [];
  const tools: Record<string, (args: Dict) => Promise<unknown>> = {};
  const setTool = (name: string, result: unknown) => {
    tools[name] = async (args) => (toolCalls.push({ tool: name, args: json(args) }), json(result));
  };
  let i = 0;
  for (; i < steps.length && "tool" in steps[i]; i++) setTool(steps[i].tool as string, steps[i].result);

  let latest: UseOpenUIResult | null = null;
  const { container } = render(
    <MockRaycast>
      <Harness
        response={program}
        isStreaming={false}
        library={standardLibrary}
        tools={tools}
        onAction={(e: ActionEvent) => events.push(e as unknown as Dict)}
        onResult={(r) => (latest = r)}
      />
    </MockRaycast>,
  );
  await settle();
  const diffs: string[] = [];
  for (; i < steps.length; i++) {
    const s = steps[i];
    if ("tool" in s) {
      setTool(s.tool as string, s.result);
      continue;
    }
    if ("type" in s) {
      const [id, text] = s.type as [string, string];
      const input = container.querySelector(`[data-field-id="${id}"] input, [data-field-id="${id}"] textarea`);
      if (!input) {
        diffs.push(`step ${i}: no Raycast field rendered for ${id}`);
        break;
      }
      fireEvent.change(input, { target: { value: text } });
    } else {
      const id = s.click as string;
      const button = container.querySelector(`[data-action-id="${id}"]`);
      if (!button) {
        diffs.push(`step ${i}: no Raycast action rendered for ${id}`);
        break;
      }
      fireEvent.click(button);
    }
    await settle();
  }

  const want = (expected.events as Dict[]) ?? [];
  const eventsOk = want.length === events.length && want.every((w, k) => Object.entries(w).every(([key, v]) => same(v, events[k][key])));
  if (!eventsOk) diffs.push(`events: expected ${str(want)}, got ${str(json(events))}`);
  for (const [key, v] of Object.entries((expected.state as Dict) ?? {})) {
    const got = latest!.view.store.get(key);
    if (!same(v, got)) diffs.push(`state ${key}: expected ${str(v)}, got ${str(got)}`);
  }
  const calls = toolCalls.filter((c, k) => k === 0 || !same(c, toolCalls[k - 1]));
  if (expected.toolCalls && !same(expected.toolCalls, calls)) diffs.push(`toolCalls: expected ${str(expected.toolCalls)}, got ${str(calls)}`);
  return { diffs, container };
}

const cases = dirs().flatMap((area) =>
  dirs(area).filter((name) => fs.existsSync(path.join(FIXTURES, area, name, "interactions.json"))).map((name) => [area, name] as const),
);

describe("OpenUI 1.0 conformance (interactions), through the Raycast renderer", () => {
  it("finds all 12 interaction cases", () => expect(cases.length).toBe(12));
  for (const [area, name] of cases) {
    const id = `${area}/${name}#interactions`;
    it(id, async () => {
      const { diffs } = await runInteractions(read(area, name, "input.oui"), JSON.parse(read(area, name, "interactions.json")));
      if (diffs.length) expect.fail(`${id}\n  ${diffs.join("\n  ")}`);
    });
  }

  it("runs Raycast's own clipboard for @CopyToClipboard", async () => {
    await runInteractions(read("actions", "009-custom-action", "input.oui"), JSON.parse(read("actions", "009-custom-action", "interactions.json")));
    expect(mock.calls.filter((c) => c.fn === "Clipboard.copy").map((c) => c.args[0])).toEqual(["hello", "a b"]);
  });
});
