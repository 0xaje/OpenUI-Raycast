import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm", "cjs"],
  dts: true,
  sourcemap: true,
  clean: true,
  target: "node22",
  // Peers are provided by the host extension; Raycast bundles them.
  external: ["@raycast/api", "@openuidev/lang-core", "react", "zod"],
});
