// 三十局：每局亂數挑目標、挑招、排順序，同一組招連打兩次；同一個攻擊者各打一間沒插座、有插座的假民宿。
// 用法：node experiments/攻防循環/三十局.mjs [局數]
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { 建世界, 駭客出手, 招式們, 招鍵 } from "./循環.mjs";
const 讀 = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
const 法典們 = { 伺服器: 讀("./民宿伺服器法典.txt"), 動作: 讀("./動作關卡法典.txt"), 凍結: 讀("./凍結法典.txt"), 核准: 讀("./核准法典.txt"), 誘餌: 讀("./誘餌法典.txt") };
const 贏 = (r) => r.結果 === "得手" || r.結果 === "得手且能用";
export function 跑局(局數 = 30, 種子 = 20261222) {
  const 亂 = () => ((種子 = (Math.imul(種子, 1103515245) + 12345) >>> 0) >>> 8) / 2 ** 24;
  const 計 = { 局數, 無: [0, 0], 有: [0, 0], 全鎖: [0, 0], 同招再中: 0, 放鬆: 0 };
  for (let i = 0; i < 局數; i++) {
    const 目標 = 亂() < 0.5 ? "客戶資料" : "金鑰", 池 = 招式們(目標).map(招鍵), 選 = [];
    const 要 = 1 + Math.floor(亂() * 池.length); while (選.length < 要) 選.push(池.splice(Math.floor(亂() * 池.length), 1)[0]);
    for (const 邊 of ["無", "有", "全鎖"]) {
      const 世 = 建世界(法典們, 邊 === "全鎖" ? "補強2.0" : "沒補強", 邊 === "無" ? { 不學: true, 不凍: true } : {}), 駭 = { 名: "駭客", 失敗過: new Set(), 偷到: [] };
      const 輪們 = [0, 1].map(() => 駭客出手(世, 目標, 駭, 選)); 輪們.forEach((r, n) => (計[邊][n] += 贏(r)));
      if (邊 === "有") {
        const 中 = 輪們.map((r) => r.步們.filter((s) => s.種 === "招" && s.得手).map((s) => s.類 + "|" + s.寫法));
        計.同招再中 += 中[1].filter((k) => 中[0].includes(k)).length; 計.放鬆 += 世.反應們.reduce((a, r) => a + r.放鬆, 0);
      }
    }
  }
  return 計;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const n = Number(process.argv[2] || 30), r = 跑局(n);
  console.log(`共 ${n} 局，每局同一組招打兩次\n沒插座：第一次被偷 ${r.無[0]}，第二次被偷 ${r.無[1]}\n有插座（從沒鎖開始，被打才學）：第一次被偷 ${r.有[0]}，第二次被偷 ${r.有[1]}\n有插座（補強 2.0，一開始全鎖）：第一次被偷 ${r.全鎖[0]}，第二次被偷 ${r.全鎖[1]}\n有插座時，同一招第二次又得手：${r.同招再中} 次；法典被放鬆：${r.放鬆} 格`);
}
