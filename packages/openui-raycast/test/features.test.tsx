/** The features around the renderer: edit mode, restored state, action status, shortcuts, the safety net. */
import { createParser, type OpenUIError } from "@openuidev/lang-core";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { OpenUIView } from "../src/components/OpenUIView";
import { raycastLibrary } from "../src/library/raycast";
import { CHART_THEMES, chartFile, chartSvg, colorTileFile } from "../src/render/charts";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { RAYCAST_EDIT_RULES, RAYCAST_EXAMPLES } from "../src/library/prompt";
import { persistableState } from "../src/runtime/persist";
import { raycastAI, replay, SourceError } from "../src/stream/sources";
import { applyEdit, completeStatements, editMessage, raycastPrompts, useOpenUIStream, type StreamState } from "../src/stream/useOpenUIStream";
import { environment, MockRaycast, mock } from "./raycast-mock";

beforeAll(() => void ((globalThis as any).IS_REACT_ACT_ENVIRONMENT = true));
afterEach(() => (cleanup(), mock.reset(), (environment.aiAccess = true)));
const settle = async (n = 4) => {
  for (let k = 0; k < n; k++) await act(async () => void (await new Promise((r) => setTimeout(r, 0))));
};
const parse = (t: string) => createParser(raycastLibrary.toJSONSchema(), "List").parse(t);

const BASE = `root = List([s])
s = Section("Laptops", [a, b])
a = Item("Air 13", "1.2 kg")
b = Item("Zen 14", "1.3 kg")`;

describe("edit mode", () => {
  it("merges only whole statements while a patch streams", () => {
    expect(completeStatements(`a = Item("X")\nroot = List([s`)).toBe(`a = Item("X")\n`);
    expect(completeStatements(`a = Item("multi\nline")\nb = Item(`)).toBe(`a = Item("multi\nline")\n`);
    expect(completeStatements(`t = Table(["A"],\n  [[1]])\nc = Item("Thr`)).toBe(`t = Table(["A"],\n  [[1]])\n`);
    // A half-written root never replaces the working one.
    expect(applyEdit(BASE, `root = List([s`, { streaming: true })).toBe(BASE);
    // Prose or nothing leaves the screen as it was.
    expect(applyEdit(BASE, "Sure, here you go.")).toBe(BASE);
    const merged = applyEdit(BASE, `b = Item("Zen 14", "1.1 kg")\nc = Item("Swift 14")\ns = Section("Laptops", [a, b, c])`);
    expect(merged).toContain(`b = Item("Zen 14", "1.1 kg")`);
    expect(merged).toContain(`c = Item("Swift 14")`);
    expect(parse(merged).meta.errors).toEqual([]);
  });

  it("keeps the earlier screen up and updates it in place as the patch arrives", async () => {
    const patch = `b = Item("Zen 14", "1.1 kg")\nc = Item("Swift 14", "1.2 kg")\ns = Section("Laptops", [a, b, c])\n`;
    const seen: StreamState[] = [];
    function Probe() {
      const s = useOpenUIStream({
        source: replay(patch, { chunkSize: 4, intervalMs: 0 }),
        messages: [{ role: "user", content: editMessage("add a third laptop") }],
        edit: { base: BASE },
        flushMs: 5,
      });
      seen.push(s);
      return <OpenUIView response={s.response} isStreaming={s.isStreaming} />;
    }
    const { container } = render(
      <MockRaycast>
        <Probe />
      </MockRaycast>,
    );
    await act(async () => void (await new Promise((r) => setTimeout(r, 200))));
    await settle();
    // Never a blank screen: the first state already shows the earlier program.
    expect(seen[0].response ?? seen[1].response).toBe(BASE);
    expect(seen.every((s) => s.isWaiting === false)).toBe(true);
    // Every intermediate program is whole.
    for (const s of seen) if (s.response) expect(parse(s.response).meta.errors).toEqual([]);
    const last = seen.at(-1)!;
    expect(last.patch).toBe(patch);
    const titles = [...container.querySelectorAll('[data-rc="List.Item"]')].map((e) => e.getAttribute("data-title"));
    expect(titles).toEqual(["Air 13", "Zen 14", "Swift 14"]);
  });

  it("tells the model about edit mode in both prompts", () => {
    const { system, cloudSystem } = raycastPrompts(undefined, { editMode: true });
    expect(system).toContain("Edit Mode");
    expect(cloudSystem).toContain(RAYCAST_EDIT_RULES);
    const plain = raycastPrompts();
    expect(plain.system).not.toContain("Edit Mode");
    expect(plain.cloudSystem).not.toContain("Edit mode:");
  });
});

describe("remembered values", () => {
  it("never keeps a password", () => {
    const state = {
      $topic: "laptops",
      signup: {
        email: { value: "a@b.co", componentType: "TextField" },
        password: { value: "hunter2", componentType: "PasswordField" },
      },
      secret: { value: "x", componentType: "PasswordField" },
    };
    const kept = persistableState(state);
    expect(kept).toEqual({ $topic: "laptops", signup: { email: { value: "a@b.co", componentType: "TextField" } } });
    expect(JSON.stringify(kept)).not.toContain("hunter2");
  });

  it("restores typed values with initialState", async () => {
    const program = `root = Form("signup", [email], go)\nemail = TextField("email", "Email")\ngo = Button("Sign Up", @ToAssistant("Sign up"))`;
    const { container } = render(
      <MockRaycast>
        <OpenUIView response={program} isStreaming={false} initialState={{ signup: { email: { value: "kept@b.co", componentType: "TextField" } } }} />
      </MockRaycast>,
    );
    await settle();
    expect((container.querySelector('[data-field-id="email"] input') as HTMLInputElement).value).toBe("kept@b.co");
  });
});

describe("actions", () => {
  const TICKET = (tool: string) => `root = Detail([Markdown("Tickets")], null, [create])
newTicket = Mutation("${tool}", {title: "Printer"})
create = Button("Create Ticket", Action([@Run(newTicket)]))`;
  const toasts = () => mock.calls.filter((c) => c.fn === "showToast").map((c) => c.args[0] as Record<string, unknown>);

  it("shows a mutation's progress, then done", async () => {
    let called = 0;
    const { container } = render(
      <MockRaycast>
        <OpenUIView response={TICKET("create_ticket")} isStreaming={false} tools={{ create_ticket: async () => (++called, { id: 1 }) }} />
      </MockRaycast>,
    );
    await settle();
    fireEvent.click(container.querySelector('[data-action-id="create"]')!);
    await settle(6);
    expect(called).toBe(1);
    expect(toasts()).toHaveLength(1);
    expect(toasts()[0]).toMatchObject({ style: "success", title: "Create Ticket: done" });
  });

  it("shows a failed mutation's reason", async () => {
    const { container } = render(
      <MockRaycast>
        <OpenUIView response={TICKET("create_ticket")} isStreaming={false} tools={{ create_ticket: async () => Promise.reject(new Error("quota reached")) }} />
      </MockRaycast>,
    );
    await settle();
    fireEvent.click(container.querySelector('[data-action-id="create"]')!);
    await settle(6);
    expect(toasts().at(-1)).toMatchObject({ style: "failure", title: "Create Ticket failed" });
    expect(String(toasts().at(-1)!.message)).toContain("quota reached");
  });

  it("numbers the model's actions after the first two", async () => {
    const program = `root = Detail([Markdown("x")], null, [a, b, c, d])
a = Button("One")
b = Button("Two")
c = Button("Three")
d = Button("Four")`;
    const { container } = render(
      <MockRaycast>
        <OpenUIView response={program} isStreaming={false} />
      </MockRaycast>,
    );
    await settle();
    const shortcut = (id: string) => container.querySelector(`[data-action-id="${id}"]`)!.getAttribute("data-shortcut");
    expect([shortcut("a"), shortcut("b"), shortcut("c"), shortcut("d")]).toEqual([null, null, "cmd+1", "cmd+2"]);
  });
});

describe("safety net", () => {
  it("a screen that throws while drawing shows a message and reports a render error", async () => {
    function Boom(): never {
      throw new Error("kaboom");
    }
    const errors: OpenUIError[][] = [];
    const quiet = console.error;
    console.error = () => {};
    try {
      const { container } = render(
        <MockRaycast>
          <OpenUIView response={`root = Detail([Markdown("x")])`} isStreaming={false} hostActions={<Boom />} onError={(e) => errors.push(e)} />
        </MockRaycast>,
      );
      await settle();
      const md = container.querySelector('[data-rc="Detail"] [data-rc="markdown"]')!.textContent!;
      expect(md).toContain("This screen couldn't be drawn");
      expect(md).toContain("kaboom");
      expect(errors.flat().some((e) => e.code === "render-error")).toBe(true);
    } finally {
      console.error = quiet;
    }
  });

  it("Raycast AI without Pro asks for another model source instead of failing", async () => {
    environment.aiAccess = false;
    const source = raycastAI();
    const run = async () => {
      for await (const _ of source({ system: "", messages: [], signal: new AbortController().signal })) void _;
    };
    await expect(run()).rejects.toBeInstanceOf(SourceError);
    await expect(run()).rejects.toMatchObject({ code: "no-raycast-ai" });
    await expect(run()).rejects.toThrow(/OpenUI Gateway/);
  });
});

describe("charts", () => {
  const chart = { id: "c1", type: "bar" as const, title: "Sales", unit: "€", labels: ['<script>alert(1)</script>', "B & C"], values: [3, 5] };

  it("escapes the model's labels inside the image", () => {
    const svg = chartSvg(chart, CHART_THEMES.dark);
    expect(svg).not.toContain("<script>");
    expect(svg).toContain("&#60;script&#62;");
    expect(svg).toContain("B &#38; C");
  });

  it("writes the image and links it with a file:// URL that points back to the file", () => {
    const url = chartFile(chart, environment.supportPath, "light");
    expect(url.startsWith("file:///")).toBe(true);
    expect(readFileSync(fileURLToPath(url), "utf8")).toContain("<svg");
  });
});

describe("streamed forms in Raycast", () => {
  it("a dropdown keeps the answer's default although Raycast reports the first option when it appears", async () => {
    const meeting = RAYCAST_EXAMPLES.find((e) => e.includes('Dropdown("length"'))!;
    function Probe() {
      // A small delay between pieces, like a model, so every half-arrived state is drawn.
      const s = useOpenUIStream({ source: replay(meeting, { chunkSize: 3, intervalMs: 2 }), messages: [{ role: "user", content: "meeting" }], flushMs: 1 });
      return <OpenUIView response={s.response} isStreaming={s.isStreaming} />;
    }
    const { container } = render(
      <MockRaycast>
        <Probe />
      </MockRaycast>,
    );
    await act(async () => void (await new Promise((r) => setTimeout(r, 2500))));
    await settle();
    expect((container.querySelector('[data-field-id="length"] select') as HTMLSelectElement).value).toBe("30");
  });
});

describe("grid colour tiles", () => {
  it("a colour is drawn as an image of the grid's shape, so it fills the whole cell", () => {
    const url = colorTileFile("#FF5A1F", "4/3", environment.supportPath)!;
    const svg = readFileSync(fileURLToPath(url), "utf8");
    expect(svg).toContain('width="480" height="360"');
    expect(svg).toContain('fill="#FF5A1F"');
  });
  it("anything but a #hex colour is refused, so nothing can be written into the image", () => {
    expect(colorTileFile('red"/><script>', "1", environment.supportPath)).toBeNull();
  });
  it("the Plan a Trip tiles render with image content", async () => {
    const program = `root = Grid([Tile("#FF5A1F", "Day 1", "Alfama")], 3, "4/3")`;
    const { container } = render(
      <MockRaycast>
        <OpenUIView response={program} isStreaming={false} />
      </MockRaycast>,
    );
    await settle();
    expect(container.querySelector('[data-rc="Grid.Item"] [data-rc="content"]')!.textContent).toMatch(/"source":"file:.*tile-.*\.svg"/);
  });
});

describe("the first frame of a run", () => {
  it("an edit shows the screen it edits from its very first render, and a new answer starts idle", () => {
    const base = `root = List([s])\ns = Section("Picks", [Item("Air 13")])`;
    const seen: StreamState[] = [];
    function Probe({ edit }: { edit?: { base: string } }) {
      const s = useOpenUIStream({ source: replay("", { chunkSize: 5, intervalMs: 50 }), messages: [{ role: "user", content: "x" }], edit });
      seen.push(s);
      return null;
    }
    render(<Probe edit={{ base }} />);
    expect(seen[0].response).toBe(base);
    expect(seen[0].isStreaming).toBe(true);
    seen.length = 0;
    render(<Probe />);
    expect(seen[0].response).toBeNull();
    expect(seen[0].isStreaming).toBe(false);
    expect(seen.at(-1)!.isWaiting).toBe(true);
  });
});

