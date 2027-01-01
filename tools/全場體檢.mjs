// 全場體檢：用健檢頁同一份引擎（core/健檢.mjs）和同一份插座法典，依序檢查主辦方公開名單上的每個網站。
// 只讀公開檔案（健檢法典 G1），而且比健檢頁更慢：同一個網站兩次讀取至少隔 2.5 秒，同時最多檢查 8 個網站。
// 不送表單、不呼叫任何代理或模型、不讀名單以外的網站。在 Node 裡照瀏覽器的跨站規則（CORS）判：回應沒有允許別的網站讀，就當讀不到。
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
const 間隔 = 2500, 同時 = 8;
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
const 全程上限 = 16000;
async function 慢讀(網址, 選項 = {}) {
  if (++總讀 > 全程上限) throw new TypeError("reached the whole-run limit");
  await 排隊(new URL(網址).host);
  const r = await fetch(網址, { redirect: "follow", signal: 選項.signal, headers: { "User-Agent": 使用者代理, Origin: 來源頁, Accept: "*/*" } });
  const 准 = r.headers.get("access-control-allow-origin");
  if (准 !== "*" && 准 !== 來源頁) { try { await r.body?.cancel(); } catch {} throw new TypeError("blocked by CORS (like a browser)"); }
  return r;
}

// MCP 找不找得到：別人的 AI 多半在伺服器上讀，不受瀏覽器跨站規則限制，所以這裡不套 CORS；一樣排隊、一樣有上限。
async function 直讀(網址) {
  if (++總讀 > 全程上限) return null;
  try {
    await 排隊(new URL(網址).host);
    const 停 = new AbortController(); const 計時 = setTimeout(() => 停.abort(), 15000);
    const r = await fetch(網址, { redirect: "follow", signal: 停.signal, headers: { "User-Agent": 使用者代理, Accept: "*/*" } });
    const t = r.ok ? (await r.text()).slice(0, 2_000_000) : (await r.body?.cancel(), "");
    clearTimeout(計時);
    return { ok: r.ok, status: r.status, text: t, url: r.url };
  } catch { return null; }
}
const 像MCP = (v) => typeof v === "string" && /^https:\/\/[^\s"'<>]+/i.test(v) && /mcp/i.test(v);
const 物件 = (t) => { try { const j = JSON.parse(String(t).replace(/^\uFEFF/, "")); return j && typeof j === "object" && !Array.isArray(j) ? j : null; } catch { return null; } };
function 指向(am) {
  if (!am || typeof am !== "object") return null;
  const 候 = [am.url, am.endpoint, am.mcp_url, am.remote_mcp?.url, am.remote_mcp?.endpoint, ...(Array.isArray(am.servers) ? am.servers.map((x) => x?.url) : [])];
  const u = 候.find(像MCP);
  return u ? new URL(u).host : null;
}
export async function 找MCP(網址, 基底) {
  const 出 = { 子路徑: false, 說明檔欄: false, 說明檔指向: false, 旁檔: false, 旁檔指向: false, 根發現檔: false, 根發現檔指向: false, 根發現檔屬本站: false, 網頁網址: false, 主機: [] };
  const u = new URL(網址);
  const 站 = 基底 ?? new URL("./", u).href.replace(/\/$/, "");
  出.子路徑 = new URL(站 + "/").pathname !== "/";
  let 網名 = [];
  if (基底) {
    const m = await 直讀(`${站}/agent-manifest.json`);
    const j = m?.ok ? 物件(m.text) : null;
    網名 = (Array.isArray(j?.networks) ? j.networks : []).map((n) => n?.name).filter(Boolean);
    if (j?.agent_mcp) { 出.說明檔欄 = true; const h = 指向(j.agent_mcp); if (h) { 出.說明檔指向 = true; 出.主機.push(h); } }
  }
  const a = await 直讀(`${站}/agent-mcp.json`);
  const aj = a?.ok ? 物件(a.text) : null;
  if (aj) { 出.旁檔 = true; const h = 指向(aj); if (h) { 出.旁檔指向 = true; 出.主機.push(h); } }
  const w = await 直讀(`${u.origin}/.well-known/nsdeploy-agent.json`);
  const wj = w?.ok ? 物件(w.text) : null;
  if (wj) {
    出.根發現檔 = true;
    出.根發現檔屬本站 = !出.子路徑 || 網名.includes(wj.network);   // 發現檔只在網域最上層：放子路徑的站，最上層那份是網域主人的
    const h = 指向(wj); if (h) { 出.根發現檔指向 = true; if (出.根發現檔屬本站) 出.主機.push(h); }
  }
  const p = await 直讀(網址);
  if (p?.ok && /<html|<body|<!doctype/i.test(p.text)) {
    const 字 = p.text.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ");
    const 網 = (字.match(/https:\/\/[^\s"'<>)]+/gi) || []).filter((x) => /\/mcp\b/i.test(x));
    if (網.length) { 出.網頁網址 = true; 出.主機.push(new URL(網[0]).host); }
  }
  出.主機 = [...new Set(出.主機)];
  出.找得到 = 出.說明檔指向 || 出.旁檔指向 || (出.根發現檔指向 && 出.根發現檔屬本站) || 出.網頁網址;
  return 出;
}

const [核, 法典文字] = [await import("../web/核心包.js"), readFileSync(new URL("../core/法典.en.txt", import.meta.url), "utf8")];
const 網址們 = [...拆名單(readFileSync(名單檔, "utf8")), ...額外.filter((u) => !拆名單(readFileSync(名單檔, "utf8")).includes(u))];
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
        結果: r.結果.map((x) => ({ id: x.id, 級: x.級, 細: x.細.map((d) => ({ 級: d.級, 字: d.字 })) })), 讀過: r.讀過.length, MCP: await 找MCP(網址, r.網站 ?? null) };
    } catch (e) {
      結果們[i] = { 網址, 例外: String(e?.message ?? e).slice(0, 200) };
    }
    完成++;
    if (完成 % 20 === 0) console.log(`進度 ${完成}/${網址們.length}`);
  }
}
await Promise.all(Array.from({ length: 同時 }, 工人));
writeFileSync(輸出, JSON.stringify({ 時間: new Date().toISOString(), 來源頁, 網址數: 網址們.length, 總讀, 結果們 }, null, 1));
const 計 = (f) => 結果們.filter(f).length;
console.log(`完成 ${網址們.length} 個；適用 ${計((x) => x.結果?.length)}、不是代理網站 ${計((x) => x.不適用 === "不是代理網站")}、讀不到 ${計((x) => x.不適用 === "讀不到")}、說明檔壞 ${計((x) => x.錯誤)}、例外 ${計((x) => x.例外)}；總讀取 ${總讀} 次`);
