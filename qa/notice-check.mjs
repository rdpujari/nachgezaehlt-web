// Disclosure check (founder's decision, 4 Dec 2026: no banner at the top; the disclosure lives in the footer and the Impressum).
// Per page, in German and in English, at 390 and 1440 px:
//   - the page is really in that language (html lang);
//   - no top banner (.notice) any more, and the footer shows the independent, non-commercial disclosure, rendered;
//   - the landing page shows the "Musterbeispiel · Fiktive Daten" label in the first view; demo and app example carry it;
//   - the Impressum body repeats the disclosure, shows the name and the contact link to the repository's issues, has no
//     mail link and no .invalid address, names hosting, the contact provider and the supervisory authority, and shows no placeholder;
//   - no mail address of a mail provider (gmail and the like) anywhere in site/ (founder's decision, 8 Dec 2026: no private contact details);
//   - every data-i18n key on the German-first pages has an English text; no "university" anywhere in site/;
//   - no page or script offers what the public site does not have (pilot sign-up, upload, AI reader, pricing).
//   node qa/notice-check.mjs
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
const require = createRequire(import.meta.url);
const { launch, serve, PAGES } = require("./browser.cjs");
const { EN } = await import("../site/i18n-en.js");

const NOTICE = { de: "Ein unabhängiges Experimentierprojekt.", en: "An independent experimental project." };
const NONCOM = { de: "Nicht kommerziell.", en: "Non-commercial." };
const LABEL = { de: "Musterbeispiel · Fiktive Daten", en: "Illustrative example · Synthetic data" };
const NAME = "Rohit Pujari";
const CONTACT = "https://github.com/rdpujari/nachgezaehlt-web/issues";
// Filled entries (8 Dec 2026): hosting and mail provider must be named; no placeholder may remain.
const FILLED = { de: ["Vercel Inc.", "GitHub B.V.", "Bayerische Landesamt für Datenschutzaufsicht", "Vercel Web Analytics"],
  en: ["Vercel Inc.", "GitHub B.V.", "Bavarian State Office for Data Protection Supervision", "Vercel Web Analytics"] };// A file input is allowed only for the price-memory file (.json); documents (images, e-invoices, text) are not read.
// A mail link with an address and a subject is a sign-up; the complaint letter opens the mail program with no address.
const FORBIDDEN = /type="file"(?![^>]*accept="\.json,application\/json")|mailto:[^"?`]+\?subject|data-interest|Register interest|Interesse bekunden|Pilot(phase)? anmelden|sign up for|Preis(e)? ab|€\s*\/\s*Monat|per month plan|Read the papers|Rewrite with AI|Mit KI umschreiben/i;

let fails = 0;
const fail = (msg) => { fails++; console.log(`FAIL  ${msg}`); };

// Static: English for every key, nothing forbidden in the public pages.
for (const page of ["index.html", "demo.html", "impressum.html", "app.html"]) {
  const html = readFileSync(new URL(`../site/${page}`, import.meta.url), "utf8");
  const keys = [...html.matchAll(/data-i18n="([^"]+)"/g)].map((m) => m[1]);
  const attrKeys = [...html.matchAll(/data-i18n-attr="([^"]+)"/g)].flatMap((m) => m[1].split(";").map((p) => p.split(":")[1]));
  const missing = [...new Set([...keys, ...attrKeys])].filter((k) => !(k in EN));
  if (missing.length) fail(`${page}: no English for ${missing.join(", ")}`);
  else console.log(`ok    ${page}: English for all ${new Set([...keys, ...attrKeys]).size} keys`);
}
for (const f of readdirSync(new URL("../site/", import.meta.url)).filter((f) => /\.(html|js)$/.test(f))) {
  const s = readFileSync(new URL(`../site/${f}`, import.meta.url), "utf8");
  if (/universit/i.test(s)) fail(`${f}: mentions a university`);
  if (/@[\w.-]+\.invalid\b/.test(s)) fail(`${f}: has an .invalid address`);
  if (/[\w.+-]+@(gmail|googlemail|gmx|web|yahoo|outlook|hotmail|icloud|proton|protonmail)\.[a-z]+/i.test(s)) fail(`${f}: has a private mail address`);
}
const scripts = readdirSync(new URL("../site/", import.meta.url)).filter((f) => f.endsWith(".js"));
for (const page of [...PAGES, ...scripts]) {
  const html = readFileSync(new URL(`../site/${page}`, import.meta.url), "utf8");
  const m = html.match(FORBIDDEN);
  if (m) fail(`${page}: offers something the public site does not have ("${m[0]}")`);
}

const srv = await serve();
const b = await launch();
for (const page of PAGES) for (const lang of ["de", "en"]) for (const width of [390, 1440]) {
  const ctx = await b.newContext({ viewport: { width, height: width === 390 ? 844 : 900 } });
  const p = await ctx.newPage();
  await p.goto(`${srv.base}${page}?lang=${lang}`);
  await p.waitForTimeout(500);
  const r = await p.evaluate(({ want, nc, label }) => {
    const seen = (el) => { if (!el) return false; const b = el.getBoundingClientRect(), s = getComputedStyle(el); return b.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
    const inFirst = (el) => seen(el) && el.getBoundingClientRect().top >= 0 && el.getBoundingClientRect().bottom <= innerHeight;
    const foot = document.querySelector("footer");
    const labels = [...document.querySelectorAll("body *")].filter((e) => e.children.length === 0 && e.textContent.includes(label));
    return { lang: document.documentElement.lang, banner: !!document.querySelector(".notice"),
      footer: seen(foot) && foot.textContent.includes(want) && foot.textContent.includes(nc),
      label: labels.some(seen), labelFirst: labels.some(inFirst),
      main: (document.querySelector("main")?.innerText || "").replace(/\s+/g, " ") };
  }, { want: NOTICE[lang], nc: NONCOM[lang], label: LABEL[lang] });
  const where = `${page} [${lang}, ${width}px]`;
  const problems = [];
  if (r.lang !== lang) problems.push(`html lang is ${r.lang}`);
  if (r.banner) problems.push("the top banner is still there");
  if (!r.footer) problems.push("the footer does not show the disclosure");
  if (page === "index.html" && !r.labelFirst) problems.push(`"${LABEL[lang]}" not in the first view`);
  if ((page === "demo.html" || page === "app.html") && !r.label) problems.push(`"${LABEL[lang]}" missing`);
  if (page === "impressum.html") {
    if (!r.main.includes(NOTICE[lang]) || !r.main.includes(NONCOM[lang])) problems.push("the Impressum body lacks the disclosure");
    if (!r.main.includes(NAME)) problems.push("the name is missing");
    if (!(await p.$(`main a[href='${CONTACT}']`))) problems.push("no contact link to the issues");
    if (await p.$("main a[href^='mailto:']")) problems.push("a mail link is back in the Impressum");
    if (width === 1440) {
      if (/Platzhalter|Placeholder/.test(r.main)) problems.push("a placeholder is still visible in the Impressum");
      const absent = FILLED[lang].filter((t) => !r.main.includes(t));
      if (absent.length) problems.push(`privacy entry missing: ${absent[0]}`);
    }
  }
  if (problems.length) problems.forEach((x) => fail(`${where}: ${x}`)); else console.log(`ok    ${where}`);  await ctx.close();
}
await b.close(); await srv.close();
console.log(fails ? `RESULT: ${fails} disclosure problem(s)` : "RESULT: the disclosure is in the footer of every page and in the Impressum in both languages, the example label is in place, the Impressum and privacy entries are complete with no placeholder, English complete");
process.exitCode = fails ? 1 : 0;
