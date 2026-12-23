// Accessibility, layout and weight checks for every public page, served with the real headers (CSP).
//   1 no sideways scroll at 320, 390, 768, 1024 and 1440 px (landing also after the full reveal)
//   2 every control is 44 × 44 px or more (links inside running text are exempt, as in WCAG 2.5.8)
//   3 skip link first, visible focus on every stop, lang set
//   4 text contrast AA, computed from the real colours (decorative aria-hidden text is excluded and counted), with every
//     folded section open and every entrance animation at its end, so the letter is measured too and no half-faded text is
//   5 reduced motion: the page opens in the completed state, nothing runs, the demo link is the one solid button
//   6 readable without JavaScript
//   7 no request leaves the site, no CSP violation, no script error
//   8 page weight: everything a page loads, at most 300 KB (uncompressed; gzip shown for reference)
//   9 founder numbers: h1 ≤ 86 px at 1440 (the maximum set in V3), red only on amounts, canary ≤ 15 % of the landing's first view
//  10 hero usability: first view at 390 × 844 (example label, headline, stack, 38,00 €, button), keyboard run with a named button and
//     a polite live region, and no layout jump (the button and the 38,00 € do not move between start and end)
//   node qa/a11y-responsive.cjs
const zlib = require("node:zlib");
const { launch, serve, PAGES, revealAll } = require("./browser.cjs");

const WIDTHS = [320, 390, 768, 1024, 1440];
const LIMIT = 300 * 1024;
const INK = "rgb(24, 22, 15)"; // --ink on screen (site/css/base.css), the solid button
let fails = 0;
const out = (ok, msg) => { if (!ok) fails++; console.log(`${ok ? "ok  " : "FAIL"}  ${msg}`); };

function targets() {
  const sel = "a[href], button, summary, input:not([type=hidden]), select, textarea, [role=button]";
  const bad = [];
  for (const el of document.querySelectorAll(sel)) {
    const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    if (r.width === 0 || r.height === 0 || s.visibility === "hidden" || el.closest("[hidden],[aria-hidden=true]")) continue;
    if (el.tagName === "A" && s.display === "inline") {
      const block = el.parentElement.closest("p, li, dd, td, span, small, strong");
      if (block && block.textContent.trim().length > el.textContent.trim().length + 3) continue; // a link in running text
    }
    // a file input, checkbox or radio button: its whole label is the target
    if (["file", "checkbox", "radio"].includes(el.type)) { const label = el.closest("label"); if (label) { const lr = label.getBoundingClientRect(); if (lr.height >= 44 && lr.width >= 44) continue; } }
    if (r.height < 43.5 || r.width < 43.5) bad.push(`${el.tagName.toLowerCase()} "${(el.textContent || el.name || el.id).trim().slice(0, 24)}" ${Math.round(r.width)}×${Math.round(r.height)}`);
  }
  return bad;
}

function contrast() {
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] === undefined ? 1 : p[3] }; };
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const blend = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 });
  function background(el) {
    const layers = [];
    for (let n = el; n; n = n.parentElement) {
      const c = parse(getComputedStyle(n).backgroundColor);
      if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break; }
    }
    let bg = { r: 255, g: 255, b: 255, a: 1 };
    for (const l of layers.reverse()) bg = blend(l, bg);
    return bg;
  }
  const bad = []; let checked = 0, decorative = 0;
  for (const el of document.querySelectorAll("body *")) {
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!own) continue;
    const s = getComputedStyle(el), r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0 || s.visibility === "hidden" || s.display === "none" || el.closest("noscript, title, script, style, [hidden]")) continue;
    if (el.closest("[aria-hidden=true]")) { decorative++; continue; }
    if (el.closest(":disabled")) continue; // disabled controls are exempt (WCAG 1.4.3)
    if (el.closest(".sr") || (r.width <= 1 && r.height <= 1)) continue;
    let opacity = 1; for (let n = el; n; n = n.parentElement) opacity *= Number(getComputedStyle(n).opacity);
    const fg = parse(s.color); fg.a *= opacity;
    const bg = background(el);
    const L1 = lum(blend(fg, bg)), L2 = lum(bg);
    const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const size = parseFloat(s.fontSize), bold = Number(s.fontWeight) >= 700;
    const need = size >= 24 || (size >= 18.66 && bold) ? 3 : 4.5;
    checked++;
    if (ratio < need) bad.push(`"${el.textContent.trim().slice(0, 30)}" ${ratio.toFixed(2)}:1 < ${need}`);
  }
  return { bad, checked, decorative };
}

function redOnlyOnAmounts() {
  const bad = [];
  for (const el of document.querySelectorAll("body *")) {
    const s = getComputedStyle(el);
    if (s.color !== "rgb(158, 27, 36)") continue;
    const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim();
    if (!own) continue;
    const text = el.textContent.replace(/\s+/g, " ").trim();
    if (!/^[−-]?\d{1,3}(\.\d{3})*,\d{2} €$/.test(text) && !/^[−-]?€\d{1,3}(,\d{3})*\.\d{2}$/.test(text)) bad.push(text.slice(0, 40));
  }
  return bad;
}

async function canaryShare(browser, png) {
  const ctx = await browser.newContext(); const p = await ctx.newPage();
  const share = await p.evaluate(async (b64) => {
    const img = new Image(); img.src = "data:image/png;base64," + b64; await img.decode();
    const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
    const g = c.getContext("2d"); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0;
    const refs = [[243, 226, 122], [246, 232, 149]];
    for (let i = 0; i < d.length; i += 4) if (refs.some(([r, gg, b]) => Math.abs(d[i] - r) + Math.abs(d[i + 1] - gg) + Math.abs(d[i + 2] - b) < 30)) n++;
    return n / (c.width * c.height);
  }, png.toString("base64"));
  await ctx.close();
  return share;
}

(async () => {
  const srv = await serve();
  const b = await launch();

  // 1 overflow
  for (const page of PAGES) for (const w of WIDTHS) {
    const ctx = await b.newContext({ viewport: { width: w, height: 800 } }); const p = await ctx.newPage();
    await p.goto(srv.base + page); await p.waitForTimeout(400);
    let o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (page === "index.html" && w <= 390) { await revealAll(p); o = Math.max(o, await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)); }
    if (o > 1) out(false, `${page} at ${w}px: ${o}px sideways scroll`);
    await ctx.close();
  }
  out(true, `no sideways scroll on ${PAGES.length} pages at ${WIDTHS.join(", ")} px (landing also after the reveal) — any failure is listed above`);

  for (const page of PAGES) for (const w of [390, 1440]) {
    const ctx = await b.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 } }); const p = await ctx.newPage();
    const external = [], csp = [], errors = [];
    p.on("request", (r) => { if (!r.url().startsWith(srv.base) && !r.url().startsWith("data:")) external.push(r.url()); });
    p.on("console", (m) => { if (/Content Security Policy|Refused to/i.test(m.text())) csp.push(m.text().slice(0, 120)); });
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(srv.base + page); await p.waitForTimeout(500);
    if (page === "index.html") await revealAll(p);
    if (page === "app.html") { // smoke test: the example runs through the rules and gives a result and a letter
      await p.click("#check"); await p.waitForTimeout(600);
      const s = await p.evaluate(() => ({ verdict: document.getElementById("verdict").textContent, letter: document.getElementById("complaint").value }));
      out(/38,00/.test(s.verdict) && /Butter/.test(s.letter), `app.html [${w}px]: example checked: "${s.verdict.slice(0, 50)}", letter of ${s.letter.length} characters`);
    }
    const where = `${page} [${w}px]`;
    // folded sections open for the checks of targets and contrast, so what a visitor can open is measured as well
    await p.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
    // 2 targets
    const small = await p.evaluate(targets);
    out(!small.length, `${where}: controls 44 px or more${small.length ? ": " + small.slice(0, 4).join("; ") : ""}`);
    // 3 skip link, focus, lang
    const lang = await p.evaluate(() => document.documentElement.lang);
    await p.goto(srv.base + page); await p.waitForTimeout(400);
    await p.keyboard.press("Tab");
    const skip = await p.evaluate(() => { const a = document.activeElement; const id = a && a.getAttribute("href"); return a && a.classList.contains("skip") && id && id.startsWith("#") && !!document.querySelector(id); });
    let noRing = [];
    for (let i = 0; i < 30; i++) {
      const f = await p.evaluate(() => { const a = document.activeElement; if (!a || a === document.body) return null; const s = getComputedStyle(a); return { ok: (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2) || (s.boxShadow !== "none" && a.matches(":focus-visible")), t: (a.textContent || a.name || a.tagName).trim().slice(0, 20) }; });
      if (f && !f.ok) noRing.push(f.t);
      await p.keyboard.press("Tab");
    }
    out(skip && ["de", "en"].includes(lang) && !noRing.length, `${where}: skip link first (${skip}), lang="${lang}", visible focus on 30 tab stops${noRing.length ? ", none on: " + noRing.join(", ") : ""}`);
    // 4 contrast
    await p.evaluate(() => { for (const d of document.querySelectorAll("details")) d.open = true; });
    await p.waitForTimeout(100);
    await p.evaluate(() => { for (const a of document.getAnimations()) try { a.finish(); } catch { /* an endless animation has no end */ } });
    const con = await p.evaluate(contrast);
    out(!con.bad.length, `${where}: contrast AA on ${con.checked} text elements (${con.decorative} decorative aria-hidden excluded)${con.bad.length ? ": " + con.bad.slice(0, 4).join("; ") : ""}`);
    // 9 red only on amounts
    const red = await p.evaluate(redOnlyOnAmounts);
    out(!red.length, `${where}: red only on amounts${red.length ? ": " + red.join("; ") : ""}`);
    // 7 requests
    out(!external.length && !csp.length && !errors.length, `${where}: no third-party request, no CSP violation, no script error${[...external, ...csp, ...errors].length ? ": " + [...external, ...csp, ...errors].slice(0, 3).join(" | ") : ""}`);
    await ctx.close();
  }

  // 5 reduced motion: the page opens in the completed state, nothing runs, no run button, and the demo link is the one solid button
  {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" }); const p = await ctx.newPage();
    await p.goto(srv.base + "index.html"); await p.waitForTimeout(500);
    const r = await p.evaluate((INK) => {
      const demo = document.querySelector(".hero a.demo"), run = document.getElementById("run");
      const res = document.getElementById("result").getBoundingClientRect();
      const top = document.elementFromPoint(res.left + res.width * 0.3, res.top + res.height * 0.35);
      return {
        running: document.getAnimations().filter((x) => x.playState === "running").length, step: document.documentElement.dataset.step ?? null,
        button: !!run && run.getBoundingClientRect().height > 0, solid: getComputedStyle(demo).backgroundColor,
        solidCount: [...document.querySelectorAll(".hero a, .hero button")].filter((x) => x.getBoundingClientRect().height > 0 && getComputedStyle(x).backgroundColor === INK).length,
        inView: res.top >= 0 && res.bottom <= innerHeight, topmost: !!top && !!top.closest("#result"),
      };
    }, INK);
    out(r.running === 0 && r.step === null && !r.button && r.solid === INK && r.solidCount === 1 && r.inView && r.topmost,
      `reduced motion: ${r.running} animations running, completed state (step ${r.step}), run button shown ${r.button}, solid buttons in the hero ${r.solidCount} (the demo link), 38,00 € in view ${r.inView} and topmost ${r.topmost}`);
    await ctx.close();
  }

  // 5b script-failure fallback: if the hero script fails to load (error event) or never answers (3 s), the page must not
  //    stay on the pile without a button: "run" and the step are removed, the completed state and the solid demo link show.
  //    Control: with the script served normally the pile stays and the run button is there.
  for (const [mode, wait] of [["blocked (load error)", 1200], ["stalled (no answer)", 3600], ["served normally", 3600]]) {
    for (const [vw, vh] of [[1440, 900], [390, 844]]) {
      const ctx = await b.newContext({ viewport: { width: vw, height: vh } }); const p = await ctx.newPage();
      if (mode.startsWith("blocked")) await p.route("**/landing.js", (r) => r.abort());
      if (mode.startsWith("stalled")) await p.route("**/landing.js", () => { /* never answered */ });
      await p.goto(srv.base + "index.html", { waitUntil: "commit" }); await p.waitForTimeout(wait);
      const r = await p.evaluate(() => {
        const vis = (el) => !!el && el.getBoundingClientRect().height > 0 && getComputedStyle(el).visibility !== "hidden";
        const demo = document.querySelector(".hero a.demo"), res = document.getElementById("result");
        const rr = res.getBoundingClientRect();
        return { run: document.documentElement.classList.contains("run"), step: document.documentElement.dataset.step ?? null,
          button: vis(document.getElementById("run")), solid: vis(demo) && getComputedStyle(demo).backgroundColor, result: vis(res) && rr.top >= 0 && rr.bottom <= innerHeight,
          sheets: [...document.querySelectorAll(".sheet")].filter(vis).length };
      });
      const failed = !mode.startsWith("served");
      const ok = failed ? !r.run && r.step === null && !r.button && r.solid === INK && r.result && r.sheets === 3 : r.run && r.step === "0" && r.button;
      out(ok, `script ${mode} at ${vw}×${vh}: run ${r.run}, step ${r.step}, run button ${r.button}, demo link solid ${r.solid}, 38,00 € in view ${r.result}, ${r.sheets} sheets${failed ? " (expected: completed state)" : " (expected: the pile and the button)"}`);
      await ctx.close();
    }
  }

  // 6 without JavaScript
  for (const page of PAGES) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false }); const p = await ctx.newPage();
    await p.goto(srv.base + page);
    const r = await p.evaluate(() => {
      const vis = (el) => el && el.getBoundingClientRect().height > 0 && getComputedStyle(el).visibility !== "hidden";
      return { h1: document.querySelector("h1")?.textContent.trim().slice(0, 40), text: document.body.innerText.length,
        sheets: [...document.querySelectorAll(".sheet")].filter(vis).length, result: vis(document.querySelector(".result")),
        hero: document.getElementById("result") ? { r: vis(document.getElementById("result")), solid: getComputedStyle(document.querySelector(".hero a.demo")).backgroundColor, run: vis(document.getElementById("run")) } : null,
        noscript: document.body.innerText.includes("JavaScript") };
    });
    const ok = r.h1 && r.text > 400 && (page !== "index.html" || (r.sheets === 3 && r.hero.r && r.hero.solid === INK && !r.hero.run)) && (page !== "demo.html" || r.result) && (page !== "app.html" || r.noscript);
    out(ok, `without JavaScript, ${page}: "${r.h1}", ${r.text} characters${page === "index.html" ? `, ${r.sheets} of 3 sheets shown, 38,00 € shown ${r.hero.r}, demo link solid ${r.hero.solid}, no run button ${!r.hero.run}` : ""}${page === "demo.html" ? `, result shown: ${r.result}` : ""}${page === "app.html" ? `, says it needs JavaScript: ${r.noscript}` : ""}`);
    await ctx.close();
  }

  // 8 weights
  for (const page of PAGES) {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage();
    const bodies = [];
    p.on("response", async (res) => { try { bodies.push(await res.body()); } catch { /* redirects have no body */ } });
    await p.goto(srv.base + page); await p.waitForLoadState("networkidle"); await p.waitForTimeout(300);
    const raw = bodies.reduce((t, x) => t + x.length, 0);
    const gz = bodies.reduce((t, x) => t + zlib.gzipSync(x).length, 0);
    out(raw <= LIMIT, `weight ${page}: ${(raw / 1024).toFixed(1)} KB in ${bodies.length} files uncompressed (${(gz / 1024).toFixed(1)} KB gzip), limit 300 KB`);
    await ctx.close();
  }

  // 9 founder numbers: heading size, canary share
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } }); const p = await ctx.newPage();
    await p.goto(srv.base + "index.html"); await p.waitForTimeout(800);
    const size = await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector("h1")).fontSize));
    const first = await canaryShare(b, await p.screenshot());
    await revealAll(p);
    await p.evaluate(() => scrollTo(0, 0));
    await p.waitForTimeout(300);
    const after = await canaryShare(b, await p.screenshot());
    if (w === 1440) out(size <= 86, `landing at 1440: h1 ${size} px (limit 86, the maximum set in V3)`);
    out(first <= 0.15, `landing at ${w}×${h}: canary ${(first * 100).toFixed(1)} % of the first view (limit 15 %); ${(after * 100).toFixed(1)} % once the sheets are spread`);
    await ctx.close();
  }

  // 10 hero usability. Replaces the fixed phone bar check: the button now sits above the stack and never moves.
  //    First view at 390 × 844, keyboard run with a named button and a polite live region, and no layout jump.
  {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); const p = await ctx.newPage();
    await p.goto(srv.base + "index.html"); await p.waitForTimeout(700);
    const snap = () => p.evaluate(() => {
      const r = (el) => { const x = el.getBoundingClientRect(); return { x: x.x, y: x.y, top: x.top, bottom: x.bottom }; };
      const res = document.getElementById("result"), rr = res.getBoundingClientRect();
      const hit = document.elementFromPoint(rr.left + rr.width * 0.3, rr.top + rr.height * 0.35);
      return { vh: innerHeight, label: r(document.querySelector(".hero .fine")), h1: r(document.getElementById("h1")), sheet: r(document.querySelector(".invoice")), result: r(res), run: r(document.getElementById("run")), topmost: !!hit && !!hit.closest("#result") };
    });
    const a = await snap();
    const inView = (x) => x.top >= 0 && x.bottom <= a.vh;
    const first = inView(a.label) && inView(a.h1) && a.sheet.top >= 0 && a.sheet.top < a.result.top && inView(a.result) && a.topmost && inView(a.run);
    out(first, `phone first view 390×844: example label ${Math.round(a.label.bottom)}, headline ${Math.round(a.h1.bottom)}, stack from ${Math.round(a.sheet.top)}, 38,00 € bottom ${Math.round(a.result.bottom)} (topmost ${a.topmost}), button bottom ${Math.round(a.run.bottom)} of ${a.vh}`);
    // keyboard: the button is reachable, named, and Enter / Space operate it; the live region is polite and speaks
    let reached = false;
    for (let i = 0; i < 14 && !reached; i++) { await p.keyboard.press("Tab"); reached = await p.evaluate(() => document.activeElement.id === "run"); }
    const named = (await p.getByRole("button", { name: "Gegenprobe machen" }).count()) === 1;
    const live = await p.evaluate(() => document.getElementById("status").getAttribute("aria-live"));
    await p.keyboard.press("Enter"); await p.waitForTimeout(250);
    const mid = await p.evaluate(() => ({ label: document.getElementById("run").textContent, say: document.getElementById("status").textContent, kept: document.activeElement.id === "run", step: document.documentElement.dataset.step }));
    const early = await snap();
    await p.waitForTimeout(1500);
    const mid2 = await snap();
    await p.keyboard.press("Space"); await p.waitForTimeout(300);
    const end = await p.evaluate(() => ({ step: document.documentElement.dataset.step ?? null, say: document.getElementById("status").textContent, kept: document.activeElement.id === "run" }));
    await p.waitForTimeout(1200);
    const again = await p.evaluate(() => document.getElementById("run").textContent);
    const z = await snap();
    out(reached && named && live === "polite" && mid.label === "Zum Ergebnis" && mid.say.length > 20 && mid.kept && end.step === null && /38,00/.test(end.say) && end.kept && again === "Noch einmal",
      `phone keyboard: button reached by Tab (${reached}), named "Gegenprobe machen" (${named}), live region ${live}; Enter starts (label "${mid.label}", says "${mid.say.slice(0, 40)}…"), Space jumps to the end (says "${end.say.slice(0, 28)}…"), then "${again}"`);
    const d = (u, v) => Math.max(Math.abs(u.x - v.x), Math.abs(u.y - v.y));
    const still = [early.run, mid2.run, z.run].every((r) => d(r, a.run) <= 0.5) && [z.result].every((r) => d(r, a.result) <= 3);
    out(still, `phone no layout jump: button moved ${[early.run, mid2.run, z.run].map((r) => d(r, a.run).toFixed(1)).join(", ")} px (during and after the run, limit 0.5), 38,00 € moved ${d(z.result, a.result).toFixed(1)} px between start and end (limit 3)`);
    await ctx.close();
  }

  // 11 the app's rows have names: each remove button and field says which row it belongs to, as the item is typed,
  //    in both languages. Negative control: the old shared name ("Zeile entfernen" on every row) must be caught.
  {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage();
    await p.goto(srv.base + "app.html"); await p.waitForTimeout(500);
    const names = () => p.evaluate(() => [...document.querySelectorAll("#lines tbody tr")].map((tr) => ({ rm: tr.querySelector(".rm-btn").getAttribute("aria-label"), qty: tr.querySelector('[data-key="billedQty"]').getAttribute("aria-label") })));
    const judgeNames = (n, want) => n.length === want.length && n.every((x, i) => x.rm === want[i][0] && x.qty.endsWith(want[i][1])) && new Set(n.map((x) => x.rm)).size === n.length;
    await p.click("#addLine"); await p.waitForTimeout(100);
    const de = await names();
    const deOk = judgeNames(de, [["Zeile ‚Butter‘ entfernen", "‚Butter‘"], ["Zeile ‚Vollmilch‘ entfernen", "‚Vollmilch‘"], ["Zeile ‚Quark‘ entfernen", "‚Quark‘"], ["Zeile 4 entfernen", "Zeile 4"]]);
    await p.locator("#lines tbody tr:nth-child(4) [data-key=item]").fill("Sahne"); await p.waitForTimeout(100);
    const typed = (await names())[3].rm === "Zeile ‚Sahne‘ entfernen";
    await p.click("[data-lang-switch]"); await p.waitForTimeout(500);
    const en = await names();
    const enOk = en[0].rm === "Remove line ‘Butter’" && en[3].rm === "Remove line ‘Sahne’" && en[0].qty === "Invoice: quantity, line ‘Butter’";
    const caught = !judgeNames(de.map((x) => ({ ...x, rm: "Zeile entfernen" })), [["Zeile ‚Butter‘ entfernen", "‚Butter‘"], ["Zeile ‚Vollmilch‘ entfernen", "‚Vollmilch‘"], ["Zeile ‚Quark‘ entfernen", "‚Quark‘"], ["Zeile 4 entfernen", "Zeile 4"]]);
    out(deOk && typed && enOk && caught, `app rows named: "${de[0].rm}", "${de[3].rm}", typed "${typed}", English "${en[0].rm}"; the shared name planted ${caught ? "is caught" : "NOT CAUGHT"}`);
    await ctx.close();
  }

  await b.close(); await srv.close();
  console.log(fails ? `RESULT: ${fails} accessibility, layout or weight check(s) failed` : "RESULT: all accessibility, layout and weight checks passed");
  process.exitCode = fails ? 1 : 0;
})();
