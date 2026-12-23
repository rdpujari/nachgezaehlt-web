// Language switch for the German-first pages (index, demo, impressum).
// The HTML is German, so every page reads fully without JavaScript. English comes from i18n-en.js:
// an element with data-i18n="key" gets the English HTML for that key; data-i18n-attr="attr:key;…" does
// the same for attributes. The original German is kept, so switching back restores it exactly.
// The choice lives in the address (?lang=en) and on this device (local storage), never anywhere else.
// Switching keeps the page and its state: scripts listen for the "nz:lang" event and redraw their own text.
// Numbers: the page and the dictionary are written in German format (160,00 €). In English every text on the
// page is shown in English format (€160.00), always worked out from the German original, so it is never
// converted twice. Parts a script draws in the right format itself carry data-own-format; text in German
// on purpose (the letter to a German supplier) carries lang="de" and keeps its format.
import { deToEn } from "./numfmt.js";

const KEY = "nachgezaehlt.lang";
const root = document.documentElement;
const SOURCE = (root.lang || "de").slice(0, 2);
let lang = SOURCE;
let dict = null;
const originals = new Map();
const originalAttrs = new Map();
const originalText = new WeakMap();

function wanted() {
  const fromAddress = new URL(location.href).searchParams.get("lang");
  if (fromAddress === "en" || fromAddress === "de") { // a language in the address is kept for the next pages
    try { localStorage.setItem(KEY, fromAddress); } catch { /* storage blocked */ }
    return fromAddress;
  }
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "en" || saved === "de") return saved;
  } catch { /* storage blocked */ }
  return SOURCE;
}

export const getLang = () => lang;
// For text the scripts build: German and English side by side at the call site.
export const t = (de, en) => (lang === "en" ? en : de);

async function load() {
  if (!dict) dict = (await import("./i18n-en.js")).EN;
  return dict;
}

function translate(scope, en) {
  for (const el of scope.querySelectorAll("[data-i18n]")) {
    if (!originals.has(el)) originals.set(el, el.innerHTML);
    const value = en ? en[el.dataset.i18n] : originals.get(el);
    if (value !== undefined) el.innerHTML = value;
  }
  for (const el of scope.querySelectorAll("[data-i18n-attr]")) {
    for (const pair of el.dataset.i18nAttr.split(";")) {
      const [attr, key] = pair.split(":");
      const store = `${attr}@`;
      if (!originalAttrs.has(el)) originalAttrs.set(el, {});
      const saved = originalAttrs.get(el);
      if (!(store in saved)) saved[store] = el.getAttribute(attr);
      const value = en ? en[key] : saved[store];
      if (value !== undefined && value !== null) el.setAttribute(attr, value.replace(/<[^>]+>/g, "").replace(/&shy;/g, "").replace(/&nbsp;/g, " "));
    }
  }
}

function localiseNumbers(scope, en) {
  const walk = document.createTreeWalker(scope.body || scope, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const el = n.parentElement;
    if (!el || el.closest("script, style, textarea, [data-own-format]")) continue;
    const marked = el.closest("[lang]");
    if (marked && marked !== root && marked.getAttribute("lang") === "de") continue;
    if (en) {
      if (!originalText.has(n)) originalText.set(n, n.data);
      const next = deToEn(originalText.get(n));
      if (next !== n.data) n.data = next;
    } else if (originalText.has(n) && n.data !== originalText.get(n)) n.data = originalText.get(n);
  }
}

export function updateSwitches() {
  // Keep the selected language across page loads even with storage disabled.
  for (const a of document.querySelectorAll("a[href]:not([data-lang-switch])")) {
    if (a.getAttribute("href").startsWith("#")) continue;
    const url = new URL(a.href);
    if (url.origin !== location.origin || !/^\/(?:index|demo|app|impressum)\.html$|^\/$/.test(url.pathname)) continue;
    if (lang === "en") url.searchParams.set("lang", lang);
    else url.searchParams.delete("lang");
    a.href = url.href;
  }
  const other = lang === "en" ? "de" : "en";
  for (const a of document.querySelectorAll("[data-lang-switch]")) {
    const short = a.textContent.trim().length <= 2;
    const url = new URL(location.href);
    url.searchParams.set("lang", other);
    a.href = url.search + url.hash;
    a.hreflang = other;
    a.lang = other;
    a.textContent = short ? other.toUpperCase() : other === "en" ? "English" : "Deutsch";
    const full = other === "en" ? "English" : "Deutsch";
    a.setAttribute("aria-label", short ? `${other.toUpperCase()}, ${full}` : full);
  }
}

export async function setLang(next, { save = true } = {}) {
  if (next !== "en" && next !== "de") return;
  let en = null;
  if (next !== SOURCE) {
    try { en = await load(); }
    catch {
      // The dictionary is optional. Leave the working German page and
      // any entered invoice in place. Keep the saved preference for next time.
      root.classList.remove("i18n-wait");
      updateSwitches();
      return;
    }
  }
  const replay = save && next !== lang;
  root.classList.add("lang-reset");
  lang = next;
  translate(document, en);
  localiseNumbers(document, !!en);
  root.lang = lang;
  if (save) {
    try { localStorage.setItem(KEY, lang); } catch { /* storage blocked: the address still carries it */ }
    const url = new URL(location.href);
    url.searchParams.set("lang", lang);
    history.replaceState(history.state, "", url.search + url.hash);
  }
  updateSwitches();
  root.classList.remove("i18n-wait");
  document.dispatchEvent(new CustomEvent("nz:lang", { detail: { lang, replay } }));
  // Commit the translated layout without motion, then start the same CSS
  // entrances as on first paint. Keep inputs, focus and scroll position.
  void root.offsetWidth;
  root.classList.remove("lang-reset");
}

// Text a script adds later (a rendered result) is translated by the script itself;
// this re-applies the table to a part of the page that a script has just filled.
export function translateWithin(scope) {
  if (lang !== SOURCE && dict) translate(scope, dict);
}

document.addEventListener("click", (event) => {
  const a = event.target.closest("[data-lang-switch]");
  if (!a || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  setLang(lang === "en" ? "de" : "en");
});

const first = wanted();
export const ready = first !== SOURCE ? setLang(first, { save: false }) : Promise.resolve();
if (first === SOURCE) { updateSwitches(); root.classList.remove("i18n-wait"); }
// A stalled translation must not block checking invoices. Late translations
// use the same nz:lang redraw as a manual switch.
else {
  let timer;
  await Promise.race([ready, new Promise(resolve => { timer = setTimeout(resolve, 700); })]);
  clearTimeout(timer);
}
