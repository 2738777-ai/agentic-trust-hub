// 打包入口：別的代理網站一行就能裝上萬用插座閘門。產出 gate/trust-hub-gate.js（node tools/打包閘門.mjs）。
// 規則見 gate/README.md（和 trust-gate.js 開頭的規矩 1～9 同一份）。對外的介面用英文，給其他網站的開發者。
import { 安裝閘門, 卡片答案 } from "../trust-gate.js";
import * as 翻譯器 from "../core/翻譯器.mjs";
import * as 工具 from "../core/工具.mjs";
import { 做門鈴 } from "../core/看門鈴.mjs";
import { 掛成交條, 哪一種 } from "../core/成交條.mjs";

// 只帶閘門要用的兩塊核心（檢查工具＋法典翻譯判定），不帶畫面用的部分
const 核 = { ...翻譯器, ...工具 };
import 預設法典 from "../core/法典.en.txt";
import 花錢法典 from "../core/任務權限法典.txt";

export const VERSION = "1.0.0";
export const DEFAULT_LAW = 預設法典;

const 英文格 = { 綠: "GREEN", 黃: "YELLOW", 待審: "REVIEW", 拒: "DENY" };
const 英文原因 = { 法典: "law", 掉包: "bait-and-switch", 讀不到: "unreadable", 回話: "reply", 動作說明: "live-actions", MCP: "live-service", 出口: "exit-lock", 動作結果: "action-result" };
const 標籤回報 = (r) => ({ reason: "action-label", allowed: true, action: r.動作, was: r.原標 === "沒標" ? "unset" : r.原標, now: "irreversible" });   // 規矩 19

const 花錢回報 = (r) => ({ reason: "spending", allowed: !r.擋下, action: r.動作, amount: r.金額, ...(r.實收 === undefined ? {} : { paid: r.實收 }), ...r.帳, detail: r.話 ?? "paid within the limit" });   // 規矩 23
/** 規矩 8：認得的官方執行程式才裝；不認得就關掉別站呼叫 */
function 檢查引擎(engine) {
  const 缺 = [];
  if (typeof engine?.resolveRemote !== "function") 缺.push("resolveRemote");
  if (typeof engine?._assertAllowedPeer !== "function") 缺.push("_assertAllowedPeer");
  if (typeof engine?.registry?.cacheKey !== "function") 缺.push("registry.cacheKey");
  if (typeof engine?.registry?.checkCycle !== "function") 缺.push("registry.checkCycle");
  if (!(engine?.registry?.cache instanceof Map)) 缺.push("registry.cache");
  if (!engine || !("top" in engine)) 缺.push("top");
  return 缺;
}

/** 把閘門的內部回報換成給別人用的英文物件 */
function 英文回報(r) {
  const 查 = r.查;
  const 來源 = 查?.來源 ?? r.來源;
  return {
    partner: 查?.網路名 ?? r.網路名,
    host: (() => { try { return new URL(來源).host; } catch { return String(來源 ?? ""); } })(),
    allowed: !r.擋下,
    decision: 查 ? 英文格[查.決定] ?? "DENY" : "DENY",
    reason: r.擋下 ? 英文原因[r.原因] ?? "unreadable" : null,
    reasons: (查?.理由 ?? []).map((x) => ({ checker: 核.英文器(x.器), code: x.代碼, level: 核.英文格(x.格), lawLine: x.行 ?? null })),
    ...(r.私有資料 ? { privateContextSent: r.私有資料.送出 } : {}),
    ...(r.錯 ? { error: r.錯 } : {}),
  };
}

function 寫狀態(元素, x) {
  if (!元素) return;
  const 私 = x.privateContextSent ? ` Private context sent: ${x.privateContextSent.join(", ") || "none"}; everything else stays here.` : "";
  元素.textContent = x.allowed
    ? `Universal Socket: partner ${x.partner} at ${x.host} is ${x.decision}; allowed to run.${私}`
    : x.reason === "bait-and-switch"
      ? `Universal Socket blocked ${x.partner} at ${x.host}: the files it would run are not the files it checked.`
      : x.reason === "reply"
      ? `Universal Socket held back the reply from ${x.partner} at ${x.host}.`
      : x.reason === "exit-lock"
      ? `Universal Socket did not send a message to ${x.host}: it held a card, account, ID number or key.`
      : x.reason === "action-result"
      ? `Universal Socket held back the result of an action at ${x.host}.`
      : x.reason === "live-service"
      ? `Universal Socket held back a tool or a result from ${x.host}.`
      : x.reason === "unreadable"
        ? `Universal Socket could not check ${x.partner} at ${x.host}, so it was blocked.`
        : `Universal Socket blocked ${x.partner} at ${x.host} (${x.decision}); none of its agents ran.`;
}

/**
 * Install the Universal Socket gate on an official agentic-web runtime engine.
 * Fails closed: if anything here throws, partner calls are switched off and the error is rethrown.
 */
export function install(engine, { law = 預設法典, privateContext = {}, signedPartners = [], statusElement = null, onReport = null, spending = null, alerts = null } = {}) {
  const 響 = 做門鈴(alerts);   // 看門紀錄：沒寫 alerts 就不送任何東西；送的只有「哪一類」（worker/看門法典.js）
  try {
    const 缺 = 檢查引擎(engine);
    if (缺.length) throw new Error(`Universal Socket gate does not recognise this runtime (missing: ${缺.join(", ")}).`);
    核.翻譯(law);                                   // 法典讀不懂就不裝（翻譯器會丟錯）
    // 規矩 1：不管 onConsent 是現在設、還是之後才設，答案都先過「只准三種」
    // 規矩 13：沒有同意卡片＝拒絕
    let 卡片 = engine.onConsent;
    Object.defineProperty(engine, "onConsent", {
      configurable: true, enumerable: true,
      get: () => (typeof 卡片 === "function" ? async (info) => 卡片答案(await 卡片(info)) : async () => "decline"),
      set: (v) => { 卡片 = v; },
    });
    let 櫃 = null;
    const 寫條 = spending && spending.notice !== false ? 掛成交條({ 幣別: spending.currency }) : () => {};   // 規矩 25：花錢的事，插座自己寫給客人看
    安裝閘門(engine, {
      ...(spending ? { 花錢: { 名單: spending.actions, 問: spending.confirm, 法文: 花錢法典, 交鑰匙: (k) => { 櫃 = k; } } } : {}),   // 規矩 23：只轉這三樣，「誰算真人」不開放改
      載入核心: async () => 核,
      讀法典: async () => law,
      pageOrigin: typeof location !== "undefined" ? location.origin : undefined,
      私有資料白名單: privateContext,
      簽章夥伴們: Array.isArray(signedPartners) ? signedPartners.map(String) : [],   // 這些夥伴本來有簽章：簽章不見就判拒
      回報: (r) => { if (r.原因 === "標籤升級") { onReport?.(標籤回報(r)); return; } if (r.原因 === "花錢") { const y = 花錢回報(r); 寫條({ ...r, 種: 哪一種(r), 說法: spending?.actions?.[r.動作]?.describe }); 響(y.allowed ? "ok" : "spending"); if (statusElement) statusElement.textContent = y.allowed ? `Universal Socket: ${y.action} paid ${y.paid}; ${y.left} of ${y.limit} left.` : `Universal Socket stopped ${y.action}: ${y.detail}`; onReport?.(y); return; } const x = 英文回報(r); 響(x.allowed ? "ok" : x.reason ?? "unreadable"); 寫狀態(statusElement, x); onReport?.(x); },
    });
    return { version: VERSION, ...(櫃 ? { spending: Object.freeze({ ...櫃, allow: (限, 點擊, 單) => { const 帳 = 櫃.allow(限, 點擊, 單); 寫條({ 種: "開單", 約: 單 ? structuredClone(單.args) : null, 說法: spending.actions[單?.action]?.describe, 帳 }); return 帳; }, stop: () => { const 帳 = 櫃.stop(); 寫條({ 種: "停", 帳 }); return 帳; } }) } : {}) };
  } catch (e) {
    if (engine && typeof engine === "object") {
      if (spending && engine.actions?.entries) { const 關 = async () => { throw new Error("Universal Socket spending lock did not load, so this site's actions are off."); }; for (const [k, x] of engine.actions.entries) engine.actions.entries.set(k, { ...x, execute: 關 }); engine.actions.register = () => { throw new Error("Universal Socket spending lock did not load."); }; }   // 規矩 23 裝不上：寧可動作全關，也不要沒鎖就花錢
      engine.resolveRemote = async () => { throw new Error(`Universal Socket gate is not active, so partner sites are off: ${e?.message || e}`); };
    }
    throw e;
  }
}
