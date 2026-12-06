"""A generic collaboration process (an SOP) for clients: English and Traditional Chinese here, Simplified Chinese in content_cn.py.

Shared with every client, so it names no product, company or person. Project-specific details (repository,
prototype addresses, demo accounts, board, contact) are sent by the engineering team at the start of each project.
"""
from notion_build import bullets, h2, h3, image, numbered, p, prompt, table


def page(lang, up, en_url=None):
    if lang == 'zh-cn':
        from content_cn import chinese_simplified
        return chinese_simplified(up)
    return english(up) if lang == 'en' else chinese(up, en_url)


def step(who, when):
    return bullets(f'**Who:** {who}', f'**When:** {when}')


def zh_step(who, when):
    return bullets(f'**誰：** {who}', f'**何時：** {when}')


def english(up):
    title = 'Collaboration Process: From Prototype to Production'
    items = [
        p('**Owner:** Engineering team · **Last updated:** 5 December 2026 · **Review:** every quarter'),

        h2('1. Purpose'),
        p('This document describes how you and your team, such as product managers and designers, work with the engineering '
          'team to take a feature from an idea to production. You design and try out screens in a prototype with an AI coding agent. The '
          'engineering team then builds the agreed feature into the product, tests it and releases it.'),

        h2('2. Scope'),
        p('**Covered:** changes designed in the prototype, publishing the prototype site, the hand-off to the engineering '
          'team through a ticket, how a feature reaches staging and production, and urgent fixes to the live product.'),
        p('**Not covered:** the product\'s code, hosting, data and security. Only the engineering team works on those.'),

        h2('3. Git basics and key terms'),
        h3('How Git works'),
        p('Git records every version of every file in a project. GitHub stores that history online so a team can share it.'),
        bullets(
            'The **repository** is the project folder plus its full history.',
            'You work on a **branch**, your own copy of the project, so your changes don\'t affect anyone else.',
            'A **commit** saves a version of your changes on your branch; a **push** uploads your commits to GitHub.',
            'A **pull request** asks to merge your branch into another branch, such as `develop`. Others can review it first.',
            'A **merge** applies the changes. In the prototype, merging `develop` into `main` updates the prototype site.',
        ),
        p('Your AI agent runs the Git commands when you ask in plain language (the prompts are in [section 7](#7)). You review and '
          'merge pull requests on github.com.'),
        h3('Learning resources'),
        bullets(
            '[Hello World](https://docs.github.com/en/get-started/start-your-journey/hello-world) (GitHub Docs): create a '
            'repository, a branch, a commit and a pull request in the browser.',
            '[Introduction to GitHub](https://github.com/skills/introduction-to-github) (GitHub Skills): an interactive course '
            'that runs in your own GitHub account.',
            '[About pull requests](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/about-pull-requests) '
            '(GitHub Docs).',
            '[Pro Git](https://git-scm.com/book/en/v2) (free book): chapters 1 to 3 cover everything this process uses.',
        ),
        h3('Key terms'),
        table([
            ['Term', 'Meaning'],
            ['AI coding agent', 'An app that reads and changes code on your computer when you ask in plain language, such '
                                'as Claude Code, Cursor or Codex.'],
            ['Prototype', 'A copy of the product\'s screens that runs on invented data, so you can change it freely.'],
            ['Repository (repo)', 'A project\'s files and their full history, stored on GitHub. The prototype has one '
                                  'repository; the product has its own.'],
            ['GitHub', 'The website where repositories are stored and where changes are reviewed and merged.'],
            ['Branch', 'A separate line of work. Changes on your branch affect no one else until they are merged.'],
            ['`develop`', 'The shared branch where finished work is collected.'],
            ['`main`', 'In the prototype, the branch the prototype site shows. In the product, the branch running in production.'],
            ['Commit, push', 'Save a snapshot of your changes (commit) and upload it to GitHub (push).'],
            ['Pull request (PR)', 'A request to merge one branch into another. **Base** is the branch you merge into; '
                                  '**compare** is the branch with your changes.'],
            ['Merge', 'Combine one branch into another.'],
            ['Merge conflict', 'Two branches changed the same lines, so someone (usually your agent) decides what to keep.'],
            ['Deploy', 'Put a version of the software online.'],
            ['Publish', 'Update the prototype site by merging `develop` into the prototype\'s `main`. A deploy then runs '
                        'automatically.'],
            ['GitHub Actions', 'Jobs GitHub runs automatically, such as the deploy after a merge into `main`.'],
            ['Workflow run', 'One run of a GitHub Actions job, such as one deploy. Each run has its own page and link.'],
            ['Spec', 'A written description of a feature: what it does, for whom, and how to check that it is done.'],
            ['Staging', 'A test copy of the real product, where the engineering team checks features before release.'],
            ['Production', 'The live product your users use.'],
            ['Release', 'Putting a feature into production. Only the engineering team releases.'],
            ['QA', 'Quality assurance: checking that a feature works as specified.'],
            ['Ticket, project board', 'A ticket describes one piece of work. The project board shows every ticket in '
                                      'columns by status.'],
            ['localhost', 'An address that works only on your own computer, used for previews.'],
        ]),

        h2('4. Roles and responsibilities'),
        table([
            ['Activity', 'Done by', 'Consulted', 'Informed'],
            ['Build screens in the prototype and merge them into `develop`', 'You, with your AI agent',
             'Engineering team, if you\'re unsure', 'None'],
            ['Publish the prototype site', 'You', 'Engineering team, if the commit list includes work that isn\'t yours', 'None'],
            ['Write the spec and open the ticket', 'You', 'Engineering team', 'None'],
            ['Review the ticket and agree priority and timing', 'Engineering team', 'You', 'You'],
            ['Build the feature in the product and test it on staging', 'Engineering team', 'You', 'You'],
            ['Check the feature on staging (optional)', 'You', 'Engineering team', 'Engineering team'],
            ['Release to production', 'Engineering team', 'You, to agree the date', 'You'],
            ['Fix urgent issues and copy the fix into the prototype', 'Engineering team', 'You', 'You'],
        ]),
        p('Consulted: asked for input before the work. Informed: told when the work is done, usually on the ticket.'),
        p('**Contacting the engineering team:** your contact and chat channel are agreed at the start of the project. Use '
          'the project board for anything that needs tracking, and the chat channel for quick questions.'),

        h2('5. Environments'),
        table([
            ['', 'Prototype', 'Staging', 'Production'],
            ['What it is', 'A copy of the product\'s screens on invented data', 'A test copy of the real product',
             'The live product your users use'],
            ['Who changes it', 'You (with your AI agent) and the engineering team', 'The engineering team', 'The engineering team'],
            ['How it updates', 'Merging `develop` into the prototype\'s `main` (publishing). The site updates within a few minutes.',
             'Merging into the product\'s `develop`', 'Merging into the product\'s `main`, on a date agreed with you'],
            ['Data', 'Invented. Changes you make on screen may reset when you reload', 'Test data', 'Real data'],
        ]),
        p('In the prototype, `develop` updates nothing online; only `main` updates the site. In the product, `develop` '
          'updates staging and `main` updates production.'),
        h3('Project details'),
        p('At the start of each project, the engineering team sends you:'),
        bullets(
            'the link to the prototype repository;',
            'the address of the prototype site;',
            'the name of the deploy workflow on GitHub;',
            'the demo accounts, what each one shows, and their password (sent privately);',
            'the link to the project board;',
            'your contact and chat channel.',
        ),

        h2('6. Process overview'),
        image(up['overview'], 'Figure 1. You work in the prototype and the engineering team works in the product. A ticket connects the two.'),
        numbered(
            'Get access to the prototype repository and the project board (once).',
            'Start a branch from the latest `develop`.',
            'Build and preview your change on your computer.',
            'Open a pull request into `develop` and merge it.',
            'Publish the prototype site, if you want the change online (optional).',
            'Write the spec and open a ticket.',
            'The engineering team builds the feature in the product, tests it on staging and releases it.',
        ),
        p('Prototype changes never reach the product by themselves. The engineering team builds each feature in the product '
          'from your ticket, reuses your prototype screens where they fit, and adds the real data, permissions and tests that '
          'the prototype only imitates.'),
        image(up['branches'], 'Figure 2. Branches in the prototype repository. Only a merge into main updates the prototype site.'),

        h2('7. Detailed steps'),
        h3('Before you start'),
        bullets(
            'A computer where you can install apps.',
            'An account with an AI coding agent.',
            'A GitHub account.',
            'An account with the project board tool, such as Trello or Linear. The invitation email lets you create one.',
        ),

        h3('Step 1. Get access (once)'),
        step('You.', 'Before your first change.'),
        numbered(
            'Send your GitHub username to the engineering team. They invite you to the prototype repository and the project '
            'board, and send you the project details ([section 5](#5)).',
            'Accept the GitHub invitation from the email GitHub sends you.',
            'Accept the project board invitation. Each project has one board. It is on Trello for now, and can move to Linear '
            'or another tool if the team prefers.',
            'Install your AI coding agent and ask it to set up the prototype. Replace the text in angle brackets:',
        ),
        prompt('Sign me in to GitHub on this computer, clone <prototype repository link>, install what it needs, and read the '
               'README and any instructions for AI agents (such as CLAUDE.md or AGENTS.md) before changing anything.'),
        p('The agent opens a browser window for you to sign in to GitHub, then downloads the prototype and installs its tools. '
          'The instructions file tells AI agents the repository\'s rules, such '
          'as "use invented data only".'),
        p('**Output:** a working copy of the prototype on your computer, and access to the project board.'),

        h3('Step 2. Start a session and a branch'),
        step('You, through your AI agent.', 'At the start of each piece of work.'),
        numbered(
            'Open your AI agent in the prototype folder. If you\'re unsure where it is, ask the agent. Some agents read the '
            'repository\'s instructions at the start of every session; if yours doesn\'t, ask it to read them each time.',
            'Ask the agent to start a branch:',
        ),
        prompt('Switch to develop, pull the latest changes, and create a new branch called feature/<short-name> for this work.'),
        p('Name the branch after the change, for example `feature/search-filters`. Before you change anything, take a '
          'screenshot of each screen you plan to change, on the prototype site or in a local preview ([Step 3](#step-3)), so your pull '
          'request can show before and after. Save the screenshots on your computer; you give them to your agent in [Step 4](#step-4).'),
        p('**Output:** a new branch based on the latest `develop`, and "before" screenshots.'),

        h3('Step 3. Build and preview'),
        step('You, through your AI agent.', 'While you work.'),
        p('Describe the screen or behaviour you want, as you would brief a designer. The agent edits the code. To see the '
          'result, ask:'),
        prompt('Start the prototype on this computer and tell me which address to open.'),
        p('The address usually starts with `http://localhost` and works only on your computer. Sign in with a demo account.'),
        p('**Output:** the changed screens running on your computer.'),

        h3('Step 4. Open and merge a pull request into develop'),
        step('You.', 'When the change is ready to share.'),
        prompt('Commit the changes with a clear message, push the branch, and open a pull request into develop. In the '
               'description, list the screens that changed and add before and after screenshots.'),
        p('To give your agent screenshots, drag them into its chat window or tell it which folder they are in.'),
        p('To open it yourself on github.com instead: go to the repository, select **Pull requests**, then **New pull '
          'request**. Check that **base** is `develop` (1) and **compare** is your branch (2), then select **Create pull '
          'request** (3).'),
        image(up['compare'], 'Figure 3. Opening a pull request into develop. The orange note means your branch and develop '
                             'changed the same lines; see [section 9](#9).'),
        p('Merge when all three are true:'),
        bullets(
            'The changed screens work in your local preview.',
            'Your agent confirms that the pull request contains only this change.',
            'The description lists the changed screens, with screenshots.',
        ),
        p('To merge, select **Merge pull request**, then **Confirm merge**. If you\'re unsure, ask the engineering team to '
          'review it first.'),
        p('**Output:** your change is in `develop`.'),

        h3('Step 5. Publish the prototype site (optional)'),
        step('You.', 'When you want the prototype site to show what is in `develop`.'),
        numbered(
            'Open a pull request with **base** `main` and **compare** `develop`, titled for example '
            '`publish: search filters (12 Dec)`.',
            'Open its **Commits** tab (the commit list). Publishing puts everything in `develop` online, including work other '
            'people have merged. Each commit shows who made it: if you see commits by someone else, or your own work that '
            'isn\'t finished, ask the engineering team before you continue.',
            'Merge it. The deploy starts automatically.',
            'Open the repository\'s **Actions** tab and select the deploy workflow (its name is in your project details). A yellow dot means the deploy is running; '
            'a green tick means the site is updated, usually within a few minutes; a red cross means it failed.',
        ),
        image(up['release'], 'Figure 4. A merged publish pull request: into main from develop.'),
        image(up['actions'], 'Figure 5. Each publish starts a deploy. A green tick means the site is live.'),
        p('If the deploy fails, or is still running after 15 minutes, send the link of the workflow run to the engineering '
          'team in your chat channel. You can also ask your agent to publish:'),
        prompt('Open a pull request from develop into main titled "publish: <what changed> (<date>)". Show me its list of '
               'commits before merging. After I confirm, merge it and tell me when the deploy in GitHub Actions has finished.'),
        p('**Output:** the prototype site shows your change.'),

        h3('Step 6. Write the spec and open a ticket'),
        step('You, through your AI agent.', 'After your pull request into `develop` is merged ([Step 4](#step-4)). Publishing ([Step 5](#step-5)) '
                                            'is optional, but lets the engineering team see the change online.'),
        prompt('Write a spec of the change on this branch for the engineering team. Answer these questions: what problem it '
               'solves and for whom; which screens change (with their file paths); what happens step by step, including '
               'empty screens and errors; what each piece of data means in our business; which rules and special cases '
               'apply; what is out of scope for now; and which checks must pass for it to count as done (the acceptance '
               'criteria). Then create a ticket in the To Do column of our project board with the spec, the link to the pull '
               'request into develop, and the screenshots.'),
        p('When the agent asks what the data means, answer in business terms, for example "an active user is someone who '
          'signed in within the last 30 days". The engineering team works out where the data comes from. If your agent '
          'can\'t reach the project board, create the ticket yourself and paste the spec into its description. If you want '
          'to check the feature on staging before it is released, say so in the ticket.'),
        p('**Output:** a ticket in **To Do** with the spec, the pull request link and screenshots.'),

        h3('Step 7. Build, test and release in the product'),
        step('Engineering team.', 'After you open the ticket.'),
        image(up['product'], 'Figure 6. The ticket moves across the board as the work progresses.'),
        numbered(
            'The team reviews the ticket, asks questions on it if anything is unclear, and agrees the priority and timing '
            'with you. The ticket moves to **Doing** when work starts.',
            'The team builds the feature in the product, starting from the product\'s `develop`, and reuses your prototype '
            'screens where they fit.',
            'The team merges into the product\'s `develop`, which updates staging, and tests the feature there. The ticket '
            'moves to **Ready for QA**.',
            'If you asked in the ticket to check the feature, the team sends you the staging address and a test account, and '
            'the release waits for your comment on the ticket. Otherwise the team moves on after its own test. The ticket '
            'moves to **QA Done**, or back to **Doing** if something needs to change.',
            'The team agrees a release date with you, merges into the product\'s `main`, and moves the ticket to **Released**.',
            'Once you confirm on the ticket that the feature works in production, the team moves it to **All Set**.',
        ),
        p('If the design changes while the team builds or tests the feature, the team copies the final screens back into '
          'the prototype\'s `develop` and notes it on the ticket.'),
        table([
            ['Board column', 'Meaning'],
            ['Backlog', 'Ideas not scheduled yet'],
            ['To Do', 'New tickets waiting for review'],
            ['Doing', 'Being built'],
            ['Ready for QA', 'Tested by the engineering team on staging; ready for your check if you asked for one'],
            ['QA Done', 'Checked, waiting for release'],
            ['Released', 'In production'],
            ['All Set', 'Released and confirmed by you'],
        ]),
        p('The engineering team moves tickets between columns. Follow your ticket to get a notification at each move (Watch '
          'in Trello, Subscribe in Linear). Column names can differ slightly between boards; the order stays the same.'),
        p('**Output:** the feature in production, and the ticket in **All Set**.'),

        h2('8. Urgent fixes'),
        p('An issue is urgent when the live product is broken, shows wrong information, or stops people from working. '
          'Problems that aren\'t urgent go in a normal ticket instead (see [section 9](#9)). New features always start in the '
          'prototype.'),
        image(up['hotfix'], 'Figure 7. Urgent fixes go into the product first. The engineering team copies them into the prototype afterwards.'),
        numbered(
            'Open a ticket whose title starts with **URGENT:**, and send the link to your contact. Describe the problem and '
            'add a screenshot. Hide names and other personal data in screenshots of the live product. Don\'t change the '
            'prototype for it.',
            'The engineering team fixes it in the product, tests it on staging and releases it to production.',
            'The engineering team copies the same screen change into the prototype\'s `develop` and comments on the ticket '
            'when it\'s done. The prototype site shows it after the next publish, by you or the engineering team.',
            'Start your next piece of work from the latest `develop` ([Step 2](#step-2)), so it includes the fix. If you have a branch '
            'open, ask your agent: "Update my branch with the latest develop."',
        ),

        h2('9. Exceptions'),
        table([
            ['Situation', 'What to do'],
            ['You merged into `develop`, but the prototype site didn\'t change.',
             'In the prototype, only `main` updates the site. Publish ([Step 5](#step-5)).'],
            ['GitHub says "Can\'t automatically merge".',
             'Your branch and `develop` changed the same lines. Ask your agent: "Update my branch with the latest develop, '
             'resolve the conflicts, push the branch, and tell me what you chose." Check the preview again before you merge.'],
            ['The deploy shows a red cross, or runs for more than 15 minutes.',
             'Don\'t re-run it. Open the workflow run, copy the page address and send it to the engineering team in your '
             'chat channel.'],
            ['A publish broke the prototype site.', 'Tell the engineering team. They will reverse the publish.'],
            ['A problem in the live product that isn\'t urgent.',
             'Open a normal ticket in **To Do** with a description and a screenshot (personal data hidden). No prototype '
             'change is needed.'],
            ['You want to preview without publishing.',
             'Run it on your computer ([Step 3](#step-3)). The engineering team can also build a private preview of a branch on request.'],
            ['You need to change a screen the engineering team is working on (tickets in **Doing**).',
             'Comment on that ticket first. For an urgent fix, wait until the team confirms the fix is in the prototype\'s '
             '`develop`, then update your branch.'],
            ['You want to change a feature after opening its ticket.',
             'Comment on the ticket any time before it reaches **Released**. After that, open a new ticket.'],
            ['You want to keep working while the engineering team builds your ticket.',
             'Start a new branch from the latest `develop`.'],
        ]),

        h2('10. Rules'),
        p('**Always**'),
        bullets(
            'Start each piece of work from the latest `develop`.',
            'Keep one feature per branch, per pull request and per ticket.',
            'Check the commit list before you publish.',
            'Hide personal data in screenshots of the live product.',
            'Tell the engineering team when a deploy fails.',
        ),
        p('**Never**'),
        bullets(
            'Commit or push to the prototype\'s `main` directly. It changes only through a publish pull request from `develop`.',
            'Connect the prototype to live systems, or put real names or personal data in it.',
            'Change a screen the engineering team is fixing urgently before they confirm the fix is in the prototype\'s '
            '`develop`.',
            'Share the demo password outside private messages. Keep it out of tickets, pull requests and group chats.',
        ),
    ]
    return title, None, items


def chinese(up, en_url):
    title = '協同開發流程：從 Prototype 到正式上線'
    items = [
        p('**負責人：** 開發團隊・**最後更新：** 2026 年 12 月 5 日・**檢視週期：** 每季'),

        h2('1. 目的'),
        p('這份文件說明你和你的團隊（例如產品經理、設計師）怎麼跟技術開發團隊合作，把一個功能從構想做到正式上線。你用 AI coding agent 在 '
          'prototype 設計、試用畫面；開發團隊再把確認的功能做進正式產品、測試並上線。'),

        h2('2. 範圍'),
        p('**包含：** 在 prototype 設計的改動、發佈 prototype 網站、用票交接給開發團隊、功能怎麼上 staging 和正式站，'
          '以及正式產品的臨時修正。'),
        p('**不包含：** 正式產品的程式碼、主機、資料和資安，這些只由開發團隊處理。'),

        h2('3. Git 入門與名詞解釋'),
        h3('Git 怎麼運作'),
        p('Git 會記錄專案裡每個檔案的每個版本，GitHub 把這些歷史存在網路上，讓團隊共用。'),
        bullets(
            '**Repository（repo）** 是專案資料夾加上它的完整歷史。',
            '你在 **branch（分支）** 上工作，這是你自己的一份專案複本，改動不會影響別人。',
            '**commit** 把改動存成一個版本；**push** 把你的 commit 上傳到 GitHub。',
            '**Pull request（PR）** 申請把你的分支合併進另一個分支，例如 `develop`，合併前別人可以先看。',
            '**merge（合併）** 會套用這些改動。在 prototype 裡，把 `develop` 合併進 `main` 就會更新 prototype 網站。',
        ),
        p('你用白話跟 AI agent 說，它會替你執行 Git 指令（指令範例在[第 7 節](#7)）。PR 的審閱和合併在 github.com 上進行。'),
        h3('學習資源'),
        bullets(
            '[Hello World](https://docs.github.com/en/get-started/start-your-journey/hello-world)（GitHub 官方文件，英文）：'
            '在瀏覽器裡建立 repo、分支、commit 和 PR。',
            '[Introduction to GitHub](https://github.com/skills/introduction-to-github)（GitHub Skills，英文）：在你自己的 GitHub '
            '帳號裡進行的互動課程。',
            '[About pull requests](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/about-pull-requests)'
            '（GitHub 官方文件，英文）：PR 的完整說明。',
            '[Pro Git 繁體中文版](https://git-scm.com/book/zh-tw/v2)（免費電子書）：第 1 到 3 章涵蓋這套流程用到的所有內容。',
        ),
        h3('名詞解釋'),
        table([
            ['名詞', '意思'],
            ['AI coding agent', '用白話下指令，就能讀取、修改你電腦上程式碼的應用程式，例如 Claude Code、Cursor 或 Codex。'],
            ['Prototype', '產品畫面的複本，只跑假資料，所以可以放心修改。'],
            ['Repository（repo）', '一個專案的所有檔案和完整歷史，存放在 GitHub。prototype 有一個 repo，正式產品有自己的 repo。'],
            ['GitHub', '存放 repo 的網站，也是審查、合併改動的地方。'],
            ['Branch（分支）', '一條獨立的工作線。合併之前，你分支上的改動不會影響任何人。'],
            ['`develop`', '共用的分支，完成的工作都集中在這裡。'],
            ['`main`', '在 prototype 裡，是 prototype 網站顯示的分支；在正式產品裡，是正式站跑的分支。'],
            ['Commit、Push', '把改動存成一個版本（commit），再上傳到 GitHub（push）。'],
            ['Pull request（PR）', '申請把一個分支合併進另一個分支。**base** 是要合併進去的分支，**compare** 是有你改動的分支。'],
            ['Merge（合併）', '把一個分支併進另一個分支。'],
            ['Merge conflict（衝突）', '兩個分支改到同樣的地方，需要有人（通常是你的 agent）決定保留哪個。'],
            ['部署（deploy）', '把某個版本的軟體放到網路上。'],
            ['發佈（publish）', '把 `develop` 合併進 prototype 的 `main`，更新 prototype 網站。之後會自動部署。'],
            ['GitHub Actions', 'GitHub 自動執行的工作，例如合併進 `main` 之後的部署。'],
            ['Workflow run', 'GitHub Actions 的一次執行，例如一次部署。每次執行都有自己的頁面和連結。'],
            ['規格（spec）', '描述一個功能的文件：做什麼、給誰用、怎樣算完成。'],
            ['Staging', '正式產品的測試版，開發團隊在上線前在這裡檢查功能。'],
            ['Production（正式站）', '你的使用者正式使用的產品。'],
            ['上線（release）', '把功能放上正式站，只由開發團隊執行。'],
            ['QA', '品質驗收：確認功能符合規格。'],
            ['票、專案看板', '一張票描述一項工作；專案看板把所有票依狀態分欄排列。'],
            ['localhost', '只在你自己電腦上能開的網址，用來預覽。'],
        ]),

        h2('4. 角色與分工'),
        table([
            ['工作', '由誰執行', '事先諮詢', '事後告知'],
            ['在 prototype 做畫面並合併進 `develop`', '你（搭配 AI agent）', '沒把握時問開發團隊', '無'],
            ['發佈 prototype 網站', '你', 'commit 清單裡有別人的工作時，問開發團隊', '無'],
            ['寫規格、開票', '你', '開發團隊', '無'],
            ['審閱票，商定優先順序和時程', '開發團隊', '你', '你'],
            ['在正式產品實作並在 staging 測試', '開發團隊', '你', '你'],
            ['在 staging 驗收（可選）', '你', '開發團隊', '開發團隊'],
            ['上正式站', '開發團隊', '你（商定日期）', '你'],
            ['修緊急問題並同步回 prototype', '開發團隊', '你', '你'],
        ]),
        p('事先諮詢：開始前要問意見。事後告知：完成時要通知，通常寫在票上。'),
        p('**聯絡開發團隊：** 專案開始時會約定你的聯絡人和聊天群組。需要追蹤的事寫在專案看板，簡單的問題用聊天群組。'),

        h2('5. 環境'),
        table([
            ['', 'Prototype', 'Staging', 'Production（正式站）'],
            ['是什麼', '跑假資料的產品畫面複本', '正式產品的測試版', '你的使用者正式使用的產品'],
            ['誰來改', '你（搭配 AI agent）和開發團隊', '開發團隊', '開發團隊'],
            ['怎麼更新', '把 `develop` 合併進 prototype 的 `main`（發佈），幾分鐘內網站就會更新',
             '合併進正式產品的 `develop`', '在跟你商定的日期，合併進正式產品的 `main`'],
            ['資料', '假資料。你在畫面上改的東西，重新整理後可能會還原', '測試資料', '真實資料'],
        ]),
        p('在 prototype 裡，`develop` 不會更新任何網站，只有 `main` 會。在正式產品裡，`develop` 更新 staging，`main` 更新正式站。'),
        h3('專案資料'),
        p('每個專案開始時，開發團隊會給你：'),
        bullets(
            'prototype repo 的連結；',
            'prototype 網站的網址；',
            'GitHub 上部署 workflow 的名稱；',
            '示範帳號、各帳號登入後看到什麼，以及密碼（私下提供）；',
            '專案看板的連結；',
            '你的聯絡人和聊天群組。',
        ),

        h2('6. 流程總覽'),
        image(up['overview'], '圖 1：你在 prototype 工作，開發團隊在正式產品工作，兩邊靠票串起來。'),
        numbered(
            '取得 prototype repo 和專案看板的權限（只要一次）。',
            '從最新的 `develop` 開分支。',
            '在你的電腦上實作、預覽。',
            '開 PR 到 `develop` 並合併。',
            '想讓改動上網時，發佈 prototype 網站（可選）。',
            '寫規格、開票。',
            '開發團隊在正式產品實作、在 staging 測試、上線。',
        ),
        p('prototype 的改動不會自己進到正式產品。開發團隊會依照你的票，在正式產品實作每個功能，合用的 prototype 畫面就直接沿用，'
          '再補上 prototype 只是模擬的部分：真實資料、權限和測試。'),
        image(up['branches'], '圖 2：prototype repo 的分支。只有合併進 main 才會更新 prototype 網站。'),

        h2('7. 詳細步驟'),
        h3('開始之前'),
        bullets(
            '一台可以安裝應用程式的電腦。',
            '一個 AI coding agent 帳號。',
            '一個 GitHub 帳號。',
            '專案看板工具的帳號，例如 Trello 或 Linear。可以用邀請信建立。',
        ),

        h3('步驟 1・取得權限（只要一次）'),
        zh_step('你。', '第一次改動之前。'),
        numbered(
            '把 GitHub 使用者名稱給開發團隊。他們會邀請你加入 prototype repo 和專案看板，並給你專案資料（[第 5 節](#5)）。',
            '從 GitHub 寄給你的 email 接受邀請。',
            '接受專案看板的邀請。每個專案有一個看板；目前用 Trello，如果團隊習慣用 Linear 或其他工具，也可以換。',
            '安裝你的 AI coding agent，請它把 prototype 裝好。尖括號裡的內容換成實際資料：',
        ),
        prompt('幫我在這台電腦登入 GitHub，把 <prototype repo 連結> clone 下來，安裝需要的工具，開始改任何東西之前，先讀 README '
               '和給 AI agent 的說明檔（例如 CLAUDE.md 或 AGENTS.md）。'),
        p('agent 會開一個瀏覽器視窗讓你登入 GitHub，接著下載 prototype、安裝工具。說明檔告訴 AI '
          'agent 這個 repo 的規則，例如「只用假資料」。'),
        p('**產出：** 你電腦上一份能執行的 prototype，以及專案看板的權限。'),

        h3('步驟 2・開始工作、開分支'),
        zh_step('你，透過 AI agent。', '每次開始一項新工作時。'),
        numbered(
            '在 prototype 資料夾裡開啟你的 AI agent。不確定資料夾在哪的話，問 agent 就好。有些 agent 每次開始都會自己讀 repo 的說明檔；'
            '你的 agent 不會的話，每次都先請它讀一遍。',
            '請 agent 開分支：',
        ),
        prompt('切到 develop，拉最新的版本，然後為這次的工作開一個叫 feature/<簡短名稱> 的新分支。'),
        p('分支名稱用改動的內容命名，例如 `feature/search-filters`。動手之前，先在 prototype 網站或本機預覽（[步驟 3](#step-3)）把每個要改的畫面'
          '截圖，PR 才能放改前和改後的對照。截圖存在你的電腦上，[步驟 4](#step-4) 會交給 agent。'),
        p('**產出：** 一個從最新 `develop` 開出來的新分支，以及「改前」的截圖。'),

        h3('步驟 3・實作和預覽'),
        zh_step('你，透過 AI agent。', '工作進行中。'),
        p('像跟設計師說明需求一樣，描述你想要的畫面或行為，agent 會修改程式碼。想看成果時就說：'),
        prompt('在這台電腦上把 prototype 跑起來，告訴我要打開哪個網址。'),
        p('網址通常以 `http://localhost` 開頭，只有你的電腦打得開。用示範帳號登入。'),
        p('**產出：** 在你電腦上執行的新畫面。'),

        h3('步驟 4・開 PR 並合併進 develop'),
        zh_step('你。', '改動可以給別人看的時候。'),
        prompt('用清楚的訊息 commit 這些改動，push 這個分支，然後開一個 PR 到 develop。說明裡列出改了哪些畫面，附上改前和改後的截圖。'),
        p('要給 agent 截圖時，把圖片拖進它的對話視窗，或告訴它圖片放在哪個資料夾。'),
        p('也可以自己在 github.com 開：進到 repo，點 **Pull requests**，再點 **New pull request**。確認 **base** 是 `develop`（1），'
          '**compare** 是你的分支（2），再按 **Create pull request**（3）。'),
        image(up['compare'], '圖 3：開 PR 到 develop。橘色那行表示你的分支和 develop 改到同樣的地方，處理方式見[第 9 節](#9)。'),
        p('三項都符合時才合併：'),
        bullets(
            '改過的畫面在你的本機預覽中正常運作。',
            'agent 確認這個 PR 只包含這次的改動。',
            '說明裡列出改了哪些畫面，並附上截圖。',
        ),
        p('合併時按 **Merge pull request**，再按 **Confirm merge**。沒把握的話，先請開發團隊看過。'),
        p('**產出：** 你的改動進到 `develop`。'),

        h3('步驟 5・發佈 prototype 網站（可選）'),
        zh_step('你。', '想讓 prototype 網站顯示 `develop` 上的內容時。'),
        numbered(
            '開一個 PR，**base** 選 `main`，**compare** 選 `develop`，標題例如 `publish: search filters (12 Dec)`。',
            '打開它的 **Commits** 分頁（commit 清單）。發佈會把 `develop` 上的所有東西一起放上網，包括別人已經合併的工作。每個 commit '
            '都會顯示是誰做的：看到別人的 commit，或你自己還沒完成的工作，先問開發團隊再繼續。',
            '合併它，部署會自動開始。',
            '打開 repo 的 **Actions** 分頁，選部署用的 workflow（名稱在專案資料裡）。黃點代表還在部署；綠色勾勾代表網站更新好了，通常幾分鐘內完成；紅色叉叉'
            '代表失敗。',
        ),
        image(up['release'], '圖 4：已合併的發佈 PR，從 develop 合併進 main。'),
        image(up['actions'], '圖 5：每次發佈都會跑一次部署。綠色勾勾代表網站已上線。'),
        p('部署失敗，或跑了 15 分鐘還沒結束，就把那次 workflow run 的連結傳到聊天群組給開發團隊。也可以請 agent 幫你發佈：'),
        prompt('開一個從 develop 到 main 的 PR，標題是「publish: <改了什麼> (<日期>)」。合併前先給我看它的 commit 清單，等我確認後'
               '再合併，GitHub Actions 部署完成後告訴我。'),
        p('**產出：** prototype 網站顯示你的改動。'),

        h3('步驟 6・寫規格、開票'),
        zh_step('你，透過 AI agent。', '你開到 `develop` 的 PR 合併之後（[步驟 4](#step-4)）。發佈（[步驟 5](#step-5)）是可選的，但能讓開發團隊在網路上看到改動。'),
        prompt('為開發團隊寫一份這個分支改動的規格，回答這些問題：解決什麼問題、給誰用；改了哪些畫面（附檔案路徑）；一步一步會發生'
               '什麼事，包括沒有資料的畫面和錯誤狀況；每項資料在我們業務上代表什麼；有哪些規則和特殊情況；這次不做的是哪些；必須'
               '通過哪些檢查才算完成（驗收條件）。然後在我們專案看板的 To Do 欄開一張票，放上規格、開到 develop 的 PR 連結和截圖。'),
        p('agent 問到資料的意思時，用業務上的說法回答，例如「活躍使用者是過去 30 天內登入過的人」。資料從哪裡來由開發團隊處理。'
          '如果 agent 連不到專案看板，就自己開票，把規格貼進描述欄。想在上線前到 staging 驗收的話，在票裡寫明。'),
        p('**產出：** **To Do** 欄的一張票，附上規格、PR 連結和截圖。'),

        h3('步驟 7・在正式產品實作、測試、上線'),
        zh_step('開發團隊。', '你開票之後。'),
        image(up['product'], '圖 6：工作進展時，票會在看板上往右移。'),
        numbered(
            '團隊審閱這張票，有不清楚的地方就在票上提問，並跟你商定優先順序和時程。開始實作時，票會移到 **Doing**。',
            '團隊從正式產品的 `develop` 開始實作，合用的 prototype 畫面直接沿用。',
            '團隊合併進正式產品的 `develop`，staging 會跟著更新，團隊在上面測試。票移到 **Ready for QA**。',
            '如果你在票裡說要驗收，團隊會給你 staging 網址和測試帳號，上線會等你在票上留言。沒有要驗收的話，團隊測完就往下走。'
            '票會移到 **QA Done**，需要修改的話就回到 **Doing**。',
            '團隊跟你商定上線日期，合併進正式產品的 `main`，把票移到 **Released**。',
            '你在票上確認功能在正式站正常後，團隊把票移到 **All Set**。',
        ),
        p('如果實作或測試期間畫面設計有改，團隊會把最終畫面同步回 prototype 的 `develop`，並在票上註明。'),
        table([
            ['看板欄位', '意思'],
            ['Backlog', '還沒排進時程的想法'],
            ['To Do', '新開的票，等待審閱'],
            ['Doing', '開發中'],
            ['Ready for QA', '開發團隊已在 staging 測過；你要求驗收的話，等你驗收'],
            ['QA Done', '驗收完成，等上線'],
            ['Released', '已上正式站'],
            ['All Set', '已上線，你也確認過了'],
        ]),
        p('票由開發團隊在欄位間移動。追蹤你的票，每次移動都會收到通知（Trello 叫 Watch，Linear 叫 Subscribe）。不同看板的欄位名稱'
          '可能略有不同，順序一樣。'),
        p('**產出：** 功能上了正式站，票在 **All Set**。'),

        h2('8. 臨時修正'),
        p('正式產品壞掉、顯示錯誤的資訊，或讓人無法工作，就算緊急。不緊急的問題改開一般的票（見[第 9 節](#9)）。新功能一律從 prototype 開始。'),
        image(up['hotfix'], '圖 7：臨時修正先改正式產品，開發團隊之後再同步回 prototype。'),
        numbered(
            '開一張標題以 **URGENT:** 開頭的票，再把連結傳給你的聯絡人。說明問題並附上截圖；正式站截圖裡的姓名和其他個人資料要先遮掉。'
            '請不要為了這件事去改 prototype。',
            '開發團隊在正式產品修好，在 staging 測試，再上正式站。',
            '開發團隊把同樣的畫面改動同步到 prototype 的 `develop`，完成後在票上留言。下一次發佈之後（由你或開發團隊發佈），prototype 網站就會看到。',
            '下一項工作從最新的 `develop` 開始（[步驟 2](#step-2)），就會包含這個修正。如果你有還在進行的分支，跟 agent 說：「把最新的 develop 更新到我的分支。」',
        ),

        h2('9. 例外狀況'),
        table([
            ['狀況', '怎麼處理'],
            ['已經合併進 `develop`，prototype 網站卻沒變。', '在 prototype 裡，只有 `main` 會更新網站。請發佈（[步驟 5](#step-5)）。'],
            ['GitHub 顯示「Can\'t automatically merge」。',
             '你的分支和 `develop` 改到同樣的地方。跟 agent 說：「把最新的 develop 更新到我的分支，解決衝突，push 分支，告訴我你怎麼選的。」'
             '合併前再預覽一次。'],
            ['部署出現紅色叉叉，或跑超過 15 分鐘。', '不要重跑。打開那次 workflow run，複製網址傳到聊天群組給開發團隊。'],
            ['發佈之後 prototype 網站壞了。', '告訴開發團隊，他們會撤回這次發佈。'],
            ['正式產品有問題，但不緊急。', '在 **To Do** 開一般的票，說明問題並附上截圖（遮掉個人資料）。不需要改 prototype。'],
            ['想先預覽，不發佈。', '在你的電腦上跑起來就好（[步驟 3](#step-3)）。也可以請開發團隊幫某個分支建一個私人預覽。'],
            ['要改的畫面開發團隊正在處理（在 **Doing** 欄的票）。',
             '先在那張票上留言。如果是緊急修正，等團隊確認修正已進到 prototype 的 `develop`，再更新你的分支。'],
            ['開票之後想改需求。', '票進到 **Released** 之前，隨時可以在票上留言。之後要改就開一張新票。'],
            ['開發團隊在做你的票時，你想繼續做別的。', '從最新的 `develop` 開一個新分支。'],
        ]),

        h2('10. 規則'),
        p('**一定要**'),
        bullets(
            '每項工作都從最新的 `develop` 開始。',
            '一個功能對應一個分支、一個 PR、一張票。',
            '發佈前檢查 commit 清單。',
            '正式站截圖要遮掉個人資料。',
            '部署失敗時告訴開發團隊。',
        ),
        p('**不可以**'),
        bullets(
            '直接 commit 或 push 到 prototype 的 `main`。`main` 只能透過從 `develop` 來的發佈 PR 更新。',
            '把 prototype 接到正式運作的系統，或在裡面放真實姓名、個人資料。',
            '在開發團隊確認緊急修正已進到 prototype 的 `develop` 之前，去改他們正在修的畫面。',
            '在私訊以外的地方分享示範帳號密碼。不要寫進票、PR 或群組聊天。',
        ),
    ]
    return title, None, items
