// The evidence contract, ported from the design stage to the final pages.
// For every case on a page (an element with data-case, or a finding card with data-component-of):
//   - each arithmetic row (data-qty, data-price, data-amount): quantity × price = amount, to the cent;
//   - each overcharge part (data-diff + data-amount) equals the rules' own part for that line (checkLine);
//   - the parts add up to the headline (data-role="overcharge");
//   - billed − owed = overcharge; status, headline, billed and owed equal the pinned engine values;
//   - the headline of the hero and of the demo result is in the first view; no sideways scroll.
// Runs on the landing page and on the demo for all four fixtures, at 1440×900 and 390×844; and on the app with
// totals that don't add up: the rows and parts hold, they add up to the possible discrepancy, nothing is owed, red or ruled.
// Negative control: a wrong amount planted in the landing page must make the check fail.
//   node qa/evidence-check.cjs
const { launch, serve, engine, FIXTURES, EXPECT, VIEWS } = require("./browser.cjs");

const c = (x) => Math.round(Number(x) * 100);
const slug = (s) => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

async function engineParts() {
  const { checkLine } = await engine();
  const { FIXTURES: inputs } = await import(require("node:url").pathToFileURL(require("node:path").join(__dirname, "..", "site", "fixtures.js")).href);
  const parts = {};
  for (const [name, input] of Object.entries(inputs)) {
    parts[name] = {};
    input.lines.forEach((line, i) => {
      const r = checkLine(line, i);
      if (r.quantityCents > 0) parts[name][`${slug(line.item)}-quantity`] = r.quantityCents;
      if (r.priceCents > 0) parts[name][`${slug(line.item)}-price`] = r.priceCents;
    });
  }
  return parts;
}

function collect() {
  const num = (el) => (el && el.dataset.amount !== undefined ? Number(el.dataset.amount) : null);
  const vis = (el) => { if (!el) return false; const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0.05; };
  const scopes = [...document.querySelectorAll("[data-case], [data-component-of]")];
  return {
    overflowX: document.documentElement.scrollWidth > innerWidth + 1,
    // the closing stamp's figures (20 kg, 6,10 €, 122,00 €), read from what is shown, not from the attributes alone
    closings: [...document.querySelectorAll("[data-closing-of]")].map((s) => {
      const owed = s.querySelector('[data-role="owed-net"]');
      return {
        name: s.dataset.closingOf, owed: num(owed), owedShown: owed ? Number(owed.textContent.replace(/[^\d,.]/g, "").replace(/\.(?=\d{3})/g, "").replace(",", ".")) : null,
        figs: Object.fromEntries([...s.querySelectorAll("[data-fig]")].map((e) => [e.dataset.fig, Number(e.textContent.replace(/[^\d,.]/g, "").replace(",", "."))])),
      };
    }),
    scopes: scopes.map((s) => {
      const head = s.querySelector('[data-role="overcharge"]');
      const hr = head && head.getBoundingClientRect();
      return {
        name: s.dataset.case || null,
        componentOf: s.dataset.componentOf || null,
        needsFirstView: s.matches(".hero, .result"),
        isHero: s.matches(".hero"),
        state: s.dataset.state || null,
        over: num(head),
        headInFirstView: !!head && vis(head) && hr.top >= 0 && hr.bottom <= innerHeight,
        billed: num(s.querySelector('[data-role="billed-net"]')),
        owed: num(s.querySelector('[data-role="owed-net"]')),
        rows: [...s.querySelectorAll("[data-qty][data-price][data-amount]")].map((r) => ({ q: Number(r.dataset.qty), p: Number(r.dataset.price), a: Number(r.dataset.amount), t: r.textContent.trim().replace(/\s+/g, " ").slice(0, 50) })),
        diffs: [...s.querySelectorAll("[data-diff][data-amount]")].map((r) => ({ key: r.dataset.diff, a: Number(r.dataset.amount) })),
        // the figures on the sheets themselves (25 kg, 6,40 €, 20 kg, 6,10 €), read from their visible text
        figs: Object.fromEntries([...s.querySelectorAll("[data-fig]")].map((e) => [e.dataset.fig, Number(e.textContent.replace(/[^\d,]/g, "").replace(",", "."))])),
        inv: Object.fromEntries([["net", "inv-net"], ["vat", "inv-vat"], ["gross", "inv-gross"]].map(([k, r]) => [k, num(s.querySelector('[data-role="' + r + '"]'))])),
      };
    }),
  };
}

function judge(d, parts, wantClosing) {
  const probs = [];
  if (d.overflowX) probs.push("horizontal overflow");
  if (!d.scopes.length) probs.push("no case marked on the page");
  if (wantClosing) {
    // the closing's stamp: 20 kg × 6,10 € = 122,00 €, the same figures as the hero's sheets, and the engine's owed amount
    const exp = EXPECT["butter-simple"], hero = d.scopes.find((s) => s.isHero), cl = d.closings.filter((x) => x.name === "butter-simple");
    if (cl.length !== 1) probs.push("closing: the stamp for the butter example is not on the page");
    else {
      const x = cl[0], f = x.figs;
      if (!["delivered-qty", "agreed-price"].every((k) => Number.isFinite(f[k]))) probs.push("closing: the figures 20 kg and 6,10 € are not marked");
      else {
        if (hero && (f["delivered-qty"] !== hero.figs["delivered-qty"] || f["agreed-price"] !== hero.figs["agreed-price"])) probs.push(`closing: figures ${f["delivered-qty"]} / ${f["agreed-price"]} differ from the hero's`);
        if (Math.round(f["delivered-qty"] * f["agreed-price"] * 100) !== c(exp.owed)) probs.push(`closing: ${f["delivered-qty"]} × ${f["agreed-price"]} ≠ owed ${exp.owed}`);
      }
      if (x.owed === null || c(x.owed) !== c(exp.owed) || c(x.owedShown) !== c(exp.owed)) probs.push(`closing: owed ${x.owed} / shown ${x.owedShown} ≠ ${exp.owed}`);
    }
  }
  for (const s of d.scopes) {
    const id = s.name || `part of ${s.componentOf}`;
    const fx = s.name || s.componentOf;
    const exp = EXPECT[fx];
    if (!exp) { probs.push(`${id}: unknown case`); continue; }
    for (const r of s.rows) if (Math.round(r.q * r.p * 100) !== c(r.a)) probs.push(`${id}: row ${r.q} × ${r.p} ≠ ${r.a} ("${r.t}")`);
    for (const x of s.diffs) {
      const want = parts[fx][x.key];
      if (want === undefined) probs.push(`${id}: ${x.key} is not a part the rules found`);
      else if (want !== c(x.a)) probs.push(`${id}: ${x.key} shows ${x.a}, the rules say ${want / 100}`);
    }
    if (s.componentOf) { if (!s.diffs.length) probs.push(`${id}: no marked part`); continue; }
    if (s.state !== null && s.state !== exp.state) probs.push(`${id}: state ${s.state} ≠ ${exp.state}`);
    if (exp.over !== null && c(s.over) !== c(exp.over)) probs.push(`${id}: headline ${s.over} ≠ ${exp.over}`);
    if (exp.over === null && s.over !== null) probs.push(`${id}: shows an amount although the rules give none`);
    if (exp.over && s.needsFirstView && !s.headInFirstView) probs.push(`${id}: headline not in the first view`);
    if (c(s.billed) !== c(exp.billed)) probs.push(`${id}: billed ${s.billed} ≠ ${exp.billed}`);
    if (exp.owed !== null && c(s.owed) !== c(exp.owed)) probs.push(`${id}: owed ${s.owed} ≠ ${exp.owed}`);
    if (exp.owed === null && s.owed !== null) probs.push(`${id}: shows an owed amount although a document is missing`);
    if (exp.owed !== null && exp.over !== null && c(s.billed) - c(s.owed) !== c(s.over)) probs.push(`${id}: billed − owed ≠ overcharge`);
    // the same part shown twice (the stamp's split and the arithmetic on the copy) must agree; each part counts once
    const byKey = {};
    for (const x of s.diffs) { if (byKey[x.key] !== undefined && byKey[x.key] !== c(x.a)) probs.push(`${id}: ${x.key} shown as ${byKey[x.key] / 100} and as ${x.a}`); byKey[x.key] = c(x.a); }
    if (fx === "butter-simple" && s.isHero) {
      const f = s.figs, v = s.inv;
      if (!["billed-qty", "billed-price", "delivered-qty", "agreed-price"].every((k) => Number.isFinite(f[k]))) probs.push(`${id}: the figures on the sheets (25 kg, 6,40 €, 20 kg, 6,10 €) are not marked`);
      else {
        const quantity = Math.round((f["billed-qty"] - f["delivered-qty"]) * f["billed-price"] * 100);
        const price = Math.round(f["delivered-qty"] * (f["billed-price"] - f["agreed-price"]) * 100);
        if (quantity !== parts[fx]["butter-quantity"]) probs.push(`${id}: the sheets' figures give a quantity part of ${quantity / 100}, the rules ${parts[fx]["butter-quantity"] / 100}`);
        if (price !== parts[fx]["butter-price"]) probs.push(`${id}: the sheets' figures give a price part of ${price / 100}, the rules ${parts[fx]["butter-price"] / 100}`);
        if (Math.round(f["billed-qty"] * f["billed-price"] * 100) !== c(exp.billed)) probs.push(`${id}: 25 kg × 6,40 € ≠ billed ${exp.billed}`);
        if (Math.round(f["delivered-qty"] * f["agreed-price"] * 100) !== c(exp.owed)) probs.push(`${id}: 20 kg × 6,10 € ≠ owed ${exp.owed}`);
      }
      if (v.net === null || v.vat === null || v.gross === null) probs.push(`${id}: net, VAT and gross on the invoice are not marked`);
      else {
        if (c(v.net) !== c(exp.billed)) probs.push(`${id}: invoice net ${v.net} ≠ billed ${exp.billed}`);
        if (c(v.vat) !== Math.round(c(v.net) * 0.07)) probs.push(`${id}: VAT ${v.vat} is not 7 % of ${v.net}`);
        if (c(v.gross) !== c(v.net) + c(v.vat)) probs.push(`${id}: gross ${v.gross} ≠ net + VAT`);
      }
    }
    if (exp.over) {
      const sum = Object.values(byKey).reduce((t, x) => t + x, 0);
      if (!s.diffs.length) probs.push(`${id}: no overcharge parts marked data-diff`);
      else if (sum !== c(exp.over)) probs.push(`${id}: parts add up to ${sum / 100}, headline ${exp.over}`);
    } else if (s.diffs.length) probs.push(`${id}: overcharge parts on a case without overcharge`);
  }
  return probs;
}

(async () => {
  const parts = await engineParts();
  const srv = await serve();
  const b = await launch();
  let fails = 0;
  const pages = [["index.html", null], ...FIXTURES.map((f) => ["demo.html", f])];
  for (const [file, fx] of pages) for (const [vname, v] of Object.entries(VIEWS)) {
    const ctx = await b.newContext(v); const p = await ctx.newPage(); const errs = [];
    p.on("pageerror", (e) => errs.push("JS " + e.message));
    await p.goto(srv.base + file + (fx ? `?fall=${fx}` : ""));
    await p.waitForTimeout(600);
    const d = await p.evaluate(collect);
    const probs = [...errs, ...judge(d, parts, file === "index.html")];
    if (fx && !d.scopes.some((s) => s.name === fx)) probs.push(`the result for ${fx} is not on the page`);
    if (probs.length) fails++;
    console.log(`${file}${fx ? "?fall=" + fx : ""} [${vname}] cases=${d.scopes.length} rows=${d.scopes.reduce((t, s) => t + s.rows.length, 0)} ${probs.length ? "FAIL: " + probs.join("; ") : "ok"}`);
    await ctx.close();
  }

  // Totals that don't add up, in the app (the dairy example, net 228,50): every row still holds, each part is the
  // rules' own, the parts add up to the possible discrepancy, and nothing is owed, red or ruled off as a checked total.
  const { checkLine } = await engine();
  const { DEMOS } = await import(require("node:url").pathToFileURL(require("node:path").join(__dirname, "..", "site", "demo.js")).href);
  const dairy = DEMOS.find((d) => d.id === "overcharged");
  const dairyParts = {};
  dairy.lines.forEach((line, i) => {
    const r = checkLine(line, i);
    if (r.quantityCents > 0) dairyParts[`${slug(line.item)}-quantity`] = r.quantityCents;
    if (r.priceCents > 0) dairyParts[`${slug(line.item)}-price`] = r.priceCents;
  });
  const dairyOver = Object.values(dairyParts).reduce((a, x) => a + x, 0);
  const judgeOpen = (d, extra) => {
    const probs = [...extra];
    if (d.overflowX) probs.push("horizontal overflow");
    const s = d.scopes[0];
    if (!s) return ["no result on the page"];
    for (const r of s.rows) if (Math.round(r.q * r.p * 100) !== c(r.a)) probs.push(`row ${r.q} × ${r.p} ≠ ${r.a} ("${r.t}")`);
    for (const x of s.diffs) if (dairyParts[x.key] !== c(x.a)) probs.push(`${x.key} shows ${x.a}, the rules say ${(dairyParts[x.key] ?? 0) / 100}`);
    const sum = s.diffs.reduce((t, x) => t + c(x.a), 0);
    if (!s.diffs.length || sum !== dairyOver) probs.push(`parts add up to ${sum / 100}, the rules ${dairyOver / 100}`);
    if (c(s.over) !== dairyOver) probs.push(`possible discrepancy ${s.over} ≠ ${dairyOver / 100}`);
    if (s.owed !== null) probs.push("an owed amount although the totals are wrong");
    if (c(s.billed) !== c(228.5)) probs.push(`billed ${s.billed} ≠ 228.5`);
    return probs;
  };
  for (const [vname, v] of Object.entries(VIEWS)) {
    const ctx = await b.newContext(v); const p = await ctx.newPage(); const errs = [];
    p.on("pageerror", (e) => errs.push("JS " + e.message));
    await p.goto(srv.base + "app.html"); await p.waitForTimeout(400);
    if (vname === "mobile" && !(await p.isVisible("[data-demo=overcharged]"))) await p.click(".sample-list summary"); // folded on a phone since V3
    await p.click("[data-demo=overcharged]"); await p.waitForTimeout(150);
    await p.evaluate(() => { const n = document.getElementById("net"); n.value = "228.50"; n.dispatchEvent(new Event("input", { bubbles: true })); });
    await p.click("#check"); await p.waitForTimeout(500);
    const d = await p.evaluate(collect);
    const marks = await p.evaluate(() => ({ red: !!document.querySelector("#resultBox .over"), rule: !!document.querySelector("#resultBox .sum"), label: document.getElementById("resultBox").textContent.includes("Mögliche Abweichung – noch nicht bestätigt") }));
    const probs = judgeOpen(d, [...errs, ...(marks.red ? ["a red amount"] : []), ...(marks.rule ? ["a double rule"] : []), ...(marks.label ? [] : ["no label"])]);
    if (probs.length) fails++;
    console.log(`app.html, totals wrong [${vname}] rows=${d.scopes[0] ? d.scopes[0].rows.length : 0} ${probs.length ? "FAIL: " + probs.join("; ") : "ok"}`);
    if (vname === "desktop") { // negative control: a part planted as 7,00 € must be caught
      await p.evaluate(() => { const el = document.querySelector('#resultBox [data-diff="butter-price"]'); el.dataset.amount = "7"; });
      const caught = judgeOpen(await p.evaluate(collect), []).length > 0;
      console.log(`negative control (7,00 € planted in the app's possible discrepancy): ${caught ? "caught" : "NOT CAUGHT"}`);
      if (!caught) fails++;
    }
    await ctx.close();
  }

  // Negative control: plant 7,00 € instead of 6,00 € on the landing page's price part.
  const ctx = await b.newContext(VIEWS.desktop); const p = await ctx.newPage();
  await p.goto(srv.base + "index.html"); await p.waitForTimeout(400);
  await p.evaluate(() => { const el = document.querySelector('.hero [data-diff="butter-price"]'); el.dataset.amount = "7"; el.textContent = "7,00 €"; });
  const planted = judge(await p.evaluate(collect), parts);
  // a figure planted on a sheet (21 kg delivered instead of 20) must break the tie to the rules' parts
  await p.goto(srv.base + "index.html"); await p.waitForTimeout(400);
  await p.evaluate(() => { document.querySelector('[data-fig="delivered-qty"]').textContent = "21 kg"; });
  const plantedFig = judge(await p.evaluate(collect), parts);
  // the closing's figures: a price planted on the stamp, and an owed amount planted in its text
  await p.goto(srv.base + "index.html"); await p.waitForTimeout(400);
  await p.evaluate(() => { document.querySelector('[data-closing-of] [data-fig="agreed-price"]').textContent = "6,20 €"; });
  const plantedClosing = judge(await p.evaluate(collect), parts, true);
  await p.goto(srv.base + "index.html"); await p.waitForTimeout(400);
  await p.evaluate(() => { document.querySelector('[data-closing-of] [data-role="owed-net"]').textContent = "121,00 €"; });
  const plantedOwed = judge(await p.evaluate(collect), parts, true);
  await ctx.close();
  const caught = planted.length > 0 && plantedFig.length > 0 && plantedClosing.length > 0 && plantedOwed.length > 0;
  console.log(`negative control (6,00 € planted as 7,00 € on the landing page): ${caught ? "caught: " + planted.slice(0, 3).join("; ") : "NOT CAUGHT"}`);
  await b.close(); await srv.close();
  if (!caught) fails++;
  console.log(fails ? `RESULT: ${fails} view(s) failed the evidence contract` : "RESULT: evidence contract holds on every view, and the planted error is caught");
  process.exitCode = fails ? 1 : 0;
})();
