// The result screen as one pure function: input lines in, HTML out. No page access, so the same
// code renders in the browser (demo-page.js, app.js) and in node (qa/build-static.mjs writes the no-JS version).
// Every amount comes from the rules in match.js: check() for the totals and the status, checkLine() for
// each line's quantity and price parts and for the reason a line goes to a person, findings() for the letter.
// The only arithmetic here is display (quantity × price for a row), and it is compared with the rules' own
// cents before it is shown.
// The sheet speaks the landing page's language: each finding is a small form set. The invoice's figure
// presses through onto the copy below; where the copy says something else, that figure is ringed, and the
// arithmetic row under it gives the difference. Colour means document, nothing else.
import { check, checkLine, findings } from "./match.js";
import { eur as eurL, unitPrice as unitPriceL, qty as qtyL, deToEn } from "./numfmt.js";
import { ITEMS_EN, unitEn } from "./names-en.js";

const cents = (x) => Math.round(x * 100);
const plain = (x) => String(cents(x) / 100);
// Display only: the plural of a counted unit (10 Kisten). The rules and the letter keep the unit as typed.
const PLURAL = { Kiste: "Kisten", Flasche: "Flaschen", Packung: "Packungen", Schale: "Schalen", Dose: "Dosen", Tüte: "Tüten" };
const unitFor = (u, n) => (Math.abs(n) === 1 || !PLURAL[u] ? u : PLURAL[u]);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const slug = (s) => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const row = (n, p, a) => `data-qty="${plain(n)}" data-price="${plain(p)}" data-amount="${plain(a)}"`;
const has = (v) => v !== null && v !== undefined;
const NB = " ";

export const STATE = {
  overcharged: ["Zu viel berechnet", "Overcharged"],
  ok: ["Stimmt", "Correct"],
  "check-by-hand": ["Von Hand prüfen", "Check by hand"],
  "maths-wrong": ["Summen stimmen nicht", "Totals don’t add up"],
};

export function stateOf(result) {
  return { overcharged: "overcharged", ok: "ok", "check by hand": "check-by-hand", "invoice maths wrong": "maths-wrong" }[result.status] || "check-by-hand";
}

// Why a line goes to a person, from checkLine's own reason. [German, English]: the verdict, and the open "owed".
const WHY = {
  units: { say: ["Die Einheiten passen nicht zusammen", "The units don’t match"], open: ["offen, Einheiten verschieden", "open, the units differ"] },
  "no delivery note": { say: ["Der Lieferschein fehlt", "The delivery note is missing"], open: ["offen, Lieferschein fehlt", "open, no delivery note"] },
  "no agreed price": { say: ["Für diese Ware ist kein Preis vereinbart", "No price was agreed for these goods"], open: ["offen, kein Preis vereinbart", "open, no agreed price"] },
  missing: { say: ["Auf der Rechnung fehlt eine Angabe", "A figure is missing from the invoice"], open: ["offen, Angabe fehlt", "open, a figure is missing"] },
  "unit missing": { say: ["Bei einer Menge fehlt die Einheit", "A quantity has no unit"], open: ["offen, Einheit fehlt", "open, a unit is missing"] },
  signs: { say: ["Ein Minuszeichen ergibt keinen Sinn", "A minus sign makes no sense"], open: ["offen, Vorzeichen unklar", "open, unclear sign"] },
  "more than ordered": { say: ["Laut Lieferschein kam mehr, als bestellt war", "More was delivered than ordered"], open: ["offen, mehr geliefert als bestellt", "open, more delivered than ordered"] },
  totals: { say: ["Die Summen der Rechnung fehlen", "The invoice totals are missing"], open: ["offen, Summen fehlen", "open, the totals are missing"] },
  mixed: { say: ["Mehrere Zeilen brauchen einen Blick von Hand", "Several lines need a look by hand"], open: ["offen, siehe die Zeilen unten", "open, see the lines below"] },
};

// Split each line's overcharge into display rows, and keep them only if they equal the rules' cents.
export function parts(input) {
  const out = [];
  input.lines.forEach((line, i) => {
    const r = checkLine(line, i);
    const item = line.item || `Position ${i + 1}`;
    const rows = [];
    let trusted = true;
    if (r.quantityCents > 0) {
      const n = line.billedQty - (line.deliveredQty || 0);
      const a = cents(n * line.billedPrice);
      if (a !== r.quantityCents) trusted = false;
      rows.push({ kind: "quantity", n, p: line.billedPrice, a: r.quantityCents / 100 });
    }
    if (r.priceCents > 0) {
      const d = Math.round((line.billedPrice - line.agreedPrice) * 10000) / 10000;
      const a = cents(line.deliveredQty * d);
      if (a !== r.priceCents) trusted = false;
      rows.push({ kind: "price", n: line.deliveredQty, p: d, a: r.priceCents / 100 });
    }
    out.push({ line, item, check: r, rows, trusted });
  });
  return out;
}

// The shown rows (quantity × price for each part) equal the rules' own cents, line by line and in total.
export function rowsTrusted(input, result = check(input), lines = parts(input)) {
  const off = lines.filter((l) => l.rows.length);
  const sumRows = off.reduce((s, l) => s + l.rows.reduce((t, r) => t + cents(r.a), 0), 0);
  return off.every((l) => l.trusted) && sumRows === cents(result.overcharge);
}

// The founder's rule: "Require positive verification before presenting confirmed monetary claims." A claim is
// confirmed only when the rules say overcharged, the rows shown add up to the rules' cents, the invoice's own totals
// were read and add up (true, not merely "not wrong"), and no line is left for a person. Everything else that found
// money is "Mögliche Abweichung – noch nicht bestätigt", and asks a neutral question at most. Every gate uses this.
export function claimConfirmed(result, trusted) {
  return result.status === "overcharged" && trusted === true && result.invoiceMathsOk === true && result.linesToCheckByHand === 0;
}
export const UNCONFIRMED = ["Mögliche Abweichung – noch nicht bestätigt", "Possible discrepancy – not yet confirmed"];

// exampleNames: the invented examples (demo) show their item names and units in English on the English page.
// Display only; typed lines in the app keep what the owner typed.
export function render(input, lang = "de", { name = "", exampleNames = false } = {}) {
  const en = lang === "en";
  const T = (de, e) => (en ? e : de);
  const eur = (x) => eurL(x, lang);
  const unitPrice = (x) => unitPriceL(x, lang);
  const qty = (x) => qtyL(x, lang);
  const result = check(input);
  const found = findings(input);
  const state = stateOf(result);
  const lines = parts(input);
  const off = lines.filter((l) => l.rows.length);
  const hand = lines.filter((l) => l.check.byHand);
  const trusted = rowsTrusted(input, result, lines);
  const billed = input.invoice?.net ?? null;
  // The typed net only stands for the lines when the invoice adds up. If it does not, nothing is "owed" by subtraction.
  const mathsWrong = result.invoiceMathsOk === false;
  // The founder's rule: money the rules found is a claim only when everything agrees; else it is a possible discrepancy.
  const confirmed = claimConfirmed(result, trusted);
  const unconfirmed = !confirmed && (state === "overcharged" || mathsWrong);
  // "Owed" by subtraction assumes every other line is owed in full: only when the claim is confirmed, or all is ok.
  const owed = (confirmed || (state === "ok" && result.invoiceMathsOk === true)) && billed !== null ? (cents(billed) - cents(result.overcharge)) / 100 : null;
  const nParts = off.reduce((s, l) => s + l.rows.length, 0);
  const totalsMissing = found.some((f) => f.item === null && f.kind === "by hand");
  const reasons = [...new Set(hand.map((l) => l.check.reason))];
  const why = WHY[reasons.length > 1 ? "mixed" : reasons[0] || (totalsMissing ? "totals" : "mixed")];
  const xl = en && exampleNames;
  const itemName = (s) => esc(xl && ITEMS_EN[s] ? deToEn(ITEMS_EN[s]) : s);
  const unitName = (u, n) => (xl ? unitEn(u, n) : unitFor(u, n));
  const U = (l, n) => esc(unitName(l.invoiceUnit || l.orderUnit || "", n));
  const h = [];

  h.push(`<div class="result" data-case="${esc(name)}" data-state="${state}">`);

  // ---- summary: one sentence, one subtraction, one double rule ----
  // Totals that don't add up come first: the tag says so (as the rules fold promises), whatever the lines found.
  // Rows that don't show the rules' cents (totals fine): a person looks, nothing is claimed.
  const tagState = mathsWrong ? "maths-wrong" : unconfirmed ? "check-by-hand" : state;
  h.push(`<section class="summary" aria-labelledby="r-state"${mathsWrong ? ` data-totals="wrong"` : ""}>`);
  h.push(`<div class="sum-head"><p class="tag${tagState === "ok" ? " ok" : tagState === "check-by-hand" ? " hand" : ""}" id="r-state">${T(...STATE[tagState])}</p><p class="sum-note">${T("Alle Beträge netto", "All amounts net")}</p></div>`);
  const warn = () => {
    const m = found.find((f) => f.kind === "maths");
    // The rules' own sentence (it says USt, so the instruction does too), then one short instruction.
    h.push(`<div class="warn" role="note">${m ? `<p>${esc(en ? deToEn(m.text) : m.textDe.replace(/(\d) €/g, "$1\u00a0€"))}</p>` : ""}<p>${T("Prüfen Sie Netto, USt und Brutto auf der Rechnung.", "Check the net, VAT and gross on the invoice.")}</p></div>`);
  };
  let verdict;
  const hasOver = cents(result.overcharge) > 0;
  if (confirmed) verdict = T("Diese Rechnung verlangt mehr, als geliefert und vereinbart war.", "This invoice asks for more than was delivered and agreed.");
  else if (state === "ok") verdict = T("Jede Zeile stimmt mit Lieferschein und Bestellung überein.", "Every line matches the delivery note and the order.");
  else if (mathsWrong) verdict = hasOver ? T("Kein bestätigter Betrag, solange die Summen nicht aufgehen.", "No confirmed amount while the totals don’t add up.") : T("Kein Betrag, solange die Summen nicht aufgehen.", "No amount while the totals don’t add up.");
  else if (unconfirmed && !hand.length && totalsMissing) verdict = T("Kein bestätigter Betrag, solange die Summen der Rechnung fehlen.", "No confirmed amount while the invoice totals are missing.");
  else if (unconfirmed) verdict = T("Kein bestätigter Betrag: Prüfen Sie die Zeilen unten von Hand.", "No confirmed amount: check the lines below by hand.");
  else verdict = `${T("Kein Betrag", "No amount")}: ${T(why.say[0], why.say[1])}.`;
  h.push(`<p class="verdict">${verdict}</p>`);
  // Totals that don't add up: the headline first, the rules' notice under it, before any figure.
  if (mathsWrong) warn();

  h.push(`<dl class="subtract">`);
  h.push(`<div><dt>${T("Rechnung, wie berechnet", "Invoice, as billed")}</dt><dd>${billed === null ? `<span class="open">${T("nicht lesbar", "not readable")}</span>` : `<span data-role="billed-net" data-amount="${plain(billed)}">${eur(billed)}</span>`}</dd></div>`);
  const owedLabel = T(`Geschuldet <small>laut Lieferschein und Bestellung</small>`, `Owed <small>per delivery note and order</small>`);
  if (owed !== null) {
    h.push(`<div><dt>${owedLabel}</dt><dd><span class="op">−</span><span data-role="owed-net" data-amount="${plain(owed)}">${eur(owed)}</span></dd></div>`);
    h.push(`<div class="res"><dt>${T("Zu viel berechnet", "Overcharged")}</dt><dd><span class="sum${confirmed ? " over" : ""}" data-role="overcharge" data-amount="${plain(result.overcharge)}">${eur(result.overcharge)}</span></dd></div>`);
  } else {
    const open = mathsWrong ? T("offen: die Summen der Rechnung stimmen nicht", "open: the invoice totals don’t add up") : T(why.open[0], why.open[1]);
    h.push(`<div><dt>${owedLabel}</dt><dd class="open">${open}</dd></div>`);
  }
  h.push(`</dl>`);
  const q = cents(result.quantityOvercharge), p = cents(result.priceOvercharge);
  const bits = [q ? `${T("Menge", "Quantity")} ${eur(result.quantityOvercharge)}` : "", p ? `${T("Preis", "Price")} ${eur(result.priceOvercharge)}` : ""].filter(Boolean).join(" + ");
  const count = `${nParts}${NB}${nParts === 1 ? T("Abweichung", "discrepancy") : T("Abweichungen", "discrepancies")} ${T("in", "in")} ${off.length}${NB}${off.length === 1 ? T("Zeile", "line") : T("Zeilen", "lines")}`;
  const handToo = hand.length ? ` ${T(`Dazu ${hand.length === 1 ? "eine Zeile" : `${hand.length} Zeilen`} von Hand prüfen.`, `Plus ${hand.length === 1 ? "one line" : `${hand.length} lines`} to check by hand.`)}` : "";
  if (confirmed) {
    // Confirmed means the totals were read and add up, so the amount stands in the subtraction above.
    h.push(`<p class="split">${bits}${bits ? ". " : ""}${count}.${handToo}</p>`);
  } else if (unconfirmed) {
    // Not yet confirmed: what the rules found in the lines, under the founder's label, in ink, with no double rule.
    const said = hasOver
      ? `${T("Aus den Zeilen", "From the lines")}: <b data-role="overcharge" data-amount="${plain(result.overcharge)}">${eur(result.overcharge)}</b>. ${bits}${bits ? ". " : ""}${count}.${handToo}`
      : `${T("In den Zeilen selbst keine Abweichung. Offen sind die Summen der Rechnung.", "No discrepancy in the lines themselves. The invoice totals are open.")}${handToo}`;
    h.push(`<div class="split maybe"><p class="maybe-h">${T(...UNCONFIRMED)}</p><p>${said}</p></div>`);
  }
  if (input.invoice && typeof input.invoice.vat === "number" && typeof input.invoice.gross === "number") {
    h.push(`<p class="vat">${T("Laut Rechnung", "According to the invoice")}: ${T("MwSt.", "VAT")} ${eur(input.invoice.vat)}, ${T("brutto", "gross")} ${eur(input.invoice.gross)}.</p>`);
  }
  h.push(`</section>`);

  // ---- findings: each one a small form set ----
  const ply = (kind, head, label, value, extra = "") => `<div class="ply ${kind}"${extra}><p class="ply-h">${head}</p><p class="ply-l"><span>${label}</span><span class="num">${value}</span></p></div>`;
  const press = (v) => `<span class="press" aria-hidden="true">${v}</span>`;
  const DOC = { invoice: T("Rechnung", "Invoice"), note: T("Lieferschein", "Delivery note"), order: T("Bestellung", "Order") };
  if (off.length || hand.length) {
    h.push(`<section class="findings" aria-labelledby="r-find"><h2 id="r-find">${confirmed ? T("Was nicht stimmt", "What is wrong") : unconfirmed && off.length ? T("Was abweichen könnte", "What may be wrong") : T("Was von Hand zu prüfen ist", "What to check by hand")}</h2><ol class="flist">`);
    for (const l of lines) {
      const ln = l.line;
      if (!l.rows.length && !l.check.byHand) continue;
      const u = ln.invoiceUnit || ln.orderUnit || "";
      h.push(`<li class="fset"><h3>${itemName(l.item)}</h3>`);
      if (l.rows.length && trusted) {
        const q = l.rows.find((r) => r.kind === "quantity"), p = l.rows.find((r) => r.kind === "price");
        const plies = [ply("invoice", DOC.invoice, T("berechnet", "billed"), `${qty(ln.billedQty)}${NB}${U(ln, ln.billedQty)} × ${unitPrice(ln.billedPrice)}`)];
        if (q) {
          const got = ln.deliveryUnit === null || !has(ln.deliveredQty) || ln.deliveredQty === 0 && !ln.deliveryUnit
            ? T("nicht aufgeführt", "not listed") : `${qty(ln.deliveredQty)}${NB}${U(ln, ln.deliveredQty)}`;
          plies.push(ply("note", DOC.note, T("geliefert", "delivered"), `${press(`${qty(ln.billedQty)}${NB}${U(ln, ln.billedQty)}`)}<strong class="typed ringed">${got}</strong>`));
        }
        if (p) plies.push(ply("order", DOC.order, T(`vereinbart je ${esc(u)}`, `agreed per ${esc(unitName(u, 1))}`), `${press(unitPrice(ln.billedPrice))}<strong class="typed ringed">${unitPrice(ln.agreedPrice)}</strong>`));
        h.push(`<div class="plies${plies.length === 3 ? " three" : ""}">${plies.join("")}</div>`);
        for (const r of l.rows) {
          let what = r.kind === "quantity" ? T("Berechnet, nicht geliefert", "Billed, not delivered") : T("Über dem vereinbarten Preis, nur gelieferte Menge", "Over the agreed price, delivered quantity only");
          // Not yet confirmed: the difference stands in ink, called a possible difference.
          if (!confirmed) what = `${T("Mögliche Differenz", "Possible difference")}: ${what[0].toLowerCase()}${what.slice(1)}`;
          h.push(`<p class="calc" ${row(r.n, r.p, r.a)} data-diff="${slug(l.item)}-${r.kind}"><span class="what">${what}</span><span class="num">${qty(r.n)}${NB}${U(ln, r.n)} × ${unitPrice(r.p)} = <b${confirmed ? ` class="over"` : ""}>${eur(r.a)}</b></span></p>`);
        }
        if (q && p) h.push(`<p class="why">${T(`Der Preisaufschlag zählt nur für die ${qty(ln.deliveredQty)}${NB}${U(ln, ln.deliveredQty)}, die geliefert wurden. Die nicht gelieferte Menge steht schon ganz in der Zeile darüber.`, `The surcharge counts only for the ${qty(ln.deliveredQty)}${NB}${U(ln, ln.deliveredQty)} delivered. The quantity not delivered is already counted in full in the row above.`)}</p>`);
      } else if (l.rows.length) {
        for (const f of found.filter((f) => f.item === l.item && f.kind !== "by hand")) h.push(`<p class="txt">${esc(en ? deToEn(f.text) : f.textDe)}</p>`);
      }
      if (l.check.byHand) h.push(handSet(l, { T, qty, unitPrice, ply, press, DOC, U, en }));
      h.push(`</li>`);
    }
    h.push(`</ol></section>`);
  }

  // ---- every line of the invoice ----
  const nLines = input.lines.length;
  h.push(`<section class="lines" aria-labelledby="r-lines"><h2 id="r-lines">${T("Alle Zeilen der Rechnung", "Every line of the invoice")} <small>${nLines}${NB}${nLines === 1 ? T("Zeile", "line") : T("Zeilen", "lines")}</small></h2><ul class="llist">`);
  for (const l of lines) {
    const ln = l.line;
    const hasNums = typeof ln.billedQty === "number" && typeof ln.billedPrice === "number";
    const tot = hasNums ? l.check.billedNetCents / 100 : null;
    let st = `<span class="st">${T("stimmt", "correct")}</span>`;
    if (l.rows.length) st = `<span class="st off">${T("weicht ab", "differs")}</span>`;
    else if (l.check.byHand) st = `<span class="st hand">${T("von Hand prüfen", "check by hand")}</span>`;
    else if (l.check.credit) st = `<span class="st">${T("Rückgabe", "return")}</span>`;
    const attrs = hasNums && tot !== null && cents(ln.billedQty * ln.billedPrice) === cents(tot) ? ` ${row(ln.billedQty, ln.billedPrice, tot)}` : "";
    h.push(`<li${attrs}><span class="it">${itemName(l.item)}</span>${st}<span class="qp num">${hasNums ? `${qty(ln.billedQty)}${NB}${esc(unitName(ln.invoiceUnit || "", ln.billedQty))} × ${unitPrice(ln.billedPrice)}` : "–"}${typeof ln.vatRate === "number" ? ` <small>${Math.round(ln.vatRate * 100)}${en ? "" : NB}%</small>` : ""}</span><span class="lt num">${tot === null ? "–" : eur(tot)}</span></li>`);
  }
  h.push(`</ul>${billed === null ? "" : `<p class="sumline"><span>${T("Netto laut Rechnung", "Net according to the invoice")}</span><b class="num">${eur(billed)}</b></p>`}</section>`);

  // ---- the letter: a claim only when it is confirmed; with wrong totals a neutral request instead (letterOf) ----
  const letter = letterOf({ result, found, trusted });
  if (letter) {
    h.push(`<section class="letter" aria-labelledby="r-letter"><details><summary id="r-letter">${T(...LETTER_NAME)} <span>${T("Entwurf zum Anpassen. Sie schicken ihn selbst.", "A draft to adapt, in German. You send it yourself.")}</span></summary>`);
    h.push(letterSheet({ to: "", subject: letter.subject, body: letter.body }));
    h.push(`</details></section>`);
  }
  h.push(`</div>`);
  return h.join("");
}

// A line that goes to a person: the documents side by side, units included, and the rules' own reason.
// A dashed ring marks the figure that stops the check (dashed means "by hand" on this site).
function handSet(l, { T, qty, unitPrice, ply, press, DOC, U, en }) {
  const ln = l.line, reason = l.check.reason;
  const dash = (v) => `<strong class="typed ringed hand">${v}</strong>`;
  const q = (n, unit) => (has(n) ? `${qty(n)}${NB}${esc(unitFor(unit || "", n))}` : "–");
  const unitOf = (u) => (typeof u === "string" && u.trim() ? esc(u.trim()) : T("ohne Einheit", "no unit"));
  const out = [];
  // invoice
  const billedQ = has(ln.billedQty) ? `${qty(ln.billedQty)}${NB}${has(ln.invoiceUnit) && ln.invoiceUnit !== "" ? esc(unitFor(ln.invoiceUnit, ln.billedQty)) : ""}` : "–";
  let inv = `${billedQ} × ${has(ln.billedPrice) ? unitPrice(ln.billedPrice) : "–"}`;
  if (reason === "missing" || reason === "signs") inv = dash(inv);
  else if (reason === "unit missing" && !(typeof ln.invoiceUnit === "string" && ln.invoiceUnit.trim())) inv = `${dash(billedQ)} × ${unitPrice(ln.billedPrice)}`;
  out.push(ply("invoice", DOC.invoice, T("berechnet", "billed"), inv));
  // delivery note
  if (!has(ln.deliveredQty)) out.push(`<div class="ply missing"><p class="ply-h">${DOC.note}</p><p class="ply-l"><span>${T("liegt nicht vor", "not available")}</span></p></div>`);
  else {
    let v = q(ln.deliveredQty, ln.deliveryUnit);
    const differs = reason === "units" && (ln.deliveryUnit || "").trim() !== (ln.invoiceUnit || "").trim();
    if (differs || reason === "more than ordered" || (reason === "unit missing" && !(typeof ln.deliveryUnit === "string" && ln.deliveryUnit.trim()) && ln.deliveredQty !== 0)) v = dash(v);
    out.push(ply("note", DOC.note, T("geliefert", "delivered"), v));
  }
  // order
  if (has(ln.orderedQty) || has(ln.agreedPrice)) {
    const differs = reason === "units" && has(ln.orderedQty) && (ln.orderUnit || "").trim() !== (ln.invoiceUnit || "").trim();
    let v = q(ln.orderedQty, ln.orderUnit);
    if (differs || reason === "more than ordered") v = dash(v);
    const price = has(ln.agreedPrice) ? unitPrice(ln.agreedPrice) : reason === "no agreed price" ? `${press(has(ln.billedPrice) ? unitPrice(ln.billedPrice) : "")}${dash(T("kein Preis", "no price"))}` : "";
    out.push(ply("order", DOC.order, T("bestellt", "ordered"), `${has(ln.orderedQty) ? v : ""}${price ? `${has(ln.orderedQty) ? " × " : ""}${price}` : ""}`));
  }
  // the rules' reason, in words, with the units side by side where they differ
  const units = `${DOC.order} ${unitOf(ln.orderUnit)}, ${DOC.note} ${unitOf(ln.deliveryUnit)}, ${DOC.invoice} ${unitOf(ln.invoiceUnit)}`;
  const say = {
    units: T(`Die Einheiten passen nicht zusammen (${units}). Nachgezählt rechnet nie eine Einheit in eine andere um.`, `The units don’t match (${units}). Nachgezählt never converts one unit into another.`),
    "unit missing": T(`Bei einer Menge fehlt die Einheit (${units}). Ohne Einheit wird nicht verglichen.`, `A quantity has no unit (${units}). Without a unit nothing is compared.`),
    "no delivery note": T("Es liegt kein Lieferschein vor. Ohne ihn lässt sich nicht sagen, was angekommen ist.", "There is no delivery note. Without it nobody can say what arrived."),
    "no agreed price": T("Die Bestellung nennt keinen Preis. Ob der berechnete Preis stimmt, entscheiden Sie.", "The order names no price. Whether the billed price is right is for you to decide."),
    missing: T("Auf der Rechnung fehlt eine Menge, ein Preis oder der MwSt.-Satz, oder er ist unleserlich.", "A quantity, a price or the VAT rate is missing from the invoice, or unreadable."),
    signs: T("Menge und Preis tragen beide ein Minus. Ob das eine Gutschrift ist, entscheiden Sie.", "Quantity and price both carry a minus. Whether it is a credit is for you to decide."),
    "more than ordered": T("Laut Lieferschein kam mehr, als bestellt war. Vielleicht haben Sie die Mehrmenge an der Tür angenommen; das entscheiden Sie.", "More was delivered than ordered. You may have accepted the extra at the door; that is for you to decide."),
  }[reason] || T("Diese Zeile prüfen Sie von Hand.", "Check this line by hand.");
  return `<div class="plies hand${out.length === 3 ? " three" : ""}">${out.join("")}</div><p class="reason"><span class="reason-h">${T("Von Hand prüfen", "Check by hand")}</span> ${say}</p>`;
}

// One letter for the demo and the app: the same name, subject, salutation and sentences. Always German,
// for a German supplier. Each finding is the rules' own sentence; amounts keep their euro sign on the line.
export const LETTER_NAME = ["Brief an den Lieferanten", "Letter to the supplier"];
export const letterSubject = (invoiceNumber = "") => `Reklamation zu Ihrer Rechnung${invoiceNumber ? ` ${invoiceNumber}` : ""}`;
const keep = (s) => s.replace(/(\d) €/g, "$1 €").replace(/€ netto/g, "€ netto");
export function letterBody(found, { invoiceNumber = "", overcharge = 0 } = {}) {
  const items = found.filter((f) => f.kind === "quantity" || f.kind === "price" || f.kind === "maths");
  const owedBack = cents(overcharge) > 0 && items.some((f) => f.kind !== "maths");
  return [
    "Guten Tag,",
    `beim Abgleich Ihrer Rechnung${invoiceNumber ? ` ${invoiceNumber}` : ""} mit Lieferschein und Bestellung sind uns folgende Abweichungen aufgefallen:`,
    { list: items.map((f) => keep(f.textDe)) },
    owedBack
      ? keep(`Zusammen sind das ${eurL(overcharge, "de")} netto.`) + " Bitte schicken Sie uns dafür eine Gutschrift oder eine berichtigte Rechnung."
      : "Bitte schicken Sie uns eine berichtigte Rechnung.",
    "Mit freundlichen Grüßen",
  ];
}
// The letter while a claim is not confirmed: a neutral request for clarification. It names no total, asks for no
// credit note and claims nothing. Each reason has its own sentence, and only a reason that holds is written:
// totals that don't add up, totals missing or unreadable, lines that can't be checked (named, in the rules' own words).
// Then the rules' own lines under the founder's label, and the request to correct or explain.
export const querySubject = (invoiceNumber = "") => `Rückfrage zu Ihrer Rechnung${invoiceNumber ? ` ${invoiceNumber}` : ""}`;
export function queryBody(found, { invoiceNumber = "", mathsOk = false } = {}) {
  const items = found.filter((f) => f.kind === "quantity" || f.kind === "price" || f.kind === "maths");
  const totalsGone = found.some((f) => f.item === null && f.kind === "by hand");
  const hand = found.filter((f) => f.item !== null && f.kind === "by hand");
  const nr = invoiceNumber ? ` ${invoiceNumber}` : "";
  return [
    "Guten Tag,",
    mathsOk === false
      ? `beim Abgleich Ihrer Rechnung${nr} mit Lieferschein und Bestellung passen die Summen der Rechnung nicht zu den einzelnen Positionen. Einen Betrag können wir deshalb noch nicht bestätigen.`
      : `beim Abgleich Ihrer Rechnung${nr} mit Lieferschein und Bestellung können wir einen Betrag noch nicht bestätigen.`,
    ...(totalsGone ? ["Die Summen der Rechnung (netto, USt und brutto) fehlen oder sind unleserlich. Ohne sie können wir die Rechnung nicht nachrechnen."] : []),
    ...(hand.length ? ["Diese Positionen können wir noch nicht abschließend prüfen:", { list: hand.map((f) => keep(f.textDe)) }] : []),
    `${UNCONFIRMED[0]}:`,
    { list: items.map((f) => keep(f.textDe)) },
    "Bitte prüfen Sie die Rechnung und schicken Sie uns eine berichtigte Rechnung, oder erklären Sie uns die Abweichung.",
    "Mit freundlichen Grüßen",
  ];
}
// Which letter, if any: the claim only when claimConfirmed. The neutral request when the totals are wrong, or when
// the rows found money the rules can show but the totals are missing or a line is left for a person. Else none:
// a line for a person with nothing overcharged, or rows that don't show the rules' cents, go to the owner, not the supplier.
function letterOf({ result, found, trusted, invoiceNumber = "" }) {
  if (claimConfirmed(result, trusted)) return { kind: "claim", subject: letterSubject(invoiceNumber), body: letterBody(found, { invoiceNumber, overcharge: result.overcharge }) };
  if (result.invoiceMathsOk === false || (result.status === "overcharged" && trusted === true)) {
    return { kind: "query", subject: querySubject(invoiceNumber), body: queryBody(found, { invoiceNumber, mathsOk: result.invoiceMathsOk }) };
  }
  return null;
}
// One letter for the demo and the app: { kind: "claim" | "query", subject, body } or null.
export function letterFor(input, { invoiceNumber = "" } = {}) {
  const result = check(input);
  return letterOf({ result, found: findings(input), trusted: rowsTrusted(input, result), invoiceNumber });
}
// The same letter as plain text, for the editable sheet in the app, the mail, the PDF and the copy.
export const letterPlain = (body) => body.map((p) => (typeof p === "string" ? p : p.list.map((x) => `- ${x}`).join("\n"))).join("\n\n");

// The letter as a sheet of paper: sender, recipient, place and date, subject, body, signature.
// Blank fields stay blank: the owner fills them in. Always German, for a German supplier.
export function letterSheet({ to = "", subject, body }) {
  const field = (label, value = "") => `<span class="lt-field${value ? " filled" : ""}"><span class="lt-v">${esc(value) || NB}</span><span class="lt-l">${label}</span></span>`;
  const paras = body.map((p) => (typeof p === "string" ? `<p>${esc(p)}</p>` : `<ul>${p.list.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`)).join("");
  return `<article class="letter-sheet" lang="de" aria-label="Briefentwurf">`
    + `<div class="lt-top"><div class="lt-from">${field("Absender: Ihr Betrieb, Anschrift")}</div><div class="lt-to">${field("An: Lieferant, Anschrift", to)}</div><div class="lt-date">${field("Ort, Datum")}</div></div>`
    + `<p class="lt-subj">${esc(subject)}</p><div class="lt-body">${paras}</div>`
    + `<div class="lt-sign">${field("Unterschrift")}</div></article>`;
}
