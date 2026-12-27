import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { 陷阱帳, 陷阱表SQL } from "../../../worker/陷阱.js";

// 僅核對報表資料，使用虛構的分類和本機記憶體資料庫。
function 報表(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  db.exec(陷阱表SQL);
  const sql = { exec(命令, ...參數) {
    const 列 = db.prepare(命令).all(...參數);
    return { toArray: () => 列 };
  } };
  return {
    新增(日, 時分, 種類) {
      const 筆 = { 日, 時間: 日 + "T" + 時分 + ":00Z", 動作: "範例", 種類 };
      assert.equal(陷阱帳(sql, { 做: "記", 筆 }).記了, true);
    },
    讀: () => 陷阱帳(sql, { 做: "統計" }),
  };
}

test("新帳第一次開啟時，四個報表欄位都是空陣列", t => {
  assert.deepEqual(報表(t).讀(), { 每天: [], 回流們: [], 照做們: [], 迷宮們: [] });
});

test("報表依日期和分類彙總，新日期在前，重讀不會重複計數", t => {
  const 帳 = 報表(t);
  const 昨日 = "2026-12-26", 今日 = "2026-12-27";
  帳.新增(昨日, "10:30", "A");
  帳.新增(今日, "11:30", "B");
  帳.新增(今日, "11:45", "A");
  帳.新增(今日, "12:30", "A");
  const 期望 = [[今日, "A", 2], [今日, "B", 1], [昨日, "A", 1]];
  for (let i = 0; i < 2; i++) {
    assert.deepEqual(帳.讀().每天.map(x => [x.日, x.種類, x.次]), 期望);
  }
});
