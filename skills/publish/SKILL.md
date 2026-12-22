---
name: publish
description: Publish the prototype site by opening and merging a pull request from develop into main, then watching the deploy. Use when the user wants the prototype site updated or to show their changes, or asks to publish, release or deploy the prototype, or says "發布", "上線 prototype", "更新展示站", "publish". It publishes only what is already in develop.
---

# Publish the prototype site

1. Check that the user's own changes are in `develop`:
   ```bash
   git fetch origin
   git status --short
   git log --oneline origin/develop..HEAD
   ```
   If the user is on a feature branch and either command prints anything, their changes are not in `develop` yet, so publishing would leave them out. Tell the user, take the changes through open-pr first, and publish once that pull request is merged.
2. Check there is something to publish:
   ```bash
   git log --oneline origin/main..origin/develop
   ```
   If that prints nothing, tell the user the site is already up to date, and stop.
3. Reuse an open publish pull request if there is one:
   ```bash
   gh pr list --base main --head develop --state open
   ```
4. Otherwise create one. With the Write tool, write one line per change to a file outside the repository, for example `pr-body.md` in the system's temporary folder (`/tmp` on macOS and Linux; on Windows, the folder that `$env:TEMP` names). Put today's date in the title as YYYY-MM-DD, and keep the title free of quotes and backticks:
   ```bash
   gh pr create --base main --head develop --title "publish: <what changed> (<date>)" --body-file <path to the file>
   ```
5. Show the user what will go live: one line per commit, with the GitHub name of its author, the author's name and the message. The second command prints the user's own GitHub name.
   ```bash
   gh pr view <number> --json commits --jq '.commits[] | [.oid[0:7], .authors[0].login, .authors[0].name, .messageHeadline] | @tsv'
   gh api user --jq .login
   ```
   - Every commit is the user's own: tell them the list and go on to step 6. They asked for this publish, so there is nothing more to confirm.
   - A commit is someone else's, or has no GitHub name beside it: name those commits, ask the user to confirm that they should go live too, and wait for the answer. GitHub lists 100 commits at most, so with 100 on the list there may be more: ask then as well.

   If anything looks unfamiliar to the user, stop and ask the contact in the project details.
6. Merge with a merge commit:
   ```bash
   gh pr merge <number> --merge
   ```
7. Find the deploy run for the merge (the workflow name is in the project details). It can take a minute to appear; its commit must match `gh pr view <number> --json mergeCommit`.
   ```bash
   gh run list --branch main --workflow "<deploy workflow>" --limit 3
   ```
   Then wait for it. `gh run watch` can take several minutes; run it in the background if you can, or check again later with `gh run view <run id>`.
   ```bash
   gh run watch <run id> --exit-status
   ```
8. When it succeeds, give the user the prototype site address from the project details.
   If it fails, or is still running after 15 minutes, do not re-run it. Give the user the link to the run (`gh run view <run id> --json url --jq .url`) to send to the contact in the project details.
