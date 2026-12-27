// 威脅總表：node tests/威脅總表.mjs　表上寫的考題要真的在、真的在整套裡；每一列都要老實寫還剩什麼；表上提到的檔案都存在
import { readFileSync, existsSync } from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const 根 = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), 讀 = (p) => readFileSync(path.join(根, p), "utf8");
let 過 = 0, 錯 = 0; const 驗 = (c, 名) => { c ? 過++ : 錯++; console.log((c ? "通過 " : "失敗 ") + 名); };
const 全部 = 讀("tests/全部.mjs"), 在整套 = (t) => 全部.includes(path.basename(t));
export function 查表(文) {
  const 錯 = [], 列們 = 文.split("\n").filter((l) => /^\|\s*\d+\s*\|/.test(l)).map((l) => l.split("|").slice(1, -1).map((x) => x.trim()));
  if (列們.length < 10) 錯.push(`只有 ${列們.length} 列`);
  列們.forEach((c, i) => { if (Number(c[0]) !== i + 1) 錯.push(`第 ${i + 1} 列編號不對`); if (c.length !== 5) return 錯.push(`第 ${i + 1} 列格數不對`); const 題 = [...c[3].matchAll(/`(tests\/[^`]+)`/g)].map((m) => m[1]); if (!題.length) 錯.push(`第 ${c[0]} 列沒有考題`); for (const t of 題) { if (!existsSync(path.join(根, t))) 錯.push(`${t} 不存在`); else if (!在整套(t)) 錯.push(`${t} 不在整套測試裡`); } if (c[4].length < 25) 錯.push(`第 ${c[0]} 列沒寫還剩什麼`); if (!/[\u4e00-\u9fff]/.test(c[1])) 錯.push(`第 ${c[0]} 列沒有中文`); });
  if (/100\s*%|cannot be bypassed|unbreakable|fully secure|certified|繞不過|保證安全/i.test(文)) 錯.push("寫了做不到的保證");
  return 錯;
}
const 文 = 讀("docs/THREAT-MODEL.md"), 錯們 = 查表(文); 驗(錯們.length === 0, `總表對得上${錯們.length ? "：" + 錯們.join("；") : ""}`);
驗(existsSync(path.join(根, "SECURITY.md")) && 文.includes("SECURITY.md"), "有私下回報的說明，總表連得到");
for (const [a, b, 名] of [["`tests/出口鎖.mjs`", "`tests/沒有這題.mjs`", "考題不存在"], ["It is a page script: a reminder, not a wall. Short hidden sentences that do not read like orders can stay. 是提醒，不是牆", "無", "沒寫還剩什麼"], ["# Threat model", "# Fully secure threat model", "寫了做不到的保證"]]) 驗(文.includes(a) && 查表(文.replaceAll(a, b)).length > 0, `咬人：${名}會叫`);
console.log(`\n合計：${過}/${過 + 錯} 通過`); process.exit(錯 ? 1 : 0);
