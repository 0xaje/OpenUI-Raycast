/** Model output is untrusted. Nothing it writes may crash Raycast, run a bad URL, or hide a failure. */
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { OpenUIView } from "../src/components/OpenUIView";
import { replay, type StreamSource } from "../src/stream/sources";
import { useOpenUIStream } from "../src/stream/useOpenUIStream";
import { MockRaycast, mock } from "./raycast-mock";

beforeAll(() => void ((globalThis as any).IS_REACT_ACT_ENVIRONMENT = true));
afterEach(() => (cleanup(), mock.reset()));
const settle = async (n = 4) => {
  for (let k = 0; k < n; k++) await act(async () => void (await new Promise((r) => setTimeout(r, 0))));
};
const show = (text: string, extra: Record<string, unknown> = {}) =>
  render(
    <MockRaycast>
      <OpenUIView response={text} isStreaming={false} onError={() => {}} {...extra} />
    </MockRaycast>,
  );

describe("untrusted model output", () => {
  it("garbage text renders an empty screen, not a crash", async () => {
    const { container } = show("}}}{{ root = = List(( [[ @@@ \u0000 \"unterminated");
    await settle();
    expect(container.innerHTML).toMatch(/data-rc="(List|Detail)"/);
  });

  it("an unknown component is dropped and reported, the rest still renders", async () => {
    const errors: unknown[] = [];
    const { container } = show(`root = List([a, b])\na = Item("Kept")\nb = Hologram("nope")`, { onError: (e: unknown[]) => errors.push(...e) });
    await settle();
    expect(container.querySelector('[data-rc="List.Item"]')!.getAttribute("data-title")).toBe("Kept");
    expect(JSON.stringify(errors)).toContain("Hologram");
  });

  it("a tool that throws leaves the screen up with the query's defaults", async () => {
    const program = `root = List([s])\nq = Query("search_x_posts", {query: "x"}, {items: []})\ns = Section("Posts", @Each(q.items, "p", Item(p.text)))`;
    const { container } = show(program, { tools: { search_x_posts: async () => Promise.reject(new Error("network down")) } });
    await settle(6);
    expect(container.querySelector('[data-rc="List"]')).not.toBeNull();
    expect(container.querySelectorAll('[data-rc="List.Item"]')).toHaveLength(0);
  });

  it("@OpenUrl with a non-http URL is never opened", async () => {
    const { container } = show(`root = Detail([Markdown("x")], null, [go])\ngo = Button("Go", @OpenUrl("javascript:alert(1)"))`);
    await settle();
    fireEvent.click(container.querySelector('[data-action-id="go"]')!);
    await settle();
    expect(mock.calls.filter((c) => c.fn === "open")).toEqual([]);
  });

  it("an https @OpenUrl opens in the browser", async () => {
    const { container } = show(`root = Detail([Markdown("x")], null, [go])\ngo = Button("Go", @OpenUrl("https://openui.com"))`);
    await settle();
    fireEvent.click(container.querySelector('[data-action-id="go"]')!);
    await settle();
    expect(mock.calls.filter((c) => c.fn === "open").map((c) => c.args[0])).toEqual(["https://openui.com"]);
  });

  it("deeply nested pushed screens stop at a safe depth", async () => {
    const lines = ["root = List([i0])"];
    for (let k = 0; k < 40; k++) lines.push(`i${k} = Item("Level ${k}", null, null, null, null, List([i${k + 1}]))`);
    lines.push(`i40 = Item("Bottom")`);
    const { container } = show(lines.join("\n"));
    await settle();
    expect(container.querySelector('[data-rc="List.Item"]')!.getAttribute("data-title")).toBe("Level 0");
  });

  it("markdown in plain-text props can't inject headings or links", async () => {
    const { container } = show(`root = Detail([Heading("# [click](https://evil.example)"), Table(["a"], [["<img src=x>"]])])`);
    await settle();
    const md = container.querySelector('[data-rc="markdown"]')!.textContent!;
    expect(md).toContain("\\[click\\]");
    expect(md).toContain("\\<img src=x\\>");
  });
});

describe("network trouble while streaming", () => {
  it("a stream that drops mid-answer keeps the screen built so far and reports the error", async () => {
    const text = `root = List([a, b])\na = Item("First")\nb = Item("Sec`;
    const dropping: StreamSource = async function* (req) {
      yield* replay(text, { chunkSize: 8, intervalMs: 0 })(req);
      throw new Error("connection reset");
    };
    let last: { response: string | null; error: Error | null; isStreaming: boolean } | null = null;
    function Probe() {
      const s = useOpenUIStream({ source: dropping, messages: [{ role: "user", content: "x" }], flushMs: 5 });
      last = s;
      return <OpenUIView response={s.response} isStreaming={s.isStreaming} onError={() => {}} />;
    }
    const { container } = render(
      <MockRaycast>
        <Probe />
      </MockRaycast>,
    );
    await act(async () => void (await new Promise((r) => setTimeout(r, 100))));
    await settle();
    expect(last!.error?.message).toBe("connection reset");
    expect(last!.isStreaming).toBe(false);
    expect(container.querySelector('[data-rc="List.Item"]')!.getAttribute("data-title")).toBe("First");
  });
});
