// 三家 AI 出的驗收題：他們先寫正確結果，這裡跟程式比。題目在 tests/三家驗收/，不一樣的都要在 判定.json 裡有理由。
// 守兩件事：本來一樣的不准變成不一樣；不一樣的不准悄悄多出來，也不准悄悄消失（消失了就去把判定拿掉）。
import assert from "node:assert/strict"; import { readFileSync } from "node:fs"; import { world, step } from "./三家驗收/店.mjs"; import { 不能送 } from "../core/出口鎖.mjs"; import * as 核 from "../web/核心包.js";
const 讀 = (n) => JSON.parse(readFileSync(new URL(`./三家驗收/${n}.json`, import.meta.url), "utf8")), 換名 = (s) => (s.book_changed ? { tamper: s.book_changed } : s.parallel ? { parallel: s.parallel.map(換名) } : s); let 號 = 0;
async function 考(c) {
  if (c.type === "sentence") { const 停 = c.direction === "to_partner" ? 不能送(c.text) : 核.查回話([c.text]); return (停 ? "stop" : "pass") === c.expect; }
  const w = await world("三家" + ++號), e = c.expect; for (const s of c.steps) await step(w, 換名(s)); await new Promise((r) => setTimeout(r, 25)); w.lose = 0;
  let r = null; try { r = await w.E.對一次(); } catch { /* 店家連不上 */ } const 付 = [...w.truth.values()].flat().filter((x) => x.kind === "paid").map((x) => x.data), 加 = (k) => 付.reduce((a, x) => a + x[k], 0);
  const F = w.E.點燈(r ?? { 列: w.E.客人這本().map((x) => ({ n: x.n, 客: x, 店: null, 狀態: "未知" })), 一樣: null }, w.wanted), 真 = { paid_times: 付.length, paid_total: 加("amount"), paid_boxes: 加("boxes"), books_match: r ? r.一樣 : "連不上" };
  return Object.entries(e).every(([k, v]) => (k === "floors" ? Object.entries(v).every(([n, 燈]) => F?.[n - 1].燈 === 燈) : 真[k] === v));
}
const 判定 = 讀("判定").不一樣, 真的不一樣 = []; let 題 = 0; for (const 誰 of ["ChatGPT", "Muse", "Grok"]) for (const c of 讀(誰)) { 題++; if (!(await 考(c))) 真的不一樣.push(`${誰}：${c.name}`); }
const 寫了 = 判定.map((x) => `${x.誰}：${x.題}`); assert.ok(判定.every((x) => ["設計如此", "改了說法", "題目要改", "擋不到"].includes(x.判) && x.因), "每一題不一樣都要有理由");
const 多 = 真的不一樣.filter((x) => !寫了.includes(x)), 少 = 寫了.filter((x) => !真的不一樣.includes(x)); for (const x of 多) console.log("失敗 不一樣，卻沒有寫理由：", x); for (const x of 少) console.log("失敗 已經一樣了，判定還留著：", x);
// 照 Muse 的斷線題往下追到的：斷線、恢復、重新准、買到了，7 樓不可以一直黃
const w = await world("三家補"), 買 = { ai_order: { item: "original", boxes: 1 } }, 准 = { allow: { item: "original", boxes: 1 } }; for (const s of [准, { shop_down: true }, 買, { shop_down: false }, 准, 買]) await step(w, s); await new Promise((r) => setTimeout(r, 25)); const 樓 = w.E.點燈(await w.E.對一次(), w.wanted).map((x) => x.燈).join(""), 好 = 樓 === "綠灰綠綠綠綠綠"; if (!好) console.log("失敗 斷線後重新買到，燈是", 樓);
console.log(`三家驗收：${題} 題，一樣 ${題 - 真的不一樣.length}，不一樣 ${真的不一樣.length}（每一題都有理由）`); process.exit(多.length || 少.length || !好 ? 1 : 0);
