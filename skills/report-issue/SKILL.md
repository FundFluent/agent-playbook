---
name: report-issue
description: Report a problem the user found in the live product as a ticket for the engineering team, without changing the prototype. Use when the user describes a bug, an error or wrong data in the live product, or says "壞了", "有 bug", "回報問題", "正式站有問題", "urgent".
---

# Report a problem in the live product

1. Do not change the prototype to fix it. The fix belongs in the product repository.
2. Decide with the user whether it is urgent: people are blocked, data is wrong, or a deadline depends on it. Anything else is normal.
3. Draft the ticket:
   - **Title**: start it with `URGENT: ` when it is urgent.
   - **What happened**, and **what was expected**.
   - **Where**: the address and the screen.
   - **When** it happened, and **who** is affected.
   - **Steps to reproduce**, numbered.
   - **Screenshot**, with names, emails and other personal data hidden.
4. Create the ticket in the To Do column of the project board (link in the project details), or give the user the text to paste.
5. When it is urgent, also send the ticket link to the contact in the project details.
6. Until the engineering team confirms the fix is in the prototype's `develop`, do not change the affected screens in the prototype. After that, run update-branch on any branch that touches them.
