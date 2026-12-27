import test from "node:test";
import assert from "node:assert/strict";
import { 建立用量, 建立偏好簿 } from "../../../core/任務邊界.mjs";

test("四位助手和主辦人各領一次，收工只歸還當下名額", () => {
  const 表 = 建立用量({ 總次: 5, 每工具: 5, 同時: 5 });
  for (let i = 0; i < 4; i++) {
    表.加分工(1);
    assert.equal(表.領取("查空房", true), "");
  }
  assert.equal(表.領取("查空房"), "");
  const 全員 = 表.摘要();
  表.結束();
  for (let i = 0; i < 4; i++) 表.結束(true);
  assert.deepEqual(全員, { 總次: 5, 進行中: 5, 分工: 4, 各工具: { 查空房: 5 } });
  assert.deepEqual(表.摘要(), { ...全員, 進行中: 0 });
});

test("一個分工改成地圖後結束，另一個分工保留排序與語言", () => {
  const 甲 = {}, 乙 = {};
  const 旅宿 = { 結束: false }, 交通 = { 結束: false };
  const 表 = 建立偏好簿(new WeakMap([[甲, 旅宿], [乙, 交通]]), x => x.結束 ? "已結束" : "");
  assert.ok(表.設定(甲, "顯示", "清單"));
  const 原來 = 表.查看(甲);
  assert.ok(表.設定(甲, "顯示", "地圖"));
  assert.ok(表.設定(乙, "語言", "ja"));
  assert.ok(表.設定(乙, "排序", "距離"));
  assert.deepEqual(原來, { 顯示: "清單" });
  assert.deepEqual(表.查看(甲), { 顯示: "地圖" });
  旅宿.結束 = true;
  表.清理();
  assert.equal(表.忘記(甲), false);
  assert.deepEqual(表.查看(乙), { 語言: "ja", 排序: "距離" });
  assert.equal(表.忘記(乙), true);
  assert.deepEqual(表.查看(乙), {});
});
