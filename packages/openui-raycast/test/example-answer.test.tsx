/** UI Answers' Answer screen: follow-ups and edits ask the model, never the replayed sample. */
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { Answer } from "../../../examples/ui-answers/src/answer";
import { sourceFromPrefs } from "../../../examples/ui-answers/src/lib/config";
import { replay } from "../src/stream/sources";
import { MockRaycast, mock } from "./raycast-mock";

beforeAll(() => void ((globalThis as any).IS_REACT_ACT_ENVIRONMENT = true));
afterEach(() => (cleanup(), mock.reset()));
const settle = async (ms = 120) => {
  await act(async () => void (await new Promise((r) => setTimeout(r, ms))));
  for (let k = 0; k < 3; k++) await act(async () => void (await new Promise((r) => setTimeout(r, 0))));
};

const PROGRAM = `root = Detail([Markdown("Three laptops")], null, [more])\nmore = Button("Tell Me More", @ToAssistant("Tell me more"))`;
const sample = { source: replay(PROGRAM, { chunkSize: 50, intervalMs: 0 }), label: "Sample", model: "none" };
const top = () => mock.stack.at(-1)!;

describe("UI Answers", () => {
  it("a follow-up from a replayed sample asks the model, not the sample again", async () => {
    const { container } = render(
      <MockRaycast>
        <Answer messages={[{ role: "user", content: "laptops" }]} source={sample} />
      </MockRaycast>,
    );
    await settle();
    fireEvent.click(container.querySelector('[data-action-id="more"]')!);
    const next = top().props as { source?: unknown; messages: { role: string; content: string }[] };
    expect(next.source).toBeUndefined();
    expect(next.messages.map((m) => m.role)).toEqual(["user", "assistant", "user"]);
    expect(next.messages[1].content).toBe(PROGRAM);
    expect(next.messages[2].content).toContain("Tell me more");
  });

  it("Edit Answer sends the change in edit mode, based on the current program", async () => {
    const { container } = render(
      <MockRaycast>
        <Answer messages={[{ role: "user", content: "laptops" }]} source={sample} />
      </MockRaycast>,
    );
    await settle();
    fireEvent.click(container.querySelector('[data-title="Edit Answer"]')!);
    await settle(0);
    fireEvent.change(container.querySelector('[data-field-id="change"] textarea')!, { target: { value: "add prices" } });
    fireEvent.click(container.querySelector('[data-title="Apply Edit"]')!);
    const next = top().props as { edit?: { base: string }; source?: unknown; messages: { content: string }[] };
    expect(next.edit).toEqual({ base: PROGRAM });
    expect(next.source).toBeUndefined();
    expect(next.messages.at(-1)!.content).toContain("add prices");
    expect(next.messages.at(-1)!.content).toContain("only the statements that change");
  });

  it("Edit Answer refuses an empty change", async () => {
    const { container } = render(
      <MockRaycast>
        <Answer messages={[{ role: "user", content: "laptops" }]} source={sample} />
      </MockRaycast>,
    );
    await settle();
    fireEvent.click(container.querySelector('[data-title="Edit Answer"]')!);
    await settle(0);
    fireEvent.click(container.querySelector('[data-title="Apply Edit"]')!);
    await settle(0);
    expect(container.querySelector('[data-field-id="change"]')!.getAttribute("data-error")).toBe("Say what should change");
  });

  it("the OpenUI Gateway is the default model, and asks for its key in plain words", async () => {
    const src = sourceFromPrefs({});
    expect(src.label).toBe("OpenUI Gateway");
    expect(src.model).toBe("google/gemini-4-hydrogen-free");
    expect(sourceFromPrefs({ source: "raycast" }).label).toBe("Raycast AI");
    const run = async () => {
      for await (const _ of src.source({ system: "", messages: [], signal: new AbortController().signal })) void _;
    };
    await expect(run()).rejects.toThrow("OpenUI Gateway needs an API key. Add it in the extension preferences.");
  });
});
