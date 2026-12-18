// Refreshes test/fixtures/1.0 from a local checkout of thesysdev/openui:
//   node scripts/sync-fixtures.mjs <path-to-openui-checkout>
// Copies spec/fixtures/1.0 unchanged and prints the commit it came from (record it in README.md).
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";

const repo = process.argv[2];
if (!repo) {
  console.error("Usage: node scripts/sync-fixtures.mjs <path-to-openui-checkout>");
  process.exit(1);
}
const source = resolve(repo, "spec/fixtures/1.0");
if (!existsSync(join(source, "library.json"))) {
  console.error(`No spec/fixtures/1.0/library.json under ${repo}`);
  process.exit(1);
}
// Our provenance note and OpenUI's license live one level up (test/fixtures/) and are not touched.
const target = resolve(import.meta.dirname, "../test/fixtures/1.0");
rmSync(target, { recursive: true, force: true });
cpSync(source, target, { recursive: true });
const commit = execFileSync("git", ["-C", repo, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
console.log(`Copied ${source}\nfrom commit ${commit}\nUpdate test/fixtures/README.md with this commit, then run npm test.`);
