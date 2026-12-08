// Renders site/og-image.png (1200 × 630) from the design itself: the site's fonts, CSS and wordmark.
// Re-run after the wordmark in site/brand/ is replaced.   node qa/og-image.cjs
const path = require("node:path");
const { launch, serve } = require("./browser.cjs");

const html = (base) => `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><base href="${base}">
<link rel="stylesheet" href="css/base.css"><link rel="stylesheet" href="css/landing.css">
<style>
html,body{width:1200px;height:630px;overflow:hidden}
body{background:var(--paper)}
.og{display:grid;grid-template-columns:560px 1fr;gap:56px;padding:56px 64px 0;height:100%}
.og h1{font-size:56px;line-height:1.04;margin:18px 0 26px;max-width:none}
.og h1 .amt{color:var(--over)}
.og .eyebrow{margin:0}
.og .foot{position:absolute;left:64px;bottom:48px;display:flex;align-items:center;gap:22px}
.og .foot img{height:38px;width:auto}
.og .foot p{font-size:16px;color:var(--ink-2);border-left:1.5px solid var(--ink);padding-left:18px;max-width:30ch;line-height:1.35}
.eyebrow{font-size:15px;font-weight:600;letter-spacing:.02em;color:var(--ink-2);margin-bottom:16px}
.sheet{position:relative;left:auto;top:auto;width:auto;height:auto;transform:none;isolation:auto;padding:18px 26px 18px;border:1px solid rgba(23,21,15,.22);box-shadow:0 1px 0 rgba(23,21,15,.06),0 10px 24px -14px rgba(23,21,15,.35)}
.sheet::before{content:none}
.sheet + .sheet{margin-top:-10px}
.sheet.invoice{background:var(--white);z-index:4}
.sheet.note{background:var(--canary-sheet);z-index:3;margin-left:12px}
.sheet.order{background:var(--green);z-index:2;margin-left:24px}
.sheet.note::before{content:"";position:absolute;top:0;bottom:0;left:-1px;width:7px;background:radial-gradient(circle at 0 4.5px,var(--paper) 2.4px,transparent 2.9px) 0 0/7px 9px repeat-y}
table.lines{width:100%;border-collapse:collapse;font-size:16px}
table.lines th{font-size:14px;font-weight:500;color:var(--ink-2);text-align:right;padding:0 0 5px;border-bottom:1px solid var(--hair)}
table.lines th:first-child,table.lines td:first-child{text-align:left}
table.lines td{padding:8px 0 4px;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
table.lines th + th,table.lines td + td{padding-left:14px}
.form-no{font-size:13px;font-weight:600;letter-spacing:.04em;color:var(--ink-2);text-align:right}
.og .stack{transform:rotate(-1.5deg);transform-origin:50% 0;margin-top:10px}
.og .sheet{padding:18px 22px}
.og .sheet.order .why{display:none}
</style></head><body>
<div class="og">
  <div>
    <p class="eyebrow">Rechnung, Lieferschein, Bestellung</p>
    <h1>Diese Rechnung verlangt <span class="amt">38,00&nbsp;€</span> mehr, als geliefert und vereinbart war.</h1>
  </div>
  <div class="stack">
    <article class="sheet invoice"><header class="sheet-head"><h2>Rechnung</h2><p class="form-no">Blatt 1 von 3 · Beispiel</p></header>
      <table class="lines"><thead><tr><th>Artikel</th><th>Menge</th><th>Preis je kg</th><th>Netto</th></tr></thead><tbody><tr><td>Butter</td><td>25&nbsp;kg</td><td>6,40&nbsp;€</td><td>160,00&nbsp;€</td></tr></tbody></table></article>
    <article class="sheet note"><header class="sheet-head"><h2>Lieferschein</h2><p class="form-no">Blatt 2 von 3</p></header>
      <table class="lines"><tbody><tr><td>Butter</td><td><span class="press">25&nbsp;kg</span><strong class="typed">20&nbsp;kg</strong></td></tr></tbody></table>
      <p class="calc"><span class="what">Berechnet, nicht geliefert</span><span class="num">5&nbsp;kg × 6,40&nbsp;€ = <b class="over">32,00&nbsp;€</b></span></p></article>
    <article class="sheet order"><header class="sheet-head"><h2>Bestellung</h2><p class="form-no">Blatt 3 von 3</p></header>
      <p class="calc"><span class="what">Über dem vereinbarten Preis</span><span class="num">20&nbsp;kg × 0,30&nbsp;€ = <b class="over">6,00&nbsp;€</b></span></p></article>
  </div>
  <div class="foot"><img src="brand/wordmark.svg" alt=""><p>Ein unabhängiges Experimentierprojekt. Beispiel mit erfundenen Zahlen.</p></div>
</div></body></html>`;

(async () => {
  const srv = await serve();
  const b = await launch();
  const p = await (await b.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })).newPage();
  // served from the site's own origin, so the fonts load as on the real pages
  await p.route(srv.base + "__og.html", (route) => route.fulfill({ contentType: "text/html; charset=utf-8", body: html(srv.base) }));
  await p.goto(srv.base + "__og.html", { waitUntil: "networkidle" });
  await p.evaluate(() => document.fonts.ready);
  const file = path.join(__dirname, "..", "site", "og-image.png");
  await p.screenshot({ path: file });
  await b.close(); await srv.close();
  console.log("RESULT: site/og-image.png written (1200 × 630)");
})();
