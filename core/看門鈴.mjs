// 看門鈴：插座擋下東西時，替站長記一筆「哪一類」。規矩在 worker/看門法典.js（W1、W2、W9）。
// 只做一件事：送出去，不等、不看回覆、出錯不出聲。它不知道、也不能改插座的決定。
export const 服務網址 = "https://trust-hub-llm.2738777.workers.dev/v1/door-log";
const 每頁每類 = 3;   // 同一頁同一類最多送三次，免得一個分頁把次數灌滿
/** 設定：看門紀錄頁給的 32 個字；或站長自己的 https 網址（會收到 { kind }）。都不是就不響 */
export function 做門鈴(設定, 抓 = globalThis.fetch?.bind(globalThis)) {
  const 牌 = typeof 設定 === "string" && /^[0-9a-f]{32}$/.test(設定); let 址 = 牌 ? 服務網址 : null;
  if (!牌 && typeof 設定 === "string") try { const u = new URL(設定); if (u.protocol === "https:" && !u.username && !u.password) 址 = u.href; } catch { /* 不是網址 */ }
  if (設定 != null && !址) try { console.warn("Universal Socket: alerts is not a log ID or an https address, so nothing will be sent."); } catch { /* 沒有主控台 */ }
  if (!址 || typeof 抓 !== "function") return () => {};
  const 響過 = new Map();
  return (類) => { try { const n = 響過.get(類) ?? 0; if (n >= 每頁每類) return; 響過.set(類, n + 1);
    Promise.resolve(抓(址, { method: "POST", mode: "no-cors", credentials: "omit", referrerPolicy: "no-referrer", keepalive: true, headers: { "Content-Type": "text/plain" }, body: JSON.stringify(牌 ? { log: 設定, kind: 類 } : { kind: 類 }) })).catch(() => {}); } catch { /* W9 */ } };
}
