// Demo inbox. Invented supplier and numbers, so no real business data is in a public repo.
// Each demo has the three raw documents and the lines as they come out of reading them.

export const DEMOS = [
  {
    id: "overcharged",
    title: "Dairy delivery: overcharged",
    supplier: "Molkerei Musterhof",
    invoiceNumber: "RE-2026-1187",
    orderText:
      "Nachricht, Mo 23.11., 18:42\nHallo, bitte für Donnerstag: 20 kg Butter zu 6,10 €/kg wie besprochen, 30 l Vollmilch zu 1,15 €/l und 10 kg Quark zu 2,40 €/kg. Danke, Anna",
    deliveryText: "Lieferschein LS-5521, Do 26.11.\nButter 20 kg\nVollmilch 30 l\nSpeisequark 10 kg\nEmpfang quittiert: A.",
    invoiceText:
      "Rechnung RE-2026-1187, 27.11.2026\nButter 25 kg × 6,40 € = 160,00 €\nVollmilch 30 l × 1,15 € = 34,50 €\nSpeisequark 10 kg × 2,40 € = 24,00 €\nNetto 218,50 €\nUSt 7 % 15,30 €\nBrutto 233,80 €",
    lines: [
      { item: "Butter", orderUnit: "kg", deliveryUnit: "kg", invoiceUnit: "kg", orderedQty: 20, agreedPrice: 6.1, deliveredQty: 20, billedQty: 25, billedPrice: 6.4, vatRate: 0.07 },
      { item: "Vollmilch", orderUnit: "l", deliveryUnit: "l", invoiceUnit: "l", orderedQty: 30, agreedPrice: 1.15, deliveredQty: 30, billedQty: 30, billedPrice: 1.15, vatRate: 0.07 },
      { item: "Quark", orderUnit: "kg", deliveryUnit: "kg", invoiceUnit: "kg", orderedQty: 10, agreedPrice: 2.4, deliveredQty: 10, billedQty: 10, billedPrice: 2.4, vatRate: 0.07 },
    ],
    invoice: { net: 218.5, vat: 15.3, gross: 233.8 },
  },
  {
    id: "correct",
    title: "Bakery delivery: all correct",
    supplier: "Bäckerei Kornfeld",
    invoiceNumber: "2026-4410",
    orderText: "Telefon, Di 24.11.: 60 Stk Brötchen zu 0,45 €, 4 Stk Bauernbrot zu 3,20 €, wie immer.",
    deliveryText: "Lieferschein 8812: 60 Stk Brötchen, 4 Stk Bauernbrot",
    invoiceText: "Rechnung 2026-4410\n60 Stk Brötchen × 0,45 € = 27,00 €\n4 Stk Bauernbrot × 3,20 € = 12,80 €\nNetto 39,80 €\nUSt 7 % 2,79 €\nBrutto 42,59 €",
    lines: [
      { item: "Brötchen", orderUnit: "Stück", deliveryUnit: "Stück", invoiceUnit: "Stück", orderedQty: 60, agreedPrice: 0.45, deliveredQty: 60, billedQty: 60, billedPrice: 0.45, vatRate: 0.07 },
      { item: "Bauernbrot", orderUnit: "Stück", deliveryUnit: "Stück", invoiceUnit: "Stück", orderedQty: 4, agreedPrice: 3.2, deliveredQty: 4, billedQty: 4, billedPrice: 3.2, vatRate: 0.07 },
    ],
    invoice: { net: 39.8, vat: 2.79, gross: 42.59 },
  },
  {
    id: "next-week",
    title: "Dairy, a week later: no prices in the order",
    supplier: "Molkerei Musterhof",
    invoiceNumber: "RE-2026-1254",
    note: "This order gives no prices. If you remembered the prices from the first dairy sample, they fill in, in blue. If not, run that sample, click Remember ticked prices, then load this one again.",
    orderText: "Nachricht, Mo 30.11., 17:05\nHallo, bitte für Donnerstag wie immer: 20 kg Butter und 30 l Vollmilch. Danke, Anna",
    deliveryText: "Lieferschein LS-5604, Do 03.12.\nButter 20 kg\nVollmilch 30 l\nEmpfang quittiert: A.",
    invoiceText:
      "Rechnung RE-2026-1254, 04.12.2026\nButter 20 kg × 6,40 € = 128,00 €\nVollmilch 30 l × 1,15 € = 34,50 €\nNetto 162,50 €\nUSt 7 % 11,38 €\nBrutto 173,88 €",
    lines: [
      { item: "Butter", orderUnit: "kg", deliveryUnit: "kg", invoiceUnit: "kg", orderedQty: 20, agreedPrice: null, deliveredQty: 20, billedQty: 20, billedPrice: 6.4, vatRate: 0.07 },
      { item: "Vollmilch", orderUnit: "l", deliveryUnit: "l", invoiceUnit: "l", orderedQty: 30, agreedPrice: null, deliveredQty: 30, billedQty: 30, billedPrice: 1.15, vatRate: 0.07 },
    ],
    invoice: { net: 162.5, vat: 11.38, gross: 173.88 },
  },
  {
    id: "units",
    title: "Vegetables: kg ordered, crates billed",
    supplier: "Gemüsehof Talblick",
    invoiceNumber: "GT-339",
    orderText: "Nachricht: 15 kg Tomaten zu 2,90 €/kg bitte bis Freitag",
    deliveryText: "Lieferschein: Tomaten 3 Kisten",
    invoiceText: "Rechnung GT-339\nTomaten 3 Kisten × 14,50 € = 43,50 €\nNetto 43,50 €\nUSt 7 % 3,05 €\nBrutto 46,55 €",
    lines: [
      { item: "Tomaten", orderUnit: "kg", deliveryUnit: "Kiste", invoiceUnit: "Kiste", orderedQty: 15, agreedPrice: 2.9, deliveredQty: 3, billedQty: 3, billedPrice: 14.5, vatRate: 0.07 },
    ],
    invoice: { net: 43.5, vat: 3.05, gross: 46.55 },
  },
];
