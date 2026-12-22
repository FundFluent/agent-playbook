---
name: pick-up-ticket
description: 'Review a ticket from the project board and start it in the product repository: read the spec and the linked prototype pull request, raise questions, start a branch from the latest {{staging}} and move the ticket to Doing. Use when the user picks up or starts a ticket, asks what to work on next, or says "接票", "開始做這張", "下一張做什麼", "pick up the ticket", "start the ticket".'
---

# Pick up a ticket

1. Find the ticket: the one the user names, or the tickets in To Do on the project board (link in the project details). Read the title, the spec in the description, the acceptance criteria, the attachments, the comments and the linked prototype pull request.
2. Review it. A ticket that comes from the prototype has a spec with screens, behaviour, data, rules and acceptance criteria, and links a merged prototype pull request:
   ```bash
   gh pr view <link to the prototype pull request> --json state,mergedAt,title
   ```
   Draft questions for anything missing or unclear, show them to the user, and post them on the ticket only with the user's go-ahead. The user agrees priority and timing with the client; never promise a date.
3. When the user wants to start, get the latest `{{staging}}`. If there are uncommitted changes, ask the user whether to commit them where they belong or set them aside with `git stash push -m "<what>"`.
   ```bash
   git switch {{staging}}
   git pull --ff-only origin {{staging}}
   ```
4. Start a branch named after the ticket. If the first command prints anything, the name is taken: pick another.
   ```bash
   git ls-remote --heads origin "feature/<ticket>-<short-name>"
   git switch -c feature/<ticket>-<short-name>
   ```
5. Move the ticket to Doing.
6. Next: port-from-prototype when the ticket links a prototype pull request; otherwise build from the spec. Keep the acceptance criteria at hand: ship-to-staging tests against them.
