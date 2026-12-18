/**
 * lower(): the compiler from an evaluated OpenUI tree to a Raycast Screen model.
 *
 * Pure and deterministic: the same tree always gives the same screen, so screens can be
 * snapshot-tested and inspected without Raycast. Rules are listed in docs/lowering.md.
 */
import type { ElementNode } from "@openuidev/lang-core";
import { lowerScreen, type LowerCtx } from "./raycast";
import { lowerStandard } from "./standard";
import type { Lowered, Screen } from "./types";

export type { Lowered, Screen } from "./types";
export * from "./types";

export interface LowerOptions {
  /**
   * Which library the tree was written for. Default: detected from the root (a raycastLibrary
   * screen: List, Grid, Detail, or a Form with `fields`).
   */
  library?: "raycast" | "standard";
}

const RAYCAST_ROOTS = new Set(["List", "Grid", "Detail"]);

function detect(root: ElementNode): "raycast" | "standard" {
  if (RAYCAST_ROOTS.has(root.typeName)) return "raycast";
  if (root.typeName === "Form" && "fields" in root.props) return "raycast";
  return "standard";
}

/** The screen shown before any statement has resolved: Raycast's loading bar, nothing else. */
export const EMPTY_SCREEN: Screen = { kind: "list", id: "openui-empty", source: "none", sections: [], showDetail: false, actions: [] };

export function lower(root: ElementNode | null, options: LowerOptions = {}): Lowered {
  const ctx: LowerCtx = { unsupported: new Set(), depth: 0 };
  if (!root) return { screen: EMPTY_SCREEN, unsupported: [], rule: "empty" };
  const library = options.library ?? detect(root);
  if (library === "raycast") {
    const screen = lowerScreen(root, ctx);
    if (screen) return { screen, unsupported: [...ctx.unsupported], rule: `R ${root.typeName.toLowerCase()}` };
  }
  const { screen, rule } = lowerStandard(root, ctx);
  return { screen, unsupported: [...ctx.unsupported], rule };
}
