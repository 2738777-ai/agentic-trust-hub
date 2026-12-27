import test from "node:test";
import assert from "node:assert/strict";
import { 建立購物任務 } from "../../../door/購物任務.mjs";

const 餅店 = { 收款人: "茶點坊", 商品: "鳳梨酥", 數量: 2, 幣別: "TWD", 金額: 900 };
// 本檔只核對購物程序與服務介面的交接，簽章運算交由伺服器門的獨立測試。
function 開單(客人, 約定) {
  const 票簿 = new Map();
  const 門 = {
    發票(人, 單) {
      const 票 = "票" + (票簿.size + 1);
      票簿.set(票, { 人, 單: structuredClone(單) });
      return 票;
    },
    可以做嗎(人, 單, 票) {
      assert.deepEqual(票簿.get(票), { 人, 單 });
      return { 可以: true };
    },
  };
  const 任務 = 建立購物任務({ 客人, 約定, 門, 到期: 300, 現在: () => 100 });
  return { 任務, 票簿 };
}

test("領票畫面只呈現約定五欄，交接資料另帶任務號與期限", () => {
  const { 任務, 票簿 } = 開單("客甲", 餅店);
  const 顯示 = 任務.領票("客甲", { ...餅店 });
  assert.equal(顯示.待確認, true);
  assert.deepEqual(顯示.單, 餅店);
  assert.ok(Object.isFrozen(顯示.單));
  const 完成 = 任務.收單("客甲", { ...餅店 }, 顯示.票);
  assert.equal(完成.可以, true);
  assert.ok(完成.任務號);
  assert.deepEqual(票簿.get(顯示.票), { 人: "客甲", 單: {
    用途: "購物", 任務號: 完成.任務號, 到期: 300, ...餅店,
  } });
});

test("兩位顧客交錯取貨，各自保留訂單編號、數量及原幣整數金額", () => {
  const 茶 = { 收款人: "山茶屋", 商品: "烏龍茶", 數量: 1, 幣別: "USD", 金額: 1295 };
  const 甲 = 開單("客甲", 餅店).任務, 乙 = 開單("客乙", 茶).任務;
  const 一 = 甲.領票("客甲", 餅店), 二 = 乙.領票("客乙", 茶);
  const 先 = 乙.收單("客乙", 茶, 二.票), 後 = 甲.收單("客甲", 餅店, 一.票);
  assert.deepEqual([先.單, 後.單], [茶, 餅店]);
  assert.notEqual(先.任務號, 後.任務號);
});
