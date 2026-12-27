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
console.log("上限預設值與設定格式符合預期。網站規劃 51 項僅驗清單結構，不列成績。");
