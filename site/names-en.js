// English display names for the invented example items and their units, for the landing page and the demo in
// English. Display only: the rules, the fixtures and the letter keep the German names, as on the German documents.
// Numbers inside a name stay in German format here; the page shows them in English format (deToEn, i18n.js).
export const ITEMS_EN = {
  Butter: "Butter",
  "Sahne 30 %": "Cream 30 %",
  "Rinderhüfte": "Beef rump",
  "Eier, Freiland": "Eggs, free-range",
  "Kartoffeln, festkochend": "Potatoes, waxy",
  Zitronen: "Lemons",
  "Mineralwasser 12 × 0,75 l": "Mineral water 12 × 0,75 l",
  "Parmesan, 24 Monate": "Parmesan, 24 months",
  "Pfand Kiste (Rückgabe)": "Crate deposit (return)",
};
// [one, more than one]
export const UNITS_EN = { Stk: ["pc", "pcs"], "Stück": ["pc", "pcs"], Kiste: ["crate", "crates"], kg: ["kg", "kg"], l: ["l", "l"] };
export const unitEn = (u, n) => (UNITS_EN[u] ? UNITS_EN[u][Math.abs(n) === 1 ? 0 : 1] : u);
