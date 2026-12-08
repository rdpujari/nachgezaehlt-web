// Writes the no-JavaScript result into site/demo.html: the butter example, rendered by the same
// result-view.js the browser uses. With --check it only compares and fails if the page is out of date.
//   node qa/build-static.mjs [--check]
import { readFileSync, writeFileSync } from "node:fs";
import { render } from "../site/result-view.js";
import { FIXTURES } from "../site/fixtures.js";

const file = new URL("../site/demo.html", import.meta.url);
const html = readFileSync(file, "utf8");
const block = `<!--result-->${render(FIXTURES["butter-simple"], "de", { name: "butter-simple" })}<!--/result-->`;
const next = html.replace(/<!--result-->[\s\S]*?<!--\/result-->/, block);
if (process.argv.includes("--check")) {
  const ok = next.replace(/\r\n/g, "\n") === html.replace(/\r\n/g, "\n");
  console.log(ok ? "RESULT: the static demo result equals the live render" : "RESULT: site/demo.html is out of date; run node qa/build-static.mjs");
  process.exitCode = ok ? 0 : 1;
} else {
  writeFileSync(file, next);
  console.log("site/demo.html: static result written");
}
