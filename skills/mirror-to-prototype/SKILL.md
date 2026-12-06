---
name: mirror-to-prototype
description: Copy the UI part of a product change back into the prototype repository so the prototype does not drift. Use after a product change that alters screens, after an urgent fix, or when the user asks to mirror or sync a change to the prototype, or says "同步到 prototype", "mirror".
---

# Mirror a product change into the prototype

1. List the files the product change touched: `git diff --name-only <base>...HEAD`, or `gh pr view <number> --json files`.
2. Keep only the UI part: screens, components, styles and text. Leave out API calls, server code and configuration.
3. In the prototype checkout (path in the project details), start from its latest `develop`:
   ```bash
   git -C <prototype> switch develop
   git -C <prototype> pull --ff-only origin develop
   git -C <prototype> switch -c mirror/<ticket>
   ```
4. Copy each file to the same path. For a file that carries the prototype's seam marker, apply the change by hand and keep the seam.
5. If the screens need new data, add invented data to the prototype's mock folders. Then open the screen and check that the mock answers the way the screen expects: a mock that ignores a parameter looks fine and shows the wrong thing.
6. Run the prototype's checks and open a pull request into the prototype's `develop`. With the user's go-ahead, add its link to the ticket.
7. If you skip the mirror, say so on the ticket, with the user's go-ahead, so it can be tracked.
