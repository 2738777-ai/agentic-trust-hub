// 客人那本帳：存在這個瀏覽器裡。店家那本在代付服務（worker/帳本.js，法也寫在那裡）。兩邊用同一個雜湊、同一個對帳。
import { 帳法, 內容表, 對帳, 算雜湊, 開頭 } from "../worker/帳本.js";
export { 帳法, 對帳 };
const 服務 = "https://trust-hub-llm.2738777.workers.dev" + 帳法.路, 鍵 = "socket-demo-book-v1", 聽眾 = new Set();
let 帳 = null, 隊 = Promise.resolve();
const 新的一本 = () => ({ id: [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join(""), head: { n: 0, hash: 開頭 }, records: [] });
const 存 = () => { try { localStorage.setItem(鍵, JSON.stringify(帳)); } catch { /* 無痕模式：只留在這一頁 */ } for (const f of 聽眾) f(); };
function 拿() {
  if (帳) return 帳;
  try { const x = JSON.parse(localStorage.getItem(鍵)); if (帳法.本樣.test(x?.id) && Array.isArray(x.records) && Number.isInteger(x.head?.n) && typeof x.head.hash === "string") 帳 = x; } catch { /* 沒有就開新的 */ }
  return (帳 ??= 新的一本());
}
async function 問店家(本體) {
  const r = await fetch(服務, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ book: 拿().id, ...本體 }) }), x = await r.json().catch(() => null);
  if (!r.ok || !x?.ok) { const e = new Error(`The shop's book said no (${x?.reason ?? r.status}).`); e.reason = x?.reason ?? "unavailable"; throw e; }
  return x;
}
// 法五：自己算過、接得上，才收
async function 收(r) {
  const b = 拿(); if (!r || r.n !== b.head.n + 1 || r.prev !== b.head.hash || (await 算雜湊(b.id, r)) !== r.hash) throw new Error("The shop's record does not fit the customer's book.");
  b.records.push(r); b.head = { n: r.n, hash: r.hash };
}
/** 兩邊各記一筆。記不成就丟錯，呼叫的人要當成沒發生或不確定，不准當成成功 */
export function 記(kind, x) {
  const 這次 = 隊.then(async () => {
    const 要的 = 內容表[kind]?.(x); if (!要的) throw new Error("Unknown event.");
    const { record } = await 問店家({ do: "write", kind, data: x });
    if (record.n > 拿().head.n + 1) for (const r of (await 問店家({ do: "read" })).records) if (r.n > 帳.head.n && r.n < record.n) await 收(r);   // 上次回話斷線漏收的，補回來
    if (record.kind !== kind || Object.keys(要的).some((k) => record.data?.[k] !== 要的[k])) throw new Error("The shop wrote something else.");
    await 收(record); 存(); return record;
  });
  隊 = 這次.catch(() => {}); return 這次;
}
export const 有開 = () => 拿().head.n > 0, 客人這本 = () => 拿().records;
export async function 對一次() { await 隊; const b = 拿(), { records } = await 問店家({ do: "read" }); return 對帳(b.id, b.records, records); }
/** 法七：假裝駭客。店家那邊真的刪、真的改；客人這邊刪瀏覽器裡的 */
export async function 搞破壞(哪邊, how, n) {
  await 隊; if (哪邊 === "shop") await 問店家({ do: "break", n, how }); else 拿().records = 拿().records.filter((r) => r.n !== n);
  存();
}
export const 重開一本 = () => { 帳 = 新的一本(); 存(); };
export const 有變就叫 = (f) => { 聽眾.add(f); };
globalThis[Symbol.for("socket-two-books")] ??= Object.freeze({ 記, 有開, 對一次 });   // 給 site-actions.js 用
