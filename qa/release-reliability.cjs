// Regression checks for V3 loading, URL state, mobile overflow and invoice editing.
// Run with the same Playwright setup as qa/a11y-responsive.cjs.
const assert = require("node:assert/strict");
const { launch, serve } = require("./browser.cjs");
(async () => {
  const srv = await serve();
  const browser = await launch();
  try {
    for (const width of [320, 390, 640, 768, 1024, 1348, 1440]) {
      const ctx = await browser.newContext({ viewport: { width, height: 844 } });
      const p = await ctx.newPage();
      const images = [];
      p.on("request", r => { if (r.url().endsWith(".webp")) images.push(r.url().split("/").pop()); });
      await p.goto(srv.base + "index.html?lang=en");
      await p.locator("#run").waitFor();
      await p.waitForFunction(() => document.documentElement.lang === "en" && document.documentElement.dataset.ready);
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true, "Landing overflows at " + width);
      assert(images.includes(width <= 640 ? "butter-mobile.webp" : "butter.webp"), "Wrong hero asset at " + width);
      assert(!images.some(x => x.startsWith("example-")), "Offscreen photos loaded eagerly at " + width);
      await p.locator("#run").click();
      await p.locator("#run").click();
      assert.equal(await p.locator("#run").textContent(), "Again");
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true);
      assert.match(await p.locator(".hero .demo").getAttribute("href"), /lang=en/);
      await p.locator(".fsets .fset").last().scrollIntoViewIfNeeded();
      await p.waitForFunction(() => document.querySelector(".fsets .fset:last-child").classList.contains("in-range"));
      await ctx.close();
    }
    const ctx = await browser.newContext();
    const p = await ctx.newPage();
    await p.goto(srv.base + "demo.html?lang=en&fall=constructor");
    await p.waitForSelector("#ergebnis .summary");
    assert.equal(await p.locator("[data-fall][aria-current]").getAttribute("data-fall"), "butter-simple");
    await p.locator('[data-fall="hospitality-9-lines"]').click();
    assert.match(await p.locator(".lang").getAttribute("href"), /fall=hospitality-9-lines/);
    await p.goto(srv.base + "app.html?lang=de");
    await p.locator("#check").click();
    await p.locator("#resultStep").waitFor();
    assert(await p.locator("#lines input.off").count(), "Expected an example discrepancy");
    await p.locator("#net").fill("999");
    assert(await p.locator("#resultStep").isHidden());
    assert.equal(await p.locator("#lines input.off, #lines input.hand").count(), 0);
    await p.locator("#newCheck").click();
    await p.locator("#check").click();
    assert(await p.locator("#error").isVisible());
    await p.locator("#addLine").click();
    assert(await p.locator("#error").isHidden());
    await ctx.close();

    const failure = await browser.newContext();
    await failure.route("**/i18n-en.js", r => r.abort());
    const f = await failure.newPage();
    await f.goto(srv.base + "app.html?lang=en");
    await f.locator("#check").click();
    await f.locator("#resultStep").waitFor();
    assert.equal(await f.evaluate(() => document.documentElement.lang), "de");
    assert.equal(await f.evaluate(() => document.documentElement.classList.contains("i18n-wait")), false);
    await failure.close();
    console.log("RESULT: release reliability checks passed");
  } finally { await browser.close(); await srv.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
