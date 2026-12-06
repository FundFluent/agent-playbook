# 協同開發流程文件：素材與建置腳本

「協同開發流程：從 Prototype 到正式上線」有英文、繁中、簡中三個 Notion 頁面，這個資料夾放它們的內容、流程圖、截圖和建置腳本。這份文件給所有客戶和合作廠商共用，所以頁面上不寫任何產品、公司或人名。專案細節（repo、prototype 網址、示範帳號、看板、聯絡方式）由開發團隊在開案時另外提供。

## 只放在本機的檔案

這個 repo 是公開的。頁面連結和要掃描的名稱不進 git，各自放在本機：

| 檔案 | 內容 |
|---|---|
| `pages.local.md` | 三個語言頁面和上層頁面的連結、page id |
| `.forbidden-words` | 頁面上不能出現的產品、公司、人名，一行一個。從 `.forbidden-words.example` 複製一份再改 |

Notion token 只放在環境變數，不寫進任何檔案。

## 檔案

| 檔案 | 用途 |
|---|---|
| `content.py` | 英文版和繁中版的內容 |
| `content_cn.py` | 簡中版，用大陸用語改寫（工单、正式环境、页面） |
| `notion_build.py` | 上傳圖片，建立頁面 |
| `diagrams/` | 四張流程圖的 Mermaid 原始檔（各三種語言）、`config.json` 和輸出的 PNG |
| `shots/` | GitHub 截圖。`masked-*.png` 是遮蔽後的版本，`github-*.png` 再加上編號框，頁面用的是 `github-*.png` |
| `redact.cjs`、`annotate.cjs` | 遮蔽截圖、加編號框。要用 sharp，第一次跑之前先在這個資料夾執行 `npm install` |
| `verify_live.py` | 讀回線上頁面，列出 block 數、圖片、不該出現的字和參照連結 |
| `swap_image.py` | 換掉線上頁面的第 N 張圖，說明文字保留 |
| `patch_text.py` | 改線上頁面的一段文字，用目前文字的片段找到那個 block |
| `render_md.py` | 把內容轉成 Markdown，給 reader test 用。不需要 token |

## 環境變數

| 變數 | 用途 |
|---|---|
| `NOTION_TOKEN` | 能編輯這三頁的 Notion integration token。會連 Notion 的腳本都要，腳本不會印出來 |
| `NOTION_PARENT_PAGE` | 上層頁面的 id。只有 `notion_build.py` 建新頁面時要 |

```bash
cd docs/collaboration-process
export NOTION_TOKEN=<integration token>
```

## 重建頁面

```bash
export NOTION_PARENT_PAGE=<上層頁面的 id>
python3 notion_build.py en
python3 notion_build.py zh
python3 notion_build.py zh-cn
```

章節和步驟的參照寫成 `[第 7 節](#7)`、`[步驟 3](#step-3)`（英文是 `[section 7](#7)`、`[Step 3](#step-3)`）。block id 要等頁面建好才有，`notion_build.py` 建頁時先送純文字，建好後再補成連到標題的連結。現有頁面改過參照的話，跑 `python3 notion_build.py link <en|zh|zh-cn> <page_id>`。

每跑一次就會建一個新頁面，舊頁面要自己移到垃圾桶（`PATCH /v1/pages/<id>`，body 是 `{"in_trash": true}`），再更新 `pages.local.md`。

只改一張圖就不用整頁重建：

```bash
python3 swap_image.py <page_id> <第幾張圖> diagrams/1-overview-zh.png
```

只改一句話也一樣。先改 `content.py` 或 `content_cn.py`，再給 `patch_text.py` 舊句和新句的片段，它會用內容檔裡的整段新文字蓋掉線上那一段：

```bash
python3 patch_text.py <en|zh|zh-cn> <page_id> "<舊句的片段>" "<新句的片段>"
```

## 重畫流程圖

```bash
npx --yes @mermaid-js/mermaid-cli@12.0.0 -i diagrams/1-overview-zh.mmd -o diagrams/1-overview-zh.png -c diagrams/config.json -b white -s 2
```

現有的圖都用 `@mermaid-js/mermaid-cli` 12.0.0 畫，重畫時用同一版。標籤每行要短：Mermaid 會把太長的標籤自動換行，圖變大之後放進 Notion 會被縮小，字就看不清楚。

## 寫作規則

- 讀者是客戶本人，文中用「你」，不寫「客戶」或「PM」，圖上也一樣。
- 把讀者和技術開發團隊當成同一家公司的同事來寫。不寫「我們的開發團隊」、「our engineering team」、「我們目前用…你們團隊…」這種把讀者分到外面的句子，直接寫「技術開發團隊」或「開發團隊」。讀者在 prompt 裡對自己 AI agent 說的「我們業務」、「我們專案看板」可以留。
- 頁面標題不加語言標註，三個頁面本身就是不同語言。
- 不寫產品、公司、人名或客戶專屬的細節。
- 看板工具寫成「例如 Trello 或 Linear」，不綁定特定工具。
- 不用 emoji，也不用破折號。
- 截圖只用遮蔽過的。原始截圖沒有存進來，重拍後先用實心色塊遮住分支名、PR 標題、帳號、commit SHA、推送者和組織名稱，不要用模糊。
- 提到其他章節或步驟一律用上面的連結標記，不寫點不了的「見第 9 節」。
- 發佈後跑 `python3 verify_live.py <page_id>` 檢查。它會找 `.forbidden-words` 裡的名稱，再加上幾個通用字（client、客戶、PM、Vercel、Trello）。`hits` 裡的 Trello 是刻意保留的中立寫法，其他字出現就要改；`references linked` 要是全部連上（例如 11/11），`bad targets` 要是 none。

## 和 skills 的關係

`skills/` 的程序和 `profiles/` 的規則區塊照這份流程寫。流程改了兩邊要一起改，內容以 `content.py` 和 `content_cn.py` 為準。
