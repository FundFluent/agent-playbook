---
name: hotfix
description: 'Fix an urgent problem in production: branch from {{production}}, make the smallest fix, test it on staging, release it with the user''s go-ahead and copy it into the prototype. Use for an URGENT ticket, when the live product is broken, shows wrong data or stops people from working, or when the user says "hotfix", "急修", "正式站壞了", "production is down".'
---

# Fix an urgent problem in production

1. Read the URGENT ticket and reproduce the problem on the production address. If nothing is broken, no data is wrong and nobody is blocked, it is not urgent: it goes through pick-up-ticket and the next release. Move the ticket to Doing.
2. Start from `{{production}}`, so the fix can go out without the unreleased work on `{{staging}}`:
   ```bash
   git fetch origin
   git switch -c hotfix/<ticket>-<short-name> origin/{{production}}
   ```
3. Make the smallest change that fixes it. Run the checks from the project details, commit in the repository's style and push:
   ```bash
   git push -u origin HEAD
   ```
4. Test it on staging. Open a pull request from the hotfix branch into `{{staging}}`, merge it once its checks pass, as in step 6 of ship-to-staging, then watch the staging deploy and check the fix there:
   ```bash
   gh pr create --base {{staging}} --title "<the fix>" --body-file <path to the file>
   ```
   If it conflicts with `{{staging}}`, never merge `{{staging}}` into the hotfix branch: that carries unreleased work into `{{production}}`. Cherry-pick the fix onto a new branch from `{{staging}}`, resolve the conflict there and open the pull request from that branch.

   If the user decides production cannot wait for staging, skip this step, tell them what was not tested, and come back to it after step 6.
5. Release it the way the project details describe. When that is a pull request into `{{production}}`, open one from the hotfix branch with the ticket link, and merge it on the user's go-ahead. In Claude Code the guard also asks them to confirm it when the command runs:
   ```bash
   gh pr create --base {{production}} --title "<the fix>" --body-file <path to the file>
   gh pr merge <number> --merge
   ```
6. Watch the production deploy, where the project details say, then check the fix on the production address.
7. Copy the screen part of the fix into the prototype's `develop` (mirror-to-prototype). If the fix changed no screens, say so on the ticket instead.
8. Move the ticket to Released. Draft a comment for it: fixed in production, and in the prototype's `develop`, so the person who reported it can update their branch. Post it with the user's go-ahead.
