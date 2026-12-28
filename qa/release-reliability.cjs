// Regression checks for V3 loading, URL state, mobile overflow and invoice editing.
// Run with the same Playwright setup as qa/a11y-responsive.cjs.
const assert = require("node:assert/strict");
const { launch, serve } = require("./browser.cjs");
async function checkFooter(p) {
  const footer = p.locator("footer.site");
  assert(await footer.locator("nav a").first().isVisible(), "Missing footer navigation");
  assert.doesNotMatch(await footer.innerText(), /Experimentierprojekt|experimental project|Nicht kommerziell|Non-commercial|erfundene Zahlen|invented figures/i);
}

// Check actual animation starts, including the pseudo-elements on the hero.
// The English dictionary can arrive after the initial CSS has been applied.
async function checkReplay(browser, base, width) {
  const ctx = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: "no-preference" });
  try {
    const p = await ctx.newPage();
    p.setDefaultTimeout(10000);
    await p.addInitScript(() => {
      window.entrances = [];
      document.addEventListener("animationstart", e => {
        if (e.animationName === "peek" || e.animationName === "pen-line") {
          window.entrances.push([document.documentElement.lang, e.animationName]);
        }
      });
    });
    const entrance = async lang => {
      await p.waitForFunction(l => ["peek", "pen-line"].every(name =>
        window.entrances.some(([language, effect]) => language === l && effect === name)), lang);
      assert(await p.evaluate(l => window.entrances.every(([language]) => language === l), lang));
      await p.evaluate(() => { window.entrances.length = 0; });
    };
    const toggle = async lang => {
      await p.locator("header .lang").click();
      await p.waitForFunction(l => document.documentElement.lang === l, lang);
      await entrance(lang);
    };
    await p.goto(base + "index.html?lang=en");
    await entrance("en");
    await toggle("de");
    const button = p.locator("#run");
    assert.equal(await button.textContent(), "Gegenprobe machen");
    await button.click();
    await button.click();
    assert.equal(await button.textContent(), "Noch einmal");
    await toggle("en");
    await p.getByRole("button", { name: "Skip to the result", exact: true }).waitFor();
    // Interrupt an active replay. Only the new sequence may announce a result.
    await toggle("de");
    await p.getByRole("button", { name: "Zum Ergebnis", exact: true }).waitFor();
    await p.getByRole("button", { name: "Noch einmal", exact: true }).waitFor();
    assert.match(await p.locator("#status").textContent(), /38,00/);
    assert.equal(await p.locator("html").getAttribute("data-step"), null);
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  } finally { await ctx.close(); }
}

(async () => {
  const srv = await serve();
  const browser = await launch();
  try {
    for (const width of [390, 1440]) await checkReplay(browser, srv.base, width);
    for (const width of [320, 390, 640, 768, 1024, 1348, 1440]) {
      const ctx = await browser.newContext({ viewport: { width, height: 844 } });
      const p = await ctx.newPage();
      const images = [];
      p.on("request", r => { if (r.url().endsWith(".webp")) images.push(r.url().split("/").pop()); });
      await p.goto(srv.base + "index.html?lang=en");
      await p.locator("#run").waitFor();
      await p.waitForFunction(() => document.documentElement.lang === "en" && document.documentElement.dataset.ready);
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true, "Landing overflows at " + width);
      await checkFooter(p);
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
    // Every public route in both languages, including the longest illustrated demo.
    for (const width of [320, 390, 768, 1024, 1440]) {
      const ctx = await browser.newContext({ viewport: { width, height: 844 } });
      const p = await ctx.newPage();
      const pageErrors = [], policyErrors = [];
      p.on("pageerror", e => pageErrors.push(e.message));
      p.on("console", m => {
        if (/Content Security Policy|Refused to load/i.test(m.text())) policyErrors.push(m.text());
      });
      for (const lang of ["de", "en"]) {
        for (const path of ["demo.html", "app.html", "impressum.html", "404.html"]) {
          await p.goto(srv.base + path + "?lang=" + lang + (path === "demo.html" ? "&fall=hospitality-9-lines" : ""));
          await p.waitForFunction(l => document.documentElement.lang === l && !document.documentElement.classList.contains("i18n-wait"), lang);
          await checkFooter(p);
          if (path === "app.html") {
            assert.equal(await p.locator('#demos [aria-pressed="true"]').getAttribute("data-demo"), "overcharged");
            assert(await p.locator("#exampleBanner").isVisible());
            assert.equal(await p.locator(".form .table-scroll").evaluate(el => el.scrollWidth <= el.clientWidth + 1), true, "Invoice fields overflow at " + width);
            await p.locator("#check").click();
            await p.locator("#resultStep").waitFor();
          }
          if (path === "demo.html") {
            await p.locator(".letter details").evaluate(el => { el.open = true; });
          }
          const dimensions = await p.evaluate(() => ({
            viewport: document.documentElement.clientWidth, page: document.documentElement.scrollWidth,
            missingImages: [...document.images].filter(el => el.complete && el.naturalWidth === 0).length,
            duplicateIds: document.querySelectorAll("[id]").length !== new Set([...document.querySelectorAll("[id]")].map(e => e.id)).size,
          }));
          assert(dimensions.page <= dimensions.viewport + 1, path + " overflows at " + width + " (" + lang + "): " + JSON.stringify(dimensions));
          assert.equal(dimensions.missingImages, 0, path + " has broken images");
          assert.equal(dimensions.duplicateIds, false, path + " has duplicate element IDs");
        }
      }
      assert.deepEqual(pageErrors, [], "Script errors at " + width);
      assert.deepEqual(policyErrors, [], "CSP errors at " + width);
      await ctx.close();
    }

    // Accessibility and graceful degradation: the static documents remain readable.
    for (const opts of [{ reducedMotion: "reduce" }, { javaScriptEnabled: false }]) {
      const ctx = await browser.newContext(opts);
      const p = await ctx.newPage();
      await p.goto(srv.base + "index.html?lang=de");
      assert(await p.locator("h1").isVisible());
      assert(await p.locator(".hero .demo").isVisible());
      assert(await p.locator("#run").isHidden());
      if (opts.reducedMotion) {
        await p.locator("header .lang").click();
        await p.waitForFunction(() => document.documentElement.lang === "en");
        assert(await p.locator("#run").isHidden());
        assert.equal(await p.locator("html").getAttribute("data-step"), null);
      }
      await p.goto(srv.base + "demo.html?lang=de");
      assert(await p.locator("#ergebnis .summary").isVisible());
      await ctx.close();
    }

    const ctx = await browser.newContext();
    const p = await ctx.newPage();
    await p.goto(srv.base + "demo.html?lang=en&fall=constructor");
    await p.waitForSelector("#ergebnis .summary");
    assert.equal(await p.locator("[data-fall][aria-current]").getAttribute("data-fall"), "butter-simple");
    await p.locator('[data-fall="hospitality-9-lines"]').click();
    assert.match(await p.locator(".lang").getAttribute("href"), /fall=hospitality-9-lines/);
    await p.locator(".letter summary").click();
    await p.locator("header .lang").click();
    await p.waitForFunction(() => document.documentElement.lang === "de");
    assert.equal(await p.locator(".letter details[open]").count(), 1);
    assert.equal(await p.locator('[data-fall][aria-current]').getAttribute("data-fall"), "hospitality-9-lines");
    await p.goto(srv.base + "app.html?lang=de");
    await p.locator("#check").click();
    await p.locator("#resultStep").waitFor();
    assert(await p.locator("#lines input.off").count(), "Expected an example discrepancy");
    await p.locator("#complaint").fill("Testentwurf");
    await p.locator("header .lang").click();
    await p.waitForFunction(() => document.documentElement.lang === "en");
    assert.equal(await p.locator("#complaint").inputValue(), "Testentwurf");
    assert.match(await p.locator("#resultBox .summary").innerText(), /€38\.00/);
    await p.locator("#net").fill("999");
    assert(await p.locator("#exampleBanner").isHidden());
    assert.equal(await p.locator('#demos [aria-pressed="true"]').count(), 0);
    assert(await p.locator("#resultStep").isHidden());
    assert.equal(await p.locator("#lines input.off, #lines input.hand").count(), 0);
    await p.locator('[data-demo="next-week"]').click();
    assert.equal(await p.locator('#demos [aria-pressed="true"]').getAttribute("data-demo"), "next-week");
    assert((await p.locator("#exampleNote").innerText()).trim().length > 0);
    await p.locator("#newCheck").click();
    assert.equal(await p.locator("#exampleNote").innerText(), "");
    assert.equal(await p.locator('#lines [data-key="item"]:focus').count(), 1);
    await p.locator("#check").click();
    assert(await p.locator("#error").isVisible());
    await p.locator("#addLine").click();
    assert(await p.locator("#error").isHidden());
    assert.equal(await p.locator('#lines tbody tr:last-child [data-key="item"]:focus').count(), 1);
    await p.locator("#lines .rm-btn").last().click();
    assert.equal(await p.locator("#lines tbody tr").count(), 1);
    assert.equal(await p.locator('#lines [data-key="item"]:focus').count(), 1);
    await p.setViewportSize({ width: 320, height: 800 });
    await p.goto(srv.base + "demo.html?lang=en&fall=unresolved-no-delivery-note");
    const editor = p.locator(".delivery-edit");
    const amount = editor.locator("input").first();
    const state = () => p.locator(".result[data-state]").getAttribute("data-state");
    await amount.waitFor();
    assert.equal(await state(), "check-by-hand");
    await editor.getByText("18 kg", { exact: true }).click();
    assert.match(await p.locator("#ergebnis .summary").innerText(), /€12\.20/);
    await editor.getByText("20 kg", { exact: true }).click();
    assert.equal(await state(), "ok");
    await editor.getByText("Note missing").click();
    assert.equal(await state(), "check-by-hand");
    await amount.fill("0");
    assert.match(await p.locator("#ergebnis .summary").innerText(), /€122\.00/);
    for (const raw of ["21", "-1", "1.1234", ""]) {
      await amount.fill(raw);
      assert.equal(await state(), "check-by-hand");
    }
    await amount.fill("18,5");
    assert.equal(await state(), "overcharged");
    await p.locator("header .lang").click();
    await p.waitForFunction(() => document.documentElement.lang === "de");
    assert.equal(await amount.inputValue(), "18,5");
    assert.match(await editor.innerText(), /Gelieferte Menge/);
    assert.match(await p.locator("#ergebnis .summary").innerText(), /9,15/);
    assert(await editor.evaluate(el => el.scrollWidth <= el.clientWidth &&
      [...el.querySelectorAll("input,button")].every(e => e.offsetHeight >= 44)));
    await p.goto(srv.base + "app.html?lang=en");
    const source = p.locator('#lines [data-key="deliveredQty"]').first();
    await source.fill("");
    await p.locator('#lines [data-key="deliveryUnit"]').first().fill("");
    await p.locator("#check").click();
    await amount.fill("20");
    assert.equal(await source.inputValue(), "20");
    assert.equal(await state(), "check-by-hand");
    await editor.locator("input").last().fill("kg");
    assert.match(await p.locator("#resultBox .summary").innerText(), /€38\.00/);
    await amount.fill("");
    assert.equal(await source.inputValue(), "");
    assert.equal(await state(), "check-by-hand");
    await amount.fill("18");
    assert.match(await p.locator("#resultBox .summary").innerText(), /€50\.20/);
    await p.locator("#complaint").fill("Custom letter");
    assert(await amount.isDisabled());
    assert.equal(await p.locator("#complaint").inputValue(), "Custom letter");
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
