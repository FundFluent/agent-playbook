<!-- Installed by agent-playbook {{version}} (https://github.com/FundFluent/agent-playbook). Do not edit between the agent-playbook markers: the installer overwrites this part, and the playbook check fails when it changes. Project-specific notes go outside the markers. -->

# Working in this product repository

This repository is the **live product**. A separate prototype repository holds designs that product managers and designers make with AI agents, on invented data. Work reaches this repository as tickets on the project board, usually with a spec and a link to a merged prototype pull request.

## How work flows

1. A ticket arrives in To Do. Review it and start a branch (pick-up-ticket).
2. Port the design (port-from-prototype) and wire it to real data.
3. Merge into `{{staging}}`, which updates staging, and test it there (ship-to-staging). The ticket moves to Ready for QA, then QA Done; when the ticket asks for it, the client checks staging first.
4. Release through `{{production}}` on the agreed date (release). The ticket moves to Released, then to All Set once the client confirms.
5. If the design changed while you built it, mirror the change into the prototype (mirror-to-prototype).

Urgent fixes run the other way (hotfix): fix the product first, test it on staging, release it, then mirror the fix into the prototype's `develop`, so the next design does not bring the bug back.

## What waits for the user

Two things wait for the user's go-ahead:

- a merge into `{{production}}`, which releases to production (release, hotfix);
- anything that speaks for them on the project board: a comment, a move, a mention.

The rest of the flow does not. Commit, push the feature branch, open the pull request and merge it into `{{staging}}` once its checks pass, without asking: staging is where changes get tested. Pull requests in the prototype repository merge the same way. Still stop and ask where a procedure says to, where the project details ask for a go-ahead, and when the user wants to see a change before it is merged.

## The project board

Tickets move through these columns, named in the project details: To Do, Doing, Ready for QA, QA Done, Released, All Set. When a procedure moves a ticket or comments on it, show the user the change first. Use your board tool if you have one; otherwise tell the user what to change.

## Procedures

| When you need to | Follow |
|---|---|
| review a ticket and start it | `.claude/skills/pick-up-ticket/SKILL.md` |
| bring a prototype pull request into this repository | `.claude/skills/port-from-prototype/SKILL.md` |
| take finished work to staging and QA | `.claude/skills/ship-to-staging/SKILL.md` |
| release to production | `.claude/skills/release/SKILL.md` |
| fix an urgent problem in production | `.claude/skills/hotfix/SKILL.md` |
| copy a product change back into the prototype | `.claude/skills/mirror-to-prototype/SKILL.md` |

## Never

- Post on, move or mention people on the project board without the user's go-ahead.
- Push to `{{production}}` or `{{staging}}` directly, force-push, or release without an agreed date.
- Copy prototype-only files into this repository: files with the prototype's seam marker, and mock data folders. The project details list them.
- Edit this block, `.agent-playbook.lock`, the installed procedure files or `.claude/hooks/agent-playbook-guard.mjs`. Project-specific notes go outside the markers.

In Claude Code, a hook blocks force-pushes and pushes to `{{production}}` or `{{staging}}`. It asks the user before a pull request is merged, unless the pull request goes into `{{staging}}` or is in the prototype repository ({{prototype}}). Run each merge as a command of its own, with the pull request's number or web address written out and not in a variable: the hook sends a merge back when it cannot tell which pull request it is. When it blocks a push, tell the user what it blocked and which procedure changes that branch instead, and do not look for another way around it. If the user still needs that push, they can start Claude Code again with `AGENT_PLAYBOOK_GUARD=off`; you cannot turn the hook off yourself.
