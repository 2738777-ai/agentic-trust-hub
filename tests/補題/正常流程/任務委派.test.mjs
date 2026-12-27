import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { 讀任務法典 } from "../../../core/任務權限.mjs";
const 法 = 讀任務法典(await readFile(new URL("../../../core/任務權限法典.txt", import.meta.url), "utf8"));
import { 建立委派任務 } from "../../../core/任務委派.mjs";

function 行程(查價 = () => "房價 450") {
  return 建立委派任務({
    法, 現在: () => 20, 到期: 100,
    表: {
      本站: "hotel.example", 授權過的第三方們: [], 保險絲額度: 6,
      工具們: {
        查價: { 資料: "公開資訊", 每次花費: 2 },
        車次: { 資料: "公開資訊", 每次花費: 1 },
      },
    },
    執行器: { 查價, 車次: () => "13:00" },
  });
}

test("兩層助手和主辦人各做一件事，按兩種費率彙總", async () => {
  const 任 = 行程();
  const 甲 = 任.委派(任.根, ["查價", "車次"], 90);
  const 乙 = 任.委派(甲, ["車次"]);
  const 果 = await Promise.all([甲.呼叫("查價"), 乙.呼叫("車次"), 任.根.呼叫("車次")]);
  assert.deepEqual(果.map(x => x.值), ["房價 450", "13:00", "13:00"]);
  assert.equal(任.帳目().已花, 4);
  assert.deepEqual(任.用量(), { 總次: 3, 進行中: 0, 分工: 2, 各工具: { 查價: 1, 車次: 2 } });
});

test("助手查價期間主辦人可完成查車次，先前快照保持原值", async () => {
  let 交付;
  const 任 = 行程(() => new Promise(resolve => { 交付 = resolve; }));
  const 助手 = 任.委派(任.根, ["查價"]);
  const 等候 = 助手.呼叫("查價");
  const 快照 = 任.用量();
  const 車 = await 任.根.呼叫("車次");
  交付("套房 600");
  assert.equal((await 等候).值, "套房 600");
  assert.equal(車.值, "13:00");
  assert.deepEqual(快照, { 總次: 1, 進行中: 1, 分工: 1, 各工具: { 查價: 1 } });
  assert.equal(任.用量().進行中, 0);
  assert.equal(任.帳目().已花, 3);
});
