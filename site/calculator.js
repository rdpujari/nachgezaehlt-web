// The savings calculator on the landing page, as pure functions: no page, no network.
// It works only with the owner's own estimates. Nothing here is a statistic or a promise.
//
// Range of amounts in deviating invoices per month:
//   lower bound: deviations only in invoices nobody checks today
//                invoices × (1 − checked share) × error share × average amount
//   upper bound: all deviations, in case checked invoices also miss some
//                invoices × error share × average amount
// Time: invoices × minutes per check for checking every invoice by hand, and today's share of it.
// Rounding happens once: the monthly bounds are rounded to whole euros, and the year is 12 × those rounded
// figures, so the numbers on the page always reconcile (17 € a month gives 204 € a year).

export const DEFAULTS = Object.freeze({ invoices: 30, checkedPct: 25, minutes: 6, errorPct: 5, avgAmount: 15 });

export const LIMITS = Object.freeze({
  invoices: [0, 10000],
  checkedPct: [0, 100],
  minutes: [0, 600],
  errorPct: [0, 100],
  avgAmount: [0, 100000],
});

// Reads one value. Empty, not a number, or outside its limits: null (the field is invalid).
export function readValue(name, raw) {
  if (!(name in LIMITS)) throw new Error(`unknown field: ${name}`);
  if (raw === null || raw === undefined) return null;
  const text = String(raw).trim().replace(",", ".");
  if (text === "") return null;
  const value = Number(text);
  const [min, max] = LIMITS[name];
  if (!Number.isFinite(value) || value < min || value > max) return null;
  return value;
}

export function estimate(input) {
  const values = {};
  const invalid = [];
  for (const name of Object.keys(LIMITS)) {
    values[name] = readValue(name, input[name]);
    if (values[name] === null) invalid.push(name);
  }
  if (invalid.length) return { valid: false, invalid };
  const { invoices, checkedPct, minutes, errorPct, avgAmount } = values;
  const deviations = invoices * (errorPct / 100);
  const exactHigh = deviations * avgAmount;
  const exactLow = exactHigh * (1 - checkedPct / 100);
  const monthHigh = Math.round(exactHigh);
  const monthLow = Math.round(exactLow);
  return {
    valid: true,
    invalid: [],
    deviationsPerMonth: deviations,
    monthLowExact: exactLow,
    monthHighExact: exactHigh,
    monthLow,
    monthHigh,
    yearLow: monthLow * 12,
    yearHigh: monthHigh * 12,
    hoursAll: (invoices * minutes) / 60,
    hoursToday: (invoices * (checkedPct / 100) * minutes) / 60,
  };
}

// Whole euros: German 1.234 € (with a no-break space), English €1,234.
export function euros(value, lang = "de") {
  const n = Math.round(value).toLocaleString(lang === "en" ? "en-GB" : "de-DE");
  return lang === "en" ? `€${n}` : `${n}\u00a0€`;
}

export function hours(value, lang = "de") {
  const n = value.toLocaleString(lang === "en" ? "en-GB" : "de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return `${n}\u00a0${lang === "en" ? "h" : "Std."}`;
}
