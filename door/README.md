# 伺服器門：付款要真人對「這一筆」簽名 · The server door

`guard.js` 守在網頁裡，擋得住守規矩的代理，擋不住「假裝有手」或「不開網頁、直接把訂單送到伺服器」的代理。
這道門放在店家的伺服器：付款、刪除、改密碼之前，要真人用指紋、臉或手機密碼，對**這一筆**（金額、收款人、每一個欄位）簽名。

The one-line guard lives in the page, so an agent can fake a hand or post straight to your server. This door sits on the server: before it pays or deletes, a person must approve this exact order with a passkey.

用的是瀏覽器現成的通行密鑰（WebAuthn），不是我們發明的。我們做的是：把簽名綁在單子的每一個欄位、票只能用一次、判決寫在白話的 [`門法典.txt`](門法典.txt)（12 條，108 種組合窮舉過）。不裝任何套件。

## 用法 · Use
```js
import { 開門 } from "./door/伺服器門.mjs";
const 門 = 開門({ 網站: "https://shop.example", 鑰匙們: 你的資料庫 });
// 1 開戶、確認是本人之後，登記第一把鑰匙
門.登記票(客人) → 瀏覽器 插座門.登記(票, 名字) → 門.登記(客人, 結果)
// 2 付款
門.發票(客人, 單) → 瀏覽器 插座門.簽(票) → 門.可以做嗎(客人, 單, 簽好的票).可以
```
`客人` 要用登入後伺服器自己認得的身分，不要用瀏覽器送來的名字。`單` 要是伺服器真的會拿去做的那一份。

## 試試看 · Try
```bash
node door/示範小店.mjs          # http://localhost:8787/
node tests/伺服器門.mjs
node tools/伺服器門實測.mjs <chrome 路徑>
```

## 擋不住的 · What it cannot do
- 人被騙，自己按下指紋。系統的指紋視窗只寫網站名，不寫金額；網頁如果被改過，畫面寫 450、實際拿去簽的是別的數字，人看不出來。
- 開戶時就是代理在開，或代理手上有一把會自動答應的軟體鑰匙。
- 要能改伺服器。只能貼程式碼的開店平台，還是只能用 `guard.js`。
- 實測用的是 Chrome 的模擬鑰匙，還沒有在實體手機上按過。

## 一次代購 · Single-order task

`node door/示範小店.mjs 8787 --task` 開啟本機示範，再用瀏覽器開 http://localhost:8787/ 。不加 `--task` 時保留原來的教學對照。
示範不收錢。伺服器預先放好一筆 15 分鐘的委託，只買安平鳳梨酥原味禮盒 1 盒，共 NT$450。
試著更換數量、商店或商品，再選原單，登記示範用通行密鑰並確認。成功後再比一次，查看重複收單的結果。
示範假設開店時已確認客人身分，所有分頁共用同一位客人。限單機本機，請勿對外開放。

```js
import { 建立購物任務 } from "./購物任務.mjs";
// 從已確認的使用者委託建立一次，保留同一個任務實例。不要從 AI 提案建立或每次請求重建。
const 任務 = 建立購物任務({ 門, 客人, 約定, 到期 });
const 回覆 = 任務.領票(客人, 提案); // 待確認時才把回覆.單給人看，回覆.票交給插座門.簽
// 真人確認後，在伺服器收到最後的訂單
const 結果 = 任務.收單(客人, 最後訂單, 簽好的票);
// 只在 結果.可以 === true 時使用 結果.單。保留 結果.任務號 作為同一筆操作的識別碼。
// 若本人在收單前取消，呼叫 任務.撤回(客人)。
```

- 客人由伺服器登入狀態取得，收款人與商品應使用穩定的唯一識別碼。約定與提案都是五欄 JSON，數量是正整數，金額是幣別最小單位的正整數總額。到期是 Unix 毫秒時間。
- 只支援一次、一種商品、固定金額。任一欄不同都停下來，不自動改單。既有任務權限、額度與其他審核仍須通過。
- 每個任務只在同一程序、同一實例內最多成功收單一次。重啟會遺失狀態。正式服務需要持久化委託、原子更新狀態及金流端冪等處理。未收到回覆時先查交易狀態。
- 本機規則驗收用 `node tests/購物任務.mjs`。測試用替身回覆確認結果，實際展示走原有的伺服器門。

The opt-in local demo checks the exact payee, product, quantity, currency and total before issuing a challenge and again before accepting the signed order. It accepts at most one order per in-memory task. No money moves. Use persistent atomic state and payment-provider idempotency before production.
