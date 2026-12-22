---
name: open-pr
description: Commit the user's prototype changes, push the branch and open a pull request into develop with the changed screens and before and after screenshots. Use when the user says the change is done, or asks to save, commit, push, submit or open a pull request, or says "開 PR", "送出", "commit", "push", "我改好了".
---

# Commit, push and open a pull request

1. Check the branch:
   ```bash
   git status --short --branch
   ```
   It must be a `feature/` branch. On `develop` or `main`, stop and use start-work: it can carry the changes over.
2. Check whether `develop` has moved on:
   ```bash
   git fetch origin
   git rev-list --count HEAD..origin/develop
   ```
   If that prints more than 0, run update-branch first.
3. Review every change with `git status` and `git diff`. Stop and ask the user before going on if you find:
   - files unrelated to this change, or editor and system files such as `.DS_Store`;
   - a `.env` file, or anything that looks like a key, token or password;
   - a change to `package.json` or a lockfile;
   - real names, personal data or addresses of live systems;
   - an off-limits file, anything under `.github/workflows/`, or an agent-playbook file.
4. Run the checks from the project details and fix what fails.
5. Commit in the style of the project's recent commits (`git log --oneline -10`), in plain words without quotes, backticks or `$`: Bash and PowerShell read those differently. Stage files by name, never with `git add -A` or `git add .`:
   ```bash
   git add <file> <file>
   git commit -m "<message>"
   ```
6. Push:
   ```bash
   git push -u origin HEAD
   ```
7. If `gh pr view` shows that this branch already has an open pull request, the push in step 6 updated it: skip to step 8. Otherwise open the pull request into `develop`. With the Write tool, write the description to a file outside the repository, for example `pr-body.md` in the system's temporary folder (`/tmp` on macOS and Linux; on Windows, the folder that `$env:TEMP` names). Follow the repository's template (`.github/pull_request_template.md`) if there is one: what changed, and each screen with its file path. Keep the title free of quotes and backticks.
   ```bash
   gh pr create --base develop --title "<what changed>" --body-file <path to the file>
   ```
   If `gh` is not available, give the user the compare link instead: `https://github.com/<owner>/<repo>/compare/develop...feature/<name>`.
8. `gh` cannot attach images. Tell the user to open the pull request on github.com and drag the before and after screenshots into the description (the preview procedure takes them). Never say the screenshots were added.
9. Give the user the link and the checklist to go through before merging:
   - it works in the local preview (the preview procedure);
   - the pull request contains only this change;
   - the screenshots are in.
   Merge only when the user asks, with `gh pr merge --merge`. An engineer may have told you that their own pull requests here can be merged without asking: for them, merge once the checks pass.
