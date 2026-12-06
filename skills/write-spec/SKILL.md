---
name: write-spec
description: Turn a finished prototype change into a spec and a ticket for the engineering team. Use when a design is approved and should be built in the live product, or the user asks to write a spec, hand over to engineering or create a ticket, or says "寫 spec", "開票", "交給工程", "建 ticket".
---

# Write a spec and open a ticket

1. Collect what changed: the merged pull request (`gh pr view <number> --json title,body,files,url`) or, before it is merged, `git diff origin/develop...HEAD --stat`.
2. Draft the spec in the user's language, with these sections:
   - **Problem**: who needs this, and why.
   - **Screens**: each screen, with its file path and the prototype pull request link.
   - **Behaviour**: what happens on each action, including empty, loading and error states.
   - **Data**: what each number, label and list means in business terms. Ask the user; never guess.
   - **Rules**: permissions, limits and validation.
   - **Out of scope**: what this ticket does not include.
   - **Acceptance criteria**: checks a tester can tick, one per line.
   - **Staging check**: what the user will look at on staging before release.
3. Show the draft, and revise it with the user until they approve it.
4. Create the ticket in the To Do column of the project board (link in the project details), with the spec as its description and the prototype pull request linked. If you cannot reach the board, give the user the title and description to paste.
5. Give the user the ticket link. One ticket per feature.
