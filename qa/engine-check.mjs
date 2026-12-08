// The engine cross-check: live check() and findings() from site/match.js must equal the saved
// engineResult and engineFindings of every fixture. Node only: node qa/engine-check.mjs
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { check, findings } from "../site/match.js";
import { FIXTURES } from "../site/fixtures.js";

let fails = 0;
for (const [name, input] of Object.entries(FIXTURES)) {
  const saved = JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), "utf8"));
  const probs = [];
  if (!isDeepStrictEqual(input, saved.input)) probs.push("site/fixtures.js input differs from the saved fixture");
  if (!isDeepStrictEqual(check(input), saved.engineResult)) probs.push("check() differs from engineResult");
  if (!isDeepStrictEqual(findings(input), saved.engineFindings)) probs.push("findings() differs from engineFindings");
  if (probs.length) fails++;
  console.log(`${name}: ${probs.length ? "FAIL: " + probs.join("; ") : "live engine equals the saved result"}`);
}
console.log(fails ? `RESULT: ${fails} fixture(s) differ from the engine` : "RESULT: engine output equals every saved fixture");
process.exitCode = fails ? 1 : 0;
