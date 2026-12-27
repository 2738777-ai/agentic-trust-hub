// 補題：伺服器門（本機界線測試）
// 守：d4c46dd0 1f7fcab6 3f14674e 56ead944 5cf13495 ba6b180c f3a2675a c98795c5 fe8fb27c ae60f430 e8e7cd96 45309996 18519c59 abba03dd bbcd7710 813cb168 a058f1be 535a1bde 83dc6329
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { 開門 } from "../../door/伺服器門.mjs";

// 只用本站示例和本次產生的公鑰。固定時鐘，不等待、不開瀏覽器。
const 網站 = "https://shop.example", 人 = "範例顧客";
const 單 = { 數量: 1, 加購: false, 口味: ["烏龍", "金萱"] };
let 時 = 100;
const 開 = (設定 = {}) => 開門({ 網站, 現在: () => 時, 票活: 10, ...設定 });

{
  const 門 = 開();
  assert.ok(門.發票(人, 單).號);
  for (const 金額 of [NaN, Infinity]) {
    assert.throws(() => 門.發票(人, { 金額 }), TypeError);
  }
  assert.throws(() => 門.發票(人, new Date(0)), TypeError);
}

// 容量兩張。第一位客人領第二張時，個人名額仍只佔一張。
{
  const 門 = 開({ 最多票: 2, 一人最多票: 1 });
  門.登記票(人);
  門.登記票(人);
  assert.ok(門.登記票("乙").號);
  assert.throws(() => 門.登記票("丙"), /票太多/);
  時 = 110;
  assert.throws(() => 門.登記票("丙"), /票太多/);
  時 = 111;
  assert.ok(門.登記票("丙").號);
}

// 檢查票期與確認結果是兩件事。尚未確認時不能付款。
for (const [經過, 票期] of [[10, "有效"], [11, "過期"]]) {
  const 門 = 開();
  const 票 = 門.發票(人, 單);
  時 += 經過;
  const 結果 = 門.可以做嗎(人, 單, 票);
  assert.equal(結果.代碼.票檢查, 票期);
  assert.equal(結果.可以, false);
}

const { publicKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
const 公鑰 = publicKey.export({ type: "spki", format: "der" }).toString("base64url");
function 表單(票, 選項 = {}) {
  const 文字 = JSON.stringify({ type: "webauthn.create", origin: 網站, challenge: 票.題, ...選項 });
  return { 號: 票.號, id: "示例編號", 公鑰, 說: Buffer.from(文字).toString("base64url") };
}

// 時間上限包含最後一毫秒。每個案例使用新建立的記憶體帳。
for (const [經過, 預期] of [[10, true], [11, false]]) {
  const 門 = 開();
  const 票 = 門.登記票(人);
  assert.equal(票.加鑰匙, false);
  時 += 經過;
  assert.equal(門.登記(人, 表單(票)).可以, 預期);
  assert.equal(門.登記票(人).加鑰匙, 預期);
}

// JSON 末尾允許空白。15,000 位元組編碼後剛好 20,000 字，
// 多一個位元組就超過限制。兩份資料的 JSON 值相同。
for (const [長度, 預期] of [[15_000, true], [15_001, false]]) {
  const 門 = 開();
  const 資料 = 表單(門.登記票(人));
  const 文字 = Buffer.from(資料.說, "base64url").toString().padEnd(長度, " ");
  資料.說 = Buffer.from(文字).toString("base64url");
  assert.equal(資料.說.length, 預期 ? 20_000 : 20_002);
  assert.equal(門.登記(人, 資料).可以, 預期);
}

// 缺填欄位及型別不合時不新增登記，且分別回報對應階段的原因。
for (const 欄位 of ["type", "origin", "challenge"]) {
  const 門 = 開();
  const 資料 = 表單(門.登記票(人), { [欄位]: undefined });
  assert.deepEqual(門.登記(人, 資料), { 可以: false, 原因: "別的網站簽的" });
  assert.equal(門.登記票(人).加鑰匙, false);
}
for (const id of ["", 1]) {
  const 門 = 開();
  const 資料 = 表單(門.登記票(人));
  assert.equal(門.登記(人, { ...資料, id }).可以, false);
  assert.equal(門.登記票(人).加鑰匙, false);
}
// 表單少了必填票號時，回覆領票狀態，畫面仍為首次登記。
{
  const 門 = 開();
  const 資料 = 表單(門.登記票(人));
  delete 資料.號;
  assert.deepEqual(門.登記(人, 資料), { 可以: false, 原因: "沒發過或用過了" });
  assert.equal(門.登記票(人).加鑰匙, false);
}
// 登記介面需要提供申請人。缺填時不寫入記憶體帳。
{
  const 鑰匙們 = new Map();
  const 門 = 開({ 鑰匙們 });
  const 資料 = 表單(門.登記票(人));
  assert.deepEqual(門.登記(undefined, 資料), { 可以: false, 原因: "沒發過或用過了" });
  assert.equal(鑰匙們.size, 0);
}
