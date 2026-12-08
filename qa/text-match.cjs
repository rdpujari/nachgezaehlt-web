// Every element with data-amount must show that amount in its own visible text, in the page's language:
// German 1.234,56 in German, English 1,234.56 in English. In English, no amount in German format may be left
// anywhere on the page, except in text marked lang="de" (the letter to a German supplier).
// Runs the landing reveal to its end first, then the demo for all four fixtures, in German and English.
// Negative controls: an element whose marked amount differs from its text must be reported, and so must a
// German amount planted in the English page.
//   node qa/text-match.cjs
const { launch, serve, FIXTURES, revealAll } = require("./browser.cjs");

function scan() {
  const en = document.documentElement.lang === "en";
  const marked = [...document.querySelectorAll("[data-amount]")].map((e) => {
    const a = Number(e.dataset.amount);
    const s = Math.abs(a).toLocaleString(en ? "en-GB" : "de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const t = e.textContent.replace(/\s+/g, " ");
    return { ok: t.includes(s), a, t: t.trim().slice(0, 70) };
  });
  if (!en) return marked;
  // English: any amount still in German format (outside German text) is a miss.
  const copy = document.body.cloneNode(true);
  for (const x of copy.querySelectorAll('[lang="de"], script, noscript, style')) x.remove();
  const left = copy.textContent.replace(/\s+/g, " ").match(/[−-]?\d{1,3}(?:\.\d{3})*,\d{2} ?€/g) || [];
  return [...marked, ...left.map((x) => ({ ok: false, a: "German format", t: x }))];
}

(async () => {
  const srv = await serve();
  const b = await launch();
  const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  let fails = 0, n = 0;
  const pages = [["index.html", ""], ...FIXTURES.map((x) => ["demo.html", "?fall=" + x])];
  for (const lang of ["de", "en"]) for (const [f, q] of pages) {
    await p.goto(srv.base + f + (q ? q + "&" : "?") + "lang=" + lang);
    await p.waitForTimeout(400);
    await revealAll(p);
    const r = await p.evaluate(scan);
    n += r.length; const bad = r.filter((x) => !x.ok); fails += bad.length;
    console.log(`${f}${q} [${lang}]: ${r.length} marked, ${bad.length ? "MISMATCH: " + bad.slice(0, 3).map((x) => `${x.a} in "${x.t}"`).join(" | ") : "all shown as marked"}`);
  }
  // The app with totals that don't add up (the dairy example, net 228,50): the possible discrepancy and its parts.
  for (const lang of ["de", "en"]) {
    await p.goto(srv.base + "app.html?lang=" + lang); await p.waitForTimeout(400);
    await p.click("[data-demo=overcharged]"); await p.waitForTimeout(150);
    await p.evaluate(() => { const n = document.getElementById("net"); n.value = "228.50"; n.dispatchEvent(new Event("input", { bubbles: true })); });
    await p.click("#check"); await p.waitForTimeout(500);
    const r = await p.evaluate(scan);
    const unconfirmed = await p.evaluate(() => !!document.querySelector('#resultBox .maybe [data-role="overcharge"]'));
    if (!unconfirmed) r.push({ ok: false, a: "no amount", t: "the possible discrepancy carries no marked amount" });
    n += r.length; const bad = r.filter((x) => !x.ok); fails += bad.length;
    console.log(`app.html, totals wrong [${lang}]: ${r.length} marked, ${bad.length ? "MISMATCH: " + bad.slice(0, 3).map((x) => `${x.a} in "${x.t}"`).join(" | ") : "all shown as marked"}`);
  }
  // Negative controls
  await p.goto(srv.base + "index.html"); await p.waitForTimeout(300);
  await p.evaluate(() => { document.querySelector('[data-diff="butter-price"]').dataset.amount = "7"; });
  const caught1 = (await p.evaluate(scan)).some((x) => !x.ok);
  console.log(`negative control (marked 7, text says 6,00 €): ${caught1 ? "caught" : "NOT CAUGHT"}`);
  await p.goto(srv.base + "index.html?lang=en"); await p.waitForTimeout(400);
  await p.evaluate(() => { const b = document.querySelector(".rich-say"); b.textContent += " 6,00 €"; });
  const caught2 = (await p.evaluate(scan)).some((x) => !x.ok);
  console.log(`negative control (6,00 € planted in the English page): ${caught2 ? "caught" : "NOT CAUGHT"}`);
  const caught = caught1 && caught2;
  await b.close(); await srv.close();
  if (!caught) fails++;
  console.log(fails ? `RESULT: ${fails} of ${n} marked amounts not shown as marked (or the control was missed)` : `RESULT: all ${n} marked amounts match their visible text in the page's language, and both planted errors are caught`);
  process.exitCode = fails ? 1 : 0;
})();
