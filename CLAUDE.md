# Working on Nachgezählt

A static website that checks a supplier invoice against the delivery note and the order. A wrong amount
costs a business money, so the bar is "the checks pass", not "it looks finished".

## Before you say you are done

- Run the `verify` skill (`.claude/skills/verify/SKILL.md`). For a change that touches nothing under `site/`,
  `cases/`, `checks/` or `qa/`, `node checks/all.mjs` is enough.
- Report what ran and its RESULT lines. If a check could not run, say so.
- A hook (`.claude/settings.json`, `checks/hook.mjs`) runs `checks/all.mjs` after every edit and before you finish. Do not work around it.
- Before a pull request, run the `pre-pr-review` skill.

## Changing how amounts are worked out

1. The rule starts as a case in `cases/cases.json`, with the answer the owner confirmed.
2. Run `node checks/run-cases.mjs` and watch the new case fail.
3. Change `site/match.js` until every case passes.

## Do not

- Push to `main`: it deploys the live site at once. Work on a branch. The owner decides on push and merge.
  `.claude/settings.json` asks before a push that could reach `main`. Do not remove that rule.
- Change an `expected` value, a `confirmedBy` entry or `cases/retired.json`, or delete a case. Ask the owner.
- Invent a price, a rule, a source or a confirmation.
- Weaken or remove a check to make it pass.
- Add a dependency, framework or build step, or load anything from another site, without asking.
- Put a real invoice, a real supplier, a private address or a private mail address in the repository. It is public.

## Read when it matters

- `docs/PRODUCT.md`: before changing what the site does or says.
- `docs/DESIGN.md`: before changing how it looks.
- `docs/SECURITY.md`: before touching input, storage, sharing, headers or `vercel.json`.

## Good to know

- Every text exists in German (in the HTML) and English (`site/i18n-en.js`, `site/i18n-en-app.js`). Change both.
- `site/result-view.js` draws the result for the demo and the app. After changing it, run
  `node qa/build-static.mjs`, which updates the static result in the demo page.
- `node qa/serve.mjs` serves the site at http://127.0.0.1:4173 with the live security headers.
