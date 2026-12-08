# Contributing

English · [Deutsch](#mitmachen)

Thank you for taking a look. Nachgezählt is looked after by one person, so there is no fixed response time.

## What helps most

If the site shows a wrong amount or a sentence that is hard to follow, please [open an issue](https://github.com/rdpujari/nachgezaehlt-web/issues/new/choose) with the "Wrong result" form. Say which page you were on, which lines you typed in, what the site showed and what you expected.

Use invented figures only. Never post a real invoice, a real supplier or personal data, because issues are public.

## Code

Code contributions are not accepted yet, so please do not open a pull request. If you have found a bug in the rules, an issue with the lines that trigger it is the best way to report it.

If you want to check a result yourself, the site runs locally without installing anything:

```sh
node qa/serve.mjs
node checks/all.mjs
```

The first command serves the site at http://127.0.0.1:4173. The second runs the 40 worked cases and should end with `RESULT: all checks passed`.

## Security

Please report security problems privately, as described in [`SECURITY.md`](SECURITY.md), and not in a public issue.

## Conduct

Everyone who takes part follows the [code of conduct](CODE_OF_CONDUCT.md).

---

## Mitmachen

Danke für Ihr Interesse. Nachgezählt wird von einer Person betreut, deshalb gibt es keine feste Antwortzeit.

Zeigt die Seite einen falschen Betrag oder einen unverständlichen Satz, legen Sie bitte auf GitHub eine Meldung (ein [Issue](https://github.com/rdpujari/nachgezaehlt-web/issues/new/choose)) mit dem Formular „Falsches Ergebnis“ an. Nennen Sie die Seite, die eingetippten Zeilen, was angezeigt wurde und was Sie erwartet hätten. Bitte nur erfundene Zahlen verwenden, nie eine echte Rechnung, einen echten Lieferanten oder personenbezogene Daten, denn Issues sind öffentlich.

Code-Beiträge werden noch nicht angenommen, bitte keine Pull Requests. Sicherheitsprobleme melden Sie bitte vertraulich wie in [`SECURITY.md`](SECURITY.md) beschrieben. Für alle gilt der [Verhaltenskodex](CODE_OF_CONDUCT.md).
