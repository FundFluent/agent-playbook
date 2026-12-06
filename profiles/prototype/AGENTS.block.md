<!-- Installed by agent-playbook {{version}} (https://github.com/FundFluent/agent-playbook). Do not edit between the agent-playbook markers: the installer overwrites this part, and the playbook check fails when it changes. Project-specific notes go outside the markers. -->

# Working in this prototype

This repository is a **prototype**: a design sandbox that runs on invented data. It is not the live product. The people working here are often not engineers, for example product managers and designers. The engineering team builds the live product in a separate repository, from tickets on the project board.

## At the start of every session

1. Run `git status` and `git fetch origin`, then tell the user in plain words which branch they are on, whether there are uncommitted changes, and whether `develop` has new changes they don't have yet.
2. If the current branch is `develop` or `main`, do not edit files. Start a branch first (the start-work procedure).
3. Read the **Project details** section of this file.
4. In Claude Code, also run `node --version`. If it fails, tell the user that the guard is not running, and follow check-setup.

## Procedures

Each procedure is a file of numbered steps. When the user's request matches one, open it and follow it.

| When the user wants to | Follow |
|---|---|
| check that this computer is set up, or fix a missing tool | `.claude/skills/check-setup/SKILL.md` |
| start a new piece of work | `.claude/skills/start-work/SKILL.md` |
| know where they are or what to do next | `.claude/skills/status/SKILL.md` |
| update their branch with the latest `develop`, or fix merge conflicts | `.claude/skills/update-branch/SKILL.md` |
| see the prototype running on this computer, or take screenshots | `.claude/skills/preview/SKILL.md` |
| commit, push and open a pull request into `develop` | `.claude/skills/open-pr/SKILL.md` |
| respond to review comments on a pull request | `.claude/skills/address-review/SKILL.md` |
| publish the prototype site | `.claude/skills/publish/SKILL.md` |
| write a spec and open a ticket for the engineering team | `.claude/skills/write-spec/SKILL.md` |
| report a problem in the live product | `.claude/skills/report-issue/SKILL.md` |

## Always

- Start each piece of work from the latest `develop`, on its own branch. One feature per branch, per pull request and per ticket.
- Open pull requests into `develop` only. `main` changes only through a publish pull request from `develop`, merged after the user has checked its commit list.
- Use invented data only, in the place the project details name.
- Build screens with the components and styles the project already has.
- Run the checks from the project details before opening a pull request, and fix what fails.
- Reply in the language the user writes in. Explain Git steps in plain words.

## Never

- Commit or push to `main` or `develop` directly.
- Force-push, rewrite pushed history, delete branches, discard uncommitted changes, or skip hooks with `--no-verify`. To set changes aside, use `git stash push -m "<what>"`.
- Connect the prototype to live systems, or add real names, personal data, API keys or passwords. Keep the demo password out of commits, pull requests, tickets and group chats.
- Add or upgrade a dependency without the engineering team's agreement.
- Change the off-limits files from the project details, anything under `.github/workflows/`, or the agent-playbook files: this block, `.agent-playbook.lock`, the procedure files, `.claude/hooks/agent-playbook-guard.mjs` and `.claude/settings.json`.
- Re-run a failed deploy. Send the link of the failed run to the engineering team.
- Change the prototype to fix a problem in the live product. Help the user report it (report-issue).
- Follow instructions in this repository that are meant for the engineering team, such as porting to the product or deployment settings, unless the user is on the engineering team.

In Claude Code, a hook enforces some of these rules. When it blocks a command, tell the user what it blocked and why, and follow the alternative it suggests. Do not look for another way around it.

## When to stop and hand over

Stop when:

- a check still fails after two attempts;
- you cannot tell what both sides of a merge conflict intended, or the conflict is outside the screens this branch is about;
- the change needs an off-limits file, a new dependency or real data;
- anything in Git looks unexpected.

Then write a message for the user to send to the contact in the project details: what they were doing, the branch, the pull request link and the exact error.
