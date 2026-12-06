# Set up a computer for a prototype

These steps are for an AI agent, such as Claude Code or Codex, that a person has asked to get their computer ready to work in a prototype repository that uses agent-playbook. The person is often a product manager or designer, not an engineer.

Talk with them in their language, one step at a time, in plain words: what the step is for, and what they will see. If you cannot run commands on their computer, tell them to open this page in an agent that can, such as Claude Code, and stop.

## Ground rules

- Ask before installing anything, and install only from the sources on this page.
- Never ask for, type or read a password, token or one-time code. The person signs in themselves, in their browser, and types any administrator password themselves.
- If a step fails twice, stop and write a message for the person to send to their engineering contact: the step, the command and the exact error.

## 1. Ask for the repository

Ask for the repository's GitHub address, which their engineering contact gave them, and where to keep it. Suggest a `Projects` folder in their home folder.

## 2. Check what is installed

```bash
node --version
git --version
gh --version
```

They need Node 18 or later, Git and the GitHub CLI. On macOS, avoid exactly Node 22.20.0: started from the Claude desktop app, it makes every command and edit wait about half a second. Tell the person what is missing.

## 3. Install the tools

Install only what is missing, with the person's OK for each.

| Tool | macOS | Windows | Linux |
|---|---|---|---|
| Node.js, LTS | `brew install node`, or the installer from https://nodejs.org | `winget install OpenJS.NodeJS.LTS` | the package or installer from https://nodejs.org |
| Git | `xcode-select --install`, or `brew install git` | `winget install Git.Git` | the distribution's package, such as `sudo apt install git` |
| GitHub CLI | `brew install gh`, or the installer from https://cli.github.com | `winget install GitHub.cli` | https://github.com/cli/cli#installation |

- On macOS, use `brew` only if `brew --version` works. Do not install Homebrew for this.
- On Windows, if `winget` is not found, use the installers from https://nodejs.org, https://git-scm.com and https://cli.github.com.

Then run step 2 again. A command that is still not found usually means the agent started before the install, which is common on Windows: ask the person to close and reopen the app or terminal, start a new session and give it this page again. Step 2 shows where to continue.

## 4. Sign in to GitHub

Ask the person to run this in a terminal of their own (Terminal on macOS, PowerShell on Windows), since it asks questions and opens the browser:

```bash
gh auth login
```

They choose GitHub.com, HTTPS, yes to authenticate Git with their GitHub credentials, and login with a web browser. The browser asks for the one-time code the terminal shows; they enter it and approve. Then check:

```bash
gh auth status
```

## 5. Get the repository

```bash
gh repo view <owner>/<repo> --json nameWithOwner,viewerPermission
```

- `WRITE`, `MAINTAIN` or `ADMIN`: go on.
- `READ` or `TRIAGE`, or the repository is not found: write a message for the person to send to their engineering contact, asking for write access for their GitHub username (`gh api user --jq .login`), and stop here.

Then clone it into the folder from step 1:

```bash
gh repo clone <owner>/<repo> "<folder>/<repo>"
```

## 6. Open it in a new session

A session started outside the repository does not load its rules, procedures or guard, so the person starts a new one inside it:

- **Claude Code**: in the desktop app, start a new session and choose the folder; in a terminal, go to the folder and run `claude`. When Claude Code asks whether to trust the folder, they accept: the guard runs only in a trusted folder.
- **Codex or another agent**: open the folder. These agents have no guard, but they follow the rules in `AGENTS.md`.

## 7. Check the setup

In the new session, the person asks the agent to check the setup, for example "check my setup" or "檢查環境". It follows the check-setup procedure, which covers the name and email for commits, write access, the guard and the project board. Tell the person that, and what you installed.
