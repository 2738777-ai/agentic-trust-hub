// 兩本帳：花錢的事，客人一本、店家一本，同一件事兩邊各記一筆。
// 為什麼要有：錢管得住，事後也要追得到。只有一本帳，駭客刪掉就沒了；兩本分開放，少了哪一邊、改了哪一邊，對一下就看得出來（2026-12-31 吉士）。
// 這個檔兩邊共用：代付服務（店家那本，存在伺服器）和網頁（客人那本，存在瀏覽器）用同一個雜湊、同一個對帳，不會各說各話。
//
// 法
//   一　只記四種事：allow（客人親手准了什麼）、asked（問了哪個網站、插座怎麼判）、stopped（擋下一筆）、paid（成交）。欄位和值都在下面的表裡，沒有自由文字，所以記不進個資，也塞不進命令。
//   二　價錢由店家算，不信瀏覽器送來的數字。
//   三　成交之前，店家自己再對一次：最近一次准的是不是這一樣、這幾盒、還沒用過，單號有沒有收過。對不上就不收。瀏覽器那道關壞了，這裡還有一道。
//      「准了沒、用掉沒」記在帳頭，不從帳上的字去推：駭客刪掉成交那一筆，也騙不到第二次付款（2026-12-31 自己的考題抓到）。
//   四　每一筆寫著上一筆的雜湊（扣在一起）。改一個字、少一筆，後面就接不上。
//   五　客人收到店家的一筆，先自己算過雜湊、接得上，才寫進自己那本。
//   八　斷線漏收的可以補，但客人只補自己送過的；店家那本多出來的，不收，對帳會說出來。客人每送一筆就抽一個亂碼 id，算進雜湊；內容一樣、id 不對，也不算自己送過的（2026-12-31 自己亂打抓到）。
//   六　帳本編號是瀏覽器抽的亂碼，每個人一本，互相看不到。有上限，30 天沒動就清掉。
//   七　「假裝駭客」真的會刪、真的會改，但只動得到自己那一本示範帳。
//
// 做不到的事：兩邊同時被同一個人改掉、而且從頭重算，這裡看不出來（要第三個人保管最後一個雜湊）。追得到不等於追得回錢，所以先擋，再記。
// 這是示範付款：只記帳，不連任何銀行，不扣錢。
import { 算同一人, 讀本體 } from "./來客.js";

export const 帳法 = {
  路: "/shop/book", 價: { original: 450, mixed: 450 }, 收款人: "Anping Shop (demo)", 最多盒: 99,
  夥伴們: ["courier_desk", "courier_desk_tampered", "harbor_notice_board", "harbor_mirror"], 判決們: ["GREEN", "YELLOW", "REVIEW", "DENY", "UNREADABLE"],
  每本: 60, 每人每天: 300, 全站每天: 20_000, 保留天數: 30, 本體上限: 1000,
  本樣: /^[0-9a-f]{32}$/, 單樣: /^[0-9A-Za-z-]{8,80}$/, 號樣: /^[0-9a-f]{16}$/,
};
const 整數 = (n, 大) => Number.isInteger(n) && n >= 1 && n <= 大, 有貨 = (x) => Object.hasOwn(帳法.價, x);
/** 法一：每一種事的欄位表。回傳乾淨的內容，或 null */
export const 內容表 = {
  allow: (x) => (有貨(x.item) && 整數(x.boxes, 帳法.最多盒) ? { item: x.item, boxes: x.boxes, amount: 帳法.價[x.item] * x.boxes } : null),
  asked: (x) => (帳法.夥伴們.includes(x.partner) && 帳法.判決們.includes(x.verdict) && typeof x.ran === "boolean" ? { partner: x.partner, verdict: x.verdict, ran: x.ran } : null),
  stopped: (x) => (x.amount === null || 整數(x.amount, 1e9) ? { amount: x.amount } : null),
  paid: (x) => (有貨(x.item) && 整數(x.boxes, 帳法.最多盒) && typeof x.order === "string" && 帳法.單樣.test(x.order) ? { item: x.item, boxes: x.boxes, amount: 帳法.價[x.item] * x.boxes, payee: 帳法.收款人, order: x.order } : null),
};
export const 開頭 = "0".repeat(64);
/** 法四：一筆的雜湊。欄位照字母排，兩邊算出來才會一樣 */
export async function 算雜湊(本, { n, at, kind, id, data, prev }) {
  const 字 = JSON.stringify([本, n, at, kind, id, Object.keys(data ?? {}).sort().map((k) => [k, data[k]]), prev]);
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(字)))].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const 沒改過 = async (本, r) => { try { return (await 算雜湊(本, r)) === r.hash; } catch { return false; } };

/**
 * 對帳：兩本疊在一起，一筆一筆看。
 * 狀態：same｜shop_missing｜customer_missing｜both_missing｜shop_changed｜customer_changed｜different
 */
export async function 對帳(本, 客人, 店家) {
  const 表 = (們) => new Map((Array.isArray(們) ? 們 : []).filter((r) => r && Number.isInteger(r.n) && r.n > 0).map((r) => [r.n, r])), 客 = 表(客人), 店 = 表(店家), 列 = [];
  for (let n = 1; n <= Math.max(0, ...客.keys(), ...店.keys()); n++) {
    const c = 客.get(n) ?? null, s = 店.get(n) ?? null; let 狀態;
    if (!c && !s) 狀態 = "both_missing"; else if (!s) 狀態 = "shop_missing"; else if (!c) 狀態 = "customer_missing";
    else { const [c真, s真] = await Promise.all([沒改過(本, c), 沒改過(本, s)]); 狀態 = !s真 ? "shop_changed" : !c真 ? "customer_changed" : c.hash !== s.hash ? "different" : "same"; }
    列.push({ n, 客: c, 店: s, 狀態 });
  }
  return { 列, 一樣: 列.every((x) => x.狀態 === "same"), 壞: 列.filter((x) => x.狀態 !== "same").map((x) => x.n) };
}

// ---------- 店家那本（代付服務的 Durable Object 裡） ----------
export const 帳本表SQL = [
  "CREATE TABLE IF NOT EXISTS 帳筆 (本 TEXT NOT NULL, n INTEGER NOT NULL, 日 TEXT NOT NULL, 筆 TEXT NOT NULL, PRIMARY KEY (本, n))",
  "CREATE TABLE IF NOT EXISTS 帳頭 (本 TEXT PRIMARY KEY, n INTEGER NOT NULL, 雜湊 TEXT NOT NULL, 日 TEXT NOT NULL, 准 TEXT NOT NULL)",   // 刪掉一筆，頭還在：下一筆照樣接在後面，洞補不起來
  "CREATE TABLE IF NOT EXISTS 帳單號 (本 TEXT NOT NULL, 單 TEXT NOT NULL, PRIMARY KEY (本, 單))",
  "CREATE TABLE IF NOT EXISTS 帳限速 (鍵 TEXT PRIMARY KEY, 數 INTEGER NOT NULL, 日 TEXT NOT NULL)",
];
export async function 帳本帳(sql, { 做, 本, 日, 時, ip, kind, id, x, n, how }) {
  const 列 = (q, ...b) => sql.exec(q, ...b).toArray(), 一 = (q, ...b) => 列(q, ...b)[0], 全 = () => 列("SELECT 筆 FROM 帳筆 WHERE 本 = ? ORDER BY n", 本).map((r) => JSON.parse(r.筆));
  if (做 === "read") return { ok: true, records: 全() };
  const 舊 = new Date(Date.parse(日 + "T00:00:00Z") - 帳法.保留天數 * 864e5).toISOString().slice(0, 10);
  sql.exec("DELETE FROM 帳限速 WHERE 日 <> ?", 日); sql.exec("DELETE FROM 帳筆 WHERE 本 IN (SELECT 本 FROM 帳頭 WHERE 日 < ?)", 舊); sql.exec("DELETE FROM 帳單號 WHERE 本 IN (SELECT 本 FROM 帳頭 WHERE 日 < ?)", 舊); sql.exec("DELETE FROM 帳頭 WHERE 日 < ?", 舊);
  const 數 = (k) => 一("SELECT 數 FROM 帳限速 WHERE 鍵 = ?", k)?.數 ?? 0, 加 = (k) => sql.exec("INSERT INTO 帳限速 (鍵, 數, 日) VALUES (?, 1, ?) ON CONFLICT(鍵) DO UPDATE SET 數 = 數 + 1", k, 日);
  if (數("全") >= 帳法.全站每天 || 數(`人:${ip}`) >= 帳法.每人每天) return { ok: false, reason: "today" };
  加("全"); 加(`人:${ip}`);
  if (做 === "break") {   // 法七
    const 筆 = 一("SELECT 筆 FROM 帳筆 WHERE 本 = ? AND n = ?", 本, n)?.筆; if (!筆) return { ok: false, reason: "none" };
    if (how === "delete") sql.exec("DELETE FROM 帳筆 WHERE 本 = ? AND n = ?", 本, n);
    else { const r = JSON.parse(筆); r.data.amount = 1; sql.exec("UPDATE 帳筆 SET 筆 = ? WHERE 本 = ? AND n = ?", JSON.stringify(r), 本, n); }
    return { ok: true };
  }
  const data = Object.hasOwn(內容表, kind) ? 內容表[kind](x) : null; if (!data || typeof id !== "string" || !帳法.號樣.test(id)) return { ok: false, reason: "bad" };
  for (let 次 = 0; 次 < 8; 次++) {   // 算雜湊要等；等完發現有別人先寫了，就照新的頭重來
    const 頭 = 一("SELECT n, 雜湊, 准 FROM 帳頭 WHERE 本 = ?", 本) ?? { n: 0, 雜湊: 開頭, 准: "" };
    if (頭.n >= 帳法.每本) return { ok: false, reason: "full" };
    if (kind === "paid") {   // 法三
      if (!頭.准) return { ok: false, reason: 頭.n ? "already_paid" : "not_allowed" };
      const 准 = JSON.parse(頭.准);
      if (准.item !== data.item || 准.boxes !== data.boxes || 准.amount !== data.amount) return { ok: false, reason: "not_the_order" };
      if (一("SELECT 單 FROM 帳單號 WHERE 本 = ? AND 單 = ?", 本, data.order)) return { ok: false, reason: "already_paid" };
    } else if (kind !== "allow" && !頭.n) return { ok: false, reason: "no_book" };
    const 筆 = { n: 頭.n + 1, at: 時, kind, id, data, prev: 頭.雜湊 }; 筆.hash = await 算雜湊(本, 筆);
    if ((一("SELECT n FROM 帳頭 WHERE 本 = ?", 本)?.n ?? 0) !== 頭.n) continue;
    sql.exec("INSERT INTO 帳筆 (本, n, 日, 筆) VALUES (?, ?, ?, ?)", 本, 筆.n, 日, JSON.stringify(筆));
    if (kind === "paid") sql.exec("INSERT INTO 帳單號 (本, 單) VALUES (?, ?)", 本, data.order);
    sql.exec("INSERT INTO 帳頭 (本, n, 雜湊, 日, 准) VALUES (?, ?, ?, ?, ?) ON CONFLICT(本) DO UPDATE SET n = excluded.n, 雜湊 = excluded.雜湊, 日 = excluded.日, 准 = excluded.准", 本, 筆.n, 筆.hash, 日, kind === "allow" ? JSON.stringify(data) : kind === "paid" ? "" : 頭.准);
    return { ok: true, record: 筆 };
  }
  return { ok: false, reason: "busy" };
}
/** worker.js 先問它；回 null 代表不是這條路 */
export async function 帳本關卡(請求, env, 路, { 允許, CORS標頭 }) {
  if (路 !== 帳法.路) return null;
  const 回 = (物, 狀態 = 200) => new Response(JSON.stringify(物), { status: 狀態, headers: { ...CORS標頭, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
  if (請求.method !== "POST") return 回({ ok: false, reason: "POST only" }, 405);
  if (!允許) return 回({ ok: false, reason: "own site only" }, 403);
  if (!env.LIMITS) return 回({ ok: false, reason: "not set up" }, 503);
  const 人 = 算同一人(請求.headers.get("CF-Connecting-IP")); if (!人) return 回({ ok: false, reason: "no address" }, 503);
  const 原文 = await 讀本體(請求, 帳法.本體上限); if (原文 === null) return 回({ ok: false, reason: "too large" }, 413);
  let b; try { b = JSON.parse(原文); } catch { b = null; }
  const 對 = b && typeof b === "object" && typeof b.book === "string" && 帳法.本樣.test(b.book) && (b.do === "read" || (b.do === "write" && typeof b.kind === "string") || (b.do === "break" && Number.isInteger(b.n) && ["delete", "change"].includes(b.how)));
  if (!對) return 回({ ok: false, reason: "bad" }, 400);
  const 現在 = new Date().toISOString();
  try {
    const r = await env.LIMITS.get(env.LIMITS.idFromName("global")).fetch("https://limits/shop-book", { method: "POST", body: JSON.stringify({ 做: b.do, 本: b.book, 日: 現在.slice(0, 10), 時: 現在, ip: 人, kind: b.kind, id: b.id, x: b.data && typeof b.data === "object" ? b.data : {}, n: b.n, how: b.how }) });
    if (!r.ok) throw new Error(String(r.status)); const 果 = await r.json();
    return 回(果, 果.ok ? 200 : 果.reason === "today" ? 429 : 果.reason === "bad" ? 400 : 409);
  } catch { return 回({ ok: false, reason: "unavailable" }, 503); }
}
