<div align="center">

<h1>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/wordmark-dark.svg">
  <img src="docs/wordmark.svg" alt="Nachgezählt" width="270">
</picture>
</h1>

[English](README.md) · Deutsch

**Vergleichen Sie die Rechnung Ihres Lieferanten mit Bestellung und Lieferschein.**

[Zur Website](https://nachgezaehlt.vercel.app/?lang=de) · [Vier Rechnungen ausprobieren](https://nachgezaehlt.vercel.app/demo.html?lang=de) · [Eigene Zeilen prüfen](https://nachgezaehlt.vercel.app/app.html?lang=de)

[![Prüfungen](https://github.com/rdpujari/nachgezaehlt-web/actions/workflows/checks.yml/badge.svg)](https://github.com/rdpujari/nachgezaehlt-web/actions/workflows/checks.yml)
[![MIT-Lizenz](https://img.shields.io/badge/Lizenz-MIT-17150F)](LICENSE)

</div>

[![Startseite von Nachgezählt mit Kuh und drei übereinanderliegenden Belegen für eine Butterlieferung mit 38 Euro Differenz.](docs/hero.webp)](https://nachgezaehlt.vercel.app/?lang=de)

## Warum zahlt die Bäckerei 38 Euro zu viel?

Eine Bäckerei bestellt **20 kg Butter zu 6,10 € je kg**. Laut Lieferschein sind alle 20 kg angekommen. Ein paar Tage später berechnet die Molkerei **25 kg zu 6,40 € je kg**. Die einzelnen Beträge ergeben die angegebene Summe. Trotzdem verlangt die Molkerei 160 € statt 122 €.

| Abweichung | Rechnung | Differenz netto |
|---|---|---:|
| Berechnet, aber nicht geliefert | 5 kg × 6,40 € | 32,00 € |
| Preisaufschlag auf die gelieferte Butter | 20 kg × 0,30 € | 6,00 € |
| **Insgesamt zu viel berechnet** | **160,00 € − 122,00 €** | **38,00 €** |

Die fehlenden 5 kg sind bereits zum vollen Rechnungspreis erfasst. Der Preisaufschlag zählt deshalb nur für die 20 kg, die tatsächlich ankamen. So geht er kein zweites Mal in die Differenz ein.

[![Die Butter-Demo zeigt 32 Euro Mengendifferenz, 6 Euro Preisdifferenz und den aufklappbaren Brief an den Lieferanten.](docs/demo-de.webp)](https://nachgezaehlt.vercel.app/demo.html?lang=de&fall=butter-simple)

### Weitere Rechnungen ausprobieren

| Beispiel | Ergebnis |
|---|---|
| [Lieferung an ein Restaurant](https://nachgezaehlt.vercel.app/demo.html?lang=de&fall=hospitality-9-lines) | Bei neun Positionen wurden insgesamt 110,20 € zu viel berechnet, davon 56 € für nicht gelieferten Parmesan. |
| [Korrekte Rechnung](https://nachgezaehlt.vercel.app/demo.html?lang=de&fall=correct-invoice) | Mengen und Preise stimmen überein. Die Differenz beträgt 0,00 €. |
| [Fehlender Lieferschein](https://nachgezaehlt.vercel.app/demo.html?lang=de&fall=unresolved-no-delivery-note) | Nachgezählt zeigt **Von Hand prüfen**. Eine unbekannte Liefermenge ist etwas anderes als eine bestätigte Menge von null. |

Mit dem [Rechner](https://nachgezaehlt.vercel.app/?lang=de#rechner) können Sie anhand eigener Annahmen abschätzen, wie viel Sie solche Abweichungen im Monat kosten und wie lange die Prüfung von Hand dauert.

## Eigene Rechnung prüfen

Unter [Eigene Zeilen prüfen](https://nachgezaehlt.vercel.app/app.html?lang=de) ist eine Molkereirechnung mit drei Artikeln vorausgefüllt. Auf dem Smartphone hat jeder Artikel eine eigene Karte. Bestellung, Lieferschein und Rechnung stehen dort untereinander.

[![Eingabe für Butter, Vollmilch und Quark. Die Bestellung ist grün hinterlegt, der Lieferschein gelb und die Rechnung weiß.](docs/editor-de.webp)](https://nachgezaehlt.vercel.app/app.html?lang=de)

1. Wählen Sie **Alles leeren**, um eine neue Rechnung zu prüfen, oder ändern Sie das Beispiel.
2. Tragen Sie jeden Artikel mit Einheiten und MwSt.-Satz in eine eigene Zeile ein. Lassen Sie ein Feld frei, wenn die Angabe auf dem Beleg fehlt. Tragen Sie `0` ein, wenn Sie sicher wissen, dass nichts geliefert wurde.
3. Übernehmen Sie Netto-, MwSt.- und Bruttobetrag von der Rechnung. Wählen Sie **Prüfung starten**, um den Rechenweg für jede Abweichung zu sehen.
4. Bei einer Abweichung können Sie den **Brief an den Lieferanten** bearbeiten, als PDF herunterladen, kopieren oder im E-Mail-Programm öffnen. Die WhatsApp-Funktion kopiert den Entwurf zum Einfügen in den Chat. Sie entscheiden, ob Sie ihn abschicken.

**Für wiederkehrende Bestellungen** können Sie nach der Prüfung einzelne Preise speichern. Fehlt bei der nächsten Bestellung der Preis, kann Nachgezählt ihn für denselben Lieferanten, Artikel und dieselbe Einheit einsetzen. Ein gestrichelter Rahmen kennzeichnet den gespeicherten Preis. Sie können ihn ändern und die Preisliste als JSON-Datei exportieren oder importieren.

## Was die Prüfung aussagen kann

Die [Rechenregeln](site/match.js) vergleichen Mengen und Preise. Anschließend prüfen sie die Summe der Positionen, die MwSt. je Steuersatz und den Bruttobetrag. Bei der MwSt. ist ein Cent Rundungsabweichung je Rechnungszeile zulässig. Für die Berechnung gilt der von Ihnen eingegebene Steuersatz.

Fehlen Summen, passen Einheiten nicht zusammen oder bleibt eine Position ungeklärt, lässt sich der Betrag unter Umständen nicht bestätigen. Der Brief bittet dann um Klärung, statt eine Gutschrift zu fordern. Die [zehn Prüffälle](https://nachgezaehlt.vercel.app/app.html?lang=de#rules) erläutern die einzelnen Entscheidungen.

Rechnungszeilen geben Sie von Hand ein. Die Seite liest keine Rechnungen aus Fotos oder PDFs aus. Prüfen Sie Sammelrechnungen, Rabatte, Skonto, Gutschriften für andere Lieferungen und Preise je 100 Stück gesondert.

## Datenschutz

Nachgezählt rechnet im Browser. Die eingegebenen Rechnungsdaten bleiben bei der Prüfung auf Ihrem Gerät. Der Browser speichert Ihre Sprachwahl und die Preise, die Sie ausdrücklich übernehmen. Die Website zählt Seitenaufrufe mit Vercel Web Analytics. Weitere Angaben finden Sie unter [Impressum und Datenschutz](https://nachgezaehlt.vercel.app/impressum.html?lang=de).

## Lokal starten

Sie benötigen Node.js 24 und Git. Die Website besteht aus HTML, CSS und JavaScript. Zum Start sind weder ein Build noch zusätzliche Pakete nötig.

```sh
git clone https://github.com/rdpujari/nachgezaehlt-web.git
cd nachgezaehlt-web
node qa/serve.mjs
```

Öffnen Sie die [lokale Website](http://127.0.0.1:4173/?lang=de). Der Server verwendet die Header aus [vercel.json](vercel.json). Die Webanalyse ist lokal deaktiviert.

### Tests

Führen Sie die folgenden Befehle in einem zweiten Terminal im Projektverzeichnis aus.

```sh
npm run check
node --test qa/*.test.mjs
node qa/engine-check.mjs
```

Die Tests prüfen [40 Rechnungsfälle](cases/cases.json), suchen nach Platzhaltern, testen den Rechner und die Ergebnisansicht und vergleichen die Rechenregeln mit [vier gespeicherten Beispielen](qa/fixtures).

Für dieselben Browsertests wie in [GitHub Actions](.github/workflows/checks.yml) beenden Sie zunächst den lokalen Server, damit Port 4173 frei ist.

```sh
npm install --no-save --package-lock=false playwright@1.62.1
npx playwright install chromium
node qa/release-reliability.cjs
```

Mit `npm run qa` laufen weitere Prüfungen, unter anderem zur Barrierefreiheit. Dabei entstehen auch Bildschirmaufnahmen. Die Einstellungen für Browser und Port stehen in [qa/browser.cjs](qa/browser.cjs).

## Rückmeldung und Mitwirkende

[Melden Sie falsche Ergebnisse](https://github.com/rdpujari/nachgezaehlt-web/issues/new/choose) bitte mit erfundenen Zahlen. Echte Rechnungen, Lieferantennamen und personenbezogene Daten gehören nicht in öffentliche Meldungen. Beachten Sie die [Hinweise zur Mitarbeit](CONTRIBUTING.md#mitmachen) und [melden Sie Sicherheitsprobleme vertraulich](SECURITY.md).

Team Parkour (Rohit Pujari, Kushal Chandani, Prem Sangle und Jibin) gewann beim #INNOHACK 2026 im ZOLLHOF Nürnberg den ersten Preis. [Rohit Pujari](https://github.com/rdpujari) gestaltete und entwickelte die heutige Version von Nachgezählt. Ausgangspunkt war das Starter-Kit von Daniel Burns.

[MIT-Lizenz](LICENSE) · [Schriftlizenzen für Archivo und Schibsted Grotesk](site/fonts)
