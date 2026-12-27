// 補題：任務委派（本機界線測試）
// 守：9ae2bdf5 b04bfe91 83deded3 d1df9e3f 9707423b 66672d22 4261462b 2af04130 9016c6fd f2d050b5 e8de3350 c88c299e cf62975f 2553818c 3e863d24 0dc482ea 056b9bca 9dce4b09
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { 讀任務法典 } from "../../core/任務權限.mjs";
const 法 = 讀任務法典(readFileSync(new URL("../../core/任務權限法典.txt", import.meta.url), "utf8"));
import { 建立委派任務 } from "../../core/任務委派.mjs";

const 公開 = 每次花費 => ({ 資料: "公開資訊", 每次花費 });
const 開 = (選項 = {}) => 建立委派任務({
  法, 到期: 100, 現在: () => 20,
  表: 表(5),
  執行器: { 房價: () => "套房" }, ...選項,
});
const 表 = (保險絲額度, 工具們 = { 房價: 公開(1) }) => ({
  本站: "hotel.example", 授權過的第三方們: [], 保險絲額度, 工具們,
});

// 點數上下限都算在內。額度與費率各自檢查，一次只換一個欄位。
for (const 點 of [0, 1_000_000_000]) {
  const 任 = 開({ 表: 表(點, { 房價: 公開(點) }) });
  assert.equal((await 任.根.呼叫("房價")).值, "套房");
  assert.equal(任.帳目().已花, 點);
}
for (const 點 of [-1, 0.5, 1_000_000_001, "1", undefined]) {
  assert.throws(() => 開({ 表: 表(點) }), TypeError, "額度 " + 點);
  assert.throws(() => 開({ 表: 表(5, { 房價: 公開(點) }) }), TypeError, "費率 " + 點);
}
assert.throws(() => 開({ 執行器: { 房價: null } }), TypeError);
assert.throws(() => 開({ 到期: 0 }), TypeError);
assert.throws(() => 開({ 到期: 0.5 }), TypeError);
assert.doesNotThrow(() => 開({ 等多久: 2_147_483_647 }));
assert.throws(() => 開({ 等多久: 2_147_483_648 }), TypeError);

// 分工從當下的下一個刻度起算，最晚可與主管同時到期。
{
  const 任 = 開();
  for (const 名單 of [[], new Set(["房價"])]) {
    assert.throws(() => 任.委派(任.根, 名單), /只能分配/);
  }
  assert.throws(() => 任.委派(任.根, ["房價"], 20), /分工期限/);
  const 短 = 任.委派(任.根, ["房價"], 21);
  const 長 = 任.委派(任.根, ["房價"], 100);
  assert.equal((await 短.呼叫("房價")).值, "套房");
  assert.equal(任.撤回(短), true);
  assert.equal(任.撤回(短), false);
  assert.equal((await 長.呼叫("房價")).值, "套房");
  assert.equal(任.用量().分工, 2);
}

// 未取得時間、需另審的動作，都不派工也不計費。
for (const [現在, 資料, 原因] of [
  [() => undefined, "公開資訊", "時間不明"],
  [() => 20, "聯絡方式", "需另行審核"],
]) {
  let 派出 = 0;
  const 任 = 開({ 現在, 表: 表(5, { 房價: { 資料, 每次花費: 1 } }), 執行器: { 房價: () => ++派出 } });
  assert.deepEqual(await 任.根.呼叫("房價"), { 已派出: false, 原因 });
  assert.deepEqual([派出, 任.帳目().已花, 任.用量().總次], [0, 0, 0]);
}

// 付費點數已用盡後，免費工作的分類仍按原法典，不能一概回報餘額不足。
{
  const 任 = 開({
    表: 表(1, { 房價: 公開(1), 班次: 公開(0), 轉交: { ...公開(0), 對象: "other.example" } }),
    執行器: { 房價: () => 450, 班次: () => "09:00", 轉交: () => "示例" },
  });
  assert.equal((await 任.根.呼叫("房價")).值, 450);
  assert.equal((await 任.根.呼叫("房價")).原因, "共用額度不足");
  assert.equal((await 任.根.呼叫("班次")).值, "09:00");
  assert.deepEqual(await 任.根.呼叫("轉交"), { 已派出: false, 原因: "法典未放行" });
  assert.equal(任.帳目().已花, 1);
}
