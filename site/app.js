// The check for typed lines: the owner types the lines, match.js checks them, render() shows the result.
// The page is German; English text that this script builds comes from t(de, en) and is redrawn on "nz:lang".
import { t, getLang } from "./i18n.js";
import { check, checkLine, recallPrices, pricesToRemember, priceKey } from "./match.js";
import { render, letterFor, letterPlain, letterSubject as claimSubject, querySubject } from "./result-view.js";
import { DEMOS } from "./demo.js";
import { letterPdf } from "./letterpdf.js";

const byId = (id) => document.getElementById(id);
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const behavior = reduced ? "auto" : "smooth";

// What a screen reader says for each input (the column names, with the document).
const LABELS = {
  item: () => t("Artikel", "Item"),
  orderedQty: () => t("Bestellung: Menge", "Order: quantity"),
  orderUnit: () => t("Bestellung: Einheit", "Order: unit"),
  agreedPrice: () => t("Bestellung: vereinbarter Preis in €", "Order: agreed price in €"),
  deliveredQty: () => t("Lieferschein: Menge", "Delivery note: quantity"),
  deliveryUnit: () => t("Lieferschein: Einheit", "Delivery note: unit"),
  billedQty: () => t("Rechnung: Menge", "Invoice: quantity"),
  invoiceUnit: () => t("Rechnung: Einheit", "Invoice: unit"),
  billedPrice: () => t("Rechnung: berechneter Preis in €", "Invoice: billed price in €"),
  vatRate: () => t("Rechnung: MwSt.-Satz", "Invoice: VAT rate"),
};
// The VAT rate is a choice, not a typed decimal. The value is the rules' own decimal (0.07), so a line
// checks exactly as before; empty means the invoice does not say (the rules send the line to a person).
const VAT = [["", () => t("wählen", "choose")], ["0.07", () => "7 %"], ["0.19", () => "19 %"], ["0", () => "0 %"]];
const FIELDS = [
  ["item", "text", "g-item"], ["orderedQty", "num", "g-order"], ["orderUnit", "text", "g-order"], ["agreedPrice", "num", "g-order"],
  ["deliveredQty", "num", "g-note"], ["deliveryUnit", "text", "g-note"], ["billedQty", "num", "g-inv"], ["invoiceUnit", "text", "g-inv"],
  ["billedPrice", "num", "g-inv"], ["vatRate", "vat", "g-inv"],
];
// Titles of the examples are in the page; the demo list only supplies the lines.
const DEMO_NOTE = {
  "next-week": () => t(
    "Diese Bestellung nennt keine Preise. Haben Sie die Preise aus dem ersten Molkerei-Beispiel gemerkt, werden sie mit gestricheltem Rahmen eingesetzt. Sonst prüfen Sie zuerst jenes Beispiel, klicken auf „Angekreuzte Preise merken“ und laden dieses danach erneut.",
    "This order gives no prices. If you remembered the prices from the first dairy example, they fill in with a dashed frame. If not, check that example first, click “Remember ticked prices”, then load this one again."),
};

// Texts that change with the language: each one is a function, redrawn on "nz:lang".
const dyn = new Map();
function setDyn(el, fn) {
  if (fn) { dyn.set(el, fn); el.textContent = fn(); } else { dyn.delete(el); el.textContent = ""; }
}

function showError(fn) {
  const el = byId("error");
  setDyn(el, fn);
  el.hidden = !fn;
}

// Prices show at least 2 decimals (6,10 not 6,1) without cutting 0,285 € to 0,29 €.
function money(value) {
  if (typeof value !== "number") return value ?? "";
  const decimals = (String(value).split(".")[1] || "").length;
  return value.toFixed(Math.max(2, Math.min(decimals, 4)));
}

// After a check, mark the cells the rules found wrong. The marks come from checkLine, so the rules decide.
function markCells(lines) {
  const rows = [...byId("lines").tBodies[0].rows];
  for (const input of byId("lines").querySelectorAll("[data-key]")) input.classList.remove("off", "hand");
  lines.forEach((line, i) => {
    if (isEmptyLine(line)) return;
    const r = checkLine(line, i);
    const cell = (key) => rows[i].querySelector(`[data-key="${key}"]`);
    if (r.quantityCents > 0) ["deliveredQty", "billedQty"].forEach((k) => cell(k).classList.add("off"));
    if (r.priceCents > 0) ["agreedPrice", "billedPrice"].forEach((k) => cell(k).classList.add("off"));
    if (r.byHand) cell("item").classList.add("hand");
  });
}

function selectExample(id) {
  byId("exampleBanner").hidden = !id;
  setDyn(byId("exampleNote"), DEMO_NOTE[id]);
  for (const button of byId("demos").querySelectorAll("[data-demo]")) {
    button.setAttribute("aria-pressed", String(button.dataset.demo === id));
  }
}

function edited() {
  if (!byId("exampleBanner").hidden) selectExample(null);
  showError(null);
  hideResult();
}

let delivery;
function clearDelivery() {
  delivery?.destroy();
  delivery = null;
}
function hideResult() {
  clearDelivery();
  if (last) {
    for (const cell of byId("lines").querySelectorAll("[data-key].off, [data-key].hand")) cell.classList.remove("off", "hand");
  }
  byId("resultStep").hidden = true;
  last = null;
}

let last = null; // the input of the result on screen, so a language switch can draw it again

function addRow(line = {}) {
  const tr = document.createElement("tr");
  for (const [key, kind, group] of FIELDS) {
    const td = document.createElement("td");
    td.className = group;
    const input = document.createElement(kind === "vat" ? "select" : "input");
    input.dataset.key = key;
    if (kind === "vat") {
      for (const [value, label] of VAT) input.append(new Option(label(), value));
      const rate = line[key];
      // A rate the list does not have is kept as it is, never changed silently.
      if (typeof rate === "number" && !VAT.some(([v]) => v !== "" && Number(v) === rate)) input.append(new Option(`${Math.round(rate * 1000) / 10} %`, String(rate)));
      input.value = typeof rate === "number" ? [...input.options].find((o) => o.value !== "" && Number(o.value) === rate).value : "";
    } else input.type = kind === "num" ? "number" : "text";
    // Billed quantity or price may be negative on a credit or deposit-return line.
    if (kind === "num") { input.step = "any"; if (key !== "billedQty" && key !== "billedPrice") input.min = "0"; }
    if (kind !== "vat") input.value = key === "agreedPrice" || key === "billedPrice" ? money(line[key]) : line[key] ?? "";
    input.addEventListener("input", () => input.classList.remove("off", "hand"));
    if (key === "agreedPrice") {
      if (line.agreedFrom) markRemembered(input, line.agreedFrom);
      // Changing or clearing a remembered price is the owner's choice: it is not filled again for this line.
      input.addEventListener("input", () => { if (input.dataset.from) input.dataset.noMemory = "1"; forget(input); updateMemoNote(); });
    }
    if (key === "item") input.addEventListener("input", nameRows);
    td.append(input);
    tr.append(td);
  }
  // The remove button sits with the item name, so the table needs no extra column.
  const td = tr.cells[0];
  td.classList.add("with-rm");
  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "rm-btn";
  remove.textContent = "×";
  remove.addEventListener("click", () => {
    const sibling = tr.nextElementSibling || tr.previousElementSibling;
    tr.remove(); nameRows(); edited(); updateMemoNote();
    (sibling?.querySelector('[data-key="item"]') || byId("addLine")).focus();
  });
  td.append(remove);
  byId("lines").tBodies[0].append(tr);
  labelCells();
  nameRows();
  return tr;
}

// A screen reader hears which row a control belongs to: the remove button and every field name the row's item,
// or the row's number while the item is empty. Redrawn as the item is typed, after a row goes, and on a language switch.
function nameRows() {
  [...byId("lines").tBodies[0].rows].forEach((tr, i) => {
    const item = tr.querySelector('[data-key="item"]').value.trim();
    const row = item ? t(`Zeile ‚${item}‘`, `line ‘${item}’`) : t(`Zeile ${i + 1}`, `line ${i + 1}`);
    for (const input of tr.querySelectorAll("[data-key]")) {
      input.setAttribute("aria-label", `${LABELS[input.dataset.key]()}, ${input.dataset.key === "item" ? t(`Zeile ${i + 1}`, `line ${i + 1}`) : row}`);
    }
    tr.querySelector(".rm-btn").setAttribute("aria-label", item ? t(`Zeile ‚${item}‘ entfernen`, `Remove line ‘${item}’`) : t(`Zeile ${i + 1} entfernen`, `Remove line ${i + 1}`));
  });
}

// On a phone the table becomes one block per item: each cell shows its column and, at the start of
// each document, the document's name. The words come from the table head, so they follow the language.
function labelCells() {
  const head = [byId("lines").querySelector(".groups .g-item"), ...byId("lines").querySelectorAll("thead .cols th")].map((th) => th.textContent.trim());
  const groups = [...byId("lines").querySelectorAll(".groups .gname")].map((s) => s.textContent.trim());
  for (const tr of byId("lines").tBodies[0].rows) {
    [...tr.cells].forEach((td, i) => {
      // The order's price is narrow on a phone; inside the order block "agreed" goes without saying.
      td.dataset.label = i === 3 ? (head[i] || "").replace(/\s+\S+$/, "") : head[i] || "";
      const g = { 1: groups[0], 4: groups[1], 6: groups[2] }[i];
      if (g) td.dataset.group = g; else delete td.dataset.group;
    });
  }
}

function setLines(lines, invoice) {
  byId("lines").tBodies[0].replaceChildren();
  lines.forEach(addRow);
  for (const key of ["net", "vat", "gross"]) byId(key).value = typeof invoice?.[key] === "number" ? invoice[key].toFixed(2) : "";
  hideResult();
  applyMemory();
}

function readLines() {
  return [...byId("lines").tBodies[0].rows].map((tr) => {
    const line = {};
    for (const input of tr.querySelectorAll("[data-key]")) {
      const kind = FIELDS.find(([k]) => k === input.dataset.key)[1];
      const raw = input.value.trim();
      line[input.dataset.key] = kind === "num" || kind === "vat" ? (raw === "" ? null : Number(raw)) : raw || null;
      if (input.dataset.from) line.agreedFrom = JSON.parse(input.dataset.from);
    }
    return line;
  });
}

// The public site has no document reader and no upload: the owner types the lines, and the rules check them.

function loadDemo(demo) {
  setParty(demo.supplier, demo.invoiceNumber);
  selectExample(demo.id);
  setLines(demo.lines, demo.invoice);
  showError(null);
}

// A new check starts from empty lines and result, without reloading the page.
function clearAll() {
  loadDemo({ supplier: "", invoiceNumber: "", lines: [], invoice: null });
  addRow();
  byId("lines").querySelector('[data-key="item"]').focus({ preventScroll: true });
  byId("lines-title").scrollIntoView({ block: "start", behavior });
}

// Supplier and invoice number for the letter: shown in the form, so the owner can correct them.
function setParty(supplier, invoiceNumber) {
  byId("supplierName").value = supplier || "";
  byId("invoiceNumber").value = invoiceNumber || "";
}

function party() {
  return { supplier: byId("supplierName").value.trim(), invoiceNumber: byId("invoiceNumber").value.trim() };
}

// The letter goes to a German supplier, so it is German in both languages. It is the demo's letter, word for word:
// letterFor() decides it, so a claim is only written when it is confirmed (the founder's rule), and totals that are
// wrong or missing, or a line left for a person, get a neutral request instead. Its kind ("claim" or "query") also names the subject and the PDF.
let letterKind = null;

// The letter's text lies on the sheet at its full length: the box grows with the text, it never scrolls inside.
const fitsItself = typeof CSS !== "undefined" && CSS.supports("field-sizing", "content");
function fitLetter() {
  if (fitsItself) return;
  const box = byId("complaint");
  box.style.height = "auto";
  box.style.height = `${box.scrollHeight + 2}px`;
}

// The result sheet comes from the same pure function as the demo. Its own letter draft is left out:
// this page has the editable letter below.
function showResult() {
  const box = byId("resultBox");
  box.innerHTML = render(last, getLang());
  box.querySelector(".letter")?.remove();
  // The verdict: the subtraction's result if there is one, else the sentence.
  const verdict = box.querySelector(".summary .res") || box.querySelector(".verdict");
  if (verdict) verdict.id = "verdict";
}

// A line with nothing typed in it says nothing; without any such line there is nothing to check.
const isEmptyLine = (l) => FIELDS.every(([k]) => l[k] === null || l[k] === undefined);

function runCheck(live = false) {
  if (!live) clearDelivery();
  showError(null);
  // A partially typed number (e.g. "1e") reads as an empty string.
  // Never silently treat that as a missing amount.
  for (const input of document.querySelectorAll('#lines input[type="number"], #net, #vat, #gross')) {
    if (input.validity.badInput) { hideResult(); input.reportValidity(); return; }
  }
  try {
    const raw = readLines();
    const typed = raw.filter((l) => !isEmptyLine(l));
    if (typed.length === 0) throw new Error("empty");
    const input = {
      supplier: party().supplier,
      lines: typed,
      invoice: Object.fromEntries(["net", "vat", "gross"].map((k) => [k, byId(k).value.trim() === "" ? null : Number(byId(k).value)])),
    };
    check(input); // throws on lines the rules cannot read, before anything is shown
    markCells(readLines());
    last = input;
    showResult();
    // The letter only states what was found; lines to check by hand stay with the owner.
    const letter = letterFor(input, { invoiceNumber: party().invoiceNumber });
    letterKind = letter ? letter.kind : null;
    byId("complaint").value = letter ? letterPlain(letter.body) : "";
    byId("letterTo").textContent = party().supplier || "\u00a0";
    showSubject(letter ? letterSubject() : "");
    byId("letterCard").hidden = !letter;
    for (const id of LETTER_BUTTONS) byId(id).classList.remove("chosen");
    setDyn(byId("waNote"), null);
    byId("waNote").hidden = true;
    byId("waFallback").hidden = true;
    showMemoryChoices(input);
    byId("resultStep").hidden = false;
    fitLetter();
    if (live) return;
    const entries = raw.map((line, index) => ({ line, index })).filter(({ line, index }) =>
      line.deliveredQty == null && !isEmptyLine(line) && checkLine(line, index).reason === "no delivery note");
    if (entries.length) {
      import("./delivery.js").then(({ mountDelivery }) => {
        if (last !== input) return;
        delivery = mountDelivery(byId("resultBox"), entries, (index, value, unit) => {
          const row = byId("lines").tBodies[0].rows[index];
          row.querySelector('[data-key="deliveredQty"]').value = value ?? "";
          row.querySelector('[data-key="deliveryUnit"]').value = unit;
          runCheck(true);
        });
        if (document.activeElement === byId("resultBox")) delivery.focus();
      }).catch(() => { /* The original table remains editable offline. */ });
    }
    byId("resultBox").focus({ preventScroll: true });
    byId("resultStep").scrollIntoView({ behavior, block: "start" });
  } catch (problem) {
    hideResult();
    for (const input of byId("lines").querySelectorAll("[data-key]")) input.classList.remove("off", "hand");
    showError(problem.message === "empty"
      ? () => t("Noch keine Zeile eingetippt. Tragen Sie mindestens einen Artikel mit Mengen und Preisen ein, oder laden Sie oben ein Beispiel.", "No line typed yet. Enter at least one item with its quantities and prices, or load an example above.")
      : () => problem.message);
  }
}

// Compact the sample picker on a phone. Keep reset outside the disclosure.
const sampleList = document.querySelector('.sample-list');
const phonePicker = matchMedia('(max-width:760px)');
if (sampleList) {
  sampleList.open = !phonePicker.matches;
  phonePicker.addEventListener('change', () => {sampleList.open = !phonePicker.matches;});
}

for (const b of byId("demos").querySelectorAll("button")) {
  b.addEventListener("click", () => {
    loadDemo(DEMOS.find((d) => d.id === b.dataset.demo));
    if (phonePicker.matches) {
      sampleList.open = false;
      sampleList.querySelector("summary").focus({ preventScroll: true });
    }
  });
}
byId("newCheck").addEventListener("click", clearAll);
byId("nextCheck").addEventListener("click", clearAll);
byId("addLine").addEventListener("click", () => {
  const row = addRow();
  edited();
  row.querySelector('[data-key="item"]').focus();
});
// Any change to the lines or the invoice fields makes the shown result old: hide it until the next check.
for (const id of ["lines", "net", "vat", "gross", "supplierName", "invoiceNumber"]) {
  if (id === "lines") byId(id).addEventListener("change", edited);
  byId(id).addEventListener("input", edited);
}
byId("check").addEventListener("click", () => runCheck());
// Sending the letter: each button only opens the owner's own app with the letter filled in, or saves a file.
// Nothing leaves the page by itself; the owner picks the supplier and presses send. The letter text is the
// one in the box, so any change the owner made goes with it.
const letterText = () => byId("complaint").value;
// What leaves with the PDF, the copy and WhatsApp: recipient and subject from the sheet, then the text in the box.
const fullLetter = () => [...(party().supplier ? [party().supplier, ""] : []), letterSubject(), "", letterText()].join("\n");
// All four buttons start alike; the one the owner last used is shown as chosen (filled).
const LETTER_BUTTONS = ["sendMail", "sendWhatsApp", "downloadPdf", "copy"];
for (const id of LETTER_BUTTONS) {
  byId(id).addEventListener("click", () => {
    for (const other of LETTER_BUTTONS) byId(other).classList.toggle("chosen", other === id);
  });
}
const letterSubject = () => (letterKind === "query" ? querySubject : claimSubject)(party().invoiceNumber);
// On the sheet the invoice number never breaks at its hyphens (RE-2026-1187 stays on one line).
function showSubject(text) {
  const n = party().invoiceNumber, i = n ? text.lastIndexOf(n) : -1;
  byId("letterSubj").replaceChildren(...(i < 0 ? [text] : [text.slice(0, i), Object.assign(document.createElement("span"), { className: "nowrap", textContent: n })]));
}
// Do not regenerate a manually edited letter from the shortcut.
byId("complaint").addEventListener("input", () => delivery?.lock());
if (!fitsItself) {
  byId("complaint").addEventListener("input", fitLetter);
  new ResizeObserver(fitLetter).observe(byId("letterCard"));
}
byId("sendMail").addEventListener("click", () => {
  const body = letterText().replace(/\r?\n/g, "\r\n");
  location.href = `mailto:?subject=${encodeURIComponent(letterSubject())}&body=${encodeURIComponent(body)}`;
});
// WhatsApp: the letter never goes into the link. It is copied to the clipboard and WhatsApp opens empty, so the owner
// pastes it into the chat. If the browser refuses to copy, the letter is shown in a box to copy by hand.
byId("sendWhatsApp").addEventListener("click", async () => {
  // Start the copy before the new tab takes focus, so the browser still allows it.
  const copying = navigator.clipboard
    ? navigator.clipboard.writeText(fullLetter())
    : Promise.reject(new Error("no clipboard"));
  window.open("https://wa.me/", "_blank", "noopener");
  const note = byId("waNote");
  const box = byId("waFallback");
  note.hidden = false;
  try {
    await copying;
    box.hidden = true;
    setDyn(note, () => t("Brieftext kopiert. Im Chat einfügen. Als Nachweis sind E-Mail oder PDF besser.", "Letter text copied. Paste it in the chat. For proof, an email or a PDF is better."));
  } catch {
    box.value = fullLetter();
    box.hidden = false;
    setDyn(note, () => t("Der Brief konnte nicht kopiert werden. Markieren Sie den Text unten, kopieren Sie ihn und fügen Sie ihn im Chat ein. Als Nachweis sind E-Mail oder PDF besser.", "The letter could not be copied. Select the text below, copy it and paste it in the chat. For proof, an email or a PDF is better."));
  }
});
byId("downloadPdf").addEventListener("click", () => {
  const { invoiceNumber } = party();
  const name = `${letterKind === "query" ? "Rueckfrage" : "Reklamation"}${invoiceNumber ? "-" + invoiceNumber.replace(/[^\w.-]+/g, "_") : ""}.pdf`;
  const url = URL.createObjectURL(new Blob([letterPdf(fullLetter())], { type: "application/pdf" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
let copiedTimer = null;
byId("copy").addEventListener("click", async () => {
  const button = byId("copy");
  try {
    await navigator.clipboard.writeText(fullLetter());
    button.textContent = t("Kopiert", "Copied");
    button.dataset.copied = "1";
  } catch {
    showError(() => t("Der Brief konnte nicht kopiert werden. Markieren Sie den Text und kopieren Sie ihn von Hand.", "The letter could not be copied. Select the text and copy it by hand."));
    return;
  }
  clearTimeout(copiedTimer);
  copiedTimer = setTimeout(() => { delete button.dataset.copied; button.textContent = t("Kopieren", "Copy"); }, 2000);
});

// ---- Price memory ----
// Prices the owner chose to remember, kept only in this browser (local storage) and never sent anywhere.
// Nothing is stored until the owner clicks "Angekreuzte Preise merken". The rules in match.js decide which
// prices are remembered and where a remembered price is used; here they are only shown, stored and loaded.
// Without storage (a private window, blocked site data) the check works the same, only nothing is kept.
const MEMORY_KEY = "nachgezaehlt.prices.v1";
const MEMORY_MAX = 5000;
const MEMORY_FILE_MAX = 1024 * 1024;
const text = (value, max) => typeof value === "string" && value.trim() !== "" && value.length <= max;

// Only well-formed entries are kept: from storage and from a loaded file alike, nothing else is trusted.
function validEntries(list) {
  if (!Array.isArray(list)) return [];
  return list.filter((e) => e && typeof e === "object"
    && text(e.supplier, 200) && text(e.item, 200) && text(e.unit, 40)
    && typeof e.price === "number" && Number.isFinite(e.price) && e.price >= 0 && e.price <= 1000000
    && (e.savedOn === null || e.savedOn === undefined || /^\d{4}-\d{2}-\d{2}$/.test(e.savedOn))
    && (e.invoiceNumber === null || e.invoiceNumber === undefined || text(e.invoiceNumber, 100))
    && (e.source === "agreed" || e.source === "accepted"))
    .slice(0, MEMORY_MAX)
    .map((e) => ({ supplier: e.supplier.trim(), item: e.item.trim(), unit: e.unit.trim(), price: e.price,
      savedOn: e.savedOn || null, invoiceNumber: e.invoiceNumber ? e.invoiceNumber.trim() : null, source: e.source }));
}

function loadMemory() {
  try {
    const raw = localStorage.getItem(MEMORY_KEY);
    return raw ? validEntries(JSON.parse(raw).prices) : [];
  } catch {
    return [];
  }
}

function storeMemory(entries) {
  try {
    if (entries.length === 0) localStorage.removeItem(MEMORY_KEY);
    else localStorage.setItem(MEMORY_KEY, JSON.stringify({ version: 1, prices: entries }));
    return true;
  } catch {
    return false;
  }
}

let memory = loadMemory();
const entryKey = (e) => priceKey(e.supplier, e.item, e.unit);

// New entries replace older ones for the same supplier, item and unit.
function addToMemory(entries) {
  const byKey = new Map(memory.map((e) => [entryKey(e), e]));
  // Delete first, so an updated price counts as the newest when the memory is full.
  for (const e of entries) { byKey.delete(entryKey(e)); byKey.set(entryKey(e), e); }
  const next = [...byKey.values()].slice(-MEMORY_MAX);
  if (!storeMemory(next)) return false;
  memory = next;
  showMemory();
  return true;
}

const priceText = (p) => (getLang() === "en" ? `€${money(p)}` : `${money(p).replace(".", ",")}\u00a0€`);
const perUnit = (e) => `${priceText(e.price)} ${t("pro", "per")} ${e.unit}`;
const dateText = (iso) => (iso ? iso.split("-").reverse().join(".") : "");
const today = () => new Date().toLocaleDateString("sv-SE");

// A frame is not the only sign: the field also says where its price came from, for screen readers.
function markRemembered(input, from) {
  input.dataset.from = JSON.stringify(from);
  input.classList.add("memo");
  input.setAttribute("title", t("Aus Ihrem Preisgedächtnis", "From your price memory"));
  input.setAttribute("aria-describedby", "memoNote");
}
function forget(input) {
  delete input.dataset.from;
  input.classList.remove("memo");
  input.removeAttribute("title");
  input.removeAttribute("aria-describedby");
}

// Fills the empty agreed prices the memory has for this supplier. resetRows: rows whose remembered price may
// no longer fit; their remembered price is taken out first. newLine: the supplier, item or unit changed, so the
// owner's earlier choice to clear a remembered price no longer applies either.
function applyMemory(resetRows = [], { newLine = true } = {}) {
  const rows = [...byId("lines").tBodies[0].rows];
  for (const tr of resetRows) {
    const cell = tr.querySelector('input[data-key="agreedPrice"]');
    if (!cell) continue;
    if (newLine) delete cell.dataset.noMemory;
    if (cell.dataset.from) { cell.value = ""; forget(cell); hideResult(); }
  }
  let filled;
  try {
    filled = recallPrices({ supplier: party().supplier, lines: readLines(), priceMemory: memory });
  } catch {
    filled = [];
  }
  filled.forEach((line, i) => {
    const cell = rows[i].querySelector('input[data-key="agreedPrice"]');
    if (!line.agreedFrom || cell.dataset.from || cell.dataset.noMemory) return;
    cell.value = money(line.agreedPrice);
    markRemembered(cell, line.agreedFrom);
    cell.classList.remove("off", "hand");
    hideResult();
  });
  updateMemoNote();
}

function updateMemoNote() {
  byId("memoNote").hidden = !byId("lines").querySelector("input.memo");
}

// After a check: the prices this invoice can add to the memory. Agreed prices are ticked; a billed price
// without an agreed one is unticked, and ticking it means the owner says the billed price is right.
let memoryInput = null;
let memoryAll = [];
function showMemoryChoices(input) {
  memoryInput = input;
  const status = byId("memoryStatus");
  setDyn(status, null);
  try {
    memoryAll = pricesToRemember({ ...input, acceptedLines: input.lines.map((_, i) => i) });
  } catch {
    memoryAll = [];
  }
  const hasPrices = input.lines.some((l) => !l.agreedFrom && (typeof l.agreedPrice === "number" || l.billedPrice > 0));
  byId("memoryCard").hidden = memoryAll.length === 0 && !(hasPrices && !input.supplier);
  byId("remember").hidden = memoryAll.length === 0;
  drawChoices({});
  if (memoryAll.length === 0 && !byId("memoryCard").hidden) setDyn(status, () => t("Tragen Sie oben den Lieferanten ein, um seine Preise zu merken.", "Add the supplier’s name above to remember its prices."));
}

// The list of choices; a language switch draws it again and keeps what is ticked.
function drawChoices(ticked) {
  byId("memoryChoices").replaceChildren(...memoryAll.map((e) => {
    const id = `${entryKey(e)}#${e.index}`;
    const li = document.createElement("li");
    const label = document.createElement("label");
    const box = Object.assign(document.createElement("input"), { type: "checkbox", checked: id in ticked ? ticked[id] : e.source === "agreed" });
    box.dataset.source = e.source;
    box.dataset.index = String(e.index);
    box.dataset.key = entryKey(e);
    const what = Object.assign(document.createElement("span"), { textContent: `${e.item}: ${perUnit(e)}`, className: "what" });
    const why = Object.assign(document.createElement("span"), {
      className: "muted small",
      textContent: e.source === "agreed" ? t("vereinbarter Preis", "agreed price") : t("kein vereinbarter Preis: ankreuzen, wenn dieser berechnete Preis stimmt", "no agreed price: tick it if this billed price is right"),
    });
    label.append(box, what, why);
    li.append(label);
    return li;
  }));
}
function redrawChoices() {
  const ticked = {};
  for (const b of byId("memoryChoices").querySelectorAll("input")) ticked[`${b.dataset.key}#${b.dataset.index}`] = b.checked;
  drawChoices(ticked);
}

byId("remember").addEventListener("click", () => {
  if (!memoryInput) return;
  const boxes = [...byId("memoryChoices").querySelectorAll("input[type=checkbox]")];
  const acceptedLines = boxes.filter((b) => b.checked && b.dataset.source === "accepted").map((b) => Number(b.dataset.index));
  const agreedKeys = new Set(boxes.filter((b) => b.checked && b.dataset.source === "agreed").map((b) => b.dataset.key));
  const entries = pricesToRemember({ ...memoryInput, invoiceNumber: party().invoiceNumber, savedOn: today(), acceptedLines })
    .filter((e) => e.source === "accepted" || agreedKeys.has(entryKey(e)));
  const status = byId("memoryStatus");
  if (entries.length === 0) { setDyn(status, () => t("Nichts angekreuzt. Es wurde nichts gespeichert.", "Nothing ticked. Nothing was saved.")); return; }
  if (!addToMemory(entries)) { setDyn(status, noSaving); return; }
  const n = entries.length;
  setDyn(status, () => n === 1 ? t("1 Preis für das nächste Mal gespeichert.", "Saved 1 price for next time.") : t(`${n} Preise für das nächste Mal gespeichert.`, `Saved ${n} prices for next time.`));
});
const noSaving = () => t("Dieser Browser erlaubt kein Speichern. Die Prüfung funktioniert trotzdem.", "This browser does not allow saving. The check still works.");

// The memory itself: what is kept, and download, load and delete.
function showMemory() {
  setDyn(byId("memoryCount"), () => memory.length === 1 ? t("1 Preis", "1 price") : t(`${memory.length} Preise`, `${memory.length} prices`));
  byId("memoryEmpty").hidden = memory.length > 0;
  byId("memoryTable").hidden = memory.length === 0;
  byId("memoryDownload").disabled = memory.length === 0;
  byId("memoryClear").disabled = memory.length === 0;
  const sorted = [...memory].sort((a, b) => a.supplier.localeCompare(b.supplier, "de") || a.item.localeCompare(b.item, "de"));
  byId("memoryTable").tBodies[0].replaceChildren(...sorted.map((e) => {
    const tr = document.createElement("tr");
    const from = e.invoiceNumber ? `${e.invoiceNumber}, ${dateText(e.savedOn)}` : dateText(e.savedOn);
    for (const value of [e.supplier, e.item, perUnit(e), from]) tr.append(Object.assign(document.createElement("td"), { textContent: value }));
    const td = document.createElement("td");
    const remove = Object.assign(document.createElement("button"), { type: "button", className: "rm-btn", textContent: "×" });
    remove.setAttribute("aria-label", t(`${e.item} (${e.supplier}) entfernen`, `Remove ${e.item} (${e.supplier})`));
    remove.addEventListener("click", () => {
      const next = memory.filter((m) => entryKey(m) !== entryKey(e));
      if (storeMemory(next)) { memory = next; showMemory(); refreshLines(); }
    });
    td.append(remove);
    tr.append(td);
    return tr;
  }));
}

byId("memoryDownload").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify({ version: 1, prices: memory }, null, 2)], { type: "application/json" });
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `nachgezaehlt-prices-${today()}.json` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

byId("memoryFile").addEventListener("change", async () => {
  const input = byId("memoryFile");
  const file = input.files[0];
  input.value = "";
  const status = byId("memoryFileStatus");
  if (!file) return;
  if (file.size > MEMORY_FILE_MAX) { setDyn(status, () => t(`${file.name} ist größer als 1 MB.`, `${file.name} is over 1 MB.`)); return; }
  let entries = [];
  try {
    entries = validEntries(JSON.parse(await file.text()).prices);
  } catch {
    entries = [];
  }
  if (entries.length === 0) { setDyn(status, () => t("Diese Datei enthält keine Preise, die Nachgezählt lesen kann.", "This file has no prices Nachgezählt can read.")); return; }
  if (!addToMemory(entries)) { setDyn(status, noSaving); return; }
  const n = entries.length;
  setDyn(status, () => n === 1 ? t("1 Preis geladen.", "Loaded 1 price.") : t(`${n} Preise geladen.`, `Loaded ${n} prices.`));
  refreshLines();
});

// Deleting everything takes two clicks, without a browser dialog.
let clearArmed = null;
const clearLabel = () => t("Alle löschen", "Delete all");
const clearAgain = () => t("Zum Löschen erneut klicken", "Click again to delete all");
byId("memoryClear").addEventListener("click", () => {
  const button = byId("memoryClear");
  if (!clearArmed) {
    button.textContent = clearAgain();
    clearArmed = setTimeout(() => { clearArmed = null; button.textContent = clearLabel(); }, 4000);
    return;
  }
  clearTimeout(clearArmed);
  clearArmed = null;
  button.textContent = clearLabel();
  if (storeMemory([])) { memory = []; showMemory(); refreshLines(); setDyn(byId("memoryFileStatus"), () => t("Alle gemerkten Preise wurden gelöscht.", "All remembered prices were deleted.")); }
});

// After the memory changed (loaded, removed, deleted), every remembered price in the lines is looked up again.
function refreshLines() {
  applyMemory([...byId("lines").tBodies[0].rows], { newLine: false });
}

// A new supplier, item or unit can make a remembered price wrong: take it out, then look again.
byId("supplierName").addEventListener("change", () => applyMemory([...byId("lines").tBodies[0].rows]));
byId("lines").addEventListener("change", (event) => {
  if (["item", "orderUnit", "invoiceUnit"].includes(event.target.dataset.key)) applyMemory([event.target.closest("tr")]);
});

// A language switch: the page text changes by itself (i18n.js); this redraws what this script wrote.
document.addEventListener("nz:lang", () => {
  for (const input of byId("lines").querySelectorAll("[data-key]")) {
    if (input.dataset.from) input.setAttribute("title", t("Aus Ihrem Preisgedächtnis", "From your price memory"));
  }
  nameRows();
  for (const s of byId("lines").querySelectorAll("select[data-key]")) s.options[0].textContent = VAT[0][1]();
  labelCells();
  for (const [el, fn] of dyn) el.textContent = fn();
  showMemory();
  redrawChoices();
  if (last) showResult();
  delivery?.translate();
  const copy = byId("copy");
  if (copy.dataset.copied) copy.textContent = t("Kopiert", "Copied");
  byId("memoryClear").textContent = clearArmed ? clearAgain() : clearLabel();
});

showMemory();
loadDemo(DEMOS[0]);
byId("main").dataset.ready = "true";

// Linked from the start page as app.html#sample: run the dairy example end to end and show the findings.
if (location.hash === "#sample") byId("check").click();
// Linked as app.html#rules (start page, footer): open the rule table and show it.
function showRules() {
  if (location.hash !== "#rules") return;
  byId("rules").open = true;
  byId("rules").scrollIntoView({ block: "start" });
}
showRules();
addEventListener("hashchange", showRules);
// A click on a #rules link while the address already ends in #rules fires no hashchange.
for (const link of document.querySelectorAll('a[href="#rules"]')) link.addEventListener("click", () => setTimeout(showRules));
