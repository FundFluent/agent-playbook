---
name: release
description: 'Release {{staging}} to production through {{production}} on the agreed date: list the tickets going out, open the release pull request, merge it when the user says so, watch the production deploy and move the tickets to Released. Use when the user wants to release or deploy to production, or says "release", "發版", "上線", "上 production", "上正式".'
---

# Release to production

1. Confirm the release date was agreed with the client, on the tickets or with the user. Never release without one.
2. List what will go out, which is everything on `{{staging}}` that `{{production}}` does not have:
   ```bash
   git fetch origin
   git log --oneline --first-parent origin/{{production}}..origin/{{staging}}
   ```
   Match each merge to its ticket. Every ticket must be in QA Done, and a ticket that asked for the client's check needs their reply. Hotfix merges are already in production; their tickets are in Released. `{{staging}}` goes out as a whole: if anything on it is not ready, stop and let the user decide whether to wait or take it out of `{{staging}}` first.
3. Release the way the project details describe. When that is a pull request from `{{staging}}` into `{{production}}`, write the description to a file outside the repository, with each ticket and its link, and open it:
   ```bash
   gh pr create --base {{production}} --head {{staging}} --title "Release <date>" --body-file <path to the file>
   ```
4. Show the user the list, and merge only on their go-ahead, with a merge commit:
   ```bash
   gh pr merge <number> --merge
   ```
   This is the one merge that waits for the user. In Claude Code the guard also asks them to confirm it when the command runs. A squash or a rebase gives `{{production}}` different commits from `{{staging}}`, and the next release would list this work again.
5. Watch the production deploy, where the project details say, until it finishes. If it fails, show the user the failing step and stop: do not re-run it on your own.
6. Open the production address and check each released ticket.
7. Move the tickets to Released. Draft a comment for each ticket asking the client to confirm it works in production, and post it with the user's go-ahead. When the client confirms, move the ticket to All Set.
8. If a released change altered screens and the prototype does not have it yet, copy it over (mirror-to-prototype).
