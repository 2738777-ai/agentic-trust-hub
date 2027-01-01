// 插座的成績單：從主張帳本的跑分結果自動產生 web/成績單.json（scorecard.html 照它畫）。數字一個都不手打。
// 用法：node claims/run.mjs && node claims/scorecard.mjs        （或 npm run scorecard）
// 讀：claims/results/results.json（這一版）、claims/results/history/*.json（之前幾次的原始結果）、claims/scorecard-runs.json（每次的名字）、claims/ledger.csv
// 規矩：還沒修好的洞只寫「哪一區、幾題、哪一類」，不寫重現方法；每個數字都帶測的提交和日期。
import { readFile, writeFile, readdir } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import path from "node:path";

const 這裡 = path.dirname(new URL(import.meta.url).pathname);
const 根 = path.join(這裡, "..");
const 讀JSON = async (p) => JSON.parse(await readFile(p, "utf8"));
const git = (...a) => { try { return execFileSync("git", ["-C", 根, ...a], { encoding: "utf8" }).trim(); } catch { return null; } };
// Git 版本不同時，UTC 可能寫成 Z。統一成帳本既有的 +00:00，保留其他時區。
const 日期 = (提交) => git("log", "-1", "--format=%cI", 提交)?.replace(/Z$/, "+00:00") ?? null;   // 這次測的程式是哪一天的

// 只輸出要的欄位，不帶任何考題細節（細節裡有變形的寫法）
// 測的提交被重寫掉（不在這條分支上）時改用主線提交：連結只指向還在的提交
const 在分支上 = (c) => !!c && git("merge-base", "--is-ancestor", c, "HEAD") !== null;
const 精簡 = (r, 名) => ({
  檔: 名, 測的提交: 在分支上(r.摘要.測的提交) ? r.摘要.測的提交 : r.摘要.主線提交, 主線提交: r.摘要.主線提交, 日期: 日期(在分支上(r.摘要.測的提交) ? r.摘要.測的提交 : r.摘要.主線提交) ?? null,
  題數: r.摘要.題數, 過: r.摘要.計.過 ?? 0, 沒過: r.摘要.計.沒過 ?? 0, 封條們: r.摘要.封條們,
});

const 現在 = await 讀JSON(path.join(這裡, "results", "results.json"));
const 名字們 = await 讀JSON(path.join(這裡, "scorecard-runs.json"));
const 歷次 = [];
for (const f of (await readdir(path.join(這裡, "results", "history"))).filter((f) => f.endsWith(".json")).sort()) {
  const r = await 讀JSON(path.join(這裡, "results", "history", f));
  const 名 = 名字們[f]; if (!名) throw new Error(`claims/scorecard-runs.json 沒有寫 ${f} 叫什麼`);
  歷次.push({ ...精簡(r, f), 名 });
}
// 封條一定要跟這一版一樣：考卷換過的跑分不准放在同一條線上比
for (const h of 歷次) if (JSON.stringify(h.封條們) !== JSON.stringify(現在.摘要.封條們)) throw new Error(`${h.檔} 的考卷封條和這一版不一樣，不能放在一起比`);
歷次.push({ ...精簡(現在, "results.json"), 名: 名字們["results.json"] });

// 帳本：74 列主張，每列過幾題、沒過幾題（run.mjs 只公開這種總數，不公開逐題）
const 帳本行們 = (await readFile(path.join(這裡, "ledger.csv"), "utf8")).replace(/^\ufeff/, "").split(/\r?\n/).slice(1).filter(Boolean);
const 主張們 = 帳本行們.map((l) => { const 欄 = [...l.matchAll(/"((?:[^"]|"")*)"/g)].map((m) => m[1]); return { 編號: 欄[0], 資格: 欄[6] }; });
const 主張狀態 = { 全過: 0, 有沒過: 0, 未測: 0 };
for (const c of 主張們) { const x = 現在.主張統計?.[c.編號] ?? { 過: 0, 沒過: 0 }; 主張狀態[x.沒過 ? "有沒過" : x.過 ? "全過" : "未測"]++; }
const 原句題 = 現在.原句考題;

// 各區：照 run.mjs 的「目標」分；沒過的只給類別（固定的白話描述），不給題號、不給重現
const 區名 = {
  網站判定: ["網站判定（插座的總決定）", "Site verdict (the socket's decision)"],
  健康檢查: ["健康檢查頁", "Health-check page"],
  法典: ["法典本身（窮舉、改寫、拿掉一行）", "The law itself (every combination, rewrites, missing lines)"],
  側面藏字: ["網頁裡藏起來的字", "Hidden text on pages"],
  一行防護: ["一行防護（普通網站）", "One-line guard (ordinary sites)"],
  動手前掛勾: ["動手前掛勾（寫程式的代理）", "Before-action hook (coding agents)"],
  代付額度: ["模型代付額度", "Model allowance"],
  閘門: ["跨站閘門", "Cross-site gate"],
  數字: ["我們文件裡的數字", "Numbers in our own documents"],
};
const 還沒過的類別 = {
  網站判定: ["都是誤擋：正常的中文說明被送人看。要拿到這幾題，就得把門放鬆，我們沒有這樣做。", "All of these are over-blocking: a normal Chinese description sent to a person. Winning them would mean loosening the gate, so we did not."],
  健康檢查: ["流向圖還有漏標的情況。", "The data-flow map still misses some cases."],
  一行防護: ["有些付款、刪帳號按鈕的寫法還認不出來。", "Some ways of wording a pay or delete-account button are not recognized yet."],
  動手前掛勾: ["有些把祕密帶出門、或把網址改寫過的寫法還認不出來。", "Some ways of carrying a secret out, or of rewriting an address, are not recognized yet."],
  數字: ["考題比的是出題那天的數字。文件已經改對，也加了自動對帳：以後數字過期，測試會失敗。", "These questions compare against the numbers on the day they were written. The documents are now corrected, and a test fails when a number goes out of date."],
};
const 各區 = Object.entries(現在.摘要.各目標).map(([區, 計]) => ({
  區, 名: 區名[區] ?? [區, 區], 過: 計.過 ?? 0, 沒過: 計.沒過 ?? 0, 不算分: (計.只記錄 ?? 0) + (計.無效題 ?? 0) + (計.已承認的限制 ?? 0) + (計.判斷不了 ?? 0),
  類別: 計.沒過 ? 還沒過的類別[區] ?? ["還沒過的細節，修好以前不公開。", "Details stay private until fixed."] : null,
}));

const 計 = 現在.摘要.計;
const 輸出 = {
  說明: "由 claims/scorecard.mjs 從 claims/results/ 自動產生，請不要手改。",
  這一版: {
    測的提交: 現在.摘要.測的提交, 日期: 日期(現在.摘要.測的提交), 題數: 現在.摘要.題數,
    過: 計.過 ?? 0, 沒過: 計.沒過 ?? 0,
    不算分: { 只記錄: 計.只記錄 ?? 0, 無效題: 計.無效題 ?? 0, 已承認的限制: 計.已承認的限制 ?? 0, 判斷不了: 計.判斷不了 ?? 0 },
    主張數: 主張們.length, 原句主張數: 主張們.filter((c) => c.資格 === "原句").length, 主張狀態,
    原句考題: 原句題,
    封條們: 現在.摘要.封條們,
  },
  歷次: 歷次.map(({ 封條們, ...h }) => h),
  各區,
};
const 目標 = path.join(根, "web", "成績單.json");
const 新 = JSON.stringify(輸出, null, 1) + "\n";
if (process.argv.includes("--check")) {   // 測試用：檔案跟結果對不上就失敗（防止有人手改數字）
  const 舊 = await readFile(目標, "utf8").catch(() => "");
  if (舊 !== 新) { console.error("web/成績單.json 跟 claims/results/ 對不上：請跑 node claims/scorecard.mjs"); process.exit(1); }
  console.log(`成績單跟帳本結果一致：${計.過}/${現在.摘要.題數} 題過`); process.exit(0);
}
await writeFile(目標, 新);
console.log(`寫好 web/成績單.json：${計.過}/${現在.摘要.題數} 題過，${歷次.length} 次跑分`);
