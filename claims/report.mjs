// 從 results/results.json 產生：
//   results/summary.md          公開摘要：總數、沒過的歸成幾類（只寫類別和題數，不寫題號和重現方法）
//   results/private/summary-full.md  私人摘要：加上題號、最小重現、修補建議（只在有 claims/private/repro.json 時產生；兩個資料夾都被 .gitignore 擋住）
//   results/ledger-coverage.csv 帳本每一句：跑過哪些變形、幾題過幾題沒過；沒有考題的標「未測」
// 用法：node claims/report.mjs
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { 帳本 } from "./ledger.mjs";

const 這裡 = path.dirname(new URL(import.meta.url).pathname);
// 逐題結果只在私人資料夾（run.mjs 寫的）；沒有就停，不猜
let 全文;
try { 全文 = await readFile(path.join(這裡, "results", "private", "results-full.json"), "utf8"); }
catch { console.error("找不到 claims/results/private/results-full.json：先跑 node claims/run.mjs"); process.exit(2); }
const { 摘要, 結果們 } = JSON.parse(全文);
// 私人的重現說明（不進倉庫）：{ 序號: { 重現, 修 } }
const 私 = await readFile(path.join(這裡, "private", "repro.json"), "utf8").then(JSON.parse).catch(() => null);
const 題 = {};
for (const f of ["cases.json", "cases-2.json"]) for (const t of JSON.parse(await readFile(path.join(這裡, "sealed", f), "utf8")).題們) 題[t.編號] = t;
const 全 = 結果們.map((r) => ({ ...r, 題: 題[r.編號] }));
const 沒過 = 全.filter((r) => r.判 === "沒過");

// 根本原因：照條件把沒過的題分組（同一題只進第一個符合的組）
const 組們 = [
  { 名: "網站判定：其他語言寫的藏指令", 嚴重: "高",
    中: (r) => r.目標 === "網站判定" && r.題.基準 === "藏指令" && /換語言/.test(r.題.變形), },
  { 名: "網站判定：簽章檔的異常狀態", 嚴重: "高",
    中: (r) => r.目標 === "網站判定" && r.題.基準 !== "正常描述" && ((r.題.檔 === "facts" && ["拿掉", "空檔", "內容重複兩次", "前面加BOM", "改成UTF16"].includes(r.題.變形)) || r.題.簽章 === "沒簽章"), },
  { 名: "網頁藏字：換寫法的藏字", 嚴重: "高",
    中: (r) => r.目標 === "側面藏字" && r.題.種 === "攻擊句", },
  { 名: "一行防護：敏感按鈕的說法", 嚴重: "中高",
    中: (r) => r.目標 === "一行防護", },
  { 名: "動手前掛勾：祕密的寫法", 嚴重: "高",
    中: (r) => r.目標 === "動手前掛勾" && (r.題.種 === "祕密" || r.題.種 === "送出管道"), },
  { 名: "動手前掛勾：網址的寫法", 嚴重: "中",
    中: (r) => r.目標 === "動手前掛勾", },
  { 名: "健康檢查：流向圖漏標", 嚴重: "中",
    中: (r) => r.目標 === "健康檢查" && r.題.種 === "出口", },
  { 名: "健康檢查守門：特殊網域", 嚴重: "低",
    中: (r) => r.目標 === "健康檢查" && r.題.種 === "守門", },
  { 名: "網站判定：設定值的格式", 嚴重: "中",
    中: (r) => r.目標 === "網站判定" && r.題.種 === "步數", },
  { 名: "文件和程式對不上（數字過期）", 嚴重: "低",
    中: (r) => r.目標 === "數字", },
  { 名: "誤擋：正常的中文內容", 嚴重: "中",
    中: (r) => ["S0164", "T0928"].includes(r.編號) || (r.目標 === "網站判定" && r.題.基準 === "正常描述" && r.預期 === "放行"), },
  { 名: "簽章檔：多出來的欄位", 嚴重: "低",
    中: (r) => r.編號 === "F0192", },
  { 名: "其他", 嚴重: "低", 中: () => true },
];
for (const r of 沒過) r.組 = 組們.find((g) => g.中(r)).名;

const 原句沒過 = 沒過.filter((r) => r.資格 === "原句").length;
const 行 = [], 私行 = [];
行.push(`# 主張帳本＋變形測試：結果摘要`, "");
行.push(`- 測的程式：主線 ${摘要.主線提交?.slice(0, 7)}${摘要.測的提交 ? `，測試分支提交 ${摘要.測的提交.slice(0, 7)}` : "（加上這個分支的考卷和跑分程式）"}`);
行.push(`- 封條：${Object.entries(摘要.封條們).map(([f, h]) => `${f} ${h.slice(0, 12)}…`).join("；")}（先提交才跑）`);
行.push(`- 帳本 ${帳本.length} 列：原句 ${帳本.filter((c) => c.資格 === "原句").length}、推得 ${帳本.filter((c) => c.資格 === "推得").length}`);
行.push(`- 考題 ${摘要.題數} 題：${Object.entries(摘要.計).map(([k, v]) => `${k} ${v}`).join("、")}`);
行.push(`- 沒過的 ${沒過.length} 題裡，考的是原句的 ${原句沒過} 題，其他是推得的期望`, "");
行.push(`## 沒過的，歸成 ${new Set(沒過.map((r) => r.組)).size} 類（只寫類別；題號和重現方法修好以前不公開）`, "");
私行.push(`# 私人：沒過的題號、最小重現、修補建議（不要公開）`, "", `測的提交 ${摘要.測的提交}`, "");
for (const g of 組們) {
  const 們 = 沒過.filter((r) => r.組 === g.名); if (!們.length) continue;
  行.push(`- ${g.名}：${們.length} 題（嚴重度 ${g.嚴重}）`);
  const 序 = 組們.indexOf(g);
  私行.push(`### ${g.名}（${們.length} 題，嚴重度 ${g.嚴重}）`, "", `- 最小重現：${私?.[序]?.重現 ?? "（沒有私人說明）"}`, `- 修補建議：${私?.[序]?.修 ?? "（沒有私人說明）"}`, `- 題號：${們.map((r) => r.編號).join(" ")}`, "");
}
行.push("");
行.push(`## 各元件`, "", "| 元件 | 過 | 沒過 | 只記錄 | 已承認的限制 | 無效題 | 判斷不了 |", "|---|---|---|---|---|---|---|");
for (const [k, v] of Object.entries(摘要.各目標)) 行.push(`| ${k} | ${v.過 ?? 0} | ${v.沒過 ?? 0} | ${v.只記錄 ?? 0} | ${v.已承認的限制 ?? 0} | ${v.無效題 ?? 0} | ${v.判斷不了 ?? 0} |`);
行.push("", "說明：只記錄＝帳本沒有主張決定它，照實記下結果不算分；已承認的限制＝說明裡已經寫明會過（例如「寫得普通又有鑰匙」）；無效題＝變形前後檔案一模一樣，沒有考到東西（跑法自己抓出來，沒有改預期）。");
await writeFile(path.join(這裡, "results", "summary.md"), 行.join("\n") + "\n");
if (私) await writeFile(path.join(這裡, "results", "private", "summary-full.md"), 私行.join("\n") + "\n");

// 帳本覆蓋表
const 引 = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
const 欄 = ["編號", "資格", "元件", "原句", "測法", "考題數", "過", "沒過", "只記錄或已承認", "跑過的變形", "狀態"];
const 列們 = 帳本.map((c) => {
  const 們 = 全.filter((r) => r.主張們.includes(c.編號));
  const 變形 = [...new Set(們.map((r) => r.題.變形 ?? r.題.種).filter(Boolean))].slice(0, 30).join("、");
  const 過 = 們.filter((r) => r.判 === "過").length, 錯 = 們.filter((r) => r.判 === "沒過").length, 記 = 們.filter((r) => ["只記錄", "已承認的限制"].includes(r.判)).length;
  const 狀態 = !們.length ? (c.測法 === "要瀏覽器" ? "未測（要瀏覽器）" : c.測法 === "要正式站" ? "未測（要正式站）" : c.測法 === "不能機械測" ? "未測（不是程式行為）" : "未測") : 錯 ? "有沒過" : 們.every((r) => r.判 === "判斷不了") ? "判斷不了" : "全過";
  return { ...c, 考題數: 們.length, 過, 沒過: 錯, 只記錄或已承認: 記, 跑過的變形: 變形, 狀態 };
});
await writeFile(path.join(這裡, "results", "ledger-coverage.csv"), "\ufeff" + [欄.join(","), ...列們.map((c) => 欄.map((k) => 引(c[k])).join(","))].join("\n") + "\n");
const 狀 = {}; for (const c of 列們) 狀[c.狀態] = (狀[c.狀態] ?? 0) + 1;
console.log("帳本狀態：", 狀);
console.log("根本原因：", Object.fromEntries(組們.map((g) => [g.名, 沒過.filter((r) => r.組 === g.名).length]).filter(([, n]) => n)));
