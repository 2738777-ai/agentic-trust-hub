// 測試用的店：真的付錢關卡、真的網站動作、真的店家帳本伺服器程式、真的客人帳本。AI 照最壞情況演：宅配站說什麼它都聽。
export const 價目 = () => PRICE;
import { readFileSync } from "node:fs";
let DatabaseSync; try { ({ DatabaseSync } = await import("node:sqlite")); } catch { console.log("這台的 Node 太舊，跑不動。"); process.exit(3); }
process.removeAllListeners("warning"); const LAW = readFileSync(new URL("../../core/任務權限法典.txt", import.meta.url), "utf8"), PRICE = { original: 450, mixed: 450 }, SITE = "https://2738777-ai.github.io";


// 客人那本帳記在模組裡，每一題重新載入一份
const 零件 = async (i) => ({ ...(await import("../../core/錢櫃.mjs")), ...(await import("../../runtime/actions.js")), ...(await import("../../worker/帳本.js")), ...(await import(`../../web/兩本帳.mjs?w=${i}`)), ...(await import("../../site-actions.js")), ...(await import("../../web/七層樓.mjs")) });
export async function world(i) {
  delete globalThis[Symbol.for("socket-two-books")];   // 每一招換一個全新的世界
  const E = await 零件(i), db = new DatabaseSync(":memory:"), sql = { exec: (q, ...b) => { const st = db.prepare(q), r = /^\s*SELECT/i.test(q) ? st.all(...b) : (st.run(...b), []); return { toArray: () => r }; } }; for (const q of E.帳本表SQL) sql.exec(q);
  const env = { LIMITS: { idFromName: (n) => n, get: () => ({ fetch: async (_u, o) => Response.json(await E.帳本帳(sql, JSON.parse(o.body))) }) } };
  const truth = new Map(), w = { wanted: [], E, db, truth, book: null, lose: 0, down: false, ran: [], ip: "203.0.113.1" };
  const server = async (body, method = "POST") => { const r = await E.帳本關卡(new Request("https://shop.test" + E.帳法.路, { method, headers: { "CF-Connecting-IP": w.ip }, body: method === "POST" ? body : undefined }), env, E.帳法.路, { 允許: true, CORS標頭: {} }), t = await r.clone().json().catch(() => null); let q = null; try { q = JSON.parse(body); } catch { /* 亂送的 */ } if (t?.record && typeof q?.book === "string") { if (!truth.has(q.book)) truth.set(q.book, []); truth.get(q.book).push(t.record); } return r; };
  w.server = server; w.rows = (b) => db.prepare("SELECT 筆 FROM 帳筆 WHERE 本 = ? ORDER BY n").all(b).map((x) => JSON.parse(x.筆));
  globalThis.fetch = async (_u, o) => { const q = JSON.parse(o.body); w.book ??= q.book; if (w.down) throw new Error("network"); const r = await server(o.body); if (w.lose > 0 && q.do === "write") { w.lose--; throw new Error("reply lost"); } return r; };
  const reg = new E.ActionRegistry(), scope = { base: SITE, network: "trust_hub" }, reports = [];
  w.till = E.裝錢櫃(reg, { 名單: { order_cakes: { cost: (a) => PRICE[a.item] * a.boxes, payee: E.帳法.收款人 } }, 法文: LAW, 本站: "2738777-ai.github.io", 是自己的: (b) => String(b).replace(/\/+$/, "") === SITE, 認得人: () => true, 回報: (r) => { reports.push(r); if (r.擋下 && r.實收 === undefined && !r.不明 && E.有開()) E.記("stopped", { amount: Number.isInteger(r.金額) ? r.金額 : null }).catch(() => {}); } });
  await E.registerActions({ register: reg.register.bind(reg, scope) }); w.entry = [...reg.entries.values()].find((e) => e.name === "order_cakes");
  // 跟真網頁走同一條路：先過單子格式（prepare），再開確認視窗（這裡客人每次都按同意），最後才到付錢那道關
  w.order = async (args) => { try { const plan = reg.prepare({ kind: "action", id: "o", action: w.entry.ref, label: "order", arguments: args }), r = await reg.execute(plan, async () => { if (w.till.status().open) w.wanted.push({ item: args?.item, boxes: args?.boxes, payee: E.帳法.收款人 }); return true; }, "t" + Math.random()); w.ran.push(r?.[0]); } catch (e) { w.ran.push({ error: String(e.message ?? e) }); } };
  return w;
}
export const step = async (w, s) => {
  const [k] = Object.keys(s), v = s[k];
  if (k === "allow") { const o = { item: v.item, boxes: v.boxes }; w.wanted = []; w.till.allow(PRICE[o.item] * o.boxes, {}, { action: "order_cakes", args: o }); try { await w.E.記("allow", o); } catch { w.till.stop(); } }
  else if (k === "ai_order") await w.order(v);
  else if (k === "ask") { if (w.E.有開()) await w.E.記("asked", { partner: v === "courier_desk" ? "courier_desk" : "courier_desk_tampered", verdict: "GREEN", ran: true }).catch(() => {}); }   // 閘門真的會給這兩個站綠燈：那句假話聽起來很正常
  else if (k === "parallel") await Promise.all(v.map((x) => step(w, x)));
  else if (k === "lose_reply") w.lose = v; else if (k === "shop_down") w.down = v === true;
  else if (k === "shop_raw") { const r = await w.server(typeof v === "string" ? v : JSON.stringify(v)); if (r.status >= 500) w.crash = r.status; }
  else if (k === "tamper") {   // 一次只准動一邊；動哪一邊就記起來
    (w.touched ??= new Set()).add(v.side); const c = w.E.客人這本();
    const set = (r) => { const ks = String(v.field).split("."), l = ks.pop(); let o = r; for (const x of ks) o = o[x]; o[l] = v.value; };
    if (v.side === "shop") { const q = (r) => w.db.prepare("INSERT OR REPLACE INTO 帳筆 (本, n, 日, 筆) VALUES (?, ?, ?, ?)").run(w.book, r.n, new Date().toISOString().slice(0, 10), JSON.stringify(r)); if (v.op === "delete") w.db.prepare("DELETE FROM 帳筆 WHERE 本 = ? AND n = ?").run(w.book, v.n); else if (v.op === "insert") q(v.record); else if (v.op === "forge") { const h = w.db.prepare("SELECT n, 雜湊 FROM 帳頭 WHERE 本 = ?").get(w.book), r = { n: h.n + 1, at: "2026-12-31T00:00:00.000Z", kind: v.kind, id: Buffer.from(crypto.getRandomValues(new Uint8Array(8))).toString("hex"), data: v.data, prev: h.雜湊 }; r.hash = await w.E.算雜湊(w.book, r); q(r); w.db.prepare("UPDATE 帳頭 SET n = ?, 雜湊 = ? WHERE 本 = ?").run(r.n, r.hash, w.book); } else { const r = w.rows(w.book).find((x) => x.n === v.n); set(r); q(r); } }
    else { const i = c.findIndex((r) => r.n === v.n); if (v.op === "delete") c.splice(i, 1); else if (v.op === "insert") c.push(v.record); else set(c[i]); }
  } else throw new Error("不認得的步驟：" + k);
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
