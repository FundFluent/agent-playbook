---
name: start-work
description: Start a new piece of work in the prototype on a fresh feature branch from the latest develop. Use when the user wants to begin a new screen, change or idea, says "start", "new task", "開始做", "開新分支", "我想改這個畫面", or is on develop or main and asks to change something.
---

# Start a new piece of work

1. Check where the user is:
   ```bash
   git status --short --branch
   ```
2. If there are uncommitted changes, ask the user which of these they want, and do it:
   - keep them with the work they belong to: commit them on the current branch first (the open-pr procedure);
   - bring them into the new work: `git stash push -m "carry to <name>"` now, and `git stash pop` after step 5;
   - set them aside for later: `git stash push -m "set aside: <what>"`.
   Never delete them.
3. Get the latest `develop`:
   ```bash
   git switch develop
   git pull --ff-only origin develop
   ```
   If the pull refuses because it is not a fast-forward, stop and hand over (see AGENTS.md).
4. Agree a short name with the user, in lowercase words joined by hyphens, for example `class-list-filters`. Check that it is free:
   ```bash
   git branch --list "feature/<name>"
   git ls-remote --heads origin "feature/<name>"
   ```
   If either command prints anything, pick another name.
5. Create the branch:
   ```bash
   git switch -c feature/<name>
   ```
6. Remind the user to take "before" screenshots of the screens they will change; the pull request needs them. If you can drive a browser, offer to take them.
7. Tell the user in plain words: the branch name, that it starts from the latest `develop`, and what comes next.
