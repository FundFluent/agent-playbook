---
name: status
description: Report where the user is in the prototype workflow and recommend one next step, changing nothing. Use when the user asks "where am I", "what's next", "status", "現在在哪", "下一步要做什麼", "我的 PR 呢", or seems lost after a break.
---

# Where am I

This procedure only reads. It changes nothing.

1. Gather the facts:
   ```bash
   git status --short --branch
   git fetch --prune origin
   git rev-list --left-right --count origin/develop...HEAD
   gh pr list --author "@me" --state open --json number,title,url,mergeable,reviewDecision
   gh pr view --json number,title,state,url,mergeable
   ```
   The `rev-list` line prints two numbers: commits on `develop` that this branch does not have yet, then commits on this branch that `develop` does not have. `gh pr view` fails when the branch has no pull request; that is fine.
2. Tell the user, in plain words:
   - which branch they are on, and whether it has uncommitted changes;
   - whether `develop` has moved on since the branch started;
   - their open pull requests, with links, whether each can be merged, and whether a reviewer asked for changes.
3. Recommend exactly one next step, and the procedure that does it:
   - on `develop` or `main`: start-work;
   - the work looks done but is not committed: open-pr;
   - a reviewer asked for changes (`reviewDecision` is `CHANGES_REQUESTED`): address-review;
   - `develop` has new commits: update-branch;
   - a pull request was merged and should appear on the prototype site: publish;
   - the design is approved: write-spec.

If `gh` is not installed or not signed in, skip the pull request part, say so, and suggest check-setup.
