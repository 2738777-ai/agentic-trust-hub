import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { 名冊帳, 名冊表SQL, 整理網址, 整理計數 } from "../../../worker/名冊.js";

function 新帳(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  for (const sql of 名冊表SQL) db.exec(sql);
  const sql = { exec(命令, ...參數) {
    const 列 = db.prepare(命令).all(...參數);
    return { toArray: () => 列 };
  } };
  return 要 => 名冊帳(sql, { ip: "192.0.2.12", ...要 });
}
const 昨日 = "2026-12-26", 今日 = "2026-12-27";

test("中文路徑在次日更新同一筆留名，名單顯示最新日期", async t => {
  const 記 = 新帳(t);
  const 站 = 整理網址("https://Hotel.example.com/台南");
  assert.equal(站.主機, "hotel.example.com");
  assert.equal(站.網址, "https://hotel.example.com/" + encodeURIComponent("台南"));
  assert.deepEqual(await 記({ 做: "留名", 日: 昨日, ...站 }), { 收了: true, 更新: false });
  assert.deepEqual(await 記({ 做: "留名", 日: 今日, ...站 }), { 收了: true, 更新: true });
  const 列 = await 記({ 做: "名單", 日: 今日 });
  assert.deepEqual(列.網站們, [{ 網址: 站.網址, 日: 今日 }]);
  assert.equal((await 記({ 做: "統計", 日: 今日 })).名冊數, 1);
});

test("匿名統計區分今日與累計，同一次報告的重複編號只算一次", async t => {
  const 記 = 新帳(t);
  for (const [日, 資料] of [[昨日, { 判: "PASS" }], [今日, { 判: "WARN", 破: ["H2", "H2"] }]]) {
    const 回 = await 記({ 做: "計數", 日, 計數: 整理計數(資料) });
    assert.equal(回.記了, true);
  }
  const 表 = await 記({ 做: "統計", 日: 今日 });
  assert.deepEqual([表.總, 表.今天, 表.判.PASS, 表.判.WARN, 表.名冊數], [2, 1, 1, 1, 0]);
  assert.deepEqual(表.常見破口, [{ 檢查: "H2", 次: 1 }]);
});
