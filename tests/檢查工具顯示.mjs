// 檢查工具顯示測試：node tests/檢查工具顯示.mjs
// 法典裡每多一個檢查工具，每個畫面都要認得它：有英文名、地圖有位置、動畫不准借用別人的燈。
// 由來：2026-12-24 加了第三個工具（內容檢查）之後，地圖頁當掉，動畫把它的燈號蓋在「真偽檢查」上。
import { readFile } from "node:fs/promises";
import path from "node:path";
const 根 = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const 讀 = (f) => readFile(path.join(根, f), "utf8");
let 過 = 0, 錯 = 0;
const 驗 = (c, 名) => { c ? 過++ : 錯++; console.log((c ? "通過 " : "失敗 ") + 名); };
const 器們 = [...new Set([...(await 讀("core/法典.txt")).matchAll(/^(.+?)說 [A-Z_]+ → /gm)].map((m) => m[1]))];
驗(器們.length >= 3, `法典裡有 ${器們.length} 個檢查工具：${器們.join("、")}`);
const 段 = (文, 頭) => { const i = 文.indexOf(頭); return i < 0 ? "" : 文.slice(i, 文.indexOf("};", i)); };
const 直播 = await 讀("web/直播.mjs"), 視角 = await 讀("web/視角台.mjs"), 試打 = await 讀("web/試打台.mjs");
for (const 器 of 器們) {
  for (const [頁, 表] of [["動畫頁", 段(直播, "const 器名 =")], ["視角頁", 段(視角, "const 器字 =")], ["首頁", 段(試打, "const 器名 =")]])
    驗(表.includes(`"${器}"`), `${頁}有 ${器} 的英文名`);
  驗(段(視角, "const 位 =").includes(`"${器}": [`), `地圖上有 ${器} 的位置`);
}
// 燈：真的把 燈鍵 拿出來跑，兩個工具不准共用一盞燈
const 燈鍵 = new Function(`${直播.match(/^const 燈鍵 = .*$/m)[0]} return 燈鍵;`)();
const 燈們 = 器們.map(燈鍵).filter(Boolean);
驗(燈們.length === new Set(燈們).size && 燈們.length >= 2, `動畫的燈沒有共用：${燈們.join("、")}`);
console.log(`\n通過 ${過}，失敗 ${錯}`);
process.exit(錯 ? 1 : 0);
