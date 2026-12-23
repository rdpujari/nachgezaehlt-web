# Design principles

`site/css` is the source for every colour, size and spacing value, with the shared tokens at the top of
`site/css/base.css`. This page names the principles and does not repeat the values.

## Principles

1. **Use the existing tokens.** Add or change one in `site/css/base.css` first, and only when the owner agrees.
2. **Two typefaces.** Archivo for display, Schibsted Grotesk for text, both served from `site/fonts`.
3. **Figures line up.** Amounts use tabular numerals (`.num`, `.tnum`).
4. **Colours, rings and rules carry meaning.** What each one means is not written down here until the owner has
   confirmed it. Keep their present use, and ask before giving one a new use.

## Limits

`qa/a11y-responsive.cjs` holds the limits for sideways scroll, control size, focus, contrast, reduced motion, pages
without JavaScript, page weight and heading size. `qa/release-reliability.cjs` covers loading, languages, phone
layout and the invoice editor.

If a page misses a limit, tell the owner, who decides whether the page or the limit changes. Do not edit the check
to fit.
