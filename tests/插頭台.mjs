// 首頁插頭台測試：node tests/插頭台.mjs
// 插頭台的判決是當場算的；這裡咬「先寫好的說明句」：預期判決、被騙的那個檢查、行號要跟核心真的算出來的一樣，不然畫面會講錯故事。
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import path from "node:path";
const 根 = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const 讀 = (f) => readFile(path.join(根, f), "utf8");
let 過 = 0, 錯 = 0; const 驗 = (c, 名) => { c ? 過++ : 錯++; console.log((c ? "通過 " : "失敗 ") + 名); };
const 台 = await 讀("web/插頭台.mjs"), 首 = await 讀("index.html"), 試打 = await 讀("web/試打台.mjs");
const 跑 = (夾) => { try { return execFileSync(process.execPath, [path.join(根, "cli/插座.mjs"), "檢查", path.join(根, "examples", 夾)], { encoding: "utf8" }); } catch (e) { return e.stdout || ""; } };
const 們 = [...台.matchAll(/夾: "(\w+)"[^\n]*該: "(.+?)", 碼: "([A-Z_ ]+)",\n\s*標:[^\n]*話: \["([^"]+)"/g)];
驗(們.length === 4, `四個示範插頭（${們.length}）`);
for (const [, 夾, 該, 碼, 話] of 們) {
  const 出 = 跑(夾), 真 = (出.match(/決定：(\S+)/) || [])[1];
  驗(真 === 該, `${夾}：說明句是照「${該}」寫的，核心算出「${真}」`);
  驗(碼.split(" ").every((c) => new RegExp(`\\b${c}\\b`).test(出)), `${夾}：三個代碼 ${碼} 都是核心真的回的`);
  if (話.includes("看簽章的被騙")) 驗(/VERIFIED/.test(出) && /DENIED/.test(出), `${夾}：真的是簽章被騙、指令抓到`);
  if (話.includes("看指令的被騙")) 驗(/CLEARED/.test(出) && /TAMPERED/.test(出), `${夾}：真的是指令被騙、簽章抓到`);
}
驗(!/第 \d+ 行/.test(台) && !/Law line \d/.test(台), "法典行號不寫死");
for (const id of ["插頭圖", "插標", "插話", "插下步"]) 驗(首.includes(`id="${id}"`), `首頁有 ${id}`);
// 全場數字只讀統計檔，不寫死；分群加起來要等於總數，一個光點都不能多或少
const s = JSON.parse(await 讀("web/全場統計.json")), 因 = s.攔下原因;
驗(!/(?<![}\d])\d{2,3} (個|real|site|stopped|risky|signed|unsigned)/.test(台), "全場數字不寫死在程式裡");
驗(s.攔下拆分.有風險 + s.攔下拆分.讀不懂 === s.頭條.攔下 && Object.values(因).reduce((a, b) => a + b, 0) === s.頭條.攔下, "分群加起來等於被攔下的總數");
驗(因.三合一 + 因.私密外流 + 因.要密碼 + 因.蓋指令 + 因.藏行為 + 因.其他 === s.攔下拆分.有風險 && 因.格式不合 + 因.非英文 === s.攔下拆分.讀不懂, "紅點＝有風險、橘點＝讀不懂，跟統計一致");
驗(!台.includes("innerHTML"), "不用 innerHTML");
驗(["插標", "插話", "插頭標籤", "大標"].every((k) => new RegExp(`\\n\\s*${k}: \\["`).test(試打)), "首屏的字中英都有");
console.log(`\n通過 ${過}，失敗 ${錯}`); process.exit(錯 ? 1 : 0);
