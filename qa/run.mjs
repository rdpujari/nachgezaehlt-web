// Runs every website check in order and prints each RESULT line. Exit code 1 if any check fails.
//   node qa/run.mjs            (browser checks need Playwright; see qa/browser.cjs)
// It writes nothing into the repository. The share image is a separate, explicit step: node qa/og-image.cjs
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const steps = [
  ["Repository checks", "checks/all.mjs"],
  ["Calculator unit tests", "qa/calculator.test.mjs"],
  ["Result view tests", "qa/result-view.test.mjs"],
  ["Engine equals saved fixtures", "qa/engine-check.mjs"],
  ["Static demo result up to date", "qa/build-static.mjs", "--check"],
  ["Evidence contract", "qa/evidence-check.cjs"],
  ["Text match", "qa/text-match.cjs"],
  ["App letter, founder's rule", "qa/app-letter.cjs"],
  ["Notice", "qa/notice-check.mjs"],
  ["Accessibility, layout, weight", "qa/a11y-responsive.cjs"],
  ["V3 release reliability", "qa/release-reliability.cjs"],
  ["Screenshots", "qa/screens.cjs"],
];
let failed = 0;
for (const [name, file, ...args] of steps) {
  const r = spawnSync(process.execPath, [join(root, file), ...args], { cwd: root, encoding: "utf8" });
  const lines = (r.stdout + r.stderr).trim().split("\n");
  const result = lines.filter((l) => l.startsWith("RESULT")).pop() || lines.pop();
  const ok = r.status === 0;
  if (!ok) { failed++; console.log(lines.filter((l) => /FAIL|WRONG|Error/.test(l)).slice(0, 8).join("\n")); }
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}: ${result}`);
}
console.log(failed ? `\nQA: ${failed} of ${steps.length} steps failed` : `\nQA: all ${steps.length} steps passed`);
process.exitCode = failed ? 1 : 0;
