---
name: verify
description: Check a change to the Nachgezählt site end to end before calling it done - rules, unit tests, browser checks in German and English, and a look at the screenshots. Use after any change to site/, cases/, checks/ or qa/, and before a commit or pull request.
---

# Verify a change

`qa/run.mjs` lists every step and is the authority. In one go it takes several minutes, so run its steps
side by side as below. If its list has a step that is missing here, run that step too and update this file.

## 1. Find Playwright

The browser checks need Playwright and Edge or Chrome; `qa/browser.cjs` explains the settings. If
`node -e "require('playwright')"` fails, look for a copy that is already there and set `NZ_PLAYWRIGHT` to its folder:

```sh
ls -d ~/AppData/Local/npm-cache/_npx/*/node_modules/playwright ~/.npm/_npx/*/node_modules/playwright 2>/dev/null
```

With none, run `npm install --no-save --no-package-lock playwright`. Do not add it to `package.json`. If no browser
starts, report the browser checks as not run. Never report them as passed.

## 2. Run every step

Bash, from the repository root. Each browser step gets its own port because each starts its own server.

```sh
out=$(mktemp -d); export NZ_SCREENS="$out/screens"
(for s in checks/all.mjs qa/calculator.test.mjs qa/result-view.test.mjs qa/engine-check.mjs "qa/build-static.mjs --check"; do
  node $s || echo "STEP FAILED: $s"; done) > "$out/quick.log" 2>&1 &
port=4181
for s in evidence-check text-match app-letter notice-check a11y-responsive release-reliability screens; do
  f=$(ls qa/$s.*); (NZ_PORT=$port node "$f" || echo "STEP FAILED: $f") > "$out/$s.log" 2>&1 &
  port=$((port+1))
done
wait; grep -H "^RESULT\|STEP FAILED\|^FAIL" "$out"/*.log; echo "Logs and screenshots: $out"
```

Done means 12 passing steps and no `STEP FAILED`. If a step fails only here, run it again alone before you
believe it: a busy computer can upset the timing. If it also fails on `origin/main`, it is not from your change:
report it as an existing failure, and still do not call the run green.

Known on `main` since V3: `evidence-check` and `a11y-responsive` still expect parts of the earlier design. Compare their
FAIL lines with a run on `origin/main`: a new line is yours to fix. Do not edit these checks to match the page. The owner
decides, point by point, whether the page or the check is right.

## 3. Look at the screenshots

Open the ones for the pages you changed, at 1440 and 390 px. Look for cut-off text, overlaps, wrong colours and text
that was not translated. The set has the landing page's first view in English; for any other English page, serve the
site and open it with `?lang=en`.

## 4. For a bug fix: prove the test

A test that also passes on the old code proves nothing.

1. Write the test or case first and run it on the unfixed code. It must fail, for the reason you expect.
2. If the fix is already written, make a copy of the old code with `git worktree add <temp folder> <commit before the fix>`,
   copy only the new test in, run it there, then `git worktree remove` that folder.
3. Show both results: failing before, passing after.

## 5. Report

List the RESULT lines, which screenshots you looked at, and anything that did not run. Do not change an expected
answer or a check to get to green; see `CLAUDE.md`.
