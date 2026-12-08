// The result screen tells the truth about what the rules found. Node only: node qa/result-view.test.mjs
//   - totals that don't add up: no "owed" by subtraction, the warning comes first, the rules' overcharge stays
//   - a line for a person shows the rules' own reason (checkLine), never a generic "a document is missing"
//   - the VAT choice in the app gives the rules exactly the decimal the examples had
//   - English shows English number formats
//   - wrong totals: no confirmed claim anywhere (screen, demo letter, app letter), the label instead (founder's rule)
//   - the founder's rule as one invariant over every input and its variants (totals removed, wrong, a line by hand):
//     a claim, red, the confirmed verdict, an owed amount or a double rule only when positively verified
// Negative controls: a result that shows an "owed" amount despite wrong totals must be caught, and so must
// every part of a confirmed claim (the butter example) when it is held to the founder's rule, and a neutral
// request with a planted total, credit note or false reason.
import { readFileSync } from "node:fs";
import * as RV from "../site/result-view.js";
import { render, letterBody, letterPlain, LETTER_NAME } from "../site/result-view.js";
import { check, checkLine, findings } from "../site/match.js";
import { FIXTURES } from "../site/fixtures.js";
import { DEMOS } from "../site/demo.js";

let fails = 0, n = 0;
const test = (name, fn) => { n++; try { fn(); console.log(`ok    ${name}`); } catch (e) { fails++; console.log(`FAIL  ${name}: ${e.message}`); } };
const must = (cond, msg) => { if (!cond) throw new Error(msg); };
const demo = (id) => structuredClone(DEMOS.find((d) => d.id === id));
// The confirmed claim letter for the dairy example, as it stood before the founder's rule was added (5494ec3).
const BUTTER_LETTER = "Guten Tag,\n\nbeim Abgleich Ihrer Rechnung RE-2026-1187 mit Lieferschein und Bestellung sind uns folgende Abweichungen aufgefallen:\n\n- Butter: 25 kg berechnet, laut Lieferschein 20 kg geliefert. Differenz 32,00 € netto.\n- Butter: 6,40 € pro kg berechnet, vereinbart waren 6,10 €. Differenz 6,00 € netto.\n\nZusammen sind das 38,00 € netto. Bitte schicken Sie uns dafür eine Gutschrift oder eine berichtigte Rechnung.\n\nMit freundlichen Grüßen";

// What a result must not do when the invoice totals are wrong. Returns the problems found.
function mathsProblems(html) {
  const p = [];
  if (/data-role="owed-net"/.test(html)) p.push("shows an owed amount");
  if (!html.includes("offen: die Summen der Rechnung stimmen nicht")) p.push("owed is not marked open");
  const warn = html.indexOf('class="warn"'), sub = html.indexOf('class="subtract"');
  if (warn < 0 || warn > sub) p.push("the warning is not at the top of the result");
  return p;
}

// The engineer's case: the dairy example with a typed net that is not the sum of the lines.
const wrongTotals = demo("overcharged");
wrongTotals.invoice = { net: 300, vat: 21, gross: 321 };

test("wrong totals: the rules say so", () => must(check(wrongTotals).invoiceMathsOk === false, "invoiceMathsOk is not false"));
test("wrong totals: no owed amount, open instead, warning first", () => {
  const p = mathsProblems(render(wrongTotals, "de"));
  must(!p.length, p.join("; "));
});
test("wrong totals: the overcharge from the lines is still shown, as the rules give it", () => {
  const html = render(wrongTotals, "de");
  const m = html.match(/data-role="overcharge" data-amount="([^"]+)"/);
  must(m && Math.round(Number(m[1]) * 100) === Math.round(check(wrongTotals).overcharge * 100), `overcharge ${m && m[1]}`);
});
test("wrong totals without overcharge: also open", () => {
  const ok = demo("correct"); ok.invoice = { net: 50, vat: 3.5, gross: 53.5 };
  must(check(ok).invoiceMathsOk === false, "maths not false");
  const p = mathsProblems(render(ok, "de"));
  must(!p.length, p.join("; "));
});
test("wrong totals in English: the warning has English amounts", () => {
  const html = render(wrongTotals, "en");
  const warn = html.slice(html.indexOf('class="warn"'), html.indexOf('class="subtract"'));
  must(warn.includes("€218.50") && warn.includes("€300.00"), "English amounts missing in the warning");
  must(!/\d,\d\d(\s|\u00a0)?€/.test(warn), "a German amount in the English warning");
  must(html.includes("open: the invoice totals don’t add up"), "owed not open in English");
});
test("wrong totals: the tag says the totals don't add up, as the rules fold promises", () => {
  const html = render(wrongTotals, "de");
  must(/<p class="tag" id="r-state">Summen stimmen nicht<\/p>/.test(html), "the tag does not say Summen stimmen nicht");
  must(!html.includes(">Zu viel berechnet</p>"), "the tag still says Zu viel berechnet");
});
test("one letter: the demo's letter sheet and the app's letter text say the same, under one name", () => {
  const input = demo("overcharged");
  const html = render(input, "de");
  const body = letterBody(findings(input), { overcharge: check(input).overcharge });
  const plain = letterPlain(body);
  for (const p of body) for (const s of typeof p === "string" ? [p] : p.list) {
    must(html.includes(s.replace(/&/g, "&amp;")), `the demo letter lacks "${s.slice(0, 40)}"`);
    must(plain.includes(s), `the app letter lacks "${s.slice(0, 40)}"`);
  }
  must(html.includes(`>${LETTER_NAME[0]} <span>`), "the demo letter has another name");
  must(/^Guten Tag,/.test(plain) && !/\d €/.test(plain), "salutation, or an amount that can break before its euro sign");
});
test("one letter, totals wrong and nothing overcharged: no total sentence", () => {
  const ok = demo("correct"); ok.invoice = { net: 50, vat: 3.5, gross: 53.5 };
  const plain = letterPlain(letterBody(findings(ok), { overcharge: check(ok).overcharge }));
  must(!plain.includes("Zusammen sind das") && plain.includes("Die Summen stimmen nicht"), "wrong sentences for a maths-only letter");
});
test("negative control: a result with an owed amount despite wrong totals is caught", () => {
  const planted = render(demo("overcharged"), "de").replace('class="summary"', 'class="summary"><div class="warn"></div');
  must(mathsProblems(planted).length > 0, "NOT CAUGHT");
});

for (const [id, reason, words] of [
  ["units", "units", ["Die Einheiten passen nicht zusammen", "Bestellung kg", "Lieferschein Kiste", "Rechnung Kiste", "offen, Einheiten verschieden"]],
  ["next-week", "no agreed price", ["Für diese Ware ist kein Preis vereinbart", "offen, kein Preis vereinbart", "Die Bestellung nennt keinen Preis"]],
]) {
  test(`${id}: the rules' reason (${reason}) is shown, with the units, and nothing generic`, () => {
    const input = demo(id);
    must(input.lines.every((l) => checkLine(l).reason === reason), "the example no longer has this reason");
    const html = render(input, "de");
    for (const w of words) must(html.includes(w), `missing "${w}"`);
    for (const bad of ["Es fehlt ein Beleg", "Beleg fehlt"]) must(!html.includes(bad), `says "${bad}"`);
  });
}
test("no delivery note: says exactly that", () => {
  const html = render(FIXTURES["unresolved-no-delivery-note"], "de");
  must(html.includes("offen, Lieferschein fehlt") && html.includes("Der Lieferschein fehlt"), "reason missing");
});

test("VAT choice: every example's rate is one of the choices, and reads back as the same number", () => {
  const choices = ["0.07", "0.19", "0"];
  for (const d of DEMOS) for (const l of d.lines) {
    const v = choices.find((c) => Number(c) === l.vatRate);
    must(v !== undefined, `${d.id}: rate ${l.vatRate} is not a choice`);
    must(Number(v) === l.vatRate, `${d.id}: ${v} reads back as ${Number(v)}`);
  }
});

// ---- The founder's rule: while the invoice's own totals don't add up, nothing is claimed ----
// "Use 'Mögliche Abweichung – noch nicht bestätigt' for unresolved monetary discrepancies. Do not generate a
// confirmed monetary claim until the relevant evidence and arithmetic are consistent. A neutral request for
// clarification is acceptable." Checked on every input with invoiceMathsOk === false: the fixtures, the app's
// examples, cases/cases.json (read only), and each of them with a wrong net, a wrong VAT and a wrong gross.
// The screen (with the demo's letter on it) and the app's letter (subject and text) are both checked.
const LABEL = ["Mögliche Abweichung – noch nicht bestätigt", "Possible discrepancy – not yet confirmed"];
const CLAIM = [["Zusammen sind das", "a total"], ["Gutschrift", "a credit note"], ["Reklamation", "a complaint"], ["verlangt mehr", "the confirmed verdict"], ["Zu viel berechnet", "the confirmed wording"]];
const CLAIM_EN = [["asks for more", "the confirmed verdict"], ["Overcharged", "the confirmed wording"]];
const classTokens = (html) => [...html.matchAll(/class="([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/));
const sheetOf = (html) => (html.match(/<article class="letter-sheet"[\s\S]*?<\/article>/) || [""])[0];
function claimProblems({ screen, letter, subject }, lang = "de") {
  const p = [];
  // A line for a person explains its reason; one reason asks whether a minus is a credit ("Gutschrift"). It claims nothing.
  const scr = screen.replace(/<p class="reason">[\s\S]*?<\/p>/g, "");
  for (const [w, what] of lang === "en" ? [...CLAIM, ...CLAIM_EN] : CLAIM) {
    if (scr.includes(w)) p.push(`screen shows ${what} ("${w}")`);
    if (`${subject}\n${letter}`.includes(w)) p.push(`letter has ${what} ("${w}")`);
  }
  const tokens = classTokens(screen);
  if (tokens.includes("over")) p.push("screen shows a red amount (.over)");
  if (tokens.includes("sum")) p.push("screen shows a double rule on an amount (.sum)");
  if (!screen.includes(LABEL[lang === "en" ? 1 : 0])) p.push("screen lacks the label");
  if (!sheetOf(screen).includes(LABEL[0])) p.push("the demo letter is missing or lacks the label");
  if (!letter.includes(LABEL[0])) p.push("the app letter lacks the label");
  return p;
}
const appLetter = (input, invoiceNumber = "") => {
  const l = RV.letterFor ? RV.letterFor(input, { invoiceNumber }) : null;
  return { letter: l ? letterPlain(l.body) : "", subject: l ? l.subject : "" };
};
const CASES = JSON.parse(readFileSync(new URL("../cases/cases.json", import.meta.url), "utf8"));
const BASE = [...Object.entries(FIXTURES), ...DEMOS.map((d) => [`app example ${d.id}`, d]), ...CASES.map((c) => [`case "${c.name.slice(0, 50)}"`, c.input])];
const VARIANTS = [];
for (const [name, input] of BASE) {
  if (check(input).invoiceMathsOk !== true) continue; // only invoices whose totals add up can be made wrong by one figure
  for (const [k, delta] of [["net", 10], ["vat", 1], ["gross", 1]]) {
    const v = structuredClone(input);
    v.invoice[k] = Math.round((v.invoice[k] + delta) * 100) / 100;
    VARIANTS.push([`${name}, wrong ${k}`, v, k]);
  }
}
const WRONG = [...BASE, ...VARIANTS].filter(([, i]) => check(i).invoiceMathsOk === false);

test("founder's rule: the inputs cover wrong net, VAT and gross, with and without an overcharge", () => {
  for (const k of ["net", "vat", "gross"]) {
    const of = VARIANTS.filter((v) => v[2] === k);
    must(of.every(([n, i]) => check(i).invoiceMathsOk === false), `a wrong ${k} the rules still accept: ${of.find(([, i]) => check(i).invoiceMathsOk !== false)?.[0]}`);
    must(of.filter(([, i]) => check(i).overcharge > 0).length >= 3, `too few wrong-${k} inputs with an overcharge`);
    must(of.filter(([, i]) => check(i).overcharge === 0).length >= 3, `too few wrong-${k} inputs without an overcharge`);
  }
  must(BASE.filter(([, i]) => check(i).invoiceMathsOk === false).length >= 3, "cases.json no longer has inputs with wrong totals");
});
for (const lang of ["de", "en"]) {
  test(`founder's rule [${lang}]: no total, credit note, complaint, verdict, red or double rule while the totals are wrong, and the label is there`, () => {
    const bad = [];
    for (const [name, input] of WRONG) {
      const p = claimProblems({ screen: render(input, lang), ...appLetter(input, "RE-1") }, lang);
      if (p.length) bad.push(`${name}: ${p.join(", ")}`);
    }
    bad.sort((a, b) => /shows|has /.test(b) - /shows|has /.test(a)); // claims first, then a missing label
    must(!bad.length, `${bad.length} of ${WRONG.length} inputs: ${bad.slice(0, 3).join(" | ")}`);
  });
}
test("founder's rule: the unconfirmed letter is a neutral request, and lists the rules' own lines", () => {
  const input = demo("overcharged"); input.invoice.net = 228.5;
  const { letter, subject } = appLetter(input, "RE-2026-1187");
  must(subject === "Rückfrage zu Ihrer Rechnung RE-2026-1187", `subject "${subject}"`);
  for (const f of findings(input).filter((f) => f.kind !== "by hand")) must(letter.includes(f.textDe.replace(/(\d) €/g, "$1 €").replace(/€ netto/g, "€ netto")), `lacks "${f.textDe.slice(0, 40)}"`);
  must(/Bitte prüfen Sie die Rechnung/.test(letter) && /^Guten Tag,/.test(letter), "no request to check the invoice");
});
test("founder's rule: rows that don't add up to the rules' cents are no confirmed claim either, and say nothing about totals", () => {
  must(typeof RV.rowsTrusted === "function", "no rowsTrusted export");
  const untrusted = CASES.map((c) => c.input).filter((i) => check(i).status === "overcharged" && check(i).invoiceMathsOk === true && !RV.rowsTrusted(i));
  must(untrusted.length >= 3, `only ${untrusted.length} such cases`);
  for (const input of untrusted) {
    const html = render(input, "de");
    must(!/Summen (der Rechnung )?stimmen nicht/.test(html), "speaks of wrong totals although they add up");
    const p = claimProblems({ screen: html, letter: LABEL[0], subject: "" }).filter((x) => !/letter/.test(x));
    must(!p.length, p.join(", "));
    must(!sheetOf(html) && RV.letterFor(input) === null, "a letter, though nothing is confirmed and the totals add up");
  }
});
// Positive verification: totals that can't be read, or a line left for a person, are no confirmation either.
// (Before this rule, invoiceMathsOk === null counted as confirmed; that assertion is reversed here on purpose.)
test("claimConfirmed: overcharged, rows trusted, totals add up and no line by hand; nothing else", () => {
  const f = RV.claimConfirmed;
  must(typeof f === "function", "no claimConfirmed export");
  const sound = { status: "overcharged", invoiceMathsOk: true, linesToCheckByHand: 0 };
  must(f(sound, true) === true, "a sound claim is not confirmed");
  must(f({ ...sound, invoiceMathsOk: null }, true) === false, "totals that can't be read confirmed");
  must(f({ ...sound, invoiceMathsOk: false }, true) === false, "wrong totals confirmed");
  must(f({ ...sound, linesToCheckByHand: 1 }, true) === false, "a line by hand confirmed");
  must(f({ ...sound, linesToCheckByHand: undefined }, true) === false, "an unknown by-hand count confirmed");
  must(f(sound, false) === false, "untrusted rows confirmed");
  must(f({ ...sound, status: "ok" }, true) === false, "nothing overcharged confirmed");
});
test("negative control: the confirmed butter claim fails every part of the founder's rule check", () => {
  const input = FIXTURES["butter-simple"];
  const body = letterBody(findings(input), { overcharge: check(input).overcharge });
  const p = claimProblems({ screen: render(input, "de"), letter: letterPlain(body), subject: "Reklamation zu Ihrer Rechnung" });
  for (const want of ["a total", "the confirmed verdict", "a red amount", "a double rule", "screen lacks the label", "app letter lacks the label", "a complaint"]) must(p.some((x) => x.includes(want)), `NOT CAUGHT: ${want}`);
});
test("confirmed path unchanged: the butter claim letter, word for word", () => {
  const input = demo("overcharged");
  const l = RV.letterFor(input, { invoiceNumber: input.invoiceNumber });
  must(l.subject === "Reklamation zu Ihrer Rechnung RE-2026-1187", `subject "${l.subject}"`);
  must(letterPlain(l.body) === BUTTER_LETTER, `letter changed:\n${letterPlain(l.body)}`);
});

// ---- The founder's rule as one invariant, over every input: positive verification before any confirmed claim ----
// "Require positive verification before presenting confirmed monetary claims. Unresolved arithmetic or relevant missing
// evidence must produce a neutral clarification request." Confirmed = status overcharged, rows trusted, invoiceMathsOk
// === true and linesToCheckByHand === 0, read from the rules, not from the view. Swept over the fixtures, the app's
// examples, cases/cases.json (read only), and each of them with totals removed (null), totals wrong, and one extra line
// with no delivery note (totals raised to match, so only the by-hand line differs).
const facts = (input) => {
  const r = check(input), trusted = RV.rowsTrusted(input, r);
  const confirmed = r.status === "overcharged" && trusted === true && r.invoiceMathsOk === true && r.linesToCheckByHand === 0;
  // A clean "ok" may show its owed amount and its ruled-off 0,00: everything matched, so nothing is claimed.
  const clean = r.status === "ok" && r.invoiceMathsOk === true && r.linesToCheckByHand === 0;
  return { r, trusted, confirmed, clean, found: findings(input) };
};
const norm = (s) => String(s).replace(/ /g, " ");
const SENT = {
  wrong: "passen die Summen der Rechnung nicht zu den einzelnen Positionen",
  missing: "Die Summen der Rechnung (netto, USt und brutto) fehlen oder sind unleserlich",
  hand: "Diese Positionen können wir noch nicht abschließend prüfen:",
};
// Pure: what the screens (de, en) and the letter may show, given the rules' facts. Returns the problems found.
function invariantProblems({ screens, letter }, f) {
  const p = [];
  const { r, confirmed, clean } = f;
  for (const [lang, html] of Object.entries(screens)) {
    const scr = html.replace(/<p class="reason">[\s\S]*?<\/p>/g, ""); // a by-hand reason claims nothing
    const tokens = classTokens(scr), sheet = sheetOf(html);
    if (!confirmed) {
      if (tokens.includes("over")) p.push(`[${lang}] a red amount (.over)`);
      if (/verlangt mehr|asks for more/.test(scr)) p.push(`[${lang}] the confirmed verdict`);
      if (/Reklamation|Gutschrift|Zusammen sind das/.test(sheet)) p.push(`[${lang}] a claim in the demo letter`);
    }
    if (!confirmed && !clean) {
      if (/data-role="owed-net"/.test(scr)) p.push(`[${lang}] an owed amount`);
      if (tokens.includes("sum")) p.push(`[${lang}] a double rule (.sum)`);
      if (!/data-role="owed-net"/.test(scr) && !/<dd class="open">/.test(scr)) p.push(`[${lang}] owed is not marked open`);
    }
    if (!confirmed && r.status === "overcharged") {
      if (!scr.includes(LABEL[lang === "en" ? 1 : 0])) p.push(`[${lang}] no label`);
      if (sheet && !sheet.includes(LABEL[0])) p.push(`[${lang}] the demo letter lacks the label`);
    }
    if (confirmed && !sheet.includes("Reklamation")) p.push(`[${lang}] the confirmed claim letter is missing`);
  }
  if (letter) {
    const text = norm(`${letter.subject}\n${letterPlain(letter.body)}`);
    if (letter.kind === "claim" && !confirmed) p.push("letter: a claim");
    if (letter.kind === "query") {
      for (const w of ["Zusammen sind das", "Gutschrift", "Reklamation"]) if (text.includes(w)) p.push(`letter: "${w}"`);
      if (!letter.subject.startsWith("Rückfrage zu Ihrer Rechnung")) p.push(`letter: subject "${letter.subject}"`);
      if (!text.includes(LABEL[0])) p.push("letter: no label");
      if (!text.includes("Bitte prüfen Sie die Rechnung")) p.push("letter: no request to check");
      // Each reason its own true sentence, and no sentence for a reason that isn't there.
      const totalsGone = f.found.some((x) => x.item === null && x.kind === "by hand");
      const handLines = f.found.filter((x) => x.item !== null && x.kind === "by hand");
      for (const [k, has] of [["wrong", r.invoiceMathsOk === false], ["missing", totalsGone], ["hand", handLines.length > 0]]) {
        if (has && !text.includes(SENT[k])) p.push(`letter: lacks the "${k}" sentence`);
        if (!has && text.includes(SENT[k])) p.push(`letter: says "${k}" though it isn't so`);
      }
      for (const x of handLines) if (!text.includes(norm(x.textDe))) p.push(`letter: does not name "${x.item}"`);
      const under = text.slice(text.indexOf(LABEL[0]));
      for (const x of f.found.filter((x) => ["quantity", "price", "maths"].includes(x.kind))) if (!under.includes(norm(x.textDe))) p.push(`letter: lacks "${x.textDe.slice(0, 30)}" under the label`);
    }
  }
  if (r.status === "overcharged" && !confirmed && f.trusted && (!letter || letter.kind !== "query")) p.push("no neutral request though money was found and is not confirmed");
  if (confirmed && (!letter || letter.kind !== "claim")) p.push("the confirmed claim letter is missing");
  return p;
}
const EXTRA = { item: "Zusatzposten", orderUnit: "kg", deliveryUnit: "kg", invoiceUnit: "kg", orderedQty: 2, agreedPrice: 3, deliveredQty: null, billedQty: 2, billedPrice: 3 };
const NULLED = [], HANDED = [];
for (const [name, input] of BASE) {
  if (!input.invoice) continue;
  for (const ks of [["net"], ["vat"], ["gross"], ["net", "vat", "gross"]]) {
    const v = structuredClone(input);
    for (const k of ks) v.invoice[k] = null;
    NULLED.push([`${name}, ${ks.join("+")} removed`, v]);
  }
  if (check(input).invoiceMathsOk !== true) continue;
  const v = structuredClone(input), rate = v.lines.find((l) => typeof l.vatRate === "number").vatRate;
  v.lines.push({ ...EXTRA, vatRate: rate });
  v.invoice.net = Math.round((v.invoice.net + 6) * 100) / 100;
  v.invoice.vat = Math.round((v.invoice.vat + 6 * rate) * 100) / 100;
  v.invoice.gross = Math.round((v.invoice.net + v.invoice.vat) * 100) / 100;
  HANDED.push([`${name}, plus a line with no delivery note`, v]);
}
const SWEEP = [...BASE, ...VARIANTS, ...NULLED, ...HANDED];

test("invariant inputs: removed totals give invoiceMathsOk null, the extra line is by hand with totals that add up, and both reach overcharged invoices", () => {
  const notNull = NULLED.filter(([, i]) => check(i).invoiceMathsOk !== null);
  must(!notNull.length, `totals removed but invoiceMathsOk not null: ${notNull.map((x) => x[0]).slice(0, 2).join(" | ")}`);
  const off = HANDED.filter(([, i]) => { const r = check(i); return r.invoiceMathsOk !== true || r.linesToCheckByHand < 1 || checkLine(i.lines.at(-1)).reason !== "no delivery note"; });
  must(!off.length, `extra line not by hand, or totals no longer add up: ${off.map((x) => x[0]).slice(0, 2).join(" | ")}`);
  for (const [fam, list] of [["removed totals", NULLED], ["extra by-hand line", HANDED]]) {
    const sound = list.filter(([, i]) => check(i).status === "overcharged" && RV.rowsTrusted(i));
    must(sound.length >= 5, `${fam}: only ${sound.length} overcharged inputs with trusted rows`);
  }
  must(BASE.some(([n, i]) => /No agreed price and 5 kg more billed/.test(n) && check(i).linesToCheckByHand === 1 && check(i).status === "overcharged"), "the mixed case from cases.json is gone");
});
test(`founder's rule, one invariant: a claim, red, the confirmed verdict, an owed amount or a double rule only when positively verified; else the label and a neutral request (de, en, letter)`, () => {
  const bad = [];
  for (const [name, input] of SWEEP) {
    const f = facts(input);
    const p = invariantProblems({ screens: { de: render(input, "de"), en: render(input, "en") }, letter: RV.letterFor(input, { invoiceNumber: "RE-1" }) }, f);
    if (p.length) bad.push(`${name}: ${p.join(", ")}`);
  }
  must(!bad.length, `${bad.length} of ${SWEEP.length} inputs: ${bad.slice(0, 3).join(" | ")}`);
});
test("negative control: the confirmed butter output, held to mixed-invoice facts, fails the invariant on every part", () => {
  const input = FIXTURES["butter-simple"];
  const mixed = { ...facts(input), confirmed: false, clean: false };
  mixed.r = { ...mixed.r, linesToCheckByHand: 1 };
  const p = invariantProblems({ screens: { de: render(input, "de"), en: render(input, "en") }, letter: RV.letterFor(input) }, mixed);
  for (const want of ["a red amount", "the confirmed verdict", "a claim in the demo letter", "an owed amount", "a double rule", "no label", "letter: a claim"]) must(p.some((x) => x.includes(want)), `NOT CAUGHT: ${want}`);
});
test("negative control: a neutral request with a planted total, credit note, or a false reason is caught", () => {
  const input = HANDED.find(([n]) => n.startsWith("butter-simple"))[1];
  const f = facts(input), l = RV.letterFor(input) || { kind: "query", subject: "Rückfrage zu Ihrer Rechnung", body: [] };
  const planted = { ...l, kind: "query", subject: "Rückfrage zu Ihrer Rechnung", body: [...l.body, "Zusammen sind das 38,00 € netto. Bitte schicken Sie uns dafür eine Gutschrift.", `beim Abgleich ${SENT.wrong}.`] };
  const p = invariantProblems({ screens: {}, letter: planted }, f);
  for (const want of ['"Zusammen sind das"', '"Gutschrift"', 'says "wrong"']) must(p.some((x) => x.includes(want)), `NOT CAUGHT: ${want}`);
});

test("English: the 9-line example names its items and units in English, the same as the findings (display only)", () => {
  const html = render(FIXTURES["hospitality-9-lines"], "en", { name: "hospitality-9-lines", exampleNames: true });
  const outside = html.replace(/<article class="letter-sheet"[\s\S]*?<\/article>/, "");
  for (const de of ["Rinderhüfte", "Zitronen", "Stk", "Kisten", "Monate", "Eier"]) must(!outside.includes(de), `German "${de}" on the English page`);
  for (const de of ["Sahne", "Kartoffeln", "Mineralwasser", "Pfand"]) must(!outside.includes(de), `German "${de}" on the English page`);
  for (const en of ["Beef rump", "Lemons", "pcs", "crates", "Cream 30%", "Potatoes, waxy", "Mineral water 12 × 0.75 l", "Crate deposit (return)", "Parmesan, 24 months", "Eggs, free-range"]) must(outside.includes(en), `"${en}" missing`);
  must(html.includes('data-diff="rinderhufte-price"'), "the evidence keys changed");
  must(render(FIXTURES["hospitality-9-lines"], "en").includes("Rinderhüfte"), "typed lines (the app) must keep what was typed");
});
test("English: English number formats, no German amounts", () => {
  const html = render(FIXTURES["hospitality-9-lines"], "en");
  must(html.includes("€110.20") && html.includes("€631.90") && html.includes("€0.35"), "English amounts missing");
  const outsideLetter = html.replace(/<article class="letter-sheet"[\s\S]*?<\/article>/, "");
  must(!/\d,\d\d(\s| )?€/.test(outsideLetter), "a German amount outside the German letter");
});

console.log(fails ? `RESULT: ${fails} of ${n} result-view tests failed` : `RESULT: all ${n} result-view tests passed, and the planted owed amount and the held-up claim are caught`);
process.exitCode = fails ? 1 : 0;
