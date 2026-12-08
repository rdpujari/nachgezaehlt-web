<div align="center">

<h1>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/wordmark-dark.svg">
  <img src="docs/wordmark.svg" alt="Nachgezählt" width="300">
</picture>
</h1>

[English](README.md) · Deutsch

Prüft eine Lieferantenrechnung gegen Lieferschein und Bestellung und zeigt auf den Cent, was zu viel berechnet wurde.

[Zur Website](https://nachgezaehlt.vercel.app) · [Demo mit vier Rechnungen](https://nachgezaehlt.vercel.app/demo.html) · [Eigene Zeilen prüfen](https://nachgezaehlt.vercel.app/app.html)

[![Prüfungen](https://github.com/rdpujari/nachgezaehlt-web/actions/workflows/checks.yml/badge.svg)](https://github.com/rdpujari/nachgezaehlt-web/actions/workflows/checks.yml)
[![MIT-Lizenz](https://img.shields.io/badge/Lizenz-MIT-17150F)](LICENSE)

<sub>Entstanden als Siegerprojekt von Team Parkour beim #INNOHACK 2026 im ZOLLHOF Nürnberg.</sub>

</div>

<br>

<p align="center">
  <img src="docs/hero.webp" width="800" alt="Die Startseite: Rechnung, Lieferschein und Bestellung liegen nebeneinander auf einer Linie. Die Rechnung berechnet 25 kg Butter zu 6,40 €, auf dem Lieferschein sind 20 kg geliefert eingekreist, auf der Bestellung 6,10 € vereinbart. Die Gegenprobe auf der Rechnung: berechnet 160,00 €, geschuldet 122,00 €, zu viel berechnet 38,00 €.">
</p>

## Was es macht

Eine Bäckerei bestellt 20 kg Butter zu 6,10 € je kg. Der Fahrer bringt 20 kg, der Lieferschein wird an der Tür unterschrieben. Eine Woche später kommt die Rechnung über 25 kg zu 6,40 €. Niemand hat Zeit, drei Belege nebeneinanderzulegen, also wird die Rechnung bezahlt.

Nachgezählt legt sie nebeneinander:

| | |
|---|---|
| Berechnet | 25 kg × 6,40 € = 160,00 € |
| Geschuldet für das, was ankam, zum vereinbarten Preis | 20 kg × 6,10 € = 122,00 € |
| Zu viel berechnet | **38,00 €** |

Die 38,00 € haben zwei Gründe, die ein Lieferant nachprüfen kann: 5 kg, die nie ankamen (32,00 €), und 0,30 € je kg über dem vereinbarten Preis auf die 20 kg, die ankamen (6,00 €). Ob beim Lieferanten nachgefragt wird, entscheidet der Betrieb. Den Brief dazu entwirft die Seite.

Lässt sich eine Zeile nicht ehrlich vergleichen, etwa weil der Lieferschein fehlt oder ein Beleg in Kilogramm und ein anderer in Kisten zählt, steht dort „Von Hand prüfen“, und für den Teil, der sich nicht beurteilen lässt, gibt es keinen Betrag, denn die Seite rät nie eine Zahl.

> [!NOTE]
> Nachgezählt ist ein unabhängiges, nicht kommerzielles Experiment und keine Finanz- oder Rechtsberatung. Alle Beispiele haben erfundene Zahlen. Keine echte Rechnung und kein echter Lieferant kommen vor. Die Seite liest keine Dokumente: Sie tippen die Zeilen selbst ein.

## Ausprobieren

- [Startseite](https://nachgezaehlt.vercel.app): das Butter-Beispiel auf drei Belegen. „Gegenprobe machen“ rechnet es in etwa fünf Sekunden vor. Weiter unten schätzt ein Rechner mit Ihren eigenen Annahmen, was zu viel Berechnetes im Monat kosten könnte.
- [Demo](https://nachgezaehlt.vercel.app/demo.html): vier erfundene Rechnungen (der Butter-Fall, eine Restaurant-Rechnung mit neun Zeilen, eine Rechnung, die stimmt, und eine ohne Lieferschein).
- [Eigene Zeilen prüfen](https://nachgezaehlt.vercel.app/app.html): Zeilen selbst eintippen und das Ergebnis, einen Briefentwurf an den Lieferanten und auf Wunsch ein Preisgedächtnis im Browser bekommen.

## Datenschutz

Alles wird in Ihrem Browser berechnet. Was Sie eintippen, geht weder an den Betreiber noch an einen Server, und kein KI-Dienst ist beteiligt. Geben Sie den Briefentwurf per E-Mail oder WhatsApp weiter, übergibt die Seite ihn an Ihr Mailprogramm oder kopiert ihn zum Einfügen. Die Seite setzt keine Cookies. Seitenaufrufe zählt Vercel Web Analytics. Erfasst werden die Adresse der Seite, die verweisende Seite, das Land oder die Region sowie Gerätetyp, Betriebssystem und Browser, aber nichts, was Sie eintippen. Preisgedächtnis und Sprachwahl liegen im lokalen Speicher Ihres Browsers, und nur, wenn Sie die Funktion nutzen.

Die Content Security Policy in [`vercel.json`](vercel.json) erlaubt einer Seite, Skripte, Stylesheets, Schriften und Bilder nur von der Seite selbst zu laden. Die vollständigen Hinweise stehen unter [Impressum und Datenschutz](https://nachgezaehlt.vercel.app/impressum.html).

## Rechenregeln

Jeder Betrag kommt aus wenigen Regeln in [`site/match.js`](site/match.js):

- berechnet = Rechnungsmenge × Rechnungspreis
- geschuldet = gelieferte Menge (nie mehr als berechnet) × vereinbarter Preis
- zu viel = berechnet − geschuldet, aufgeteilt in einen Mengen- und einen Preisanteil

Alle Beträge sind netto, auf den Cent.

## Für Entwicklerinnen und Entwickler

Es gibt nichts zu installieren und keinen Build-Schritt, Node 24 genügt. `node qa/serve.mjs` startet die Seite unter http://127.0.0.1:4173, `node checks/all.mjs` rechnet die 40 Prüffälle nach. Die Browser-Prüfungen und der Aufbau des Projekts stehen in der englischen README unter [Checks](README.md#checks) und [Layout](README.md#layout).

## Rückmeldung

Zeigt die Seite einen falschen Betrag oder einen unverständlichen Satz, legen Sie bitte ein [Issue](https://github.com/rdpujari/nachgezaehlt-web/issues/new/choose) an. Bitte nur erfundene Zahlen verwenden, nie eine echte Rechnung oder personenbezogene Daten. Code-Beiträge werden noch nicht angenommen. Sicherheitsprobleme melden Sie bitte wie in [`SECURITY.md`](SECURITY.md) beschrieben.

## Herkunft und Lizenz

Nachgezählt entstand beim #INNOHACK 2026 im ZOLLHOF Nürnberg, wo Team Parkour (Rohit Pujari, Kushal Chandani, Prem Sangle und Jibin) den ersten Preis gewann. Diese Website ist eine spätere Fassung, gestaltet und gebaut von [Rohit Pujari](https://github.com/rdpujari).

Der Code steht unter der MIT-Lizenz, siehe [`LICENSE`](LICENSE). Das Projekt begann mit dem Starter-Kit von Daniel Burns, dessen Copyright-Hinweis die Lizenz beibehält.
