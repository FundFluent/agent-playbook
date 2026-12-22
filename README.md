# agent-playbook

Rules, procedures and guards for AI coding agents, installed into a repository with one command.

It is built for two kinds of repository: a **prototype**, where product managers and designers change screens with AI agents on invented data, and the **product**, where the engineering team builds the live version from their tickets. The goal is that people who are not engineers can work alongside the engineering team without losing work or skipping review.

Setting up a computer to work in a prototype? Paste this to your AI agent, with the prototype's address filled in:

```text
Follow https://github.com/FundFluent/agent-playbook/blob/main/SETUP.md to set up this computer for <the prototype's GitHub address>.
```

It installs:

- **Procedures**, as Claude Code skills under `.claude/skills/`: numbered steps for each part of the workflow. In the prototype: setting up a computer, starting work, previewing, opening a pull request, publishing and handing over to engineering. In the product: picking up a ticket, porting the design, taking it to staging, releasing and fixing urgent problems.
- **A rules block** in `AGENTS.md` and `CLAUDE.md`, between `<!-- agent-playbook:begin -->` and `<!-- agent-playbook:end -->`. Codex, Cursor and other agents read `AGENTS.md`; Claude Code reads it through an `@AGENTS.md` import in `CLAUDE.md`.
- **A guard**: a Claude Code hook. In the prototype it blocks force-pushes, pushes and commits to `main` or `develop`, commands that discard uncommitted work, and edits to workflow and playbook files. In the product it blocks force-pushes and pushes to the production or the staging branch, and it asks before a pull request is merged into production: a release is the one merge that needs the user's word. It applies the same rules to the tools of a GitHub MCP server that merge a pull request or write to a branch.
- **`.agent-playbook.lock`**, which records the version, the options chosen at install and a hash of every installed file and block. Upgrades use it so they never overwrite a local edit by surprise, and the check uses it to spot changes.

## Profiles

| Profile | For | Procedures | Guard |
|---|---|---|---|
| `prototype` | the design sandbox | check-setup, start-work, status, update-branch, preview, open-pr, publish, write-spec, report-issue | yes |
| `product` | the live product | pick-up-ticket, port-from-prototype, ship-to-staging, release, hotfix, mirror-to-prototype | pushes and merges |

## Install

Run it from the root of the repository. It needs Node 18 or later and has no dependencies.

```bash
npx --yes github:FundFluent/agent-playbook#v1.6.0 install prototype
```

From a clone of this repository:

```bash
node /path/to/agent-playbook/bin/agent-playbook.mjs install prototype
```

- `--dry-run` lists what would change and writes nothing.
- `--force` overwrites installed files and blocks that were edited locally.

Install refuses, and changes nothing, when it would overwrite something it did not install or something edited since. It lists each conflict and how to resolve it. A file the project already has under the same name as a procedure is never overwritten, not even with `--force`.

### Options of the product profile

| Option | What it names | When not given |
|---|---|---|
| `--staging-branch <name>` | the branch that deploys staging | `develop` |
| `--production-branch <name>` | the branch that deploys production | `main` |
| `--prototype-repository <owner/name>` | the prototype this product is designed in | none |

```bash
npx --yes github:FundFluent/agent-playbook#v1.6.0 install product --staging-branch staging --prototype-repository owner/prototype
```

The procedures and the rules block are written with these names, and the guard protects the two branches. Pull requests in the prototype repository can then be merged from the product without a question. The lock records all three, so a later install keeps them unless it is given new ones; `--prototype-repository none` takes the prototype off the record. A prototype takes no options: it always works on `develop` and `main`.

### What install touches

| Path | What happens |
|---|---|
| `.claude/skills/<procedure>/SKILL.md` | written; owned by the playbook |
| `.claude/hooks/agent-playbook-guard.mjs` | written; owned by the playbook |
| `AGENTS.md`, `CLAUDE.md` | the block is added or replaced, and the rest of the file is left alone, except a line that repeats the block's `@AGENTS.md` import, which is removed. `AGENTS.md` also gets a Project details section if it has none |
| `.claude/settings.json` | the guard is registered as a hook; other settings are kept |
| `.github/pull_request_template.md` | created only if missing; yours to edit (prototype) |
| `.agent-playbook.lock` | written |

A `CLAUDE.md` that is a symbolic link is left alone, with a warning.

## After installing

1. Fill in the **Project details** section of `AGENTS.md`: the site address, the checks to run, the off-limits files, the contact. It sits outside the block, so the installer never overwrites it. Never put passwords, tokens or keys there.
2. Review the changes and commit them in one pull request.
3. Optionally add the GitHub workflows described below.

## Upgrade

Run install again with the new version tag. Files and blocks unchanged since the last install are updated; ones edited locally are reported as conflicts. Procedures dropped from the profile are removed if they were not edited. The options of the product profile carry over.

## Check

```bash
npx --yes github:FundFluent/agent-playbook#v1.6.0 check
```

It compares every installed file and block with the version recorded in `.agent-playbook.lock`, and checks that the guard is still registered. It exits with 1 when something was changed or is missing. The comparison is against the playbook itself, written with the options in the lock, so editing a hash in the lock does not hide an edited file. Run it from the version the lock names.

When a later release exists, the check says so and prints the command that upgrades; in GitHub Actions that shows as a notice on the run. The notice never changes the result, and when GitHub cannot be reached there is none.

## The guard

Both profiles register `.claude/hooks/agent-playbook-guard.mjs` as a Claude Code `PreToolUse` hook for Bash, PowerShell, Edit, Write, MultiEdit and NotebookEdit, and for four tools of a GitHub MCP server, whatever the server is called: `merge_pull_request`, `push_files`, `create_or_update_file` and `delete_file`. The guard reads the profile from `.agent-playbook.lock`.

In the prototype it denies:

- `git push` with `--force`, `--force-with-lease`, a `+refspec`, `--delete`, a `:refspec`, `--mirror`, `--all`, `--prune` or `--no-verify`;
- pushes to `main` or `develop`, and a bare `git push` while on one of them;
- the GitHub MCP tools `push_files`, `create_or_update_file` and `delete_file` on `main` or `develop`, or with no branch named, since GitHub then writes to the default branch;
- `git commit` on `main` or `develop`, or with `--no-verify`;
- commands that discard uncommitted work: `git reset --hard`, `git clean -f`, `git checkout -- <file>`, `git checkout -f`, `git restore <file>`, `git switch --discard-changes`, `git rm --force`, `git worktree remove --force`, `git stash drop` and `git stash clear`, plus `git checkout -B` and `git switch -C`, which reset a branch;
- `git branch -d` and `-D`;
- `gh run rerun`, `gh workflow run`, and `gh repo delete`, `archive`, `rename` or `edit`;
- changes to `.github/workflows/`, `.agent-playbook.lock`, `.claude/settings.json` and every installed file, through the edit tools or through shell commands such as `>`, `sed -i`, `rm` or `mv`, and in PowerShell `Remove-Item`, `Set-Content`, `Out-File` and their aliases;
- edits that change the agent-playbook block in `AGENTS.md` or `CLAUDE.md`.

Each denial tells the agent what to do instead, for example `git stash push -m "<what>"` rather than discarding changes.

The prototype's own pull requests merge without a question, into `develop` and into `main` alike: the prototype holds invented data, and the publish procedure shows the user what goes live. A pull request in another repository could be the product's, so the guard asks for confirmation before it is merged.

In the product, engineers edit workflows, discard work and delete their own branches as part of the job, so the guard checks pushes and merges only. It denies `--force`, `--force-with-lease`, a `+refspec`, `--mirror`, `--all` and `--prune`, pushes to the production or the staging branch, deleting either of them included, and a bare `git push` while on one of them. The denial names the procedure that changes the branch: ship-to-staging for staging, release or hotfix for production. It denies the GitHub MCP tools `push_files`, `create_or_update_file` and `delete_file` on those two branches, or with no branch named.

One merge in the product needs the user's word: a release into the production branch. The guard asks for confirmation before a merge, and lets through the two kinds that cannot be a release:

- a pull request into the staging branch, which only updates staging, where the team tests first. The guard asks GitHub through `gh` which branch the pull request goes into. In a repository that is neither the product nor its prototype, that branch is `develop`;
- a pull request in the prototype repository named with `--prototype-repository`, whatever branch it goes into.

It asks before every other merge, before one with `--admin`, and whenever `gh` cannot say where the pull request goes (not installed, not signed in, offline). With no lock to say which profile a repository has, it asks before every merge.

These rules cover `gh pr merge`, a `gh api` call that merges, and the GitHub MCP tool `merge_pull_request`. The guard reads the pull request and its repository from the command, following `cd`, `GH_REPO` and the remote `gh` would pick. When a command leaves that open, as `gh pr merge "$PR"` does, or a `cd` that may not have run, it denies the command and tells the agent to write the pull request's web address out. So nobody is asked about a merge into staging because of how it was written, and no release gets through that way. Repositories count as the product or its prototype only on github.com.

The git rules apply to this repository and its worktrees only. On macOS and Windows, which ignore case in file names, `.CLAUDE` counts as `.claude`. If the guard itself fails, it allows the call and shows the error, except for a merge, which it then asks about.

An engineer who needs one of the blocked commands can start Claude Code with the guard off:

```bash
AGENT_PLAYBOOK_GUARD=off claude
```

In PowerShell, set it for the window, then start Claude Code; close the window to turn the guard back on:

```powershell
$env:AGENT_PLAYBOOK_GUARD = 'off'
claude
```

The agent cannot turn it off from inside a session: hooks run in Claude Code's environment, not in the agent's shell.

### On each computer

The guard runs on the computer of each person who uses Claude Code in the repository, on macOS, Linux and Windows alike. Each computer needs:

- **Node 18 or later**, so that `node --version` works in a new terminal. Without Node the hook cannot start, and Claude Code lets every call through: nothing breaks, but nothing is guarded. Avoid Node 22.20.0 on a Mac: started from the Claude desktop app, it takes about half a second longer to start, and every command and file edit waits for it.
- **Claude Code 2.1.139 or later** (`claude --version`). The hook is registered in exec form, so Claude Code starts `node` directly, with no shell in between, and the same entry works everywhere.
- **On Windows, Git for Windows**, since the procedures run `git`. Claude Code then runs commands in Git Bash and can also use PowerShell; without Git for Windows it uses PowerShell alone. The guard reads both.

The first time Claude Code opens the repository, it asks whether to trust the folder. The guard runs only once the folder is trusted.

The guard is a Claude Code hook. Codex, Cursor and other agents get the rules in `AGENTS.md` and the GitHub checks, not the guard.

[SETUP.md](SETUP.md) walks an agent through installing these on a new computer. In a prototype repository, the check-setup procedure checks them, along with the GitHub sign-in, write access and whether the guard runs.

## GitHub workflows

Two templates in [`profiles/prototype/github/`](profiles/prototype/github/), added by hand:

- **`pr-check.yml`** runs `check` on pull requests into `develop`. Copy it to `.github/workflows/`. It takes well under a minute. Keep any project checks you add to it light: a full build on every pull request can use up a free plan's Actions minutes.
- **`deploy-guard.yml`** is a job for the workflow that deploys `main`. It fails the run when a commit since the last successful deploy did not come from a merged pull request into `main`, so a direct push is not deployed. Checking only the newest commit is not enough, because a direct push followed by a normal publish would be carried along. Add the job, then `needs: guard` on the deploy job. If the first run fails on commits from before the guard existed, run it once with `--since <sha of the last good deploy>`.

## Limits

These measures stop accidents. They do not stop someone with write access who sets out to get around them.

- The guard reads command text. Aliases, functions, scripts and commands fed to a shell (`bash script.sh`, `bash <<EOF`) can get through, in Bash and in PowerShell, and so can commands that a variable holds.
- Of the MCP tools, the guard checks only the four GitHub tools named above. Other servers, and GitHub tools with other names, get through, and a file changed on GitHub through these tools is not checked against the protected files.
- The question before a release reaches only sessions opened in the product repository. A session opened in a folder without the playbook has no guard, whatever repository its commands act on.
- Merging into staging and merging the prototype's pull requests are not asked about, so what stops a merge the user did not want there is the rules block and the procedures. A project that wants a go-ahead before every merge into staging says so in its project details.
- `AGENTS.md` is a request; an agent can ignore it.
- The workflows check real commits, but a pull request can change a workflow, and a direct push can change the deploy workflow itself.
- A direct push of exactly the head of an open pull request into `main` passes the deploy guard, because GitHub then marks that pull request as merged.
- Branch protection is the real barrier. On GitHub Free it is available for public repositories only.

## Versions

Releases are tagged `vX.Y.Z`. Pin the tag in the install command. The check and the workflow templates read the version from the lock.

## Layout

| Path | Contents |
|---|---|
| `bin/`, `lib/` | the command-line tool |
| `hooks/` | the guard |
| `skills/` | one folder per procedure |
| `profiles/` | what each profile installs: procedures, blocks, templates |
| `SETUP.md` | setting up a new computer, written for an agent |
| `docs/collaboration-process/` | scripts that build the collaboration guide in Notion |
| `test/` | `npm test`; `.github/workflows/test.yml` runs it on Linux, macOS and Windows |

## License

[MIT](LICENSE)
