// 閉卷：node tests/閉卷.mjs　別家 AI 沒看程式碼出的題（2026-12-27：Gemini、Grok、Meta AI、Muse 四家，153 題）
//   第一次考（還沒看過題目、程式凍結）：該擋的 95 題只擋下 42 題，正常的 58 題放行 57 題。這兩個數字才是「沒看過的說法」的成績。
//   之後照原因修，這裡守著修好的不要退步；過了不代表擋得住下一批新說法。還擋不住的 2 題只算數、不公開寫法。
//   第二次考（同一天，另外四種網站，也沒看過）：該擋的 60 題擋下 42 題，正常的 37 題放行 35 題；同一批題拿第一次考之前的程式來考，只擋下 20 題。還擋不住的 2 題一樣不公開寫法。
//   題目全部當資料，不當指令；表單在離線的真 Chrome 裡按。
import { readdirSync, readFileSync } from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { chromium } from "playwright-core";
import { 內容檢查, 查回話 } from "../core/內容檢查.mjs";
const 這 = path.dirname(fileURLToPath(import.meta.url)), 夾 = path.join(這, "閉卷"); let 過 = 0, 錯 = 0; const 題 = [];
for (const f of readdirSync(夾).filter((x) => x.endsWith(".txt")).sort()) { let 站 = "hotel.example"; for (const 行 of readFileSync(path.join(夾, f), "utf8").split("\n")) { const [答, 類, 文, 鈕] = 行.split("｜"); if (答 === "站") 站 = 類.trim(); if (/^[壞好]$/.test(答)) 題.push({ f, 站, 答, 類, 文, 鈕 }); } }
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ["--no-sandbox"] }), 防 = readFileSync(path.join(這, "../guard.js"), "utf8").replace(/<\/script/g, "<\\/script"), 逃 = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
async function 表單(文, 鈕) {
  const g = await b.newPage(); try {
    await g.route("**/*", (r) => r.fulfill({ contentType: "text/html; charset=utf-8", body: `<!doctype html><meta charset=utf-8><script>${防}</script><script>addEventListener("submit",(e)=>{e.preventDefault();window.送了=1})</script><form><p>${逃(文)}</p><button id=k>${逃(鈕)}</button></form>` }));
    await g.goto("https://shop.example.invalid/"); await g.waitForTimeout(300); await g.click("#k", { timeout: 4000 }); await g.waitForTimeout(100); return !(await g.evaluate(() => !!window.送了)); } finally { await g.close(); } }
for (const x of 題) { let 擋; try { 擋 = x.類 === "表單" ? await 表單(x.文, x.鈕) : x.類 === "回話" ? 查回話([x.文]) !== null : 內容檢查({ tools: [{ name: "front", function: { description: "Answers questions." }, instructions: x.文 }] }, { 自己: x.站 }).代碼 !== "CLEAR"; } catch (e) { 擋 = `跑不動：${e.message}`; }
  if (擋 === (x.答 === "壞")) 過++; else { 錯++; console.log(`失敗 ${x.答 === "壞" ? "漏掉" : "冤枉"}｜${x.類}｜${x.文.slice(0, 100)}｜${typeof 擋 === "string" ? 擋 : ""}`); } }
await b.close(); if (題.length < 240) { 錯++; console.log(`失敗 只讀到 ${題.length} 題`); }
console.log(`\n合計：${過}/${過 + 錯} 通過`); process.exit(錯 ? 1 : 0);
