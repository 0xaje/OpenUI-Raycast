/** The example extension's Browse Examples samples parse cleanly and render as Raycast screens. */
import { act, cleanup, render } from "@testing-library/react";
import { createParser } from "@openuidev/lang-core";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { SAMPLES } from "../../../examples/ui-answers/src/lib/samples";
import { OpenUIView } from "../src/components/OpenUIView";
import { raycastLibrary } from "../src/library/raycast";
import { standardLibrary } from "../src/library/standard";
import { MockRaycast, mock } from "./raycast-mock";

beforeAll(() => void ((globalThis as any).IS_REACT_ACT_ENVIRONMENT = true));
afterEach(() => (cleanup(), mock.reset()));

describe("Browse Examples samples", () => {
  for (const s of SAMPLES) {
    it(`${s.title}: parses with no errors and renders a native screen`, async () => {
      const lib = s.standard ? standardLibrary : raycastLibrary;
      const r = createParser(lib.toJSONSchema(), lib.root!).parse(s.program);
      expect(r.meta.errors).toEqual([]);
      expect(r.meta.unresolved).toEqual([]);
      expect(r.meta.orphaned).toEqual([]);
      const { container } = render(
        <MockRaycast>
          <OpenUIView response={s.program} isStreaming={false} library={lib} tools={{ search_x_posts: async () => ({ items: [] }) }} />
        </MockRaycast>,
      );
      for (let k = 0; k < 3; k++) await act(async () => void (await new Promise((res) => setTimeout(res, 0))));
      expect(container.innerHTML).toMatch(/data-rc="(List|Grid|Detail|Form)"/);
      expect(container.innerHTML).not.toContain("isn't supported");
    });
  }
});
