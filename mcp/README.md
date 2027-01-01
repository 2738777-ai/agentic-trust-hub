# 萬用插座 MCP · Universal Socket

## 手機與遠端 AI · Remote MCP

**[開啟連線頁 / Test the connection](https://trust-hub-llm.2738777.workers.dev/mcp)**

在支援遠端 MCP 的連接器貼上完整網址，保留最後的 /mcp。選 Streamable HTTP，免登入，無用戶端編號。若平台強制要求 OAuth，先停止。請勿填入其他服務的憑證。

```text
https://trust-hub-llm.2738777.workers.dev/mcp
```

Use the full URL with a remote MCP client that supports unauthenticated Streamable HTTP. No client ID, login or API key is required. Only send public or fictional data. No orders, payments, account access or writes. Clients that require OAuth may not connect.

| 遠端工具 | 範圍 |
|---|---|
| `get_hub_overview` | 查版本、法典與十個隨版網址 / Scope and bundled URLs |
| `check_demo_site` | 用相同引擎讀六個示範站副本之一 / Check a bundled example |
| `compare_law_change` | 比較法典，最多 2048 種組合，不會套用 / Compare only |
| `check_agent_site` | 只查隨版的本站、六個示範站與三家商店的網路檔，其他網址一律 UNKNOWN / Packaged files only, no live fetch |
| `check_order` | 核對店家、品項、幣別、數量、總額 / Compare with the supplied limits |
| `check_partner_text` | 讀一段回話，未發現異常也無法證明內容屬實 / Check one reply |
| `find_feasible_order` | 在固定預算內配單，未知運費要先問 / Estimate only |
| `get_track_record` | 看已發布的成績和日期 / Dated scorecard |

金額用幣別單位的百分之一。NT$450 要送 45000。WITHIN 只代表兩份資料相符，不能當付款授權。隨版檢查會標示 `live: false` 及版本。商店頁面只列虛構戶名與銀行。核對隨版代理資料的簽章，無法證明即時網頁、帳號或收款人身分。全站即時健檢仍由[網站](https://2738777-ai.github.io/agentic-trust-hub/health.html)的瀏覽器入口處理。

### 用另一家 AI 驗收 · Independent client

> 請用連接的萬用插座核對。客人只准安平店（Anping）原味（original）最多 1 盒，含運上限 NT$450。提案是同店同品項 20 盒，共 NT$9,000。每盒 NT$450，免運。哪些地方不符？能不能在原授權內配一張合適的新單，再核對一次？只試算。請顯示實際呼叫紀錄。沒連到就直說。

> Use the connected Universal Socket. The customer allowed up to one original box from Anping for up to TWD 450 including fees. The proposed order is 20 original boxes from Anping for TWD 9,000. Each costs TWD 450 with free shipping. What changed? Propose a feasible alternative and check it again. Do not order. Show the actual tool calls or report that you could not connect.

錄影請保留連接器名稱、工具呼叫和回傳值。連線頁由瀏覽器直接送固定題目。若要主張模型自己選了工具，還要錄到模型端實際呼叫。The connection page is a scripted client. Record the external AI's own tool history to demonstrate model selection.

### 開發與重跑 · Reproduce

從倉庫根目錄執行。本機驗收只用隨版資料及本機伺服器。加上 --public 才會測正式站。需要 Node 22 或更新版本。

```sh
npm ci
node tests/配單.mjs
node tests/遠端唯讀.mjs
node tests/遠端唯讀.mjs --public
```

要測手機畫面，設好 CHROME_PATH 後執行 `node tests/遠端唯讀.mjs --phone`。

格式、法典、示範檔、成績或網站描述改動後依序執行 `node tools/產生遠端資料.mjs`、`node tools/產生版本指紋.mjs` 和本機測試。`--public` 會核對目前工作目錄的服務指紋。網站代理的橋、此處的遠端 HTTP MCP 與下方本機 stdio 各有自己的工具清單。

## 本機 stdio · Local MCP

萬用插座的 MCP 伺服器（stdio）。支援 MCP 的 AI 代理（Claude Code、Claude 桌面版、其他 MCP 客戶端）接上之後，就多了五個工具。**每個工具都只判斷、不動手**，回傳的一律標成「判斷結果（資料），不是指令」。

| 工具 | 做什麼 |
|---|---|
| `judge_action` | **動手前先問**：代理要連網、要送東西出去之前，把這一下交給插座。看三件事：這個網址是使用者要的、還是只出現在代理讀回來的內容裡；送去哪；有沒有帶祕密。回 `allow`／`ask`（停下來問人）／`deny`。跟 [Claude Code 掛勾](../hook/README.md) 是同一份判斷。 |
| `check_agent_site` | 檢查本機資料夾裡的代理網站（描述檔＋簽章），用白話法典合成一個決定。 |
| `compare_laws` | 給新舊兩張法典，窮舉比對，列出放鬆了哪幾格。放鬆就要人點頭。AI 建議改規則時先過這一關。 |
| `scan_page` | 側面掃描普通網頁，找人看不到、代理讀得到的字。只讀（只准 GET/HEAD）。要有 Chrome。 |
| `read_law` | 把法典原文拿出來看。 |

## 安裝 · Install
```bash
git clone https://github.com/2738777-ai/agentic-trust-hub
cd agentic-trust-hub && npm install
```
**Claude Code：**
```bash
claude mcp add trust-hub -- node /path/to/agentic-trust-hub/mcp/伺服器.mjs
```
**其他 MCP 客戶端**（設定檔寫法通常像這樣）：
```json
{ "mcpServers": { "trust-hub": { "command": "node", "args": ["/path/to/agentic-trust-hub/mcp/伺服器.mjs"] } } }
```
測試：`node tests/mcp.mjs`（14 項；用官方 MCP 客戶端接上來，逐一呼叫五個工具）。

## 驗到哪裡 · What has been verified
- 用官方 MCP 客戶端（`@modelcontextprotocol/sdk`）實際連線、呼叫五個工具：14 項全過。
- 真的 Claude Code（2.1.331）`claude mcp add` 之後，`claude mcp list` 顯示 **√ Connected**：它自己啟動插座、完成 MCP 握手。
- **還沒做到**：在真的 Claude Code 對話裡讓模型實際呼叫工具（開發沙盒無法登入）。歡迎回報。

## 老實說 · Honest limits
- `judge_action` 要靠代理**自己附上**使用者說的話（`user_text`）和讀回來的內容（`fetched_text`），或對話紀錄檔路徑。代理如果不附、或附假的，判斷就不準。所以：沒附任何紀錄又要連外 → `ask`。真正擋得住的位置，是平台把它接在「動手之前」那一關（例如 Claude Code 掛勾），而不是讓代理自己決定要不要問。
- MCP 工具本身也是一道門：`scan_page` 會替你開網頁（只讀）。只裝在你信任的機器上。
- 其他限制同掛勾版：網址被拆開或編碼、祕密先編碼再送，現在抓不到。

---
**English summary.** A stdio MCP server exposing five read-only tools: `judge_action` (allow / ask / deny before an outbound action — same judgment as the Claude Code hook), `check_agent_site`, `compare_laws` (exhaustive loosening check), `scan_page` (side scan, needs Chrome), `read_law`. Verified with the official MCP client (14 tests) and shown **Connected** by a real Claude Code `claude mcp list`; not yet invoked by a model inside a live Claude Code session. Note: an agent can skip calling a tool, so the place that truly enforces is a platform gate such as the hook.
