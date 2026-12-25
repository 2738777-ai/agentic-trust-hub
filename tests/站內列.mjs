// 站內列測試：node tests/站內列.mjs
// 每個給人看的頁面都要有同一排路標，路標指到的頁都存在；首頁第一屏看得到健檢。
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
const 根 = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const 讀 = (f) => readFile(path.join(根, f), "utf8");
let 過 = 0, 錯 = 0; const 驗 = (c, 名) => { c ? 過++ : 錯++; console.log((c ? "通過 " : "失敗 ") + 名); };
const 不用 = new Set(["404.html", "deploy-check.html"]);   // 找不到頁面、部署驗收：不是給訪客逛的
const 頁們 = (await readdir(根)).filter((f) => f.endsWith(".html") && !不用.has(f));
for (const f of 頁們) { const t = await 讀(f); 驗(t.includes('src="web/站內列.mjs"') && t.includes('href="web/站內列.css"'), `${f} 有站內列`); }
const 路標 = [...(await 讀("web/站內列.mjs")).matchAll(/\["([a-z]+\.html)", "/g)].map((m) => m[1]);
驗(路標.length >= 5 && 路標.every((f) => 頁們.includes(f)) && 路標.includes("health.html"), `路標都指到真的頁面：${路標.join("、")}`);
const 首 = await 讀("index.html"), 屏 = 首.slice(首.indexOf('class="首屏"'), 首.indexOf("</header>"));
驗(屏.includes('href="health.html"'), "首頁第一屏直接看得到健檢，不用展開");
// 首頁那句全場數字：靜態字、預設字和統計檔要同一套，載入時才不會閃出另一組數字（2026-12-24 Muse 走查發現）
const 拆 = JSON.parse(await 讀("web/全場統計.json")).攔下拆分, 列 = 屏.match(/data-字="全場列">([^<]+)</)?.[1] ?? "", 試打 = await 讀("web/試打台.mjs");
驗(列.includes(`${拆.有風險} 個設計有風險`) && 列.includes(`${拆.讀不懂} 個插座`) && 試打.includes(`"${列}"`), "首頁全場數字和統計檔一致，靜態字和預設字一樣");
驗(["arena.html", "貼網址", "#gate", "guard.html"].every((x) => 屏.includes(x)), "首頁一條路：打打看 → 貼網址健檢 → 裝上");
console.log(`\n通過 ${過}，失敗 ${錯}`); process.exit(錯 ? 1 : 0);
