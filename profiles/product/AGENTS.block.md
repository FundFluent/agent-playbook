<!-- Installed by agent-playbook {{version}} (https://github.com/FundFluent/agent-playbook). Do not edit between the agent-playbook markers: the installer overwrites this part, and the playbook check fails when it changes. Project-specific notes go outside the markers. -->

# Working in this product repository

This repository is the **live product**. A separate prototype repository holds designs that product managers and designers make with AI agents, on invented data. Work reaches this repository as tickets on the project board, usually with a spec and a link to a merged prototype pull request.

## How work flows

1. A ticket arrives in To Do.
2. Port the design (port-from-prototype) and wire it to real data.
3. Merge into `develop`, which updates staging. Move the ticket to Ready for QA, and ask the client to check staging when the ticket says so.
4. Release through `main` on the agreed date. Move the ticket to Released, then to All Set once the client confirms.
5. If the design changed while you built it, mirror the change into the prototype (mirror-to-prototype).

Urgent fixes run the other way: fix the product first, then mirror the fix into the prototype's `develop`, so the next design does not bring the bug back.

## Procedures

| When you need to | Follow |
|---|---|
| bring a prototype pull request into this repository | `.claude/skills/port-from-prototype/SKILL.md` |
| copy a product change back into the prototype | `.claude/skills/mirror-to-prototype/SKILL.md` |

## Never

- Post on, move or mention people on the project board without the user's go-ahead.
- Push to `main` directly, or release without an agreed date.
- Copy prototype-only files into this repository: files with the prototype's seam marker, and mock data folders. The project details list them.
- Edit this block, `.agent-playbook.lock` or the installed procedure files. Project-specific notes go outside the markers.
