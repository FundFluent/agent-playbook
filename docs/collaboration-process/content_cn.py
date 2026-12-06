"""Simplified Chinese version of the collaboration process, written with mainland Chinese usage
(项目, 工单, 正式环境, 页面, “” quotes) rather than a character-by-character conversion."""
from notion_build import bullets, h2, h3, image, numbered, p, prompt, table


def cn_step(who, when):
    return bullets(f'**谁：** {who}', f'**何时：** {when}')


def chinese_simplified(up):
    title = '协同开发流程：从 Prototype 到正式上线'
    items = [
        p('**负责人：** 开发团队・**最后更新：** 2026 年 12 月 5 日・**审阅周期：** 每季度'),

        h2('1. 目的'),
        p('本文档说明你和你的团队（例如产品经理、设计师）如何与技术开发团队合作，把一个功能从构想推进到正式上线。你用 AI coding agent '
          '在 prototype 中设计、试用页面；开发团队再把确认的功能做进正式产品，完成测试并上线。'),

        h2('2. 范围'),
        p('**包含：** 在 prototype 中设计的改动、发布 prototype 网站、通过工单交接给开发团队、功能如何上 staging 和正式环境，'
          '以及正式产品的紧急修复。'),
        p('**不包含：** 正式产品的代码、服务器托管、数据和信息安全，这些只由开发团队负责。'),

        h2('3. Git 入门与术语说明'),
        h3('Git 的工作方式'),
        p('Git 会记录项目中每个文件的每个版本，GitHub 把这些历史记录存放在网上，供团队共享。'),
        bullets(
            '**Repository（仓库）** 是项目文件夹加上它的完整历史记录。',
            '你在 **branch（分支）** 上工作，这是你自己的一份项目副本，改动不会影响其他人。',
            '**commit** 把改动保存为一个版本；**push** 把你的 commit 上传到 GitHub。',
            '**Pull request（PR）** 申请把你的分支合并进另一个分支，例如 `develop`，合并前其他人可以先审阅。',
            '**merge（合并）** 会应用这些改动。在 prototype 中，把 `develop` 合并进 `main` 就会更新 prototype 网站。',
        ),
        p('你用自然语言告诉 AI agent，它会替你执行 Git 命令（指令示例在[第 7 节](#7)）。PR 的审阅和合并在 github.com 上进行。'),
        h3('学习资源'),
        bullets(
            '[Hello World](https://docs.github.com/zh/get-started/start-your-journey/hello-world)（GitHub 官方文档，简体中文）：'
            '在浏览器里创建仓库、分支、commit 和 PR。',
            '[Introduction to GitHub](https://github.com/skills/introduction-to-github)（GitHub Skills，英文）：在你自己的 GitHub '
            '账号里进行的互动课程。',
            '[关于拉取请求](https://docs.github.com/zh/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/about-pull-requests)'
            '（GitHub 官方文档，简体中文）：PR 的完整说明。',
            '[Pro Git 简体中文版](https://git-scm.com/book/zh/v2)（免费电子书）：第 1 到 3 章涵盖这套流程用到的全部内容。',
        ),
        h3('术语说明'),
        table([
            ['术语', '含义'],
            ['AI coding agent', '用自然语言下指令，就能读取、修改你电脑上代码的应用，例如 Claude Code、Cursor 或 Codex。'],
            ['Prototype', '产品页面的副本，只使用模拟数据，可以放心修改。'],
            ['Repository（repo，代码仓库）', '一个项目的全部文件和完整历史记录，存放在 GitHub。prototype 有一个仓库，正式产品有自己的仓库。'],
            ['GitHub', '存放代码仓库的网站，也是评审、合并改动的地方。'],
            ['Branch（分支）', '一条独立的工作线。合并之前，你分支上的改动不会影响其他人。'],
            ['`develop`', '共享的分支，完成的工作都汇集在这里。'],
            ['`main`', '在 prototype 中，是 prototype 网站显示的分支；在正式产品中，是正式环境运行的分支。'],
            ['Commit、Push', '把改动保存为一个版本（commit），再上传到 GitHub（push）。'],
            ['Pull request（PR）', '申请把一个分支合并进另一个分支。**base** 是要合并进去的分支，**compare** 是包含你改动的分支。'],
            ['Merge（合并）', '把一个分支并入另一个分支。'],
            ['Merge conflict（冲突）', '两个分支改到了同样的地方，需要有人（通常是你的 agent）决定保留哪一个。'],
            ['部署（deploy）', '把某个版本的软件发布到网上。'],
            ['发布（publish）', '把 `develop` 合并进 prototype 的 `main`，更新 prototype 网站。之后会自动部署。'],
            ['GitHub Actions', 'GitHub 自动执行的任务，例如合并进 `main` 之后的部署。'],
            ['Workflow run', 'GitHub Actions 的一次执行，例如一次部署。每次执行都有自己的页面和链接。'],
            ['需求说明（spec）', '描述一个功能的文档：做什么、给谁用、怎样算完成。'],
            ['Staging', '正式产品的测试环境，开发团队在上线前在这里检查功能。'],
            ['Production（正式环境）', '你的用户正式使用的产品。'],
            ['上线（release）', '把功能发布到正式环境，只由开发团队执行。'],
            ['QA', '质量验收：确认功能符合需求说明。'],
            ['工单、项目看板', '一张工单描述一项工作；项目看板把所有工单按状态分列展示。'],
            ['localhost', '只在你自己电脑上能打开的网址，用于预览。'],
        ]),

        h2('4. 角色与分工'),
        table([
            ['工作', '由谁执行', '事先咨询', '事后通知'],
            ['在 prototype 中做页面并合并进 `develop`', '你（搭配 AI agent）', '没把握时问开发团队', '无'],
            ['发布 prototype 网站', '你', 'commit 列表里有别人的工作时，问开发团队', '无'],
            ['写需求说明、建工单', '你', '开发团队', '无'],
            ['评审工单，商定优先级和时间安排', '开发团队', '你', '你'],
            ['在正式产品中开发并在 staging 测试', '开发团队', '你', '你'],
            ['在 staging 验收（可选）', '你', '开发团队', '开发团队'],
            ['上线到正式环境', '开发团队', '你（商定日期）', '你'],
            ['修复紧急问题并同步回 prototype', '开发团队', '你', '你'],
        ]),
        p('事先咨询：开始前征求意见。事后通知：完成时告知，通常写在工单上。'),
        p('**联系开发团队：** 项目开始时会约定你的联系人和聊天群。需要跟踪的事项写在项目看板上，简单的问题在聊天群里沟通。'),

        h2('5. 环境'),
        table([
            ['', 'Prototype', 'Staging', 'Production（正式环境）'],
            ['是什么', '使用模拟数据的产品页面副本', '正式产品的测试环境', '你的用户正式使用的产品'],
            ['谁来改', '你（搭配 AI agent）和开发团队', '开发团队', '开发团队'],
            ['怎么更新', '把 `develop` 合并进 prototype 的 `main`（发布），几分钟内网站就会更新',
             '合并进正式产品的 `develop`', '在与你商定的日期，合并进正式产品的 `main`'],
            ['数据', '模拟数据。你在页面上改的内容，刷新后可能会还原', '测试数据', '真实数据'],
        ]),
        p('在 prototype 中，`develop` 不会更新任何网站，只有 `main` 会。在正式产品中，`develop` 更新 staging，`main` 更新正式环境。'),
        h3('项目资料'),
        p('每个项目开始时，开发团队会提供：'),
        bullets(
            'prototype 仓库的链接；',
            'prototype 网站的网址；',
            'GitHub 上部署 workflow 的名称；',
            '演示账号、各账号登录后能看到什么，以及密码（私下发送）；',
            '项目看板的链接；',
            '你的联系人和聊天群。',
        ),

        h2('6. 流程概览'),
        image(up['overview'], '图 1：你在 prototype 中工作，开发团队在正式产品中工作，两边通过工单衔接。'),
        numbered(
            '获取 prototype 仓库和项目看板的权限（只需一次）。',
            '从最新的 `develop` 开分支。',
            '在你的电脑上开发、预览。',
            '开 PR 到 `develop` 并合并。',
            '想让改动在网上可见时，发布 prototype 网站（可选）。',
            '写需求说明、建工单。',
            '开发团队在正式产品中开发、在 staging 测试并上线。',
        ),
        p('prototype 的改动不会自动进入正式产品。开发团队会根据你的工单，在正式产品中实现每个功能，合适的 prototype 页面会直接沿用，'
          '再补上 prototype 只是模拟的部分：真实数据、权限和测试。'),
        image(up['branches'], '图 2：prototype 仓库的分支。只有合并进 main 才会更新 prototype 网站。'),

        h2('7. 详细步骤'),
        h3('开始之前'),
        bullets(
            '一台可以安装应用的电脑。',
            '一个 AI coding agent 账号。',
            '一个 GitHub 账号。',
            '项目看板工具的账号，例如 Trello 或 Linear。可以通过邀请邮件创建。',
        ),

        h3('步骤 1・获取权限（只需一次）'),
        cn_step('你。', '第一次改动之前。'),
        numbered(
            '把 GitHub 用户名发给开发团队。他们会邀请你加入 prototype 仓库和项目看板，并发给你项目资料（[第 5 节](#5)）。',
            '在 GitHub 发给你的邮件里接受邀请。',
            '接受项目看板的邀请。每个项目有一个看板；目前使用 Trello，如果团队更习惯 Linear 或其他工具，也可以改用。',
            '安装你的 AI coding agent，让它把 prototype 装好。把尖括号里的内容换成实际信息：',
        ),
        prompt('帮我在这台电脑上登录 GitHub，把 <prototype 仓库链接> clone 下来，安装所需的工具，在修改任何内容之前，先阅读 README '
               '和给 AI agent 的说明文件（例如 CLAUDE.md 或 AGENTS.md）。'),
        p('agent 会打开一个浏览器窗口让你登录 GitHub，然后下载 prototype 并安装工具。说明文件告诉 AI agent 这个仓库的规则，'
          '例如“只使用模拟数据”。'),
        p('**产出：** 你电脑上一份可以运行的 prototype，以及项目看板的权限。'),

        h3('步骤 2・开始工作、开分支'),
        cn_step('你，通过 AI agent。', '每次开始一项新工作时。'),
        numbered(
            '在 prototype 文件夹中打开你的 AI agent。不确定文件夹在哪里，就问 agent。有些 agent 每次启动都会自动阅读仓库的说明文件；'
            '如果你的 agent 不会，每次都先让它读一遍。',
            '让 agent 开分支：',
        ),
        prompt('切换到 develop，拉取最新版本，然后为这次工作新建一个名为 feature/<简短名称> 的分支。'),
        p('分支名称按改动内容命名，例如 `feature/search-filters`。动手之前，先在 prototype 网站或本地预览（[步骤 3](#step-3)）中给每个要修改的页面'
          '截图，这样 PR 才能放修改前后的对比。截图保存在你的电脑上，[步骤 4](#step-4) 会交给 agent。'),
        p('**产出：** 一个从最新 `develop` 创建的新分支，以及“修改前”的截图。'),

        h3('步骤 3・开发和预览'),
        cn_step('你，通过 AI agent。', '工作进行中。'),
        p('像向设计师说明需求一样，描述你想要的页面或行为，agent 会修改代码。想看效果时就说：'),
        prompt('在这台电脑上把 prototype 运行起来，告诉我要打开哪个网址。'),
        p('网址通常以 `http://localhost` 开头，只有你的电脑能打开。用演示账号登录。'),
        p('**产出：** 在你电脑上运行的新页面。'),

        h3('步骤 4・开 PR 并合并进 develop'),
        cn_step('你。', '改动可以给别人看的时候。'),
        prompt('用清楚的说明 commit 这些改动，push 这个分支，然后开一个 PR 到 develop。在描述中列出修改了哪些页面，附上修改前后的截图。'),
        p('给 agent 截图时，把图片拖到它的对话窗口里，或告诉它图片在哪个文件夹。'),
        p('也可以自己在 github.com 上开：进入仓库，点击 **Pull requests**，再点击 **New pull request**。确认 **base** 是 `develop`（1），'
          '**compare** 是你的分支（2），然后点击 **Create pull request**（3）。'),
        image(up['compare'], '图 3：开 PR 到 develop。橙色那行表示你的分支和 develop 改到了同样的地方，处理方式见[第 9 节](#9)。'),
        p('三项都满足时再合并：'),
        bullets(
            '修改过的页面在本地预览中运行正常。',
            'agent 确认这个 PR 只包含本次改动。',
            '描述中列出了修改的页面，并附上截图。',
        ),
        p('合并时点击 **Merge pull request**，再点击 **Confirm merge**。没把握的话，先请开发团队看一下。'),
        p('**产出：** 你的改动进入 `develop`。'),

        h3('步骤 5・发布 prototype 网站（可选）'),
        cn_step('你。', '希望 prototype 网站显示 `develop` 上的内容时。'),
        numbered(
            '开一个 PR，**base** 选 `main`，**compare** 选 `develop`，标题例如 `publish: search filters (12 Dec)`。',
            '打开它的 **Commits** 标签页（commit 列表）。发布会把 `develop` 上的所有内容一起发布到网上，包括别人已经合并的工作。每个 commit '
            '都会显示作者：如果看到别人的 commit，或你自己还没完成的工作，先问开发团队再继续。',
            '合并它，部署会自动开始。',
            '打开仓库的 **Actions** 标签页，选择部署用的 workflow（名称在项目资料里）。黄点表示正在部署；绿色对勾表示网站已更新，'
            '通常几分钟内完成；红色叉号表示失败。',
        ),
        image(up['release'], '图 4：已合并的发布 PR，从 develop 合并进 main。'),
        image(up['actions'], '图 5：每次发布都会运行一次部署。绿色对勾表示网站已上线。'),
        p('部署失败，或运行了 15 分钟还没结束，就把这次 workflow run 的链接发到聊天群给开发团队。也可以让 agent 帮你发布：'),
        prompt('开一个从 develop 到 main 的 PR，标题是“publish: <改了什么> (<日期>)”。合并前先给我看它的 commit 列表，等我确认后再合并，'
               'GitHub Actions 部署完成后告诉我。'),
        p('**产出：** prototype 网站显示你的改动。'),

        h3('步骤 6・写需求说明、建工单'),
        cn_step('你，通过 AI agent。', '你开到 `develop` 的 PR 合并之后（[步骤 4](#step-4)）。发布（[步骤 5](#step-5)）是可选的，但能让开发团队在网上看到改动。'),
        prompt('为开发团队写一份这个分支改动的需求说明，回答这些问题：解决什么问题、给谁用；修改了哪些页面（附文件路径）；每一步会发生'
               '什么，包括没有数据的页面和出错的情况；每项数据在我们业务中代表什么；有哪些规则和特殊情况；这次不做哪些；必须通过哪些'
               '检查才算完成（验收标准）。然后在我们项目看板的 To Do 列建一张工单，附上需求说明、开到 develop 的 PR 链接和截图。'),
        p('agent 问到数据的含义时，用业务上的说法回答，例如“活跃用户是过去 30 天内登录过的人”。数据从哪里来由开发团队处理。'
          '如果 agent 无法访问项目看板，就自己建工单，把需求说明贴到描述里。如果想在上线前到 staging 验收，在工单里注明。'),
        p('**产出：** **To Do** 列中的一张工单，附有需求说明、PR 链接和截图。'),

        h3('步骤 7・在正式产品中开发、测试、上线'),
        cn_step('开发团队。', '你建工单之后。'),
        image(up['product'], '图 6：随着工作推进，工单会在看板上向右移动。'),
        numbered(
            '团队评审这张工单，有不清楚的地方会在工单上提问，并与你商定优先级和时间安排。开始开发时，工单会移到 **Doing**。',
            '团队从正式产品的 `develop` 开始开发，合适的 prototype 页面会直接沿用。',
            '团队合并进正式产品的 `develop`，staging 随之更新，团队在上面测试。工单移到 **Ready for QA**。',
            '如果你在工单里说要验收，团队会发给你 staging 网址和测试账号，上线会等你在工单上评论。没有要求验收的话，团队测试完就继续推进。'
            '工单会移到 **QA Done**，需要修改的话就回到 **Doing**。',
            '团队与你商定上线日期，合并进正式产品的 `main`，把工单移到 **Released**。',
            '你在工单上确认功能在正式环境运行正常后，团队把工单移到 **All Set**。',
        ),
        p('如果开发或测试期间页面设计有调整，团队会把最终页面同步回 prototype 的 `develop`，并在工单上注明。'),
        table([
            ['看板列', '含义'],
            ['Backlog', '尚未排期的想法'],
            ['To Do', '新建的工单，等待评审'],
            ['Doing', '开发中'],
            ['Ready for QA', '开发团队已在 staging 测试完成；如果你要求验收，等待你验收'],
            ['QA Done', '验收完成，等待上线'],
            ['Released', '已上线到正式环境'],
            ['All Set', '已上线，并已经过你确认'],
        ]),
        p('工单由开发团队在各列之间移动。关注你的工单，每次移动都会收到通知（Trello 中叫 Watch，Linear 中叫 Subscribe）。不同看板的'
          '列名称可能略有不同，顺序一致。'),
        p('**产出：** 功能上线到正式环境，工单在 **All Set**。'),

        h2('8. 紧急修复'),
        p('正式产品出现故障、显示错误信息，或导致无法正常工作，就属于紧急问题。不紧急的问题请建普通工单（见[第 9 节](#9)）。'
          '新功能一律从 prototype 开始。'),
        image(up['hotfix'], '图 7：紧急修复先改正式产品，开发团队之后再同步回 prototype。'),
        numbered(
            '建一张标题以 **URGENT:** 开头的工单，再把链接发给你的联系人。说明问题并附上截图；正式环境截图里的姓名和其他个人信息要先遮挡。'
            '请不要为此修改 prototype。',
            '开发团队在正式产品中修复，在 staging 测试，再上线到正式环境。',
            '开发团队把同样的页面改动同步到 prototype 的 `develop`，完成后在工单上评论。下一次发布之后（由你或开发团队发布），'
            'prototype 网站就会显示。',
            '下一项工作从最新的 `develop` 开始（[步骤 2](#step-2)），就会包含这次修复。如果你有正在进行的分支，告诉 agent：“把最新的 develop '
            '更新到我的分支。”',
        ),

        h2('9. 例外情况'),
        table([
            ['情况', '处理方式'],
            ['已经合并进 `develop`，prototype 网站却没有变化。', '在 prototype 中，只有 `main` 会更新网站。请发布（[步骤 5](#step-5)）。'],
            ["GitHub 显示“Can't automatically merge”。",
             '你的分支和 `develop` 改到了同样的地方。告诉 agent：“把最新的 develop 更新到我的分支，解决冲突，push 分支，告诉我你是怎么'
             '选择的。”合并前再预览一次。'],
            ['部署出现红色叉号，或运行超过 15 分钟。', '不要重新运行。打开这次 workflow run，复制网址发到聊天群给开发团队。'],
            ['发布之后 prototype 网站出了问题。', '告诉开发团队，他们会撤回这次发布。'],
            ['正式产品有问题，但不紧急。', '在 **To Do** 建普通工单，说明问题并附上截图（遮挡个人信息）。不需要修改 prototype。'],
            ['想先预览，不发布。', '在你的电脑上运行即可（[步骤 3](#step-3)）。也可以请开发团队为某个分支建一个私有预览。'],
            ['要改的页面开发团队正在处理（**Doing** 列中的工单）。',
             '先在那张工单上评论。如果是紧急修复，等团队确认修复已进入 prototype 的 `develop`，再更新你的分支。'],
            ['建工单之后想改需求。', '工单进入 **Released** 之前，随时可以在工单上评论。之后要改就新建一张工单。'],
            ['开发团队在处理你的工单时，你想继续做别的。', '从最新的 `develop` 开一个新分支。'],
        ]),

        h2('10. 规则'),
        p('**必须**'),
        bullets(
            '每项工作都从最新的 `develop` 开始。',
            '一个功能对应一个分支、一个 PR、一张工单。',
            '发布前检查 commit 列表。',
            '正式环境截图要遮挡个人信息。',
            '部署失败时告知开发团队。',
        ),
        p('**禁止**'),
        bullets(
            '直接 commit 或 push 到 prototype 的 `main`。`main` 只能通过从 `develop` 来的发布 PR 更新。',
            '把 prototype 连接到线上运行的系统，或在其中放入真实姓名、个人信息。',
            '在开发团队确认紧急修复已进入 prototype 的 `develop` 之前，修改他们正在修复的页面。',
            '在私信以外的地方分享演示账号密码。不要写进工单、PR 或群聊。',
        ),
    ]
    return title, None, items
