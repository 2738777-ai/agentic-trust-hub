import test from "node:test";
import assert from "node:assert/strict";
import { 開門 } from "../../../door/伺服器門.mjs";
import { 建立購物任務 } from "../../../door/購物任務.mjs";

const 網站 = "https://shop.example:8443";
const 現在 = () => 100;

test("首次登記畫面顯示商店主機名稱與新用戶狀態", () => {
  const 門 = 開門({ 網站, 現在 });
  const 票 = 門.登記票("示範顧客");
  assert.equal(票.站, "shop.example");
  assert.equal(票.加鑰匙, false);
  assert.ok(票.號 && 票.題);
});

test("購物任務可接實際發票介面，待確認票面能以 JSON 傳給畫面", () => {
  const 門 = 開門({ 網站, 現在 });
  const 約定 = { 收款人: "糕餅舖", 商品: "茶點", 數量: 1, 幣別: "TWD", 金額: 350 };
  const 任 = 建立購物任務({ 門, 客人: "客乙", 約定, 到期: 500, 現在 });
  const 畫面 = JSON.parse(JSON.stringify(任.領票("客乙", { ...約定 })));
  assert.equal(畫面.待確認, true);
  assert.deepEqual(畫面.單, 約定);
  assert.equal(畫面.票.站, "shop.example");
  assert.deepEqual(畫面.票.鑰們, []);
  assert.ok(畫面.票.號 && 畫面.票.題);
});
