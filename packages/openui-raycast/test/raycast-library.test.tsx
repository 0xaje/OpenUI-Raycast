/** raycastLibrary end to end: the prompt's own examples parse cleanly, render natively and work. */
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { createParser, type ActionEvent } from "@openuidev/lang-core";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { OpenUIView } from "../src/components/OpenUIView";
import { RAYCAST_EXAMPLES, RAYCAST_TOOL_EXAMPLES } from "../src/library/prompt";
import { raycastLibrary } from "../src/library/raycast";
import { MockRaycast, mock } from "./raycast-mock";

beforeAll(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
});
afterEach(() => {
  cleanup();
  mock.reset();
});
const settle = async () => {
  for (let k = 0; k < 5; k++) await act(async () => void (await new Promise((r) => setTimeout(r, 0))));
};
const parse = (t: string) => createParser(raycastLibrary.toJSONSchema(), "List").parse(t);
const [LAPTOPS, MEETING, REPORT] = RAYCAST_EXAMPLES;

describe("the prompt's examples are valid OpenUI Lang for raycastLibrary", () => {
  for (const [i, example] of [...RAYCAST_EXAMPLES, ...RAYCAST_TOOL_EXAMPLES].entries()) {
    it(`example ${i + 1} parses with no errors, unresolved or orphaned names`, () => {
      const r = parse(example);
      expect(r.meta.errors).toEqual([]);
      expect(r.meta.unresolved).toEqual([]);
      expect(r.meta.orphaned).toEqual([]);
      expect(r.root).not.toBeNull();
    });
  }
});

describe("rendering raycastLibrary screens", () => {
  it("draws a List with sections and accessories, and pushes an item's screen on Enter", async () => {
    const { container } = render(
      <MockRaycast>
        <OpenUIView response={LAPTOPS} isStreaming={false} />
      </MockRaycast>,
    );
    await settle();
    const list = container.querySelector('[data-rc="List"]')!;
    expect(list.getAttribute("data-detail")).toBeNull(); // the example opens screens, it has no side panel
    expect([...container.querySelectorAll('[data-rc="List.Section"]')].map((s) => s.getAttribute("data-title"))).toEqual(["Best value", "More power"]);
    expect([...container.querySelectorAll('[data-rc="List.Item"]')].map((s) => s.getAttribute("data-id"))).toEqual(["aster", "kestrel", "vanta"]);
    expect(container.textContent).toContain("[€1,099]");
    expect(container.textContent).toContain("12 h");
    // Enter on an item opens its screen first (Show Details), then the follow-up.
    const firstItemActions = container.querySelectorAll('[data-id="aster"] [data-rc="ActionPanel"] button');
    expect([...firstItemActions].map((b) => b.textContent)).toEqual(["Show Details", "Compare All Three"]);
    fireEvent.click(firstItemActions[0]);
    await settle();
    expect(container.querySelector('[data-rc="root"]')!.getAttribute("data-depth")).toBe("1");
    const detail = container.querySelector('[data-rc="Detail"]')!;
    expect(detail.getAttribute("data-title")).toBe("Aster 14");
    expect(detail.textContent).toContain("Weight: 1.3 kg");
    expect(detail.textContent).toContain("Light, quiet and the longest battery here.");
  });

  it("fills a Form, keeps typed text, and submits the values with the follow-up", async () => {
    const events: ActionEvent[] = [];
    const { container } = render(
      <MockRaycast>
        <OpenUIView response={MEETING} isStreaming={false} onAction={(e) => events.push(e)} />
      </MockRaycast>,
    );
    await settle();
    fireEvent.change(container.querySelector('[data-field-id="who"] input')!, { target: { value: "dana@example.com" } });
    fireEvent.change(container.querySelector('[data-field-id="notes"] textarea')!, { target: { value: "Q1 plan" } });
    await settle();
    expect((container.querySelector('[data-field-id="who"] input') as HTMLInputElement).value).toBe("dana@example.com");
    fireEvent.click(container.querySelector('[data-action-id="send"]')!);
    await settle();
    expect(events).toHaveLength(1);
    expect(events[0].type).toBe("continue_conversation");
    expect(events[0].humanFriendlyMessage).toBe("Draft the meeting invite from these details");
    expect(events[0].formName).toBe("meeting");
    // Inside a form, formState holds that form's fields (spec 6.3); the Dropdown's shown choice counts.
    expect(JSON.parse(JSON.stringify(events[0].formState))).toEqual({
      meeting: {
        who: { value: "dana@example.com", componentType: "TextField" },
        length: { value: "30", componentType: "Dropdown" },
        notes: { value: "Q1 plan", componentType: "TextArea" },
      },
    });
  });

  it("blocks submit until validation rules pass, and shows the error on the field", async () => {
    const events: ActionEvent[] = [];
    const program = `root = Form("signup", [email], go)
email = TextField("email", "Email", "you@example.com", null, null, {required: true, email: true})
go = Button("Sign Up", @ToAssistant("Sign up"))`;
    const { container } = render(
      <MockRaycast>
        <OpenUIView response={program} isStreaming={false} onAction={(e) => events.push(e)} />
      </MockRaycast>,
    );
    await settle();
    fireEvent.click(container.querySelector('[data-action-id="go"]')!);
    await settle();
    expect(events).toHaveLength(0);
    expect(container.querySelector('[data-field-id="email"]')!.getAttribute("data-error")).toBeTruthy();
    fireEvent.change(container.querySelector('[data-field-id="email"] input')!, { target: { value: "a@b.co" } });
    await settle();
    expect(container.querySelector('[data-field-id="email"]')!.getAttribute("data-error")).toBeNull();
    fireEvent.click(container.querySelector('[data-action-id="go"]')!);
    await settle();
    expect(events).toHaveLength(1);
  });

  it("draws a Detail report with a chart image, a table and metadata, and copies with Raycast", async () => {
    const { container } = render(
      <MockRaycast>
        <OpenUIView response={REPORT} isStreaming={false} />
      </MockRaycast>,
    );
    await settle();
    const md = container.querySelector('[data-rc="Detail"] [data-rc="markdown"]')!.textContent!;
    expect(md).toContain("# Q4 at a glance".slice(1));
    expect(md).toMatch(/!\[Revenue by month\]\(file:\/\/.+\.svg\)/);
    expect(md).toContain("| Plan | Customers | Revenue |");
    expect(container.textContent).toContain("Revenue: €4.2M");
    fireEvent.click(container.querySelector('[data-title="Copy Summary"]')!);
    await settle();
    expect(mock.calls.find((c) => c.fn === "Clipboard.copy")?.args[0]).toBe("Q4 revenue €4.2M, up 18%");
  });

  it("runs a Query through a tool after streaming, and refetches when the dropdown changes", async () => {
    const calls: unknown[] = [];
    const tools = {
      search_x_posts: async (args: Record<string, unknown>) => {
        calls.push(args);
        return { items: [{ text: `Post about ${args.query}`, author: "ray", url: "https://x.com/ray/1", likes: 5 }] };
      },
    };
    const program = RAYCAST_TOOL_EXAMPLES[0];
    const view = (streaming: boolean) => (
      <MockRaycast>
        <OpenUIView response={program} isStreaming={streaming} tools={tools} />
      </MockRaycast>
    );
    const { container, rerender } = render(view(true));
    await settle();
    expect(calls).toHaveLength(0); // queries wait for the stream to end (spec 4.6)
    rerender(view(false));
    await settle();
    expect(calls).toEqual([{ query: "raycast", maxItems: 10 }]);
    expect(container.textContent).toContain("Post about raycast");
    fireEvent.change(container.querySelector('[data-rc="List.Dropdown"]')!, { target: { value: "openui" } });
    await settle();
    expect(calls[1]).toEqual({ query: "openui", maxItems: 10 });
    expect(container.textContent).toContain("Post about openui");
  });

  it("keeps the selected row's id stable while rows stream in", async () => {
    const view = (t: string, s: boolean) => (
      <MockRaycast>
        <OpenUIView response={t} isStreaming={s} />
      </MockRaycast>
    );
    const { container, rerender } = render(view("", true));
    const seen: string[][] = [];
    for (let i = 1; i <= LAPTOPS.length; i += 9) {
      rerender(view(LAPTOPS.slice(0, i), true));
      seen.push([...container.querySelectorAll('[data-rc="List.Item"]')].map((n) => n.getAttribute("data-id")!));
    }
    rerender(view(LAPTOPS, false));
    // Rows only ever get added after the ones already shown, under the same ids: no reshuffle, no placeholders.
    for (let k = 1; k < seen.length; k++) expect(seen[k].slice(0, seen[k - 1].length)).toEqual(seen[k - 1]);
    expect(seen.some((ids) => ids.length > 0 && ids.length < 3)).toBe(true);
  });
});

describe("the prompt's example names", () => {
  // Seen live (Nebius, 19 Dec 2026): the model answered with the example's made-up laptops.
  it("tells the model they are placeholders and to answer with real things", async () => {
    const { RAYCAST_RULES } = await import("../src/library/prompt");
    const { raycastPrompts } = await import("../src/stream/useOpenUIStream");
    const { system, cloudSystem } = raycastPrompts();
    const rule = RAYCAST_RULES.find((r) => r.includes("placeholders"));
    expect(rule).toMatch(/real products/);
    expect(system).toContain(rule!);
    expect(cloudSystem).toContain(rule!);
  });
});

describe("an Item whose Detail sits in the screen slot", () => {
  // Seen live (Nebius, 19 Dec 2026): Item(title, subtitle, tags, icon, actions, airDetail, ["apple", "m4"]).
  const PROGRAM = `root = List([s], "Filter laptops", null, true)
s = Section("Best overall", [air])
air = Item("MacBook Air 13 M4", "Apple M4", [Tag("€1,199", "green")], "Monitor", [], airDetail, ["apple", "m4"])
airDetail = Detail([Heading("MacBook Air 13 M4"), Markdown("The safest pick.")], [Label("Price", "€1,199")])`;

  it("shows that Detail in the side panel when the List asks for one", async () => {
    const { container } = render(
      <MockRaycast>
        <OpenUIView response={PROGRAM} isStreaming={false} />
      </MockRaycast>,
    );
    await act(async () => void (await new Promise((r) => setTimeout(r, 50))));
    expect(container.querySelector('[data-rc="List"]')!.getAttribute("data-detail")).not.toBeNull();
    expect(container.querySelector('[data-rc="List.Item.Detail"]')?.textContent).toContain("The safest pick.");
  });
});

