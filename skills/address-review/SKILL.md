---
name: address-review
description: Read the review comments on the user's open pull request, make the requested changes on the same branch, push them and draft a reply. Use when a reviewer asked for changes, when the pull request has comments to answer, or the user says "review comments", "changes requested", "the engineers left comments", "改 PR 意見", "回覆 review", "PR 被要求修改", "工程師留言".
---

# Address review comments

1. Find the pull request:
   ```bash
   git status --short --branch
   gh pr list --author "@me" --state open
   ```
   Agree with the user which pull request it is. It must be open and come from a `feature/` branch. If it was merged or closed, new changes need a new branch: use start-work.
2. Get onto its branch, up to date. If it is not the current branch, handle uncommitted changes as start-work step 2 describes, then `git switch <branch>`. Then:
   ```bash
   git pull --ff-only
   gh pr view --json number,url,state,reviewDecision,mergeable
   ```
   The pull brings in commits others added, such as suggestions accepted on github.com. If it refuses, stop and hand over (see AGENTS.md). If `mergeable` is `CONFLICTING`, run update-branch first.
3. Read every comment. The first command gives the reviews and the general comments; the second gives the comments on lines of code, and whether each thread is resolved:
   ```bash
   gh pr view <number> --json reviews,comments
   gh api graphql -F owner='{owner}' -F name='{repo}' -F number=<number> -f query='query($owner: String!, $name: String!, $number: Int!) { repository(owner: $owner, name: $name) { pullRequest(number: $number) { reviewThreads(first: 100) { nodes { isResolved path line comments(first: 50) { nodes { author { login } body } } } } } } }'
   ```
   Skip resolved threads.
4. List the open points for the user in plain words: who asked, what they asked for, and the screen or file. Agree with the user what to change for each. When a point is unclear, or needs real data, a new dependency or an off-limits file, do not guess: note it as a question for the reviewer.
5. Make the changes. Run the checks from the project details and fix what fails. For a visual change, check it in the preview (the preview procedure) and take new "after" screenshots.
6. Commit and push to the same branch, following open-pr steps 3 to 6: review the diff, commit in the project's style, and push. The pull request updates itself; do not open a new one.
7. Draft a reply for the pull request: for each point, what changed, or the question for the reviewer. Show it to the user and post it only when they agree:
   ```bash
   gh pr comment <number> --body-file <path to the file>
   ```
   Write the file outside the repository, as open-pr step 7 describes. Do not resolve threads or dismiss reviews: that is the reviewer's call.
8. If there are new screenshots, tell the user to drag them into the pull request on github.com; `gh` cannot attach images. Give the user the link and say what is still open.
