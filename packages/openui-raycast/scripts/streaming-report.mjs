// Prints streaming quality from a real test run (never hand-typed numbers): every official program and every
// Browse Examples sample streamed one character at a time (test/streaming-quality.test.tsx).
//   npm run report:streaming
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const out = join(mkdtempSync(join(tmpdir(), "openui-streaming-")), "streaming.json");
const run = spawnSync("npx", ["vitest", "run", "test/streaming-quality.test.tsx"], {
  stdio: ["ignore", "ignore", "inherit"],
  shell: process.platform === "win32",
  env: { ...process.env, OPENUI_TELEMETRY_DISABLED: "1", STREAMING_REPORT: out },
});

const results = JSON.parse(readFileSync(out, "utf8"));
const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null;
};
const pct = (x) => (x == null ? "n/a" : `${Math.round(x * 100)}%`);

const groups = [
  ["Official OpenUI Lang 1.0 programs (standardLibrary)", results.filter((r) => r.group === "official")],
  ["Browse Examples samples (shaped like real answers)", results.filter((r) => r.group === "sample")],
];
console.log("\nStreaming quality, one character at a time\n");
for (const [name, rs] of groups) {
  const chars = rs.reduce((n, r) => n + r.chars, 0);
  const removed = rs.filter((r) => r.removed.length).length;
  const reorders = rs.filter((r) => r.reorders).length;
  const switched = rs.filter((r) => r.screenChanges).length;
  const first = median(rs.map((r) => r.firstContentAt).filter((x) => x != null));
  console.log(`  ${name}`);
  console.log(`    programs streamed                      ${rs.length} (${chars.toLocaleString("en")} screens drawn)`);
  console.log(`    a row or field removed mid-stream      ${removed} of ${rs.length}`);
  console.log(`    rows or fields reordered mid-stream    ${reorders} of ${rs.length}`);
  console.log(`    screen type switched mid-stream        ${switched} of ${rs.length}`);
  console.log(`    first content, median                  after ${pct(first)} of the text\n`);
}
process.exit(run.status ?? 1);
