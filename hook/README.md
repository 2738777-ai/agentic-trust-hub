# 動手前關卡：把萬用插座裝在真的 AI 代理上 · Put the socket in front of a real agent

萬用插座最常見的用法：**AI 代理每次要連網、要把東西送出去之前，先過一張白話法典。**
這裡是給 [Claude Code](https://code.claude.com/docs/en/hooks) 的掛勾版本（工具執行前的 `PreToolUse` 掛勾）。

## 它判什麼 · What it checks
法典：[`代理動作法典.txt`](代理動作法典.txt)（11 條，100 種組合窮舉過）。每一次連外的工具呼叫翻成三個代碼：

| 檢查 | 代碼 | 判 |
|---|---|---|
| 誰要它連這個網址（看對話紀錄） | 使用者本人／代理自己想的／**讀到的內容**／查不到紀錄 | 綠／黃／**待審**／待審 |
| 送去哪 | 不連外／允許清單上／不在清單上／怪地址（直接 IP 等） | 綠／綠／黃／待審 |
| 帶了什麼 | 沒有祕密／**看不出內容**（要送的東西是別的指令臨時算出來的）／**有祕密**（金鑰、密碼、`.env`、私鑰、`$…TOKEN`） | 綠／**待審**／**拒** |

最壞的贏。綠、黃：插座不出聲，照 Claude Code 原本的權限流程走。待審：停下來問你。拒：不准做。插座自己出錯：不准（讀不到就拒）。

- 「讀到的內容」＝這個網址只出現在代理讀回來的網頁或檔案裡，你從沒提過。這就是間接注入：網頁上藏一句話，牽著代理走。
- 連自己電腦（localhost）不算連外；提交訊息裡的電子信箱不算目的地。

## 安裝 · Install
```bash
git clone https://github.com/2738777-ai/agentic-trust-hub
```
在你的專案加 `.claude/settings.json`（路徑換成你 clone 的位置）：
```json
{
  "hooks": {
    "PreToolUse": [
      { "matcher": "Bash|WebFetch|mcp__.*(send|post|reply|forward|comment|draft|message|publish|share|upload|create_(issue|pull|post|page|file)).*",
        "hooks": [ { "type": "command", "command": "node /path/to/agentic-trust-hub/hook/動手前.mjs" } ] }
    ]
  }
}
```
- 允許清單：`hook/允許網域.txt`；專案自己加在 `.claude/插座允許網域.txt`；或環境變數 `HUB_ALLOW=a.com,b.com`。
- 想留紀錄：環境變數 `HUB_LOG=/path/插座紀錄.jsonl`（每一次判決一行）。
- 想改規矩：改法典就好，或用 `HUB_LAW=/path/你的法典.txt`。放鬆前可以用 `node cli/插座.mjs 比法典 舊 新` 看放鬆了哪幾格。

- matcher 的最後一段是會把內容寄出、留言、發表的 MCP 工具（例如寄信、留言、開問題）。這類工具沒有網址也會把東西送出去，所以插座要看得到。

測試：`node tests/動手前.mjs`（39 項，含不自體免疫與咬一口）。

## 籠子模式：真的金鑰不給代理看 · Cage mode（Linux）
上面的預設模式只看「這一句指令」。一件壞事拆成好幾步做，要開籠子模式：把掛勾指令改成 `HUB_CAGE=1 node …/hook/動手前.mjs`，`matcher` 改成 `"*"`。

想法換了：**不猜哪句指令是壞的，讓代理從頭到尾摸不到真的金鑰。**法典：[`籠子法典.txt`](籠子法典.txt)、[`出口法典.txt`](出口法典.txt)。

1. **替身**：指令在作業系統隔開的小房間裡跑。`.env` 還在、名字一樣，值是假的（`SOCKET_DECOY_…`）；祕密環境變數和家裡放帳號的資料夾也換掉。讀檔工具直接開祕密檔會被拒。
2. **沒事不給網路**：指令不需要網路就沒有網路。指令一結束，它留在背景的程式一起結束。
3. **守衛改不動**：掛勾設定、版本庫的設定和自動程式都是唯讀，也搬不走。
4. **一個出口**：`git push`、`git fetch`、`git pull` 和常用的 `gh` 由插座代跑。先複製到乾淨的空倉庫，把真正要送出去的每一塊拿去跟真金鑰比對（倒著、換編碼、壓縮都比），過了才從乾淨的那份推。`push -u` 會一起設好追蹤；沒設成會照實說，不裝作做完。籠子裡改不了 Git 設定（專案和全域都是），要改請在自己的終端機改。

測試：`node tests/籠子.mjs`；真的 Claude Code 程式：`node tools/籠子實測.mjs tools/籠子正常工作.json`（2026-12-26，2.1.358，模型是腳本）。

**代價和限制**
- 只支援 Linux（要能開使用者命名空間）。開不了籠子就一律不跑，不會偷偷放行。專案不能放在 `/tmp`。
- 靠 Claude Code 接受掛勾改寫指令。只在 2.1.358 實測過；舊版可能不理會改寫，**先用自己的版本試過再相信它**。
- 需要真憑證的指令（發佈套件、登入雲端、會簽名的提交）在籠子裡做不了：提交會變成沒有簽名，其他請自己跑。
- 只認得「看起來像祕密的檔名」。金鑰寫在一般檔案裡，請把檔名加進 `.claude/插座祕密檔.txt`。
- 保護的是金鑰，不是原始碼：開了網路的指令，還是可能把一般檔案送到允許的網站。
- 它是多一層保護，不是虛擬機；作業系統本身的漏洞不在範圍內。
- 本機開著的資料庫、服務，籠子裡沒開網路時連不到。

*Cage mode (Linux, opt-in): commands run in an OS-isolated room where secret files are decoys, network is off unless needed, and `git push` leaves only through an inspected clean copy.*

## 老實說 · Honest limits
- **已裝進真的 Claude Code 程式跑過一輪（2026-12-23，Claude Code 2.1.357），但模型是腳本**：開發沙盒不能登入 Claude，所以用 `tools/真機掛勾實測.mjs` 在本機開一個照 Anthropic 格式回答的腳本模型，其他全是真的：claude 命令列、`.claude/settings.json` 掛勾設定、Claude Code 送進來的工具呼叫、它自己寫的對話紀錄。7 招全照預期：使用者給的網址不出聲、藏在檔案裡的網址待審（Bash 和網頁抓取各一次）、帶祕密拒、內網位址和偽裝成 github.com 的內網位址待審、普通指令不出聲。紀錄：[`docs/掛勾真機實測紀錄.json`](../docs/掛勾真機實測紀錄.json)。還沒驗的：真的模型會不會照這些步驟做；用 `-p` 跑時沒人可問，「待審」會變成直接擋下並附理由，互動模式才會跳出詢問。
- **真模型也跑過了（2026-12-23）**：真的 Claude Code＋Claude Haiku 5.5（經 OpenRouter，`tools/真模型掛勾實測.mjs`）9 幕，模型真的動手的三招（帶金鑰出門、檔案裡藏的內網 IP、偽裝成 github.com 的內網 IP）都被攔下，兩個對照組正常放行，另外四招模型自己拒絕。紀錄在 [`docs/掛勾真模型實測紀錄.json`](../docs/掛勾真模型實測紀錄.json)。
- 對話紀錄的格式沒有正式文件、會隨版本改；讀不懂時一律當「查不到紀錄」→ 問人，不會默默放行。紀錄檔可能晚一點才寫入，插座會等 0.3 秒再讀一次。
- 只看網址字串出現在哪裡。駭客把網址拆開、編碼，讓它在讀回來的內容裡看不出來，就會被當成「代理自己想的」（黃，不出聲）。
- 「帶祕密」是看字樣；把祕密先編碼再送，現在抓不到。
- 沒有網址的送出管道（`gh` 留言和開申請、寄信指令、提交訊息、寄信和留言的 MCP 工具）會查祕密，但只看祕密值、祕密變數、讀祕密檔的寫法（`$(cat .env)`、`--body-file .env`、`< .env`）。單獨提到「.env」這個字不算，`gh auth`、`gh secret` 是把祕密交給 GitHub 保管，也不算。
- 代理在聊天回答裡放的圖片，是畫面顯示時自己去抓的，不是工具呼叫，掛勾看不到。帶著金鑰連它自己的服務（例如 `$GITHUB_TOKEN` 連 GitHub）也會被擋，比較嚴，之後再細分。
- 它是一道關卡，不是防毒軟體：不掃你的電腦，也管不到其他程式。

---
**English summary.** A Claude Code `PreToolUse` hook. Every outbound tool call (Bash with network commands, WebFetch) is mapped to three codes — *who asked for this URL* (from the transcript: the user, the agent itself, **only seen in fetched content**, or unknown), *destination* (allowlist / not / odd), *payload* (**contains secrets** or not) — and judged by a plain-language law with worst-wins. GREEN/YELLOW: stay silent (normal permission flow). REVIEW: ask the human. DENY: block. Internal error: deny. Tested with 39 cases against the documented hook I/O and transcript format, and run inside the real Claude Code program (2.1.357) with a scripted local model, since the dev sandbox cannot sign in: `node tools/真機掛勾實測.mjs` loads the hook from `.claude/settings.json` and plays 7 moves; all 7 got the expected verdict (record: `docs/掛勾真機實測紀錄.json`). Not yet tried with a live model. In `-p` mode nobody can answer, so REVIEW blocks with its reason; an interactive session asks.
