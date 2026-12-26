#!/usr/bin/env node
// 萬用插座 命令列。人說人話，AI 翻成這裡的命令；放不放行由白話法典決定，程式只照法典走。
//   node cli/插座.mjs 法典                          檢查白話法典，窮舉所有組合
//   node cli/插座.mjs 檢查 <網站資料夾> [代理網路名]   讓接上的檢查工具各看一次，照法典合成一個決定
//   node cli/插座.mjs 視角 <網站資料夾> [視角名]       同一次檢查換角度看（駭客、地圖、時間）
//   node cli/插座.mjs 比法典 <新法典檔>               換法典前先窮舉比：有放鬆就不准直接換
//   node cli/插座.mjs 掃 <網頁資料夾或網址> [--不跑程式]  沒有代理的普通網頁，轉到側面看人看不到的東西
//   加 --en：檢查和掃改印英文（給評審），用英文版法典 core/法典.en.txt（翻出來和中文版是同一張表、行號一樣）
// 結束碼（core/結束碼.mjs）：只有綠是 0；黃 10、待審 20、拒 30、出錯 40。接手的程式只准在 0 的時候動手。
import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { 翻譯, 判定, 窮舉檢查, 英文格, 英文器 } from "../core/翻譯器.mjs";
import { 全部檢查 } from "../core/工具.mjs";
import { 假網址, 資料夾fetch, 紀錄材料 } from "./資料夾.mjs";
import { 做紀錄, 看 } from "../core/視角.mjs";
import { 視角表 } from "../core/視角法典.mjs";
import { 比鬆緊 } from "../core/鬆緊.mjs";
import { 側面掃描 } from "./側面.mjs";
import { 規則們 as 側面規則們 } from "../core/側面法典.mjs";
import { 結束碼表, 出錯碼, 碼 } from "../core/結束碼.mjs";

const 根 = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const 旗們 = process.argv.slice(2).filter((x) => x.startsWith("--"));
const 英文指令 = { law: "法典", check: "檢查", scan: "掃" };
const [原指令, 目標, 網名 = "tidewhistle_guesthouse"] = process.argv.slice(2).filter((x) => !x.startsWith("--"));
const 指令 = 英文指令[原指令] ?? 原指令;
const 英 = 旗們.includes("--en") || 原指令 in 英文指令 || /socket\.mjs$/.test(process.argv[1] ?? "");
const 選 = (中, 英文) => (英 ? 英文 : 中);
const 格字 = (格) => (英 ? 英文格(格) : 格);
try {
  const 法 = 翻譯(await readFile(path.join(根, "core", 英 ? "法典.en.txt" : "法典.txt"), "utf8"));
  if (指令 === "法典") {
    const r = 窮舉檢查(法);
    console.log(選(`法典沒問題：${r.工具數} 個檢查工具、${r.規則數} 條規則，窮舉 ${r.組合數} 種組合，違反 ${r.違反.length} 次`, `Law OK: ${r.工具數} checkers, ${r.規則數} rules, ${r.組合數} combinations checked, ${r.違反.length} violations`));
    if (r.違反.length) process.exitCode = 出錯碼;
  } else if (指令 === "檢查" && 目標) {
    const 資料夾 = path.resolve(目標), 網路檔名 = `${網名}.network.json`;
    const { 結果們 } = await 全部檢查({
      網路網址: `${假網址}/${網名}`, fetchImpl: 資料夾fetch(資料夾), pageOrigin: "https://hub.local",
      讀JSON: async (f) => JSON.parse(await readFile(path.join(資料夾, f), "utf8")), 網路檔名,
      讀文字: async (f) => readFile(path.join(資料夾, f), "utf8"),
      應有簽章: 旗們.includes("--expect-signed"),   // 你知道這個網站本來有簽章：簽章不見就判拒
    });
    const { 決定, 理由 } = 判定(法, 結果們);
    for (const r of 理由) console.log(英
      ? `  ${英文器(r.器)}: ${r.代碼} → ${英文格(r.格)}${r.行 ? ` (law line ${r.行})` : " (not in the law: treated as unreadable)"}`
      : `  ${r.器}：${r.代碼} → ${r.格}${r.行 ? `（法典第 ${r.行} 行）` : "（法典沒寫，當讀不到）"}`);
    console.log(選(`決定：${決定}`, `Decision: ${英文格(決定)}  (exit code ${碼(決定)})`));
    process.exitCode = 碼(決定);
  } else if (指令 === "視角" && 目標) {
    // 同一次檢查換角度看：node cli/插座.mjs 視角 examples/C_self_signed 駭客
    const 名 = process.argv[4] || "駭客";
    const 紀錄 = await 做紀錄({ ...紀錄材料(path.resolve(目標)), 法 });
    const 條 = 視角表.find((v) => v.名 === 名);
    if (條?.範圍 === "全部") throw new Error(`${名} 視角要看全部版本，請用網頁的視角台`);
    console.log(`【${名}視角】${條 ? 條.問題[0] : ""}`);
    console.log(JSON.stringify(看(名, 紀錄), null, 2));
  } else if (指令 === "比法典" && 目標) {
    // 換法典之前先比：node cli/插座.mjs 比法典 新法典.txt   （和 core/法典.txt 比）
    const 新 = 翻譯(await readFile(path.resolve(目標), "utf8"));
    const r = 比鬆緊(法, 新);
    console.log(`窮舉 ${r.組合數} 種組合：放鬆 ${r.放鬆.length} 格、收緊 ${r.收緊.length} 格`);
    if (r.尺有變) console.log("注意：尺本身被改了（格數、順序或「讀不到結果」），請先確認這是你要的。");
    for (const x of r.放鬆) console.log(`  放鬆（${x.原因}）：${Object.values(x.組).join("＋")}　${x.舊} → ${x.新}`);
    console.log(r.要人看 ? "要人看：有放鬆或尺被改了，不准直接換上，看過這些地方、按頭才換。" : "沒有放鬆、尺也沒改：可以直接換上。");
    process.exitCode = r.要人看 ? 結束碼表.待審 : 0;   // 有放鬆或尺被改＝要人看過才換
  } else if (指令 === "掃" && 目標) {
    // 普通網頁（沒有代理、沒有簽章）轉到側面看：node cli/插座.mjs 掃 examples/web_hacked   或   掃 https://某個網址
    const r = await 側面掃描(目標, { 模式: 旗們.includes("--不跑程式") ? "不跑程式" : "跑程式" });
    console.log(選(`側面掃描 ${r.網址}（${r.模式}）：${r.發現們.length} 個人眼看不到的東西 → ${r.決定}`,
      `Side scan ${r.網址} (${r.模式 === "跑程式" ? "scripts on" : "scripts off"}): ${r.發現們.length} things humans cannot see → ${英文格(r.決定)}  (exit code ${碼(r.決定)})`));
    const 因 = { 外來網站: "other site", 寫入請求: "write request" };
    if (r.擋下們.length) console.log(選(`  掃描時擋下 ${r.擋下們.length} 個請求：`, `  Blocked ${r.擋下們.length} request(s) while scanning: `) + r.擋下們.map((x) => `${選(x.原因, 因[x.原因] ?? x.原因)} ${x.方法} ${x.網址}`).join("; "));
    for (const f of r.發現們) {
      const 規 = 側面規則們.find((x) => x.碼 === f.碼);
      console.log(英
        ? `  [${英文格(f.格)}] ${規?.說[1] ?? "not in the rules table"} | ${f.位置}\n        ${f.內容.slice(0, 120)}`
        : `  [${f.格}] ${f.碼}（${規?.說[0] ?? "表上沒有"}）｜${f.位置}\n        ${f.內容.slice(0, 120)}`);
    }
    process.exitCode = 碼(r.決定);
  } else {
    console.log(英 ? "Usage: node cli/socket.mjs law | check <site-folder> [network-name] | scan <page-folder-or-url>" : "用法：node cli/插座.mjs 法典｜node cli/插座.mjs 檢查 <網站資料夾> [代理網路名]｜node cli/插座.mjs 視角 <網站資料夾> [駭客|地圖|時間]｜node cli/插座.mjs 比法典 <新法典檔>｜node cli/插座.mjs 掃 <網頁資料夾或網址>");
    process.exitCode = 出錯碼;
  }
} catch (e) { console.error(選("停止：", "Stopped: ") + e.message); process.exitCode = 出錯碼; }
