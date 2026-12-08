// Unit tests for site/calculator.js. Node only, no packages: node qa/calculator.test.mjs
import { estimate, readValue, euros, hours, DEFAULTS } from "../site/calculator.js";
import { readFileSync } from "node:fs";

let failed = 0, passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log(`ok    ${name}`); }
  catch (e) { failed++; console.log(`FAIL  ${name}: ${e.message}`); }
}
const eq = (a, b, msg = "") => { if (a !== b) throw new Error(`${msg} expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); };
const near = (a, b, msg = "") => { if (Math.abs(a - b) > 1e-9) throw new Error(`${msg} expected ${b}, got ${a}`); };

test("defaults give the documented range", () => {
  const r = estimate(DEFAULTS);
  eq(r.valid, true);
  near(r.deviationsPerMonth, 1.5);
  near(r.monthLowExact, 16.875);
  near(r.monthHighExact, 22.5);
  near(r.monthLow, 17);
  near(r.monthHigh, 23);
  near(r.yearLow, 204);
  near(r.yearHigh, 276);
  near(r.hoursAll, 3);
  near(r.hoursToday, 0.75);
});

test("the lower bound never exceeds the upper bound", () => {
  for (const checkedPct of [0, 10, 50, 99, 100]) {
    const r = estimate({ ...DEFAULTS, checkedPct });
    if (r.monthLow > r.monthHigh + 1e-9) throw new Error(`low ${r.monthLow} > high ${r.monthHigh} at ${checkedPct} %`);
  }
});

test("everything checked today: lower bound 0, upper bound unchanged", () => {
  const r = estimate({ ...DEFAULTS, checkedPct: 100 });
  near(r.monthLow, 0);
  near(r.monthHigh, 23);
});

test("nothing checked today: the range closes to one value", () => {
  const r = estimate({ ...DEFAULTS, checkedPct: 0 });
  near(r.monthLow, r.monthHigh);
});

test("no errors assumed: no amount", () => {
  const r = estimate({ ...DEFAULTS, errorPct: 0 });
  near(r.monthLow, 0); near(r.monthHigh, 0);
});

test("rounded once: the year is always twelve times the shown month", () => {
  for (const v of [{ ...DEFAULTS }, { ...DEFAULTS, invoices: 37, avgAmount: 12.5 }, { ...DEFAULTS, errorPct: 3.5, checkedPct: 40 }, { ...DEFAULTS, invoices: 1, avgAmount: 0.4 }]) {
    const r = estimate(v);
    eq(euros(r.yearLow), euros(12 * Number(euros(r.monthLow).replace(/\D/g, ""))), "year low");
    eq(euros(r.yearHigh), euros(12 * Number(euros(r.monthHigh).replace(/\D/g, ""))), "year high");
  }
});

test("text input with a German comma is read", () => {
  eq(readValue("avgAmount", "12,5"), 12.5);
  eq(readValue("invoices", " 40 "), 40);
});

test("empty, negative, too large or non-numeric input is invalid", () => {
  eq(readValue("invoices", ""), null);
  eq(readValue("invoices", "-1"), null);
  eq(readValue("checkedPct", "101"), null);
  eq(readValue("errorPct", "abc"), null);
  const r = estimate({ ...DEFAULTS, checkedPct: "120", minutes: "" });
  eq(r.valid, false);
  eq(r.invalid.join(","), "checkedPct,minutes");
});

test("formatting: whole euros and one decimal for hours", () => {
  eq(euros(16.875), "17\u00a0€");
  eq(euros(22.5), "23\u00a0€");
  eq(euros(1234.4), "1.234\u00a0€");
  eq(euros(1234.4, "en"), "€1,234");
  eq(hours(0.75), "0,8\u00a0Std.");
  eq(hours(3, "en"), "3.0\u00a0h");
});

test("the landing page's static output equals the calculator's output for the defaults", () => {
  const html = readFileSync(new URL("../site/index.html", import.meta.url), "utf8");
  const out = (id) => (html.match(new RegExp(`id="${id}"[^>]*>([^<]*)<`)) || [])[1]?.replace(/&nbsp;/g, "\u00a0");
  const r = estimate(DEFAULTS);
  eq(out("o-low"), euros(r.monthLow), "o-low");
  eq(out("o-high"), euros(r.monthHigh), "o-high");
  eq(out("o-year"), `${euros(r.yearLow)} – ${euros(r.yearHigh)}`, "o-year");
  eq(out("o-time-all"), hours(r.hoursAll), "o-time-all");
  eq(out("o-time-now"), hours(r.hoursToday), "o-time-now");
  for (const [name, value] of Object.entries(DEFAULTS)) {
    const m = html.match(new RegExp(`name="${name}"[^>]*value="([^"]*)"`));
    eq(m && Number(m[1]), value, `default ${name}`);
  }
});

console.log(failed ? `RESULT: ${failed} of ${passed + failed} calculator tests failed` : `RESULT: all ${passed} calculator tests passed`);
process.exitCode = failed ? 1 : 0;
