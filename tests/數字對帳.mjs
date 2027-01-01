// 數字對帳：說明文件裡的每個數字，都要當場算得出來（2026-12-27 第三份考卷：六個舊數字，改程式時沒人回來改文件）。
//   一、登記表：哪個檔、哪句話、數字從哪裡算。算出來和文件不一樣 → 失敗。
//   二、沒登記的也算失敗：文件裡新寫了「幾項、幾條、幾種組合、N tests」卻沒登記，這裡會叫。
//   歷史紀錄（某年某日量的）不會變，登記成「歷史」，只核對字還在不在。
import { readFileSync } from "node:fs"; import { execFile } from "node:child_process"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { 翻譯, 窮舉檢查 } from "../core/翻譯器.mjs"; import { 健檢法典 } from "../core/健檢法典.mjs"; import { 一般法典 } from "../core/一般健檢法典.mjs";
// 少了套件就算不出來，這時候要說「跑不了」，不能說文件寫錯（2026-12-30）
const 沒裝的話 = "跑不了，不是數字對不上：少了套件。請先執行 npm install，再跑一次。\nCould not run (this is not a mismatch): packages are missing. Run npm install first.";
const 根 = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), 讀 = (p) => readFileSync(path.join(根, p), "utf8");

// ---------- 數字從哪裡來 ----------
const 跑過的 = new Map();
const 跑 = (檔, 參 = []) => { if (!跑過的.has(檔)) 跑過的.set(檔, new Promise((好) => execFile(process.execPath, [...參, path.join(根, 檔)], { maxBuffer: 1e8, timeout: 180_000 }, (_e, o, 錯字) => { if (/Cannot find package/.test(錯字)) { console.log(沒裝的話); process.exit(2); } 好(o); }))); return 跑過的.get(檔); };
const 過數 = (檔) => async () => Number((await 跑(檔)).match(/(\d+)\s*過、0\s*錯/)?.[1] ?? NaN);              // 有錯就算不出來 → 失敗
const 官方過數 = (檔) => async () => { const o = await 跑(檔, ["--test", "--test-reporter=tap"]); return /# fail 0\b/.test(o) ? Number(o.match(/# pass (\d+)/)?.[1]) : NaN; };
const 三家 = (哪) => async () => Number((await 跑("tests/三家驗收.mjs", ["--no-warnings"])).match({ 題: /(\d+) 題/, 一樣: /，一樣 (\d+)/, 不一樣: /不一樣 (\d+)/ }[哪])?.[1] ?? NaN);
const 規則數 = (檔) => () => 窮舉檢查(翻譯(讀(檔))).規則數, 組合數 = (檔) => () => { const r = 窮舉檢查(翻譯(讀(檔))); return r.違反.length ? NaN : r.組合數; };

// ---------- 登記表：[檔, 句型（括號是數字）, 怎麼算] ----------
export const 登記 = [
  ["JUDGES.md", /separate count: (\d+) combinations/, 組合數("core/法典.txt")],
  ["JUDGES.md", /(\d+) tests, plus a run inside/, 過數("tests/動手前.mjs")],
  ["JUDGES.md", /(\d+) 項測試，另外裝進/, 過數("tests/動手前.mjs")],
  ["JUDGES.md", /mjs` \((\d+) questions/, 三家("題")], ["JUDGES.md", /with the program; (\d+) match/, 三家("一樣")], ["JUDGES.md", /each of the (\d+) that do not/, 三家("不一樣")],
  ["docs/devpost-submission.md", /happen in (\d+) situations/, 三家("題")], ["docs/devpost-submission.md", /Now (\d+) match/, 三家("一樣")], ["docs/devpost-submission.md", /each of the other (\d+)\./, 三家("不一樣")],
  ["README.md", /agentic: (\d+) checks/, () => 健檢法典.length], ["README.md", /ordinary: (\d+)\)/, () => 一般法典.length],
  ["health.html", /shops get (\d+) checks/, () => 一般法典.length], ["health.html", /AI agent get (\d+)\b/, () => 健檢法典.length],
  ["door/README.md", /（(\d+) 條，\d+ 種組合/, 規則數("door/門法典.txt")], ["door/README.md", /條，(\d+) 種組合窮舉過/, 組合數("door/門法典.txt")],
  ["door/表單門.md", /(\d+) 種組合窮舉過/, 組合數("door/表單門法典.txt")],
  ["experiments/README.md", /攻防\.mjs`（(\d+) 項/, 過數("tests/攻防.mjs")],
  ["hook/README.md", /（(\d+) 條，\d+ 種組合/, 規則數("hook/代理動作法典.txt")], ["hook/README.md", /條，(\d+) 種組合窮舉過/, 組合數("hook/代理動作法典.txt")],
  ["hook/README.md", /動手前\.mjs`（(\d+) 項/, 過數("tests/動手前.mjs")], ["hook/README.md", /Tested with (\d+) cases/, 過數("tests/動手前.mjs")],
  ["mcp/README.md", /mcp\.mjs`（(\d+) 項/, 過數("tests/mcp.mjs")], ["mcp/README.md", /五個工具：(\d+) 項全過/, 過數("tests/mcp.mjs")], ["mcp/README.md", /client \((\d+) tests\)/, 過數("tests/mcp.mjs")],
  ["mcp/README.md", /最多 (\d+) 種組合/, () => Number(讀("worker/唯讀工具.js").match(/比法典\(input, law, 核, (\d+)\)/)?.[1])],
  ["代理網站法典.md", /代付\.mjs` (\d+) 條規矩/, 過數("tests/代付.mjs")], ["代理網站法典.md", /trust_gate\.test\.mjs` (\d+) 條/, 官方過數("tests/agent/trust_gate.test.mjs")],
  ["docs/資安事件註解.md", /內網\.mjs`：(\d+) 過/, 過數("tests/內網.mjs")], ["docs/資安事件註解.md", /陷阱\.mjs`：(\d+) 過/, 過數("tests/陷阱.mjs")],
  ["docs/devpost-submission.md", /missed 57 of (98) attacks/, "歷史：2026-12-25 封存考卷"], ["docs/devpost-submission.md", /all (286) sites/, "歷史：2026-12-23 全場健檢"],
  ["docs/devpost-submission.md", /3 of (3) attack questions/, "歷史：2026-12-23 真模型演練"], ["experiments/README.md", /594 招整理成 (44) 種走法/, "歷史：修補實驗"], ["docs/資安事件註解.md", /同一份測試錯 (5) 項/, "歷史：修補前的舊程式"],
];
// 用字寫的數字也對（交件稿：it now has fourteen、followed by thirteen more）
export const 用字的 = [["docs/devpost-submission.md", /it now has (\w+)\)/, () => 健檢法典.length], ["docs/devpost-submission.md", /followed by (\w+) more checks/, () => 健檢法典.length - 1]];
const 字數 = { ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18 };
// 自己長大的數字不准寫死：整套測試的總數
export const 不准寫死 = [["代理網站法典.md", /全部（\d+ 項）/], ["README.md", /all \d+ tests/i], ["JUDGES.md", /all \d+ tests/i]];

const 帶單位 = /(\d[\d,]*)\s*-?\s*(?:tests\b|checks\b|rules\b|combinations\b|cases\b|questions\b|attacks\b|項(?!目)|條(?!件)|種(?:組合|走法)|過、0)/g;
const 掃的 = [...new Set(登記.map(([f]) => f))];
export async function 對帳(讀檔 = 讀) {
  const 錯 = [];
  for (const [檔, 式, 算] of 登記) { const m = 讀檔(檔).match(式); if (!m) { 錯.push(`${檔}：找不到「${式.source}」這句（改寫了就要改登記表）`); continue; } if (typeof 算 === "string") continue; const 真 = await 算(); if (Number(m[1]) !== 真) 錯.push(`${檔}：文件寫 ${m[1]}，實際是 ${真}（${m[0].slice(0, 40)}）`); }
  for (const [檔, 式, 算] of 用字的) { const m = 讀檔(檔).match(式); if (!m || 字數[m[1]] !== 算()) 錯.push(`${檔}：文件寫 ${m?.[1] ?? "（找不到）"}，實際是 ${算()}`); }
  for (const [檔, 式] of 不准寫死) if (式.test(讀檔(檔))) 錯.push(`${檔}：把會自己長大的總數寫死了`);
  for (const 檔 of 掃的) { const 文 = 讀檔(檔).replace(/<style[\s\S]*?<\/style>/g, ""); const 認得 = 登記.filter(([f]) => f === 檔).flatMap(([, 式]) => { const m = 文.match(式); return m ? [[m.index, m.index + m[0].length + 12]] : []; });
    for (const m of 文.matchAll(帶單位)) if (!認得.some(([a, b]) => m.index >= a - 2 && m.index <= b)) 錯.push(`${檔}：「${文.slice(Math.max(0, m.index - 16), m.index + m[0].length + 10).replace(/\s+/g, " ")}」這個數字沒登記，沒人知道它從哪裡來`); }
  return 錯;
}
let 過 = 0, 壞 = 0; const 驗 = (x, 名, 補 = "") => { x ? 過++ : 壞++; console.log(x ? "通過" : "失敗", 名, x ? "" : 補); };
const 錯 = await 對帳(); 驗(錯.length === 0, `說明文件的 ${登記.length + 用字的.length} 個數字都對得上`, "\n  " + 錯.join("\n  "));
// 咬人：把文件裡的數字一個一個改錯，每一個都要叫
let 沒叫 = []; for (const [檔, 式, 算] of 登記) { if (typeof 算 === "string") continue; const 假讀 = (p) => p === 檔 ? 讀(p).replace(式, (整, n) => 整.replace(n, String(Number(n) + 1))) : 讀(p); if ((await 對帳(假讀)).length === 0) 沒叫.push(`${檔} ${式.source}`); }
驗(沒叫.length === 0, "咬人：任何一個數字改錯都會叫", 沒叫.join("、"));
驗((await 對帳((p) => 讀(p) + (p === "hook/README.md" ? "\n另外還有 77 項測試。" : ""))).some((x) => x.includes("沒登記")), "咬人：新寫一個沒登記的數字會叫");
驗((await 對帳((p) => 讀(p) + (p === "代理網站法典.md" ? "\n全部（70 項）" : ""))).some((x) => x.includes("寫死")), "咬人：把會自己長大的總數寫死會叫");
console.log(`\n數字對帳：${過} 過、${壞} 錯`); process.exitCode = 壞 ? 1 : 0;
