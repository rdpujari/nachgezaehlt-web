// Shared setup for the browser checks: finds Playwright and a browser, and serves site/ with the
// headers from vercel.json (qa/serve.mjs), so every page runs under the real Content-Security-Policy.
// No machine paths in here. Optional overrides:
//   NZ_PLAYWRIGHT  folder of a playwright (or playwright-core) package, if require() cannot find one
//   NZ_BROWSER     path to a Chromium-based browser executable
//   NZ_PORT        port for the local server (default 4173)
const path = require("node:path");
const { pathToFileURL } = require("node:url");

function loadPlaywright() {
  const tries = [process.env.NZ_PLAYWRIGHT, "playwright", "playwright-core"].filter(Boolean);
  for (const t of tries) { try { return require(t); } catch { /* try the next one */ } }
  throw new Error("Playwright not found. Install it (npm i -D playwright) or set NZ_PLAYWRIGHT to the folder of a playwright package.");
}

async function launch() {
  const { chromium } = loadPlaywright();
  if (process.env.NZ_BROWSER) return chromium.launch({ executablePath: process.env.NZ_BROWSER });
  const errors = [];
  for (const opts of [{ channel: "msedge" }, { channel: "chrome" }, {}]) {
    try { return await chromium.launch(opts); } catch (e) { errors.push(`${opts.channel || "bundled"}: ${e.message.split("\n")[0]}`); }
  }
  throw new Error("No browser could be started. Set NZ_BROWSER to a Chrome or Edge executable.\n" + errors.join("\n"));
}

let shared = null;
async function serve() {
  if (shared) return shared;
  const port = Number(process.env.NZ_PORT) || 4173;
  const { start } = await import(pathToFileURL(path.join(__dirname, "serve.mjs")).href);
  const server = await start(port);
  shared = { base: `http://127.0.0.1:${port}/`, close: () => new Promise((r) => server.close(r)) };
  return shared;
}

// The engine itself (site/match.js), for checks that compare the page with the rules.
async function engine() {
  return import(pathToFileURL(path.join(__dirname, "..", "site", "match.js")).href);
}

const FIXTURES = ["butter-simple", "hospitality-9-lines", "correct-invoice", "unresolved-no-delivery-note"];
// Expected values, pinned (also proven equal to the live engine by qa/engine-check.mjs).
const EXPECT = {
  "butter-simple": { state: "overcharged", over: 38, billed: 160, owed: 122 },
  "hospitality-9-lines": { state: "overcharged", over: 110.2, billed: 631.9, owed: 521.7 },
  "correct-invoice": { state: "ok", over: 0, billed: 122, owed: 122 },
  "unresolved-no-delivery-note": { state: "check-by-hand", over: null, billed: 122, owed: null },
};
const PAGES = ["index.html", "demo.html", "impressum.html", "app.html"];
const VIEWS = { desktop: { viewport: { width: 1440, height: 900 } }, mobile: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } };

// Runs the hero sequence to its end (a click starts it, a second click jumps to the result), without waiting for motion.
async function revealAll(page) {
  const run = page.locator("#run");
  if ((await run.count()) && (await run.isVisible()) && (await page.evaluate(() => document.documentElement.dataset.step)) === "0") {
    await run.click();
    await page.waitForTimeout(120);
    await run.click();
  }
  await page.waitForTimeout(700);
}

module.exports = { launch, serve, engine, FIXTURES, EXPECT, PAGES, VIEWS, revealAll };
