// 全場體檢：用健檢頁同一份引擎（core/健檢.mjs）和同一份插座法典，依序檢查主辦方公開名單上的每個網站。
// 只讀公開檔案（健檢法典 G1），而且比健檢頁更慢：同一個網站兩次讀取至少隔 2.5 秒，同時最多檢查 6 個網站。
// 不送表單、不呼叫任何代理或模型。名單以外的主機一律不讀（H10 追夥伴追到名單外就停，記成判斷不了）；同一個檔全程只抓一次。
// 在 Node 裡照瀏覽器的跨站規則（CORS）判：回應沒有允許別的網站讀，就當讀不到。
// 用法：node tools/全場體檢.mjs <名單 agentic_websites.md> <輸出 JSON> [額外網址...]
import { readFileSync, writeFileSync } from "node:fs";
import { 健檢 } from "../core/健檢.mjs";

const [名單檔, 輸出, ...額外] = process.argv.slice(2);
if (!名單檔 || !輸出) { console.error("用法：node tools/全場體檢.mjs <名單.md> <輸出.json> [網址...]"); process.exit(2); }

export function 拆名單(md) {
  const 出 = [];
  for (const 行 of md.split(/\r?\n/)) {
    if (!行.trim().startsWith("|")) continue;
    const 格 = 行.split("|").map((x) => x.trim());
    const 網址 = 格[1]?.match(/^https?:\/\/\S+$/)?.[0];
    if (網址 && !出.includes(網址)) 出.push(網址);
  }
  return 出;
}

const 來源頁 = "https://2738777-ai.github.io";
const 使用者代理 = "Mozilla/5.0 (compatible; SocketHealthCheck/1.0; public-file self-check)";
const 間隔 = 2500, 同時 = 6;
const 等 = (ms) => new Promise((r) => setTimeout(r, ms));
const 上次 = new Map();
async function 排隊(主機) {
  for (;;) {
    const 前 = 上次.get(主機) ?? 0, 現 = Date.now();
    if (現 - 前 >= 間隔) { 上次.set(主機, 現); return; }
    await 等(間隔 - (現 - 前));
  }
}
let 總讀 = 0;
const 全程上限 = 12000;
const 存 = new Map(), 准主機 = new Set(["trust-hub-llm.2738777.workers.dev"]);   // 最後一個是我們自己的示範夥伴
let 名單外 = 0, 省下 = 0;
async function 慢讀(網址) {
  const 址 = String(網址?.url ?? 網址).split("#")[0], 主機 = new URL(址).host;
  if (!准主機.has(主機)) { 名單外++; throw new TypeError("off-list host, not read"); }
  if (存.has(址)) 省下++; else 存.set(址, 抓一次(址, 主機));
  const x = await 存.get(址);
  if (x.錯) throw new TypeError(x.錯);
  const r = new Response([204, 205, 304].includes(x.碼) ? null : x.字, { status: x.碼, headers: x.頭 });
  Object.defineProperty(r, "url", { value: x.落地 });   // 引擎要看轉址落在哪裡
  return r;
}
async function 抓一次(址, 主機) {
  if (++總讀 > 全程上限) return { 錯: "reached the whole-run limit" };
  await 排隊(主機);
  try {   // 計時從輪到自己才開始，排隊不算
    const r = await fetch(址, { redirect: "follow", signal: AbortSignal.timeout(20000), headers: { "User-Agent": 使用者代理, Origin: 來源頁, Accept: "*/*" } });
    const 准 = r.headers.get("access-control-allow-origin");
    if (准 !== "*" && 准 !== 來源頁) { try { await r.body?.cancel(); } catch { /* 已關 */ } return { 錯: "blocked by CORS (like a browser)" }; }
    const 塊 = []; let 大 = 0;
    for await (const c of r.body ?? []) { 大 += c.length; if (大 > 3e6) break; 塊.push(c); }
    return { 碼: r.status, 落地: r.url || 址, 頭: [...r.headers].filter(([k]) => /^(content-type|content-security-policy)$/.test(k)), 字: Buffer.concat(塊) };
  } catch (e) { return { 錯: `fetch failed: ${e?.name ?? ""}` }; }
}

const [核, 法典文字] = [await import("../web/核心包.js"), readFileSync(new URL("../core/法典.en.txt", import.meta.url), "utf8")];
const 網址們 = [...拆名單(readFileSync(名單檔, "utf8")), ...額外.filter((u) => !拆名單(readFileSync(名單檔, "utf8")).includes(u))];
if (process.env.SCAN_LIMIT) 網址們.splice(0, Math.max(0, 網址們.length - Number(process.env.SCAN_LIMIT)));
for (const u of 拆名單(readFileSync(名單檔, "utf8")).concat(額外)) 准主機.add(new URL(u).host);
console.log(`名單 ${網址們.length} 個網址`);
const 結果們 = new Array(網址們.length);
let 下一個 = 0, 完成 = 0;
async function 工人() {
  while (下一個 < 網址們.length) {
    const i = 下一個++;
    const 網址 = 網址們[i];
    const 開始 = Date.now();
    try {
      const r = await 健檢(網址, { fetch: 慢讀, 頁來源: 來源頁, 核, 法典文字, 准本機: process.env.HC_LOCAL_TEST === "1" });
      結果們[i] = { 網址, 秒: Math.round((Date.now() - 開始) / 1000), 不適用: r.不適用?.種類 ?? null, 錯誤: r.錯誤?.[0] ?? null,
        結果: r.結果.map((x) => ({ id: x.id, 級: x.級, 細: x.細.map((d) => ({ 級: d.級, 碼: d.碼, 字: d.字 })) })), 讀過: r.讀過.length };
    } catch (e) {
      結果們[i] = { 網址, 例外: String(e?.message ?? e).slice(0, 200) };
    }
    完成++;
    if (完成 % 20 === 0) console.log(`進度 ${完成}/${網址們.length}`);
  }
}
await Promise.all(Array.from({ length: 同時 }, 工人));
writeFileSync(輸出, JSON.stringify({ 時間: new Date().toISOString(), 來源頁, 網址數: 網址們.length, 總讀, 結果們 }, null, 1));
// 同一批檔案再用舊版引擎跑一次（只從記憶體拿，不再去讀別人的網站），規則改動的影響才分得出來
const 舊結果們 = [];
if (process.env.OLD_DIR) {
  const { pathToFileURL } = await import("node:url"), 舊 = pathToFileURL(`${process.env.OLD_DIR}/`);
  const [{ 健檢: 舊健檢 }, 舊核, 舊法] = [await import(new URL("core/健檢.mjs", 舊)), await import(new URL("web/核心包.js", 舊)), readFileSync(new URL("core/法典.en.txt", 舊), "utf8")];
  const 只讀存的 = (u, o) => (存.has(String(u?.url ?? u).split("#")[0]) ? 慢讀(u, o) : Promise.reject(new TypeError("not cached")));
  for (const 網址 of 網址們) {
    try { const r = await 舊健檢(網址, { fetch: 只讀存的, 頁來源: 來源頁, 核: 舊核, 法典文字: 舊法, 夥伴間隔毫秒: 0 }); 舊結果們.push({ 網址, 結果: r.結果.map((x) => ({ id: x.id, 級: x.級, 細: x.細.map((d) => ({ 級: d.級, 碼: d.碼, 字: d.字 })) })) }); }
    catch (e) { 舊結果們.push({ 網址, 例外: String(e?.message ?? e).slice(0, 200) }); }
  }
  const 舊表 = {}; for (const x of 舊結果們) for (const c of x.結果 ?? []) { (舊表[c.id] ??= {})[c.級] = (舊表[c.id]?.[c.級] ?? 0) + 1; }
  console.log("舊版總數（不點名）", JSON.stringify(舊表));
}
const 計 = (f) => 結果們.filter(f).length;
console.log(`完成 ${網址們.length} 個；適用 ${計((x) => x.結果?.length)}、不是代理網站 ${計((x) => x.不適用 === "不是代理網站")}、讀不到 ${計((x) => x.不適用 === "讀不到")}、說明檔壞 ${計((x) => x.錯誤)}、例外 ${計((x) => x.例外)}；總讀取 ${總讀} 次`);
console.log(`實際抓 ${總讀} 次、重複省下 ${省下} 次、名單外沒讀 ${名單外} 次`);
const 表 = {}; for (const x of 結果們) for (const c of x.結果 ?? []) { (表[c.id] ??= {})[c.級] = (表[c.id]?.[c.級] ?? 0) + 1; }
console.log("總數（不點名）", JSON.stringify(表));
// 留原文（只進加密檔）：全部網站的 JSON；有紅字或黃字的網站連網頁和程式一起留。之後改規則可以離線重放，不必再去讀別人的網站。
const 要細看 = new Set([...結果們, ...舊結果們].filter((x) => (x.結果 ?? []).some((c) => /^H(8|9|10|11|12|13)$/.test(c.id) && /WARN|FAIL/.test(c.級))).map((x) => new URL(x.網址).host));
const 原文 = {};
for (const [址, p] of 存) {
  const x = await p;
  if (x.錯) { 原文[址] = { 錯: x.錯 }; continue; }
  const 型 = x.頭.find(([k]) => k === "content-type")?.[1] ?? "", 小 = x.字.length <= 600000;
  if (小 && (/\.json(\?|$)/.test(址) || /json/.test(型) || 要細看.has(new URL(址).host))) 原文[址] = { 碼: x.碼, 落地: x.落地, 頭: x.頭, 字: x.字.toString("utf8") };
  else 原文[址] = { 碼: x.碼, 落地: x.落地, 頭: x.頭, 略: x.字.length };
}
writeFileSync(輸出, JSON.stringify({ 時間: new Date().toISOString(), 來源頁, 網址數: 網址們.length, 總讀, 結果們, 舊結果們, 原文 }));
console.log(`留下原文 ${Object.values(原文).filter((x) => x.字 != null).length} 個檔`);
