---
name: ship-to-staging
description: 'Take a finished ticket to staging: run the checks, open a pull request into {{staging}}, merge it once its checks pass, test the change on staging, and move the ticket to Ready for QA and then QA Done. Use when the work on a ticket is done, or the user says "上 staging", "合進 {{staging}}", "送測", "ship to staging", "ready for QA".'
---

# Take a ticket to staging

1. Check the branch: a `feature/` branch, never `{{staging}}` or `{{production}}`. For an urgent fix, use hotfix instead. Bring in the latest `{{staging}}` the way this repository does, by merging unless the team rebases:
   ```bash
   git fetch origin
   git merge origin/{{staging}}
   ```
2. Run the checks from the project details and fix what fails.
3. Review every change against `{{staging}}` with `git diff origin/{{staging}}...HEAD`. Stop and ask the user before going on if you find:
   - changes that do not belong to this ticket;
   - prototype-only files: anything with the seam marker or under the mock data folders, both named in the project details;
   - keys, tokens or passwords, or real personal data in test data.
4. Commit in the style of the repository's recent commits (`git log --oneline -10`), and push:
   ```bash
   git push -u origin HEAD
   ```
5. Open the pull request into `{{staging}}`. Write the description to a file outside the repository: the ticket link, the prototype pull request link if the design came from one, what changed, and how to test it, from the acceptance criteria.
   ```bash
   gh pr create --base {{staging}} --title "<what changed>" --body-file <path to the file>
   ```
6. Merge it once its checks pass. Do not wait for the user: staging is where a change gets tested, and a release to production still needs their go-ahead. Wait for the checks first:
   ```bash
   gh pr checks <number> --watch
   ```
   Checks take a few seconds to appear after the pull request opens: if that says none were reported, try once more. If the repository runs no checks on pull requests, the checks from step 2 are the test. Then merge with the team's merge method: `gh pr merge <number>` with `--merge`, `--squash` or `--rebase`.

   Stop instead of merging when:
   - a check fails, or the repository requires a review the pull request does not have. Fix the failure, or tell the user what is missing. Never use `--admin` or turn on auto-merge to get past either;
   - the project details say a merge into staging needs the user's go-ahead;
   - the user asked to see the pull request before it is merged.
7. Watch the staging deploy, where the project details say, until it finishes. If it fails, show the user the failing step and stop.
8. Test the acceptance criteria on staging (address in the project details), then move the ticket to Ready for QA.
9. If the ticket asks for the client's check, draft a comment for the ticket: the staging address and what to check. Test accounts go to the client in a private message, never on the ticket. Post it with the user's go-ahead, and wait for the client's reply.
10. When the checks pass, move the ticket to QA Done. If something needs to change, move it back to Doing and fix it with a new pull request into `{{staging}}`, from step 1.
11. If the design changed while you built it, copy the final screens into the prototype (mirror-to-prototype) and note it on the ticket.
