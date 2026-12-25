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
