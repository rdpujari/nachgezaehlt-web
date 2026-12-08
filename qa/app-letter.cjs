// The founder's rule in the app itself, in the browser: while the invoice's totals don't add up, nothing is claimed.
// The result, the letter's subject, its text, the copied letter and the PDF carry no total, no "Gutschrift", no
// "Reklamation" and no confirmed verdict, no red amount and no double rule; they carry "Mögliche Abweichung – noch
// nicht bestätigt" instead (English on the screen, German in the letter). Checked with the dairy example and a wrong
// net (lines overcharged, totals wrong), the bakery example and a wrong net (totals wrong only), and the dairy example
// with its totals emptied (totals missing) or with no delivered quantity for one line (a line by hand), in both languages.
// The same holds there: positive verification first, so missing totals or a line by hand also get the neutral request.
// The confirmed path is checked too: the dairy example as it is still writes its claim, word for word as before.
// Negative controls: the confirmed claim, and a claim planted into the wrong-totals letter and result, must be caught.
//   node qa/app-letter.cjs
const fs = require("node:fs");
const { launch, serve } = require("./browser.cjs");

const LABEL = { de: "Mögliche Abweichung – noch nicht bestätigt", en: "Possible discrepancy – not yet confirmed" };
const CLAIM = ["Zusammen sind das", "Gutschrift", "Reklamation", "verlangt mehr", "Zu viel berechnet"];
const CLAIM_EN = ["asks for more", "Overcharged"];

function problems(s, lang) {
  const p = [];
  const screen = s.screen.replace(/<p class="reason">[\s\S]*?<\/p>/g, ""); // a by-hand reason claims nothing
  for (const w of lang === "en" ? [...CLAIM, ...CLAIM_EN] : CLAIM) {
    if (screen.includes(w)) p.push(`result: "${w}"`);
    for (const k of ["subject", "letter", "copied", "pdf", "pdfName"]) if ((s[k] || "").includes(w)) p.push(`${k}: "${w}"`);
  }
  const tokens = [...s.screen.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/));
  if (tokens.includes("over")) p.push("result: a red amount (.over)");
  if (tokens.includes("sum")) p.push("result: a double rule (.sum)");
  if (!s.screen.includes(LABEL[lang])) p.push("result: no label");
  if (!s.card) p.push("no letter shown");
  for (const k of ["letter", "copied", "pdf"]) if (!(s[k] || "").includes(LABEL.de)) p.push(`${k}: no label`);
  if (!/^R(ü|ue)ckfrage/.test(s.subject) || !/^Rueckfrage/.test(s.pdfName || "")) p.push(`subject "${s.subject}", file "${s.pdfName}"`);
  return p;
}

// Runs one example in the app, optionally with another net typed in, and reads everything the owner can send.
async function run(b, base, lang, demo, net, fields = []) {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: base.replace(/\/$/, "") });
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(`${base}app.html?lang=${lang}`); await p.waitForTimeout(400);
  await p.click(`[data-demo=${demo}]`); await p.waitForTimeout(150);
  if (net !== undefined) fields = [["#net", net], ...fields];
  for (const [sel, v] of fields) await p.evaluate(([s, x]) => { const n = document.querySelector(s); n.value = x; n.dispatchEvent(new Event("input", { bubbles: true })); }, [sel, v]);
  await p.click("#check"); await p.waitForTimeout(500);
  const s = await p.evaluate(() => ({
    screen: document.getElementById("resultBox").innerHTML,
    subject: document.getElementById("letterSubj").textContent,
    letter: document.getElementById("complaint").value,
    card: !document.getElementById("letterCard").hidden,
  }));
  if (s.card) {
    await p.click("#copy"); await p.waitForTimeout(150);
    s.copied = (await p.evaluate(() => navigator.clipboard.readText()).catch(() => "")).replace(/\r\n/g, "\n"); // the system clipboard may use CRLF
    const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#downloadPdf")]);
    s.pdfName = dl.suggestedFilename();
    s.pdf = Buffer.from(fs.readFileSync(await dl.path())).toString("latin1").replace(/\x96/g, "–"); // WinAnsi en dash
    s.pdf = [...s.pdf.matchAll(/\((.*)\) Tj/g)].map((m) => m[1]).join(" ");
  }
  s.errors = errors;
  return { s, p, ctx };
}

(async () => {
  const srv = await serve();
  const b = await launch();
  let fails = 0;
  const out = (ok, msg) => { if (!ok) fails++; console.log(`${ok ? "ok  " : "FAIL"}  ${msg}`); };

  for (const lang of ["de", "en"]) {
    for (const [demo, net, what, fields] of [["overcharged", "228.50", "dairy, net 228,50 (lines overcharged, totals wrong)"], ["correct", "49.80", "bakery, net 49,80 (totals wrong only)"],
      ["overcharged", undefined, "dairy, totals emptied (lines overcharged, totals missing)", [["#net", ""], ["#vat", ""], ["#gross", ""]]],
      ["overcharged", undefined, "dairy, no delivered quantity for the quark (lines overcharged, a line by hand)", [['#lines tbody tr:nth-child(3) [data-key="deliveredQty"]', ""]]]]) {
      const { s, ctx } = await run(b, srv.base, lang, demo, net, fields);
      const pr = [...problems(s, lang), ...s.errors.map((e) => "JS " + e)];
      out(!pr.length, `[${lang}] ${what}: ${pr.length ? pr.slice(0, 5).join("; ") : `"${s.subject}", ${s.pdfName}, no claim anywhere, the label on screen and in letter, copy and PDF`}`);
      await ctx.close();
    }
  }

  // The confirmed path: the dairy example as it is. Its claim stays, and the same check must catch it (control 1).
  const { s: claim, ctx: c1 } = await run(b, srv.base, "de", "overcharged");
  out(claim.subject === "Reklamation zu Ihrer Rechnung RE-2026-1187" && claim.pdfName === "Reklamation-RE-2026-1187.pdf" && /Zusammen sind das 38,00 € netto\. Bitte schicken Sie uns dafür eine Gutschrift/.test(claim.letter) && claim.copied.includes(claim.letter),
    `confirmed claim unchanged: "${claim.subject}", ${claim.pdfName}, the total and the request for a credit note`);
  const caught1 = problems(claim, "de").length >= 5;
  await c1.close();

  // The confirmed path through the price memory: remember the dairy's prices, then check the week after.
  // The remembered 6,10 € is filled into the line, so the rows show the rules' cents and the claim stands.
  {
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await ctx.newPage();
    await p.goto(`${srv.base}app.html`); await p.waitForTimeout(400);
    await p.click("#check"); await p.waitForTimeout(400);
    await p.click("#remember"); await p.waitForTimeout(150);
    await p.click("[data-demo=next-week]"); await p.waitForTimeout(200);
    await p.click("#check"); await p.waitForTimeout(500);
    const s = await p.evaluate(() => ({ subject: document.getElementById("letterSubj").textContent, letter: document.getElementById("complaint").value,
      red: !!document.querySelector("#resultBox .over"), rule: !!document.querySelector("#resultBox .sum") }));
    out(s.subject === "Reklamation zu Ihrer Rechnung RE-2026-1254" && /Zusammen sind das 6,00 € netto/.test(s.letter) && s.red && s.rule,
      `price memory, a week later: "${s.subject}", the total of 6,00 € and its ruled-off amount stay a confirmed claim`);
    await ctx.close();
  }

  // Control 2: a claim planted into the wrong-totals state.
  const { p, ctx: c2 } = await run(b, srv.base, "de", "overcharged", "228.50");
  const planted = await p.evaluate(() => {
    document.getElementById("resultBox").insertAdjacentHTML("beforeend", '<b class="over">38,00 €</b>');
    return { screen: document.getElementById("resultBox").innerHTML, subject: document.getElementById("letterSubj").textContent,
      letter: document.getElementById("complaint").value + "\nZusammen sind das 38,00 € netto.", card: true };
  });
  const caught2 = problems({ ...planted, copied: planted.letter, pdf: planted.letter, pdfName: "Rueckfrage.pdf" }, "de").length >= 2;
  await c2.close();
  console.log(`negative controls: the confirmed claim ${caught1 ? "caught" : "NOT CAUGHT"}; a total and a red amount planted into the wrong-totals state ${caught2 ? "caught" : "NOT CAUGHT"}`);
  if (!caught1 || !caught2) fails++;

  await b.close(); await srv.close();
  console.log(fails ? `RESULT: ${fails} app letter check(s) failed` : "RESULT: with wrong or missing totals or a line by hand the app claims nothing in result, letter, copy or PDF and shows the label; the confirmed claim is unchanged; both planted claims are caught");
  process.exitCode = fails ? 1 : 0;
})();
