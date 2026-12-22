---
name: port-from-prototype
description: Bring a merged prototype pull request into the live product repository and wire it to real data. Use when a ticket links a prototype pull request, or the user asks to port, copy or bring a prototype design into the product, or says "port 回來", "搬到正式", "從 prototype 搬".
---

# Port a prototype pull request into the product

1. Read the Project details section of AGENTS.md: the prototype repository, the paths that map one to one, and the prototype-only files.
2. If pick-up-ticket did not already start a branch for this ticket, start one from the latest `{{staging}}` here:
   ```bash
   git switch {{staging}}
   git pull --ff-only origin {{staging}}
   git switch -c feature/<ticket>-<short-name>
   ```
3. List the files the prototype pull request changed:
   ```bash
   gh pr view <number> --repo <owner>/<prototype repository> --json files --jq '.files[].path'
   ```
4. Sort them into three groups, and show the user the groups before copying anything:
   - **same path**: a counterpart exists here at the same path; copy it;
   - **prototype-only**: mock data and files with the seam marker; never copy these;
   - **no counterpart**: reimplement by hand where the product keeps that screen.
5. Diff each same-path file before copying it:
   ```bash
   git diff --no-index <prototype checkout>/<path> <path>
   ```
   If the difference is larger than the pull request's change, the two repositories have drifted. Copy only the hunks from the pull request, and tell the user.
6. Search the copied files for anything prototype-only:
   ```bash
   git grep -n --untracked -E "<seam marker>|mocks/" -- <copied files>
   ```
   Any hit means a prototype-only import came along. Remove it.
7. Wire the screens to the real API. Where the spec does not say what a field means, ask on the ticket instead of guessing.
8. Take it to staging with ship-to-staging: it runs the checks and opens a pull request into `{{staging}}` that links the ticket and the prototype pull request.
