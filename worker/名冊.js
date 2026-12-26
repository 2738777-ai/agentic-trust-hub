// 萬用插座・健檢計數和自願名冊的引擎：只照 worker/名冊法典.js 走（R1～R9 的說明在那份表的開頭）。
// Engine for the anonymous health-check counter and the opt-in list of checked sites. Follows worker/名冊法典.js only.
// 這個檔也給網頁用（web/名冊.mjs 拿同一個 整理網址 先檢查），所以不碰任何只有伺服器才有的東西。

import { 名冊法典 as 法 } from "./名冊法典.js";
import { 算同一人, 讀本體 } from "./來客.js";

const 規 = 法.網址規矩;

// ---------- R4：網址規矩（伺服器和網頁共用同一段） ----------
const 是IPv4 = (h) => /^[0-9.]+$/.test(h);
const 標籤好 = (x) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(x);

/** 字 → { 網址, 主機 } 或 { 錯: [中, 英] }。只留「來源＋路徑」，查詢字串和 # 後面丟掉。 */
export function 整理網址(字) {
  const 錯 = (中, 英) => ({ 錯: [中, 英] });
  if (typeof 字 !== "string" || !字.trim()) return 錯("沒有網址", "No address");
  if (字.length > 規.最長 * 2) return 錯("網址太長", "The address is too long");
  let u;
  try { u = new URL(字.trim()); } catch { return 錯("看不懂這個網址", "This is not a valid address"); }
  if (u.protocol !== "https:") return 錯("只收 https 網址", "Only https addresses are accepted");
  if (u.username || u.password) return 錯("網址裡不能有帳號密碼", "The address must not contain a user name or password");
  if (u.port) return 錯("網址不能指定連接埠", "The address must not name a port");
  const 主機 = u.hostname.toLowerCase().replace(/\.$/, "");
  if (主機.includes(":") || 主機.startsWith("[") || 是IPv4(主機)) return 錯("要用網域名字，不能用 IP 位址", "Use a domain name, not an IP address");
  if (主機.length > 規.主機最長 || !主機.includes(".")) return 錯("網域名字不對", "The domain name is not valid");
  if (主機 === "localhost" || 規.內網結尾們.some((尾) => 主機.endsWith(尾))) return 錯("這是內網或保留的名字，不是公開網站", "This is an internal or reserved name, not a public website");
  const 段們 = 主機.split(".");
  if (!段們.every(標籤好) || !/^(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/.test(段們.at(-1))) return 錯("網域名字不對", "The domain name is not valid");
  // 路徑只收網址常見的字；%XX 只收非英文字（中文路徑）編出來的那種，角括號、引號、空白編過的也不收
  const 編碼們 = u.pathname.match(/%[0-9A-Fa-f]{2}|%/g) ?? [];
  if (!規.路徑字.test(u.pathname) || 編碼們.some((x) => x.length < 3 || parseInt(x.slice(1), 16) < 0x80)) return 錯("網址的路徑有不收的字", "The address path has characters that are not accepted");
  const 網址 = `https://${主機}${u.pathname}`;
  if (網址.length > 規.最長) return 錯(`網址超過 ${規.最長} 個字`, `The address is longer than ${規.最長} characters`);
  if (被封鎖(主機)) return 錯("這個網站不能加進名單", "This site cannot be added to the list");
  return { 網址, 主機 };
}

// R6：封鎖的網域（含子網域）
export const 被封鎖 = (主機) => 法.封鎖主機們.some((b) => 主機 === b || 主機.endsWith("." + b));

// R2：計數本體只收判語和檢查編號，其他欄位一律丟掉
export function 整理計數(本體) {
  if (!本體 || typeof 本體 !== "object" || Array.isArray(本體)) return null;
  if (!法.判語們.includes(本體.判)) return null;
  const 編號們 = (x) => {
    if (x == null) return [];
    if (!Array.isArray(x) || x.length > 法.檢查編號上限) return null;
    if (!x.every((id) => typeof id === "string" && 法.檢查編號樣式.test(id))) return null;
    return [...new Set(x)];
  };
  const 破 = 編號們(本體.破), 修 = 編號們(本體.修);
  if (!破 || !修) return null;
  return { 判: 本體.判, 破, 修 };
}

// ---------- 帳（Durable Object 裡跑；測試用真的 SQLite 跑同一段） ----------
export const 名冊表SQL = [
  "CREATE TABLE IF NOT EXISTS 健檢計數 (鍵 TEXT PRIMARY KEY, 數 INTEGER NOT NULL, 日 TEXT)",
  "CREATE TABLE IF NOT EXISTS 名冊限速 (鍵 TEXT PRIMARY KEY, 數 INTEGER NOT NULL, 日 TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS 名冊鹽 (日 TEXT PRIMARY KEY, 鹽 TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS 名冊 (網址 TEXT PRIMARY KEY, 主機 TEXT NOT NULL, 首次 TEXT NOT NULL, 日 TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS 計數起算 (編 INTEGER PRIMARY KEY CHECK (編 = 1), 日 TEXT NOT NULL)",
];

// R10：起算日和規矩表不一樣，就清空計數表、從零重算（名冊、限速不動）
function 對齊起算(sql) {
  const 有 = sql.exec("SELECT 日 FROM 計數起算 WHERE 編 = 1").toArray()[0]?.日;
  if (有 === 法.計數起算) return;
  sql.exec("DELETE FROM 健檢計數");
  sql.exec("INSERT INTO 計數起算 (編, 日) VALUES (1, ?) ON CONFLICT(編) DO UPDATE SET 日 = excluded.日", 法.計數起算);
}
const 天前 = (日, n) => new Date(Date.parse(日 + "T00:00:00Z") - n * 864e5).toISOString().slice(0, 10);
const 十六 = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

// R3：當天的鹽（沒有就做一把），舊的日子連同限速表一起刪掉
function 今天的鹽(sql, 日) {
  sql.exec("DELETE FROM 名冊鹽 WHERE 日 <> ?", 日);
  sql.exec("DELETE FROM 名冊限速 WHERE 日 <> ?", 日);
  const 有 = sql.exec("SELECT 鹽 FROM 名冊鹽 WHERE 日 = ?", 日).toArray()[0]?.鹽;
  if (有) return 有;
  const 新 = 十六(crypto.getRandomValues(new Uint8Array(16)));
  sql.exec("INSERT OR IGNORE INTO 名冊鹽 (日, 鹽) VALUES (?, ?)", 日, 新);
  return sql.exec("SELECT 鹽 FROM 名冊鹽 WHERE 日 = ?", 日).toArray()[0].鹽;
}
async function 打亂(鹽, ip) {
  return 十六(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${鹽}|${ip}`))).slice(0, 24);
}

/** 要：{ 做: "計數" | "統計" | "留名" | "名單", 日, ip?, 計數?, 網址?, 主機? }。
 *  讀和寫中間不 await（打亂 IP 先做完），所以同一個物件裡的限速是原子的。 */
export async function 名冊帳(sql, 要) {
  const 日 = 要.日;
  對齊起算(sql);
  const 讀 = (表, k) => sql.exec(`SELECT 數 FROM ${表} WHERE 鍵 = ?`, k).toArray()[0]?.數 ?? 0;
  const 加 = (表, k, 日值) => sql.exec(`INSERT INTO ${表} (鍵, 數, 日) VALUES (?, 1, ?) ON CONFLICT(鍵) DO UPDATE SET 數 = 數 + 1`, k, 日值);

  if (要.做 === "計數" || 要.做 === "留名") {
    const 鹽 = 今天的鹽(sql, 日);
    const 人 = await 打亂(鹽, 要.ip ?? "unknown");
    // ↓ 從這裡開始到 return 都是同步的
    const 種 = 要.做 === "計數" ? "計" : "留";
    const [人上限, 全上限] = 要.做 === "計數" ? [法.每人每天計數, 法.全站每天計數] : [法.每人每天留名, 法.全站每天留名];
    const 超過 = 讀("名冊限速", `${種}:全站`) >= 全上限 ? "全站" : 讀("名冊限速", `${種}:${人}`) >= 人上限 ? "每人" : null;
    if (要.做 === "計數") {
      if (超過) return { 記了: false };
      加("名冊限速", "計:全站", 日); 加("名冊限速", `計:${人}`, 日);
      sql.exec("DELETE FROM 健檢計數 WHERE 日 IS NOT NULL AND 日 < ?", 天前(日, 法.保留天數));
      const c = 要.計數;
      加("健檢計數", "總", null); 加("健檢計數", `天:${日}`, 日); 加("健檢計數", `判:${c.判}`, null);
      for (const id of c.破) 加("健檢計數", `破:${id}`, null);
      for (const id of c.修) 加("健檢計數", `修:${id}`, null);
      return { 記了: true };
    }
    // 留名
    const 已在 = sql.exec("SELECT 網址 FROM 名冊 WHERE 網址 = ?", 要.網址).toArray().length > 0;
    if (超過) return { 收了: false, 為什麼: 超過 };
    if (!已在) {
      const 幾個 = sql.exec("SELECT COUNT(*) AS n FROM 名冊").toArray()[0].n;
      if (幾個 >= 法.名冊上限) return { 收了: false, 為什麼: "滿了" };
    }
    加("名冊限速", "留:全站", 日); 加("名冊限速", `留:${人}`, 日);
    sql.exec("INSERT INTO 名冊 (網址, 主機, 首次, 日) VALUES (?, ?, ?, ?) ON CONFLICT(網址) DO UPDATE SET 日 = excluded.日", 要.網址, 要.主機, 日, 日);
    return { 收了: true, 更新: 已在 };
  }

  if (要.做 === "統計") {   // R9
    const 列們 = sql.exec("SELECT 鍵, 數 FROM 健檢計數 WHERE 日 IS NULL").toArray();
    const 判 = Object.fromEntries(法.判語們.map((k) => [k, 0]));
    const 破們 = [];
    let 總 = 0;
    for (const { 鍵, 數 } of 列們) {
      if (鍵 === "總") 總 = 數;
      else if (鍵.startsWith("判:") && 鍵.slice(2) in 判) 判[鍵.slice(2)] = 數;
      else if (鍵.startsWith("破:")) 破們.push({ 檢查: 鍵.slice(2), 次: 數 });
    }
    破們.sort((a, b) => b.次 - a.次 || a.檢查.localeCompare(b.檢查));
    const 名冊數 = sql.exec("SELECT 主機 FROM 名冊").toArray().filter((x) => !被封鎖(x.主機)).length;
    return { 總, 今天: 讀("健檢計數", `天:${日}`), 判, 常見破口: 破們.slice(0, 法.常見破口幾條), 名冊數 };
  }

  if (要.做 === "名單") {
    const 列們 = sql.exec("SELECT 網址, 主機, 日 FROM 名冊 ORDER BY 日 DESC, 網址 LIMIT ?", 法.名冊上限).toArray();
    return { 網站們: 列們.filter((x) => !被封鎖(x.主機)).map(({ 網址, 日 }) => ({ 網址, 日 })) };
  }
  throw new Error("名冊帳不認得的動作");
}

// ---------- 關卡：worker.js 在擋外站之前先問它；回 Response 代表處理掉了，回 null 代表不是這兩條路 ----------
async function 送帳(env, 要) {
  const 物件 = env.LIMITS.get(env.LIMITS.idFromName("global"));
  const r = await 物件.fetch("https://limits/registry", { method: "POST", body: JSON.stringify(要) });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}
const 白話 = {
  全站: ["今天加進名單的網站已經夠多了，明天再來。", "The list has taken enough new sites today. Please try again tomorrow."],
  每人: ["你今天已經加了好幾個網站，明天再來。", "You have added several sites today. Please try again tomorrow."],
  滿了: ["名單滿了，暫時不收新的網站。", "The list is full for now."],
};

/** 路：去掉結尾斜線的 pathname。允許來源們、CORS 由 worker.js 傳進來（R7）。 */
export async function 名冊關卡(請求, env, 路, { 允許, CORS標頭 }) {
  if (路 !== 法.計數路 && 路 !== 法.名冊路) return null;
  const 方法 = 請求.method;
  const JSON回 = (物, 狀態 = 200, 頭 = {}) => new Response(JSON.stringify(物), { status: 狀態, headers: { ...頭, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
  const 日 = new Date().toISOString().slice(0, 10);

  if (方法 === "GET") {   // R7：讀，任何人都可以看
    const 公開 = { "Access-Control-Allow-Origin": "*" };
    if (!env.LIMITS) return JSON回({ 開著: false }, 503, 公開);
    try { return JSON回({ 開著: true, ...(await 送帳(env, { 做: 路 === 法.計數路 ? "統計" : "名單", 日 })) }, 200, 公開); }
    catch { return JSON回({ 開著: true, 錯誤: "暫時讀不到" }, 503, 公開); }
  }
  if (方法 !== "POST") return JSON回({ 錯: ["不支援", "Not supported"] }, 405, CORS標頭);
  if (!允許) return JSON回({ 錯: ["只收萬用插座自己的頁面", "Only the socket's own page can send this"] }, 403, CORS標頭);
  if (!env.LIMITS) return JSON回({ 錯: ["計數器還沒設定好", "The counter is not set up yet"] }, 503, CORS標頭);

  const 原文 = await 讀本體(請求, 法.本體上限);
  if (原文 === null) return JSON回({ 錯: ["送來的東西太大", "Too large"] }, 413, CORS標頭);
  let 本體;
  try { 本體 = JSON.parse(原文); } catch { return JSON回({ 錯: ["看不懂送來的東西", "Bad request"] }, 400, CORS標頭); }
  const ip = 算同一人(請求.headers.get("CF-Connecting-IP")) ?? "unknown";   // 沒有位址的全部算同一個人，共用一份額度

  if (路 === 法.計數路) {
    const 計數 = 整理計數(本體);
    if (!計數) return JSON回({ 錯: ["看不懂送來的東西", "Bad request"] }, 400, CORS標頭);
    try { await 送帳(env, { 做: "計數", 日, ip, 計數 }); } catch { return JSON回({ 錯: ["計數器暫時不能用", "The counter is unavailable"] }, 503, CORS標頭); }
    return JSON回({ 好: true }, 200, CORS標頭);   // R3：超過也回 200
  }
  // 留名（R4、R5）
  if (!本體 || typeof 本體 !== "object" || Array.isArray(本體)) return JSON回({ 錯: ["看不懂送來的東西", "Bad request"] }, 400, CORS標頭);
  const 整 = 整理網址(本體.網址);
  if (整.錯) return JSON回({ 錯: 整.錯 }, 400, CORS標頭);
  let 回;
  try { 回 = await 送帳(env, { 做: "留名", 日, ip, 網址: 整.網址, 主機: 整.主機 }); }
  catch { return JSON回({ 錯: ["名單暫時不能用", "The list is unavailable"] }, 503, CORS標頭); }
  if (!回.收了) return JSON回({ 錯: 白話[回.為什麼] ?? 白話.滿了 }, 429, CORS標頭);
  return JSON回({ 好: true, 網址: 整.網址, 日, 更新: 回.更新 }, 200, CORS標頭);
}
