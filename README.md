<div align="center">

<h1>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/wordmark-dark.svg">
  <img src="docs/wordmark.svg" alt="Nachgezählt" width="270">
</picture>
</h1>

English · [Deutsch](README.de.md)

**Check what a supplier billed against what you ordered and received.**

[Live site](https://nachgezaehlt.vercel.app/?lang=en) · [Try four invoices](https://nachgezaehlt.vercel.app/demo.html?lang=en) · [Check your own lines](https://nachgezaehlt.vercel.app/app.html?lang=en)

[![Checks](https://github.com/rdpujari/nachgezaehlt-web/actions/workflows/checks.yml/badge.svg)](https://github.com/rdpujari/nachgezaehlt-web/actions/workflows/checks.yml)
[![MIT licence](https://img.shields.io/badge/licence-MIT-17150F)](LICENSE)

</div>

[![Nachgezählt homepage with the cow and three stacked documents showing a €38 difference on a butter delivery.](docs/hero-en.webp)](https://nachgezaehlt.vercel.app/?lang=en)

## Where did the extra €38 come from?

A bakery orders **20 kg of butter at €6.10 per kg**. The delivery note confirms that all 20 kg arrived. A few days later the supplier bills **25 kg at €6.40 per kg**. The invoice adds up, but it asks for €160 instead of €122.

| What changed | Calculation | Net difference |
|---|---|---:|
| Quantity billed but never delivered | 5 kg × €6.40 | €32.00 |
| Higher price on the butter delivered | 20 kg × €0.30 | €6.00 |
| **Total overcharge** | **€160.00 − €122.00** | **€38.00** |

The missing 5 kg already count at the full invoice price. Applying the price difference only to the 20 kg delivered avoids counting it twice.

[![The butter demo separates the €32 quantity difference from the €6 price difference and offers a draft letter to the supplier.](docs/demo-en.webp)](https://nachgezaehlt.vercel.app/demo.html?lang=en&fall=butter-simple)

### Try another invoice

| Example | What to look for |
|---|---|
| [Restaurant delivery](https://nachgezaehlt.vercel.app/demo.html?lang=en&fall=hospitality-9-lines) | Nine lines with €110.20 in overcharges, including €56 for Parmesan that never arrived. |
| [Correct invoice](https://nachgezaehlt.vercel.app/demo.html?lang=en&fall=correct-invoice) | The quantities and prices match. The difference is €0.00. |
| [Missing delivery note](https://nachgezaehlt.vercel.app/demo.html?lang=en&fall=unresolved-no-delivery-note) | The result says **Check by hand**. A missing quantity is different from a delivery of zero. |

Use the [calculator](https://nachgezaehlt.vercel.app/?lang=en#rechner) to estimate the monthly cost of discrepancies and the time it takes to check invoices by hand. It uses your own assumptions.

## Check your own invoice

[Open the editor](https://nachgezaehlt.vercel.app/app.html?lang=en). It starts with a three-line dairy example. On a phone, each item has its own card with the order, delivery note and invoice stacked in that order.

[![Invoice editor showing butter, milk and quark with order fields in green, delivery fields in yellow and invoice fields in white.](docs/editor-en.webp)](https://nachgezaehlt.vercel.app/app.html?lang=en)

1. Choose **Clear everything** to start a new check, or edit the example.
2. Enter one row per item. Include the units and the VAT rate. Leave a field blank if the document gives no figure. Enter `0` for the delivered quantity if you know the item never arrived.
3. Enter the net, VAT and gross totals printed on the invoice. Choose **Run check** to see the calculation for each discrepancy.
4. If there is a discrepancy, review the German letter to the supplier. Edit it, download a PDF, copy it or open your email app. The WhatsApp option copies the draft for you to paste. You decide whether to send it.

**For repeat orders**, select the prices you want to keep after a check. When a later order lacks a price, the editor can fill it in for the same supplier, item and unit. A dashed border identifies each saved price. You can change it or export and import the price list as JSON.

## What the check can establish

The [calculation rules](site/match.js) compare quantities and prices, then reconcile the line totals, VAT by rate and gross amount. VAT rounding can differ by one cent per invoice line. The check uses the VAT rate you enter.

Missing totals, incompatible units or a line that needs manual review can prevent confirmation. In that case the draft asks for clarification instead of requesting a credit. The [ten rules in the editor](https://nachgezaehlt.vercel.app/app.html?lang=en#rules) show how each case is handled.

Enter invoice lines manually. The editor cannot read invoice photos or PDFs. Review combined deliveries, discounts, early-payment terms, credits for other deliveries and prices quoted per 100 units separately.

## Privacy

Invoice calculations run in your browser. The checker sends no invoice entries to a server. It stores your language preference and any prices you choose to save in local storage. The hosted site uses Vercel Web Analytics for page views. See the [privacy notice](https://nachgezaehlt.vercel.app/impressum.html?lang=en).

## Run locally

Use Node.js 24 and Git. The site uses plain HTML, CSS and JavaScript. No build or package installation is needed to serve it.

```sh
git clone https://github.com/rdpujari/nachgezaehlt-web.git
cd nachgezaehlt-web
node qa/serve.mjs
```

Open [the local site](http://127.0.0.1:4173/?lang=en). The server applies the headers from [vercel.json](vercel.json) and disables analytics locally.

### Checks

From the repository root, run the following in a second terminal.

```sh
npm run check
node --test qa/*.test.mjs
node qa/engine-check.mjs
```

These commands check [40 invoice cases](cases/cases.json), scan for unfinished copy, test the calculator and result view, and compare the engine with [four saved examples](qa/fixtures).

To run the same browser checks as [GitHub Actions](.github/workflows/checks.yml), stop the local server first so the tests can use port 4173.

```sh
npm install --no-save --package-lock=false playwright@1.62.1
npx playwright install chromium
node qa/release-reliability.cjs
```

For the broader suite, including accessibility checks and screenshots, use `npm run qa`. See [qa/browser.cjs](qa/browser.cjs) for browser and port settings.

## Feedback and credits

[Report an incorrect result](https://github.com/rdpujari/nachgezaehlt-web/issues/new/choose) with made-up figures. Keep real invoices, supplier names and personal details out of public issues. Please follow the [contribution guidelines](CONTRIBUTING.md) and [report security issues privately](SECURITY.md).

Team Parkour (Rohit Pujari, Kushal Chandani, Prem Sangle and Jibin) won first prize at #INNOHACK 2026 at ZOLLHOF in Nuremberg. [Rohit Pujari](https://github.com/rdpujari) designed and built this version of Nachgezählt. The project began with Daniel Burns’s starter kit.

[MIT licence](LICENSE) · [Archivo and Schibsted Grotesk font licences](site/fonts)
