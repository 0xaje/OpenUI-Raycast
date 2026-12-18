import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { raycastLibrary, raycastPrompt } from "../src/library/raycast";
import { standardLibrary } from "../src/library/standard";

const fixture = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/1.0/library.json"), "utf8"));

/**
 * Zod's JSON Schema output adds spellings that mean nothing extra, so they are removed before
 * comparing: `additionalProperties: false` (OpenUI args are positional), `properties: {}` and
 * `items: {}` (no constraint), and `propertyNames: {type: "string"}` (true of every JSON object).
 * Everything else (components, props, types, enums, required, functions, actions) must be equal.
 */
const EMPTY = (v: unknown) => !!v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length === 0;
function normalize(schema: any): any {
  const strip = (v: any): any =>
    Array.isArray(v)
      ? v.map(strip)
      : v && typeof v === "object"
        ? Object.fromEntries(
            Object.entries(v)
              .filter(([k, x]) => k !== "additionalProperties" && !((k === "properties" || k === "items") && EMPTY(x)))
              .filter(([k, x]) => !(k === "propertyNames" && JSON.stringify(x) === '{"type":"string"}'))
              .map(([k, x]) => [k, strip(x)]),
          )
        : v;
  const { properties, $defs, functions, actions } = schema;
  return strip({ properties, $defs, functions, actions });
}

describe("standardLibrary", () => {
  it("has the conformance library's JSON schema (components, props, types, required, functions, actions)", () => {
    expect(normalize(JSON.parse(JSON.stringify(standardLibrary.toJSONSchema())))).toEqual(normalize(fixture.schema));
  });

  it("prints the conformance library's signatures in its prompt", () => {
    const all = "(Stack | Card | Text | Tag | Metric | Button | Form | Input | Select | SelectItem | Table | Col)[]";
    const prompt = standardLibrary.prompt().split(all).join("any[]");
    for (const { signature } of Object.values(fixture.components) as { signature: string }[]) {
      // The fixture prints an array of every component as any[] and single-component arrays as any[] too.
      const loose = signature.replace(/items: any\[\]/, "items: SelectItem[]").replace(/columns: any\[\]/, "columns: Col[]");
      expect(prompt).toContain(loose);
    }
  });

  it("marks Input.value and Select.value as two-way bindings", () => {
    const prompt = standardLibrary.prompt();
    expect(prompt).toContain("value?: $binding<string>, rules?: {}");
    expect(prompt).toContain("items: SelectItem[], value?: $binding<string>");
  });
});

describe("raycastLibrary", () => {
  it("defines every screen and is rooted at List", () => {
    expect(raycastLibrary.root).toBe("List");
    for (const name of ["List", "Grid", "Detail", "Form", "Item", "Section", "Tile", "Button"]) {
      expect(raycastLibrary.components[name]).toBeDefined();
    }
  });

  it("generates a prompt with Raycast rules, signatures and examples", () => {
    const prompt = raycastPrompt();
    expect(prompt).toContain("List(children:");
    expect(prompt).toContain("Item(title: string");
    expect(prompt).toContain("Raycast");
    expect(prompt).toContain("@Copy(");
    expect(prompt.length).toBeLessThan(40_000);
  });

  it("exports a JSON schema with every component", () => {
    const schema = raycastLibrary.toJSONSchema() as { $defs: Record<string, unknown> };
    expect(Object.keys(schema.$defs)).toEqual(expect.arrayContaining(Object.keys(raycastLibrary.components)));
  });
});
