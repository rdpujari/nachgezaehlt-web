<div align="center">

<h1>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/wordmark-dark.svg">
  <img src="docs/wordmark.svg" alt="Nachgezählt" width="300">
</picture>
</h1>

English · [Deutsch](README.de.md)

Checks a supplier invoice against the delivery note and the order, and shows to the cent what was billed too much.

[Live site](https://nachgezaehlt.vercel.app) · [Demo with four invoices](https://nachgezaehlt.vercel.app/demo.html) · [Check your own lines](https://nachgezaehlt.vercel.app/app.html)

[![Checks](https://github.com/rdpujari/nachgezaehlt-web/actions/workflows/checks.yml/badge.svg)](https://github.com/rdpujari/nachgezaehlt-web/actions/workflows/checks.yml)
[![MIT licence](https://img.shields.io/badge/licence-MIT-17150F)](LICENSE)

<sub>Began as Team Parkour's first-prize entry at #INNOHACK 2026, ZOLLHOF Nuremberg.</sub>

</div>

<br>

<p align="center">
  <img src="docs/hero.webp" width="800" alt="The landing page in German. Invoice, delivery note and order lie side by side on one line. The invoice bills 25 kg of butter at 6,40 €, the delivery note circles 20 kg delivered, the order circles 6,10 € agreed. The check on the invoice reads: billed 160,00 €, owed 122,00 €, billed too much 38,00 €.">
</p>

## The problem

Bakeries, cafés, restaurants and caterers take in goods several times a week. Flour and butter come early in the morning, meat by the kilo, drinks with a deposit. The delivery note is signed at the door, the invoice arrives days later, and the order was a phone call or an email. That makes three papers for one delivery, and nobody has time to lay them side by side. If the invoice bills more than arrived, or a higher price than was agreed, nobody notices unless someone compares the three.

An example: a bakery orders 20 kg of butter at 6,10 € per kg. The 20 kg arrive and the delivery note is signed at the door. Days later the invoice arrives for 25 kg at 6,40 €. If the bakery pays it, it pays 38,00 € net too much.

## The solution

In many German businesses an incoming invoice gets an approval stamp with three fields before it is paid. Nachgezählt fills in the first two, and the third is left to the owner.

1. Goods and prices correct? Each invoice line is laid next to the delivery note (did it all arrive?) and next to the order (was that the agreed price?). On the site you type the lines in yourself or pick an example.
2. Arithmetic correct? Fixed rules work out every amount to the cent and show the working. They also test whether the invoice totals (net, VAT and gross) add up. If a paper is missing or the units do not match, the line is marked "Check by hand" ("Von Hand prüfen" on the German site), and no amount is confirmed for the part that cannot be judged, because the site never guesses a figure.
3. Approved for payment? Every finding comes with its arithmetic, and the owner decides whether to pay, deduct or ask. The site drafts a letter to the supplier in German, and adapting and sending it is up to the owner. If the totals do not add up or a line is left to check by hand, nothing counts as confirmed and the letter only asks.

For the butter invoice, the result is:

| Butter | Net |
|---|---|
| Billed | 25 kg × 6,40 € = 160,00 € |
| Owed for what arrived, at the agreed price | 20 kg × 6,10 € = 122,00 € |
| Billed too much | **38,00 €** |

The 38,00 € splits into two reasons a supplier can check: 5 kg that never arrived (32,00 €) and 0,30 € per kg above the agreed price on the 20 kg that did (6,00 €). The surcharge counts only on the 20 kg delivered, because the 5 missing kilos are already counted in full.

Some cases are not handled reliably yet: credits that refer to a different delivery, collective invoices covering several delivery notes, discounts and Skonto (discounts for paying early), prices per 100 pieces or other price units, and reading documents from photos or files. In those cases you check by hand.

> [!NOTE]
> Nachgezählt is an independent, non-commercial experiment and not financial or legal advice. Every example uses invented figures, and no real invoice or supplier appears anywhere.

## Try it

- [Landing page](https://nachgezaehlt.vercel.app): the butter example on three papers. The "Gegenprobe machen" button ("Run the check" in English) runs the check in front of you in about five seconds, and a calculator further down works out what overbilling could cost you per month, from your own estimates.
- [Demo](https://nachgezaehlt.vercel.app/demo.html): four invented invoices (the butter case, a restaurant invoice with nine lines, one that is correct, and one with no delivery note).
- [Check your own lines](https://nachgezaehlt.vercel.app/app.html): type in your own lines and get the result, a draft letter to the supplier and, if you want one, a price memory kept in your browser.

The site is in German. The EN button at the top right switches every page to English.

## Privacy

Everything is calculated in your browser. What you type is not sent to the operator or to any server, and no AI service is involved. If you pass the draft letter on by email or WhatsApp, the site hands it to your mail app or copies it for you to paste. The site sets no cookies. Page views are counted with Vercel Web Analytics, which records the page address, the referring page, the country or region, and the device type, operating system and browser, but nothing you type. The price memory and the language choice are kept in your browser's local storage, and only when you use them.

The security rules in [`vercel.json`](vercel.json) (its Content Security Policy) let the pages load scripts, styles, fonts and images only from the site itself. The full notice is on the [Impressum and privacy page](https://nachgezaehlt.vercel.app/impressum.html).

## How it calculates

Every amount comes from one small set of rules in [`site/match.js`](site/match.js):

- billed = invoice quantity × invoice price
- owed = delivered quantity (never more than billed) × agreed price
- too much = billed − owed (never below zero), split into a quantity part and a price part

All amounts are net, to the cent.

## Run it locally

There is nothing to install and no build step. Node 24 is enough.

```sh
git clone https://github.com/rdpujari/nachgezaehlt-web.git
cd nachgezaehlt-web
node qa/serve.mjs
```

The site is then at http://127.0.0.1:4173, served with the same security headers as the live site.

## Checks

```sh
node checks/all.mjs
```

This runs the rules against the 40 worked cases in [`cases/cases.json`](cases/cases.json), each with its expected answer and a note on who confirmed it. It fails if a confirmed answer changes without a new confirmation, and it scans the site and the Markdown pages in the repository root for placeholder text. It needs Node, and git for the comparison of confirmed answers. GitHub Actions runs it on every pull request and every push to `main`. A passing run ends with `RESULT: all checks passed`.

<details>
<summary>Browser checks</summary>

<br>

`node qa/run.mjs` runs the checks above and the unit tests, then opens the landing page, the demo, the check page and the Impressum in German and English at phone and desktop widths. It recalculates each amount shown on a page with the same rules and fails if one differs. It also checks accessibility, the layout, page weight, and that the disclosures and the Impressum are in place.

It needs Playwright (`npm i -D playwright`) and Edge or Chrome. [`qa/browser.cjs`](qa/browser.cjs) lists the settings for using a copy of Playwright or a browser from somewhere else.

</details>

## Layout

```
site/            the website; site/match.js holds the rules that decide every amount
cases/           worked cases, each with its expected answer and who confirmed it
checks/          runs the cases and the scans
qa/              the browser checks and the local server
docs/            images for this README
vercel.json      security and cache headers
```

The site is plain HTML, CSS and JavaScript, with no framework and no runtime dependency. The whole `site/` folder is about 480 KB, fonts included. Type is set in Archivo and Schibsted Grotesk, both under the SIL Open Font License, with their licence files in [`site/fonts`](site/fonts).

## Feedback

If the site shows a wrong amount or a sentence that is hard to follow, please [open an issue](https://github.com/rdpujari/nachgezaehlt-web/issues/new/choose). Use invented figures, never a real invoice or personal data. Code contributions are not accepted yet; [`CONTRIBUTING.md`](CONTRIBUTING.md) says what helps instead. Security problems go through [`SECURITY.md`](SECURITY.md).

## Credits and licence

Nachgezählt began at #INNOHACK 2026 at ZOLLHOF Nuremberg, where Team Parkour (Rohit Pujari, Kushal Chandani, Prem Sangle and Jibin) won first prize. This website is a later version, designed and built by [Rohit Pujari](https://github.com/rdpujari).

The code is under the MIT licence, see [`LICENSE`](LICENSE). The project started from Daniel Burns's starter kit, whose copyright notice the licence keeps.
