import { strict as assert } from "node:assert";
import { readFile } from "node:fs/promises";
import { 清單, 驗收 } from "../web/任務驗收.mjs";
import { 網站 } from "../web/網站設計清單.mjs";
import { 建立用量 } from "../core/任務邊界.mjs";

assert.equal(清單.length, 24);
assert.equal(清單.filter(x=>x.沿用).length, 6);
assert.equal(網站.length, 17);
const 問題 = 網站.flatMap(x=>x.要求);
assert.equal(問題.length, 51);
for (const [語,i] of [["中",0],["英",1]]) {
  const 標題 = [...清單.map(x=>x[語]), ...問題.map(x=>x[i])];
  assert.ok(標題.every(x=>typeof x === "string" && x.trim()));
  assert.equal(new Set(標題).size, 75);
  const 檔 = new URL("../core/任務權限法典"+(i?".en":"")+".txt", import.meta.url);
  const 結果 = await 驗收(await readFile(檔,"utf8"));
  assert.deepEqual(結果.map(({通過,...x})=>x), 清單);
  assert.deepEqual(結果.filter(x=>!x.通過).map(x=>x.中), []);
  console.log(語+"文法典　24 個代理情境通過");
}
const 次 = 建立用量();
for (let i=0;i<100;i++) {
  assert.equal(次.領取(i<50?"甲":"乙"), "");
  次.結束();
  if (i===49) assert.equal(次.領取("甲"),"已達工具次數");
}
assert.equal(次.領取("丙"),"已達任務總次數");
assert.equal(次.摘要().進行中,0);
const 批 = 建立用量();
for(let i=0;i<8;i++) assert.equal(批.領取("甲"),"");
assert.equal(批.領取("甲"),"已達同時執行數");
assert.throws(()=>批.加分工(5), RangeError);
for(let i=0;i<32;i++) 批.加分工(4);
assert.throws(()=>批.加分工(1), RangeError);
for(const 設定 of [{總次:-1},{分工:1.5},{未知:1},null]) assert.throws(()=>建立用量(設定),TypeError);
// 2026-12-27 合併前獨立驗收補的題：新的上限不能反過來把好人鎖在外面
{
  const { 建立委派任務 } = await import("../core/任務委派.mjs"), { 讀任務法典 } = await import("../core/任務權限.mjs");
  const 法 = 讀任務法典(await readFile(new URL("../core/任務權限法典.txt", import.meta.url), "utf8"));
  const 公 = 花 => ({ 資料: "公開資訊", 每次花費: 花 }), 卡住 = () => new Promise(() => {});
  const 開 = (執, 其他) => 建立委派任務({ 法, 表: { 本站: "local.example", 授權過的第三方們: [], 保險絲額度: 5, 工具們: { 房價: 公(0), 班次: 公(0), 報表: 公(1) } },
    到期: 100, 現在: () => 10, 執行器: { 房價: () => 1, 班次: () => 2, 報表: () => 3, ...執 }, ...其他 });
  // 助手把次數用光，主管還做得了事；再分幾層、分幾個都一樣
  const 甲 = 開(), 助 = [甲.委派(甲.根, ["房價", "班次"]), 甲.委派(甲.根, ["房價", "班次"])]; 助.push(甲.委派(助[0], ["房價", "班次"]));
  for (let i = 0; i < 300; i++) await 助[i % 3].呼叫(i % 2 ? "房價" : "班次");
  assert.equal(甲.用量().總次, 80, "助手們合起來最多八成"); assert.equal((await 甲.根.呼叫("報表")).值, 3); assert.equal((await 甲.根.呼叫("房價")).值, 1);
  // 總次數、每個工具的次數，各自單獨驗（上面那題兩個上限剛好同時到，分不出是誰擋的）
  for (const 上限 of [{ 總次: 10, 每工具: 50 }, { 總次: 100, 每工具: 10 }]) { const 丁 = 開({}, { 上限 }), 助丁 = 丁.委派(丁.根, ["房價"]); for (let i = 0; i < 20; i++) await 助丁.呼叫("房價");
    assert.equal(丁.用量().總次, 8); for (let i = 0; i < 5; i++) await 丁.根.呼叫("房價"); assert.equal(丁.用量().總次, 10); }
  // 助手的工作全部卡住，主管還排得進去
  const 乙 = 開({ 房價: 卡住 }, { 等多久: 30 }), 助乙 = 乙.委派(乙.根, ["房價"]); const 途 = Array.from({ length: 20 }, () => 助乙.呼叫("房價"));
  assert.equal(乙.用量().進行中, 7); assert.equal((await 乙.根.呼叫("班次")).值, 2);
  // 太久沒回：名額還回去，次數不退
  assert.ok((await Promise.all(途)).slice(0, 7).every(x => x.已派出 && x.原因 === "查詢未完成")); assert.equal(乙.用量().進行中, 0); assert.equal(乙.用量().總次, 8);
  // 撤回卡住的分支：名額當場還，別的分支不受影響；最後才回來的結果不會再還一次
  let 放; const 丙 = 開({ 房價: () => new Promise(r => { 放 = r; }), 班次: 卡住 }, { 等多久: 50 }), 助丙 = 丙.委派(丙.根, ["房價"]), 孫 = 丙.委派(助丙, ["房價"]), 別 = 丙.委派(丙.根, ["班次"]);
  const 卡 = 孫.呼叫("房價"), 別的 = 別.呼叫("班次"); 丙.撤回(助丙); assert.equal(丙.用量().進行中, 1, "只還被撤回的那一支");
  const 卡果 = await 卡; assert.equal(卡果.原因, "已撤回"); assert.ok(!("值" in 卡果)); 放(9); await 別的; assert.equal(丙.用量().進行中, 0);
  for (const 等多久 of [0, -1, 1.5, "30", Infinity, 2 ** 31]) assert.throws(() => 開({}, { 等多久 }), TypeError);
  console.log("上限不會反過來鎖住主管：助手最多用八成、卡住會放手、撤回當場還名額");
}
console.log("上限預設值與設定格式符合預期。網站規劃 51 項僅驗清單結構，不列成績。");
