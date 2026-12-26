// 只驗收任務規則。以同步替身回報真人確認結果，不模擬真實扣款。
import assert from "node:assert/strict";
import { 建立購物任務 } from "../door/購物任務.mjs";

const 人 = "示範客人";
const 單 = Object.freeze({ 收款人: "安平鳳梨酥", 商品: "原味禮盒", 數量: 1, 幣別: "TWD", 金額: 450 });
let 過 = 0;
function 驗(名, 做) {
  const 約定 = { ...單 }, 時鐘 = { 值: 10 }, 呼叫 = [];
  const 門 = {
    發票(人, 內容) { 呼叫.push("領票"); return { 人, 內容 }; },
    可以做嗎(人, 內容, 票) {
      呼叫.push("確認");
      return { 可以: 票?.內容 === 內容 && 票?.人 === 人 && 票?.已確認 === true };
    },
  };
  const 新 = () => 建立購物任務({ 門, 客人: 人, 約定, 到期: 100, 現在: () => 時鐘.值 });
  const 任務 = 新();
  const 簽 = () => ({ ...任務.領票(人, 單).票, 已確認: true });
  做({ 任務, 簽, 約定, 時鐘, 呼叫, 新, 門 });
  console.log("通過", 名);
  過++;
}

驗("照約定且已確認，交出伺服器保存的不可變訂單", ({ 任務, 簽, 約定 }) => {
  const 票 = 簽();
  約定.金額 = 460;
  const r = 任務.收單(人, 單, 票);
  assert.equal(r.可以, true);
  assert.deepEqual(r.單, 單);
  assert.ok(Object.isFrozen(r.單));
  assert.equal(r.任務號, 票.內容.任務號);
});
for (const [欄, 值] of Object.entries({ 收款人: "別店", 商品: "綜合禮盒", 數量: 2, 幣別: "USD", 金額: 451 })) {
  驗("只改" + 欄 + "，領票與收單都停，原單仍可辦", ({ 任務, 簽, 呼叫 }) => {
    const 改 = { ...單, [欄]: 值 };
    assert.equal(任務.領票(人, 改).原因, 欄 + "與約定不同");
    assert.deepEqual(呼叫, []);
    const 票 = 簽();
    assert.equal(任務.收單(人, 改, 票).可以, false);
    assert.deepEqual(呼叫, ["領票"]);
    assert.equal(任務.收單(人, 單, 票).可以, true);
  });
}
驗("未確認不收，確認後才收", ({ 任務, 簽 }) => {
  assert.equal(任務.收單(人, 單, 任務.領票(人, 單).票).可以, false);
  assert.equal(任務.收單(人, 單, 簽()).可以, true);
});
驗("兩張各自確認的單，共用一次名額", ({ 任務, 簽, 呼叫 }) => {
  const 甲 = 簽(), 乙 = 簽();
  assert.equal(任務.收單(人, 單, 甲).可以, true);
  assert.equal(任務.收單(人, 單, 乙).可以, false);
  assert.equal(任務.領票(人, 單).可以, false);
  assert.deepEqual(呼叫, ["領票", "領票", "確認"]);
});
驗("領票後撤回", ({ 任務, 簽 }) => {
  const 票 = 簽();
  assert.equal(任務.撤回(人), true);
  assert.equal(任務.收單(人, 單, 票).原因, "任務已撤回");
  assert.equal(任務.領票(人, 單).可以, false);
});
驗("截止當下停止", ({ 任務, 簽, 時鐘 }) => {
  時鐘.值 = 99;
  const 票 = 簽();
  時鐘.值 = 100;
  assert.equal(任務.收單(人, 單, 票).原因, "任務已到期");
});
驗("驗簽時到期", ({ 任務, 簽, 門, 時鐘 }) => {
  門.可以做嗎 = () => { 時鐘.值 = 101; return { 可以: true }; };
  assert.equal(任務.收單(人, 單, 簽()).原因, "任務已到期");
});
驗("分開兩位客人的任務", ({ 任務, 簽 }) => {
  assert.equal(任務.領票("乙", 單).可以, false);
  assert.equal(任務.撤回("乙"), false);
  assert.equal(任務.收單("乙", 單, 簽()).可以, false);
});
驗("相同商品兩次委託，各有任務號", ({ 新, 簽 }) => {
  const 另 = 新();
  assert.notEqual(另.領票(人, 單).票.內容.任務號, 簽().內容.任務號);
});
驗("不完整或金額單位不明不受理", ({ 任務, 約定, 新 }) => {
  for (const x of [null, {}, { ...單, 金額: 0.5 }, { ...單, 數量: 0 }, { ...單, 運費: 20 }])
    assert.equal(任務.領票(人, x).可以, false);
  約定.金額 = NaN;
  assert.throws(新, TypeError);
});
驗("確認服務暫停，不收單", ({ 門, 任務, 簽 }) => {
  門.可以做嗎 = () => { throw Error("暫停"); };
  assert.equal(任務.收單(人, 單, 簽()).可以, false);
});
console.log("合計：" + 過 + "/" + 過);
