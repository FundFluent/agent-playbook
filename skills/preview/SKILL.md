---
name: preview
description: Run the prototype on this computer, open the screens being changed and take before and after screenshots for the pull request. Use when the user wants to see or try their change, check how a screen looks, or needs screenshots, or says "preview", "run it locally", "open it in the browser", "看畫面", "跑起來", "本機看看", "預覽", "截圖".
---

# Preview on this computer

1. Read **Run locally** in the project details: how to install the dependencies, the command that starts the prototype, the Node version it needs and the address to open. If it is empty, ask the contact in the project details rather than guess.
2. Check `node --version` against the version the project details name. If it is older, tell the user and follow check-setup.
3. Install the dependencies with the command from the project details the first time on this computer, and again after update-branch brought in a change to `package.json` or a lockfile. If installing changes `package.json` or a lockfile, leave that change out of every commit: tell the user, and mention it to the contact.
4. If the address already answers, the prototype is already running: use it. Otherwise start it in the background, so it keeps running while you work (use your tool for long-running processes if you have one), and wait until it says it is ready. If your tools cannot keep a process running, give the user the command to run in a terminal of their own.
5. Go to the screens this branch changes. If you can drive a browser, open the address yourself; otherwise give the user the address and the screens to open.
6. Take the screenshots for the pull request, and save them outside the repository so they are never committed, for example on the user's desktop, named after the screen and "before" or "after":
   - **before**: best taken here before anything changes, right after start-work. If the changes are already made, take them from the published prototype site (address in the project details), which shows the screens as last published.
   - **after**: the same screens in this preview, once the change is done.

   If you cannot drive a browser, ask the user to take them: Cmd+Shift+4 on a Mac, Windows+Shift+S on Windows.
7. If the prototype does not start or a screen shows an error, read the error and fix what this branch caused. After two attempts, stop and hand over (see AGENTS.md) with the exact error.
8. When the user is done, stop the process you started.
