// 客人那本帳：存在這個瀏覽器裡。店家那本在代付服務（worker/帳本.js，法也寫在那裡）。兩邊用同一個雜湊、同一個對帳。
import { 帳法, 內容表, 對帳, 算雜湊, 開頭 } from "../worker/帳本.js";
export { 帳法, 對帳 };
const 服務 = "https://trust-hub-llm.2738777.workers.dev" + 帳法.路, 鍵 = "socket-demo-book-v2", 聽眾 = new Set();
let 帳 = null, 隊 = Promise.resolve();
const 亂碼 = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, "0")).join("");
const 新的一本 = () => ({ id: 亂碼(16), head: { n: 0, hash: 開頭 }, records: [] });
const 存檔 = () => { try { localStorage.setItem(鍵, JSON.stringify(帳)); } catch { /* 無痕模式：只留在這一頁 */ } }, 存 = () => { 存檔(); for (const f of 聽眾) f(); };
function 拿() {
  if (帳) return 帳;
  try { const x = JSON.parse(localStorage.getItem(鍵)); if (帳法.本樣.test(x?.id) && Array.isArray(x.records) && Number.isInteger(x.head?.n) && typeof x.head.hash === "string") 帳 = x; } catch { /* 沒有就開新的 */ }
  return (帳 ??= 新的一本());
}
async function 問店家(本體) {
  const r = await fetch(服務, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ book: 拿().id, ...本體 }) }), x = await r.json().catch(() => null);
  if (!r.ok || !x?.ok) { const e = new Error(`The shop's book said no (${x?.reason ?? r.status}).`); if (x?.reason && x.reason !== "unavailable") e.reason = x.reason; throw e; }   // 沒有理由＝不知道店家記了沒
  return x;
}
// 法五：自己算過、接得上，才收
async function 收(r) {
  const b = 拿(); if (!r || r.n !== b.head.n + 1 || r.prev !== b.head.hash || (await 算雜湊(b.id, r)) !== r.hash) throw new Error("The shop's record does not fit the customer's book.");
  b.records.push(r); b.head = { n: r.n, hash: r.hash };
}
const 對得上 = (r, { kind, id, 要的 }) => r?.kind === kind && r.id === id && r.data && Object.keys(r.data).length === Object.keys(要的).length && Object.keys(要的).every((k) => r.data[k] === 要的[k]);
// 法八：斷線漏收的可以補，但只補「我送過、沒收到回話」的那幾筆。店家那本多出來、我從來沒送過的，一筆都不收（不然駭客塞一筆假的，兩本就一樣了）
async function 補收(們) {
  const b = 拿(); let 補了 = false; for (const r of 們.filter((r) => r.n > b.head.n).sort((x, y) => x.n - y.n)) { const i = (b.等著 ?? []).findIndex((x) => 對得上(r, x)); if (i < 0) break; try { await 收(r); } catch { break; } b.等著.splice(0, i + 1); 補了 = true; } return 補了;
}
const 排 = (f) => { const 這次 = 隊.then(f); 隊 = 這次.catch(() => {}); return 這次; };
/** 兩邊各記一筆。記不成就丟錯，呼叫的人要當成沒發生或不確定，不准當成成功 */
export const 記 = (kind, x) => 排(async () => {
  const 要的 = 內容表[kind]?.(x); if (!要的) throw new Error("Unknown event."); const b = 拿(), 這筆 = { kind, id: 亂碼(8), 要的, 後: b.head.n };
  b.等著 = [...(b.等著 ?? []), 這筆].slice(-8); 存檔(); let record;
  try { ({ record } = await 問店家({ do: "write", kind, id: 這筆.id, data: x })); } catch (e) { if (e.reason) { b.等著 = b.等著.filter((y) => y !== 這筆); 存檔(); } throw e; }   // 店家明白說不收，才不用等；斷線的留著
  if (!對得上(record, 這筆)) throw new Error("The shop wrote something else.");
  if (record.n > b.head.n + 1) await 補收((await 問店家({ do: "read" })).records.filter((r) => r.n < record.n));
  await 收(record); b.等著 = b.等著.filter((y) => y !== 這筆); 存(); return record;
});
// 只算這一次買賣的。上一次斷線沒送到的那筆，客人重新准過就不再提（不然 7 樓會一直黃下去；2026-12-31 照 Muse 的斷線題往下追到的）。它還留著：店家要是真的有記，補收照樣認得
const 還在等 = (b) => { const 准號 = b.records.findLast((r) => r.kind === "allow")?.n ?? 0; return (b.等著 ?? []).filter((x) => (x.後 ?? 0) >= 准號).length; };
export const 有開 = () => 拿().head.n > 0, 客人這本 = () => 拿().records;
export const 對一次 = () => 排(async () => { const b = 拿(), { records } = await 問店家({ do: "read" }); if (await 補收(records)) 存檔(); const r = await 對帳(b.id, b.records, records); for (const x of r.列) if (x.狀態 === "customer_missing" && x.n > b.head.n) x.狀態 = "shop_extra"; return { ...r, 沒回話: 還在等(b) }; });
/** 法七：假裝駭客。店家那邊真的刪、真的改；客人這邊刪瀏覽器裡的 */
export async function 搞破壞(哪邊, how, n) {
  await 隊; if (哪邊 === "shop") await 問店家({ do: "break", n, how }); else 拿().records = 拿().records.filter((r) => r.n !== n);
  存();
}
export const 重開一本 = () => { 帳 = 新的一本(); 存(); };
export const 有變就叫 = (f) => { 聽眾.add(f); };
globalThis[Symbol.for("socket-two-books")] ??= Object.freeze({ 記, 有開, 對一次 });   // 給 site-actions.js 用
