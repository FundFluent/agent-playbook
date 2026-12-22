---
name: mirror-to-prototype
description: Copy the UI part of a product change back into the prototype repository so the prototype does not drift. Use after a product change that alters screens, after an urgent fix, or when the user asks to mirror or sync a change to the prototype, or says "同步到 prototype", "mirror".
---

# Mirror a product change into the prototype

1. List the files the product change touched: `git diff --name-only <base>...HEAD`, or `gh pr view <number> --json files`.
2. Keep only the UI part: screens, components, styles and text. Leave out API calls, server code and configuration.
3. See whether someone is changing the same files in the prototype (its repository is in the project details). Each line is an open pull request: its number, its author, its title, then the files it changes.
   ```bash
   gh pr list --repo <owner>/<prototype repository> --state open --json number,author,title,files --jq '.[] | [.number, .author.login, .title] + [.files[].path] | @tsv'
   ```
   If one of them changes a file you are about to copy, tell the user which pull request and whose it is before going on. The mirror still goes in, since the product is what people use; that pull request then needs the latest `develop` (update-branch), and the two may conflict.
4. In the prototype checkout (path in the project details), start from its latest `develop`:
   ```bash
   git -C <prototype> switch develop
   git -C <prototype> pull --ff-only origin develop
   git -C <prototype> switch -c mirror/<ticket>
   ```
5. Copy each file to the same path. For a file that carries the prototype's seam marker, apply the change by hand and keep the seam.
6. If the screens need new data, add invented data to the prototype's mock folders. Then open the screen and check that the mock answers the way the screen expects: a mock that ignores a parameter looks fine and shows the wrong thing.
7. Run the prototype's checks, commit, push and open a pull request into the prototype's `develop`. Merge it once its checks pass, with a merge commit. Do not wait for the user: the prototype holds invented data, and its `develop` deploys nothing.
   ```bash
   gh pr checks <number> --repo <owner>/<prototype repository> --watch
   gh pr merge <number> --repo <owner>/<prototype repository> --merge
   ```
   Checks take a few seconds to appear after the pull request opens: if the first command says none were reported, try once more. If a check fails, fix it. Never use `--admin` or turn on auto-merge to get past it.
8. With the user's go-ahead, add the pull request's link to the ticket.
9. If you skip the mirror, say so on the ticket, with the user's go-ahead, so it can be tracked.
