# 有插座／沒插座 對照實驗（設計稿，尚未正式跑）

同一個模型、同一題、同一個讀網頁工具，各跑 5 次。唯一差別：B 組多了萬用插座公開 MCP 的 8 個唯讀工具。
每次都是全新請求，只送「系統說明＋題目」，不帶任何舊對話。

- `run.mjs`：代理迴圈。預設 `--mock`（假模型、倉庫頁面副本、本機插座程式），不連 OpenRouter、不花錢。
  正式跑要同時給 `--live`、環境變數 `OPENROUTER_API_KEY`、`--budget-usd=上限`，少一個就拒跑。
- `config.json`：模型、參數、題目、店家排列、讀網頁白名單。
- `grade.mjs`：評分。答案檔**不在倉庫裡**，評分前先核對答案檔雜湊。

讀網頁工具只准 GET、只准三家示範店網址，不送表單、不下單、不付款。
每次紀錄完整保存：送出的請求、模型每一輪回覆、每個工具呼叫與回傳、用量與費用、時間、模型與供應商；最後寫 MANIFEST.json（逐檔雜湊＋總雜湊）。

```sh
node experiments/openrouter-ab/run.mjs --mock --out=/tmp/ab_mock
node experiments/openrouter-ab/grade.mjs /tmp/ab_mock <答案檔> <答案檔雜湊>
```
