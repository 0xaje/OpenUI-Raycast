/** Seen live (Nebius, 19 Dec 2026): List children chosen by a ternary on a $variable rendered nothing. */
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { OpenUIView } from "../src/components/OpenUIView";
import { MockRaycast, mock } from "./raycast-mock";

beforeAll(() => void ((globalThis as any).IS_REACT_ACT_ENVIRONMENT = true));
afterEach(() => (cleanup(), mock.reset()));

// The model wrapped the ternary in a list, so the children are a list inside a list.
const PROGRAM = `root = List([$sort == "battery" ? [kestrel, aster] : ($sort == "price" ? [aster, kestrel] : [best, more])], "Filter laptops", dropdown, true)
$sort = "all"
dropdown = Dropdown("sort", "Sort", [Option("all", "All three"), Option("battery", "Longest battery"), Option("price", "Cheapest first")], $sort)
best = Section("Best overall", [aster])
more = Section("Also worth a look", [kestrel])
aster = Item("Aster 14 Air", "Ryzen 7")
kestrel = Item("Kestrel Air 13", "Core Ultra 5")`;

describe("List children from an expression", () => {
  it("renders the sections a ternary picks", async () => {
    const { container } = render(
      <MockRaycast>
        <OpenUIView response={PROGRAM} isStreaming={false} />
      </MockRaycast>,
    );
    await act(async () => void (await new Promise((r) => setTimeout(r, 100))));
    expect(container.textContent).toContain("Aster 14 Air");
    expect(container.textContent).toContain("Best overall");
  });
});
