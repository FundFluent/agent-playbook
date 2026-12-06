---
name: update-branch
description: Bring the latest develop into the user's feature branch and resolve merge conflicts. Use when the user asks to update or sync their branch, when develop has moved on, when GitHub says the branch is out of date or has conflicts, or the user says "更新分支", "同步 develop", "有衝突", "conflict".
---

# Update the branch with the latest develop

1. Check the branch:
   ```bash
   git status --short --branch
   ```
   On `develop` or `main` there is nothing to update; use start-work instead.
   If there are uncommitted changes, commit them (the open-pr procedure) or set them aside with `git stash push -m "<what>"` first.
2. Merge the latest `develop`. Merge, do not rebase: a rebase rewrites commits that may already be pushed.
   ```bash
   git fetch origin
   git merge origin/develop
   ```
3. If Git reports conflicts, list them with `git status`. For each conflicted file:
   - read both sides and work out what each side meant;
   - keep both intentions where you can, and remove every conflict marker;
   - note what you chose, to tell the user.
   For a lockfile (`pnpm-lock.yaml`, `package-lock.json`, `yarn.lock`), take `develop`'s version with `git checkout --theirs <file>`, then run the install command again.
   If you cannot tell what both sides intended, or the conflict is outside the screens this branch is about, run `git merge --abort` and hand over (see AGENTS.md).
4. Run the checks from the project details and fix what fails.
5. Finish the merge and push:
   ```bash
   git add <each resolved file>
   git commit --no-edit
   git push
   ```
6. Tell the user what came in from `develop`, which conflicts you resolved and how, and that the branch is up to date.
