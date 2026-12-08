// Number formats for the two languages: German 1.234,56 € and English (en-GB) €1,234.56.
// The amounts themselves always come from the rules (match.js) or the fixture inputs; this file only writes them.
// Pure functions, no page access: the result screen also renders in node (qa/build-static.mjs).
const NB = " ";
const locale = (lang) => (lang === "en" ? "en-GB" : "de-DE");
const sign = (x) => (x < 0 ? "−" : "");

// An amount in euros, to the cent. A no-break space keeps "160,00 €" on one line.
export function eur(x, lang = "de") {
  const n = Math.abs(x).toLocaleString(locale(lang), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return lang === "en" ? `${sign(x)}€${n}` : `${sign(x)}${n}${NB}€`;
}

// A unit price: at least 2 decimals, up to 4 (wholesalers bill 0,285 € a piece).
export function unitPrice(x, lang = "de") {
  const n = Math.abs(x).toLocaleString(locale(lang), { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  return lang === "en" ? `${sign(x)}€${n}` : `${sign(x)}${n}${NB}€`;
}

// A quantity, up to 3 decimals.
export function qty(x, lang = "de") {
  return `${sign(x)}${Math.abs(x).toLocaleString(locale(lang), { maximumFractionDigits: 3 })}`;
}

// Text written in German number format (as in the page source and the dictionaries), shown in English:
// 1.234,56 € → €1,234.56, 0,75 l → 0.75 l, 7 % → 7%. Only ever applied to the German original, never twice.
export function deToEn(text) {
  return text
    .replace(/([−-]?)(\d{1,3}(?:\.\d{3})+|\d+),(\d{1,4})[\s ]?€/g, (_, s, i, d) => `${s}€${i.replace(/\./g, ",")}.${d}`)
    .replace(/(\d{1,3}(?:\.\d{3})+|\d+),(\d+)/g, (_, i, d) => `${i.replace(/\./g, ",")}.${d}`)
    .replace(/(\d)[\s ]%/g, "$1%");
}
