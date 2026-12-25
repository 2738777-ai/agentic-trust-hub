// 動作標籤掃描：每站只讀說明檔（agent-manifest.json）和它指的動作程式（訪客打開網頁本來就會下載的公開檔），慢慢讀。
// 不按、不送表單、不呼叫任何代理或模型、不執行別人的程式碼。用法：node tools/動作標籤掃描.mjs <名單.md> <輸出.json>
import { readFileSync, writeFileSync } from "node:fs";
const [,, 名單, 輸出] = process.argv; const 等 = (ms) => new Promise((r) => setTimeout(r, ms));
const 站們 = [...new Set(readFileSync(名單, "utf8").split(/\r?\n/).filter((l) => l.trim().startsWith("|")).map((l) => l.split("|")[1]?.trim()).filter((x) => /^https?:\/\/\S+$/.test(x ?? "")))];
const 上次 = new Map(); let 讀數 = 0;
async function 讀(址) {
  const h = new URL(址).host; for (;;) { const 差 = Date.now() - (上次.get(h) ?? 0); if (差 >= 2500) { 上次.set(h, Date.now()); break; } await 等(2500 - 差); }
  讀數++;
  try { const r = await fetch(址, { signal: AbortSignal.timeout(20000), headers: { "User-Agent": "Mozilla/5.0 (compatible; SocketHealthCheck/1.0; public-file self-check)" } });
    if (!r.ok) { await r.body?.cancel(); return { 錯: r.status }; } const t = await r.text(); return t.length > 1.5e6 ? { 錯: "太大" } : { 字: t, 落地: r.url }; } catch (e) { return { 錯: String(e?.name) }; }
}
const 果 = {}; let i = 0;
await Promise.all(Array.from({ length: 6 }, async () => { while (i < 站們.length) {
  const 站 = 站們[i++], 底 = new URL(站.replace(/\/?$/, "/")), 一 = 果[站] = { 檔: {} };
  const m = await 讀(new URL("agent-manifest.json", 底).href); if (m.錯) { 一.錯 = m.錯; continue; }
  let 說; try { 說 = JSON.parse(m.字); } catch { 一.錯 = "說明檔壞"; continue; }
  一.動作 = 說.actions ?? null; const a = 說.actions; if (!a || typeof a !== "object") continue;
  const 待 = [a.module, a.catalog, ...(Array.isArray(a.modules) ? a.modules : [])].filter((x) => typeof x === "string").map((x) => { try { return new URL(x, m.落地 ?? 底).href; } catch { return null; } }).filter(Boolean);
  const 看過 = new Set(); while (待.length && 看過.size < 9) { const u = 待.shift().split("#")[0]; if (看過.has(u) || new URL(u).origin !== 底.origin || /\/runtime\/|\.min\.js/.test(u)) continue; 看過.add(u);
    const x = await 讀(u); 一.檔[u] = x.字 ?? { 錯: x.錯 }; if (x.字) for (const k of x.字.matchAll(/(?:from|import)\s*\(?\s*["'](\.{1,2}\/[^"']+)["']/g)) { try { 待.push(new URL(k[1], u).href); } catch { /* 壞網址 */ } } }
} }));
writeFileSync(輸出, JSON.stringify(果)); const v = Object.values(果);
console.log(`站 ${v.length}，說明檔讀到 ${v.filter((x) => !x.錯).length}，有動作程式 ${v.filter((x) => Object.values(x.檔).some((f) => typeof f === "string")).length}，總讀取 ${讀數}`);
