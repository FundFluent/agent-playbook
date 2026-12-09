---
name: check-setup
description: 'Check that this computer is ready to work in the prototype, and help fix what is missing: Node, Git, the GitHub CLI and its sign-in, write access to this repository, the name and email for commits, the Claude Code version, the guard and the project board. Use on a new computer, after cloning or first opening the repository, when a command fails because a tool is missing, or when the user says "check my setup", "set up my computer", "command not found", "檢查環境", "設定電腦", "新電腦", "裝好了嗎", "指令找不到".'
---

# Check the setup

This procedure checks first and changes nothing until the user agrees. Never ask for, type or read a password, token or one-time code: the user signs in themselves, in their browser.

1. Run each command and note what it prints. They work in Bash and in PowerShell:
   ```bash
   node --version
   git --version
   gh --version
   gh auth status
   git config user.name
   git config user.email
   claude --version
   ```
2. Judge each line:
   - **Node**: 18 or later, and at least the version that **Run locally** in the project details names, if it names one. Without Node the guard cannot start, and Claude Code then lets every command through. On macOS, avoid exactly 22.20.0: started from the Claude desktop app, it makes every command and edit wait about half a second.
   - **Git**: any version.
   - **GitHub CLI**: installed, and `gh auth status` shows an account signed in to github.com.
   - **Name and email for commits**: both set. Without them the first commit fails.
   - **Claude Code**: 2.1.139 or later. If `claude` is not found, you may be running in the Claude desktop app, which brings its own Claude Code; skip this line.
3. Check access to this repository:
   ```bash
   gh repo view --json nameWithOwner,viewerPermission
   ```
   `WRITE`, `MAINTAIN` or `ADMIN` can push branches. `READ` or `TRIAGE` cannot: write a message for the user to send to the contact in the project details, asking for write access for their GitHub username (`gh api user --jq .login`).
4. In Claude Code, test the guard. Tell the user first that this is a test that deletes nothing, in case Claude Code asks them to approve it. Check that `git branch --list agent-playbook-guard-check` prints nothing, so no branch has that name, then run:
   ```bash
   git branch -d agent-playbook-guard-check
   ```
   - Blocked, with a reason that starts with `agent-playbook:`: the guard works.
   - Git says the branch is not found: the guard is not running. If Node is missing, fix that first. Otherwise ask the user to start a new Claude Code session in this folder and accept when it asks whether to trust the folder, then test again. If it still is not blocked, hand over (see AGENTS.md).

   In another agent, skip this step and tell the user the guard runs in Claude Code only; the rules in AGENTS.md still apply.
5. Check the project board in the project details:
   - A GitHub project: `gh auth status` must list the `project` scope. If it does not, ask the user to run `gh auth refresh -s project` and finish in their browser.
   - Trello, Jira, Linear or another tool: check whether you have a tool or connector for it. Without one, write-spec and report-issue give the user the text to paste, which still works.
6. Show the user a short table: each item, what you found and what to do. Then fix the gaps one at a time, each with their OK:
   - **A missing or outdated tool**: install it as the "Install the tools" table in https://github.com/FundFluent/agent-playbook/blob/main/SETUP.md says. If you cannot open web pages, give the user that link. After installing, the user opens a new terminal or starts a new session, and you run step 1 again.
   - **Not signed in to GitHub**: ask the user to run `gh auth login` in a terminal of their own, choose GitHub.com, HTTPS and the web browser, and let it set up Git when it asks.
   - **No name or email**: ask the user for the name to show on their commits. For the email, suggest GitHub's private address, `<id>+<username>@users.noreply.github.com`; `gh api user --jq '.id, .login'` prints the id and the username. Set both for this repository only:
     ```bash
     git config user.name "<name>"
     git config user.email "<email>"
     ```
7. When every line is fine, tell the user the computer is ready and suggest start-work.
