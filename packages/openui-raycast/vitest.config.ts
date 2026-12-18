import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // Raycast components only render inside Raycast. Tests render a faithful stand-in to the DOM.
    // The example extension has its own node_modules: use one React and one lang-core in tests.
    dedupe: ["react", "react-dom", "@openuidev/lang-core", "zod"],
    alias: {
      "@raycast/api": fileURLToPath(new URL("./test/raycast-mock.tsx", import.meta.url)),
      // The example extension imports the package by name; tests use the source.
      "openui-raycast": fileURLToPath(new URL("./src/index.ts", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    include: ["test/**/*.test.{ts,tsx}"],
  },
});
