# Design principles

`site/css` is the source for every colour, size and spacing value, with the shared tokens at the top of
`site/css/base.css`. This page names the principles and does not repeat the values.

## Principles

1. **Use the existing tokens.** Add or change one in `site/css/base.css` first, and only when the owner agrees.
2. **Two typefaces.** Archivo for display, Schibsted Grotesk for text, both served from `site/fonts`.
3. **Figures line up.** Amounts use tabular numerals (`.num`, `.tnum`).
4. **Colours, rings and rules carry meaning.** What each one means is not written down here until the owner has
   confirmed it. Keep their present use, and ask before giving one a new use.

## Limits the QA enforces

`qa/a11y-responsive.cjs` holds the exact list. In short:

- no sideways scroll from 320 to 1440 px
- controls at least 44 × 44 px, a visible focus on every stop, a skip link first
- WCAG AA text contrast
- with reduced motion the page opens in its finished state; it is readable without JavaScript
- at most 300 KB per page, uncompressed
- red only on amounts, and an h1 of at most 80 px at 1440 px

If a design needs a limit changed, ask the owner; do not edit the check to fit.
