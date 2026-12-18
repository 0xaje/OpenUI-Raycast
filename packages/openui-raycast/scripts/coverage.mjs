// Prints OpenUI Lang 1.0 coverage from a real test run (never hand-typed numbers).
//   npm run coverage:spec            → table in the terminal
//   npm run coverage:spec -- --json  → also writes coverage.json (used by the README badge text)
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const out = join(mkdtempSync(join(tmpdir(), "openui-coverage-")), "vitest.json");
const files = ["test/conformance.test.ts", "test/interactions.test.tsx", "test/render-fixtures.test.tsx"];
const run = spawnSync("npx", ["vitest", "run", ...files, "--reporter=json", `--outputFile=${out}`], {
  stdio: ["ignore", "ignore", "inherit"],
  shell: process.platform === "win32",
  env: { ...process.env, OPENUI_TELEMETRY_DISABLED: "1" },
});

const report = JSON.parse(readFileSync(out, "utf8"));
const tests = report.testResults.flatMap((f) => f.assertionResults);
const count = (pattern, exclude) => {
  const hit = tests.filter((t) => pattern.test(t.fullName) && !(exclude && exclude.test(t.title)));
  return { pass: hit.filter((t) => t.status === "passed").length, total: hit.length };
};

const rows = [
  ["Level 1 programs, reference setup", count(/conformance \(fixture library\)/, /^finds/)],
  ["Level 1 programs, openui-raycast's standardLibrary", count(/conformance \(openui-raycast library\)/, /^finds/)],
  ["Level 2 interactions, through the Raycast renderer", count(/interactions\), through the Raycast renderer/, /^(finds|runs Raycast)/)],
  ["Programs rendered as Raycast UI (stream = one-shot)", count(/every official program renders/, /^covers/)],
];
const width = Math.max(...rows.map(([n]) => n.length));
console.log("\nOpenUI Lang 1.0 coverage (test/fixtures/1.0)\n");
for (const [name, { pass, total }] of rows) console.log(`  ${name.padEnd(width)}  ${String(pass).padStart(2)}/${total}`);
console.log("");

if (process.argv.includes("--json")) {
  writeFileSync("coverage.json", JSON.stringify(Object.fromEntries(rows.map(([n, c]) => [n, c])), null, 2) + "\n");
}
process.exit(run.status ?? 1);
