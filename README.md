# Nachgezählt

Nachgezählt checks a supplier invoice against the delivery note and the order, line by line, and shows to the cent what was billed too much.

Live site: [nachgezaehlt.vercel.app](https://nachgezaehlt.vercel.app) (German, with English at [`?lang=en`](https://nachgezaehlt.vercel.app/?lang=en))

![The landing page after the check: invoice, delivery note and order side by side, 38,00 € billed too much](docs/hero-desktop-checked.png)

## The problem

A bakery orders 20 kg of butter at 6,10 € per kg. The driver brings 20 kg and the delivery note is signed at the door. A week later the invoice arrives for 25 kg at 6,40 €. Nobody has time to lay three papers side by side, so the invoice gets paid.

Nachgezählt does the comparison:

| | |
|---|---|
| Billed | 25 kg × 6,40 € = 160,00 € |
| Owed for what arrived, at the agreed price | 20 kg × 6,10 € = 122,00 € |
| **Billed too much** | **38,00 €** |

The 38,00 € splits into two reasons a supplier can check: 5 kg that never arrived (32,00 €) and 0,30 € per kg above the agreed price on the 20 kg that did (6,00 €). The owner decides whether to ask the supplier about it. The site drafts the letter.

## How it calculates

Every amount comes from one small set of rules in [`site/match.js`](site/match.js):

- billed = invoice quantity × invoice price
- owed = delivered quantity (never more than billed) × agreed price
- too much = billed − owed, split into a quantity part and a price part

When a line cannot be compared honestly, for example with no delivery note, or kilograms on one paper and crates on another, it is marked "Von Hand prüfen" (check by hand) and gets no amount. The program never guesses a figure. All amounts are net, to the cent.

## What is on the site

- Landing page: the three papers from the example above, with a "Gegenprobe" that runs the check in front of you, and a calculator for your own estimate of what overbilling costs per month.
- Demo ([`demo.html`](https://nachgezaehlt.vercel.app/demo.html)): four invented invoices (butter, a restaurant invoice with nine lines, one that is correct, and one with no delivery note).
- Check your own lines ([`app.html`](https://nachgezaehlt.vercel.app/app.html)): type in your own lines and get the result, a draft letter and an optional price memory.

<p>
  <img src="docs/demo-desktop.png" width="66%" alt="The demo page with the butter example and 38,00 € billed too much">
  <img src="docs/hero-phone.png" width="30%" alt="The landing page on a phone">
</p>

## Privacy

The public site reads no documents and uses no AI service. Everything is calculated in the browser and nothing you type is sent anywhere. There are no cookies and no third-party requests; the Content Security Policy in [`vercel.json`](vercel.json) only allows the site's own files. Page views are counted with Vercel Web Analytics, which records the page address, the referring page, the country and the device type, but nothing you type. The price memory and the language choice are kept in your browser's local storage, and only when you use them.

## Built with

Plain HTML, CSS and JavaScript. There is no framework, no build step and no runtime dependency; the whole site is about 560 KB, fonts included. Type is set in Archivo and Schibsted Grotesk, both under the SIL Open Font License, with their licence files in [`site/fonts`](site/fonts).

## Checks

```
node checks/all.mjs   the rules against 40 worked cases, a guard against silently changed answers, a scan for placeholder text
node qa/run.mjs       the website in a real browser (needs Playwright, see qa/browser.cjs)
```

`checks/all.mjs` needs only Node 24 and runs on every push. `qa/run.mjs` opens every page in German and English on a phone and a desktop width. It recalculates each amount shown on a page with the same rules and fails if one differs. It also checks accessibility, the layout, page weight, and that the disclosures and the Impressum are in place.

## Layout

```
site/            the website; site/match.js holds the rules that decide every amount
cases/           worked cases, each with its expected answer and who confirmed it
checks/          runs the cases and the scans
qa/              the browser checks
vercel.json      security and cache headers
```

## Status

An independent, non-commercial experiment. Every example uses invented figures; no real invoice or supplier appears anywhere. Not financial or legal advice.

## Credits and licence

Nachgezählt began at #INNOHACK 2026 at ZOLLHOF Nuremberg, where Team Parkour (Rohit Pujari, Kushal Chandani, Prem Sangle and Jibin) won first prize. This version of the website was designed and built by [Rohit Pujari](https://github.com/rdpujari).

The code is under the MIT licence, see [`LICENSE`](LICENSE). The project started from Daniel Burns's starter kit, whose copyright notice the licence keeps.
