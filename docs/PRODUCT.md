# Product principles

What Nachgezählt is for and how it decides. The README explains it to visitors; this page is for whoever changes it.

## Who it is for

Bakeries, cafés, restaurants and caterers that take in goods several times a week and have no time to lay
invoice, delivery note and order side by side.

## Principles

1. **Never guess.** If a paper is missing, a unit is blank or different, or there is no agreed price, the line is
   marked "Von Hand prüfen" and no amount is confirmed for the part that cannot be judged.
2. **Fixed rules decide.** Every amount comes from `site/match.js`. No AI service is involved.
3. **Show the working.** Every finding comes with its arithmetic, so a supplier can check it too.
4. **The owner decides.** The site never approves, pays or sends. It drafts a letter; the owner adapts and sends it.
5. **Claim only what is confirmed.** If the totals do not add up or a line is left to check by hand, the letter asks
   and does not claim.
6. **What is typed stays in the browser.** See `docs/SECURITY.md`.
7. **Examples are invented and labelled as such.**
8. **German first, English complete.** The letter to the supplier is German in both languages.

## Not handled reliably yet

Credits for a different delivery, collective invoices over several delivery notes, discounts and Skonto, prices per
100 pieces or other price units, and reading photos or files. The site must not suggest otherwise.

## Where a rule is recorded

`cases/cases.json` holds each worked case, its expected answer and who confirmed it. If this page and a confirmed
case disagree, the case is right.
