// 萬用插座・看門紀錄的引擎：只照 worker/看門法典.js 走（W1～W10 的說明在那份表的開頭）。
// 這個檔也給網頁用（web/看門頁.mjs 拿同一個 鑰匙變牌子），所以不碰任何只有伺服器才有的東西。
import { 看門法典 as 法 } from "./看門法典.js";
import { 算同一人, 讀本體 } from "./來客.js";

const 代號們 = new Set(法.類別們.map(([k]) => k)), 字 = new TextEncoder();
const 十六 = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join(""), 打亂 = async (s) => 十六(await crypto.subtle.digest("SHA-256", 字.encode(s)));
const 天前 = (日, n) => new Date(Date.parse(日 + "T00:00:00Z") - n * 864e5).toISOString().slice(0, 10);
/** W3：私人鑰匙 → 貼在網頁上的牌子。樣子不對回 null */
export const 鑰匙變牌子 = async (鑰) => (typeof 鑰 === "string" && 法.鑰匙樣子.test(鑰) ? (await 打亂(`door-log|${鑰}`)).slice(0, 32) : null);

export const 看門表SQL = [
  "CREATE TABLE IF NOT EXISTS 看門牌 (牌 TEXT PRIMARY KEY, 開 TEXT NOT NULL, 近 TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS 看門數 (牌 TEXT NOT NULL, 日 TEXT NOT NULL, 類 TEXT NOT NULL, 數 INTEGER NOT NULL, PRIMARY KEY (牌, 日, 類))",
  "CREATE TABLE IF NOT EXISTS 看門限速 (鍵 TEXT PRIMARY KEY, 數 INTEGER NOT NULL, 日 TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS 看門鹽 (日 TEXT PRIMARY KEY, 鹽 TEXT NOT NULL)",
];
/** 要：{ 做: "送"|"開"|"看", 日, ip?, 牌, 類? }。打亂位址先做完；之後到 return 都是同步的，所以同一個物件裡的次數不會多放。 */
export async function 看門帳(sql, 要) {
  const { 做, 日, 牌 } = 要, 一 = (q, ...b) => sql.exec(q, ...b).toArray()[0];
  if (!一("SELECT 鹽 FROM 看門鹽 WHERE 日 = ?", 日)) {   // 每天第一次：換鹽、清掉過期的（W6、W7）
    sql.exec("DELETE FROM 看門鹽"); sql.exec("DELETE FROM 看門限速 WHERE 日 <> ?", 日); sql.exec("INSERT OR IGNORE INTO 看門鹽 (日, 鹽) VALUES (?, ?)", 日, 十六(crypto.getRandomValues(new Uint8Array(16))));
    sql.exec("DELETE FROM 看門數 WHERE 日 < ?", 天前(日, 法.保留天數 - 1)); sql.exec("DELETE FROM 看門牌 WHERE 近 < ?", 天前(日, 法.閒置天數)); sql.exec("DELETE FROM 看門數 WHERE 牌 NOT IN (SELECT 牌 FROM 看門牌)");
  }
  const 人 = 做 === "看" ? "" : (await 打亂(`${一("SELECT 鹽 FROM 看門鹽 WHERE 日 = ?", 日)?.鹽 ?? ""}|${要.ip ?? "unknown"}`)).slice(0, 24);
  // ↓ 從這裡開始都是同步的
  const 數 = (k) => 一("SELECT 數 FROM 看門限速 WHERE 鍵 = ?", k)?.數 ?? 0, 加 = (k) => sql.exec("INSERT INTO 看門限速 (鍵, 數, 日) VALUES (?, 1, ?) ON CONFLICT(鍵) DO UPDATE SET 數 = 數 + 1", k, 日);
  const 有 = 一("SELECT 開, 近 FROM 看門牌 WHERE 牌 = ?", 牌);
  if (做 === "開") {
    if (有) return { 開了: true };
    if (數("開:全") >= 法.全站每天開 || 數(`開:${人}`) >= 法.每人每天開) return { 開了: false, 為什麼: "今天" };
    if (一("SELECT COUNT(*) AS n FROM 看門牌").n >= 法.牌子上限) return { 開了: false, 為什麼: "滿了" };
    加("開:全"); 加(`開:${人}`); sql.exec("INSERT INTO 看門牌 (牌, 開, 近) VALUES (?, ?, ?)", 牌, 日, 日); return { 開了: true };
  }
  if (做 === "送") {
    if (!有 || !代號們.has(要.類)) return { 記了: false };
    if (數("送:全") >= 法.全站每天 || 數(`送:${牌}`) >= 法.每牌每天) { if (!數(`滿:${牌}`)) 加(`滿:${牌}`); return { 記了: false }; }
    if (數(`送:${牌}:${人}`) >= 法.每人每牌每天) return { 記了: false };
    加("送:全"); 加(`送:${牌}`); 加(`送:${牌}:${人}`); if (有.近 !== 日) sql.exec("UPDATE 看門牌 SET 近 = ? WHERE 牌 = ?", 日, 牌);
    sql.exec("INSERT INTO 看門數 (牌, 日, 類, 數) VALUES (?, ?, ?, 1) ON CONFLICT(牌, 日, 類) DO UPDATE SET 數 = 數 + 1", 牌, 日, 要.類); return { 記了: true };
  }
  if (做 === "看") {
    if (!有) return { 有: false };
    if (有.近 !== 日) sql.exec("UPDATE 看門牌 SET 近 = ? WHERE 牌 = ?", 日, 牌);
    return { 有: true, 開: 有.開, 今天: 日, 滿: 數(`滿:${牌}`) > 0, 列: sql.exec("SELECT 日, 類, 數 FROM 看門數 WHERE 牌 = ? AND 日 >= ? ORDER BY 日 DESC", 牌, 天前(日, 法.保留天數 - 1)).toArray().map(({ 日, 類, 數 }) => ({ 日, 類, 數 })) };
  }
  throw new Error("看門帳不認得的動作");
}

const 白話 = { 今天: ["今天開的紀錄夠多了，明天再來。", "Enough logs were opened today. Please try again tomorrow."], 滿了: ["紀錄本暫時滿了，過幾天再來。", "All logs are taken for now. Please try again in a few days."] };
/** worker.js 在擋外站之前先問它；回 null 代表不是這三條路 */
export async function 看門關卡(請求, env, 路, { 允許, CORS標頭 }) {
  if (![法.送路, 法.開路, 法.看路].includes(路)) return null;
  const 頭 = 路 === 法.開路 ? CORS標頭 : { "Access-Control-Allow-Origin": "*" }, 回 = (物, 狀態 = 200) => new Response(JSON.stringify(物), { status: 狀態, headers: { ...頭, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
  if (請求.method !== "POST") return 回({ error: ["只收 POST", "POST only"] }, 405);
  if (路 === 法.開路 && !允許) return 回({ error: ["只收萬用插座自己的頁面", "Only the socket's own page can do this"] }, 403);
  if (!env.LIMITS) return 回({ error: ["紀錄本還沒設定好", "The log is not set up yet"] }, 503);
  const 原文 = await 讀本體(請求, 法.本體上限); if (原文 === null) return 回({ error: ["送來的東西太大", "Too large"] }, 413);
  let 本; try { 本 = JSON.parse(原文); } catch { 本 = null; } if (!本 || typeof 本 !== "object" || Array.isArray(本)) return 回({ error: ["看不懂送來的東西", "Bad request"] }, 400);
  const 牌 = 路 === 法.看路 ? await 鑰匙變牌子(本.key) : typeof 本.log === "string" && 法.牌子樣子.test(本.log) ? 本.log : null;
  if (!牌 || (路 === 法.送路 && !代號們.has(本.kind))) return 回({ error: ["看不懂送來的東西", "Bad request"] }, 400);
  const 要 = { 做: { [法.送路]: "送", [法.開路]: "開", [法.看路]: "看" }[路], 日: new Date().toISOString().slice(0, 10), 牌, ...(路 === 法.看路 ? {} : { ip: 算同一人(請求.headers.get("CF-Connecting-IP")) ?? "unknown" }), ...(路 === 法.送路 ? { 類: 本.kind } : {}) };   // W2：只挑要的欄位
  let 果; try { const r = await env.LIMITS.get(env.LIMITS.idFromName("global")).fetch("https://limits/door-log", { method: "POST", body: JSON.stringify(要) }); if (!r.ok) throw new Error(String(r.status)); 果 = await r.json(); } catch { return 回({ error: ["紀錄本暫時不能用", "The log is unavailable"] }, 503); }
  if (路 === 法.送路) return 回({ ok: true });   // W5：記了沒、滿了沒、有沒有這塊牌子，都回一樣的話
  if (路 === 法.開路) return 果.開了 ? 回({ ok: true }) : 回({ error: 白話[果.為什麼] ?? 白話.滿了 }, 429);
  return 果.有 ? 回({ ok: true, opened: 果.開, today: 果.今天, full: 果.滿, rows: 果.列.map((x) => ({ day: x.日, kind: x.類, count: x.數 })) }) : 回({ error: ["找不到這份紀錄。鑰匙可能貼錯，或太久沒用已經刪掉。", "No log for this key. It may be mistyped, or removed after a long time unused."] }, 404);
}
