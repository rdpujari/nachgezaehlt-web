---
name: pre-pr-review
description: Get a second, independent look at a branch before it becomes a pull request. Use when the user says "review", "ready for a PR" or "open a PR", and before creating any pull request.
---

# Pre-PR review

1. **Verify first.** Run the `verify` skill. If a required step is red, fix it before asking for a review.
2. **Get the diff.** `git fetch origin main`, then `git diff origin/main...HEAD`. Empty means there is nothing to review: stop.
3. **Ask one fresh reviewer.** Start one subagent with only the diff, `CLAUDE.md` and the `docs/` page the change touches.
   Give it nothing from this conversation. It reads every hunk and answers, with file and line:
   - **Does it do what it says?** Compare the change with the commit messages.
   - **Did it move the goalposts?** An `expected` value, a `confirmedBy` entry or a case changed, or a check, the hook or CI got weaker.
   - **Did it make something up?** A price, rule or source with no case or person behind it.
   - **Do both languages still match?** A text changed in German but not in English, or the other way round.
   - **Is anything left behind?** Unfinished markers, debug output, private data, a key.

   Each finding is **HIGH** (wrong result, broken rule, private data) or **LOW** (style, small clean-up).
4. **Check every HIGH finding yourself** at the line it names. Drop the ones that do not hold, and say why.
5. **HIGH finding left?** Fix it, commit, and start again from step 1. Never talk a finding away.
6. **None left?** Put the verdict, the reviewed commit and the LOW findings in the pull request text. The owner decides on the merge.
