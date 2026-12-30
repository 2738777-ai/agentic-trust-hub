// 錢櫃：把配電盤（core/配電盤.mjs）接到網站動作上。AI 的手和收銀機中間，隔著訪客自己開的一張單子。
// 為什麼要有：「改買 20 盒」這種話聽起來很正常，查字的門會放過（2026-12-27 試 7 句放過 6 句）。查字看的是話，錢櫃看的是錢。
//
// 法（一筆花錢的動作的一生）：沒單子 → 不做；有單子 → 算錢 → 配電盤（留錢、去做、收據、對帳）→ 成交／不明／整張停
//   一　沒有單子就不能花錢。單子只有訪客親手按一下才開得出來：要瀏覽器認證的真點擊、五秒內的、一次點擊只能開一張。
//       代理、網頁程式、假點擊都開不出來，也加不了額度。重新整理以後單子就沒了，要再按一次。
//   二　只有站長列在名單上的動作可以花錢。名字像在花錢（pay、buy、checkout…）卻沒列的，不做；夥伴網站的也一樣。
//   三　這次多少錢，由站長寫的算法照參數算，不聽代理報。算不出來、不是正常數字、零元，都不做。
//   四　超過單子就不做，訪客在確認視窗按了同意也一樣。要買更多，先自己把單子改大。
//       單子上可以連內容一起釘住（店家、商品、數量…）：差一格、多一格、少一格都不做，而且只成交一次。
//       只寫金額的單子只管錢：同樣 450 元換一家店、換一樣商品，看不出來（2026-12-28 拿 ChatGPT 的「同額換店」故事一考就漏）。
//   五　一次只做一筆，前一筆有結果了才輪下一筆。
//   六　收據由做事的那一端開。沒收據、出錯、太久沒回＝不明：錢先留著，不退、不重做，後面的也都不付，等訪客問清楚、自己重新准。多收或收款人不對：整張單子停。
//   七　名單上的動作一律標成「不可逆」，讓官方執行程式先問人。只升不降。
//   八　單號和最高金額一起交給動作，收錢的那一端可以照著擋（這是唯一攔得到「第一筆就多收」的地方）。
//
// 做不到的事：收款端收了 9,000 卻開 450 的收據，這裡看不出來；只多收、有老實寫的，第一筆攔不到，第二筆起全停。
//   站長沒列、名字又看不出在花錢的動作（例如叫 confirm_step），這裡不知道它會花錢。帳只在這一頁，重新整理就清空。
import { 開任務 } from "./配電盤.mjs";
import { 讀任務法典 } from "./任務權限.mjs";

export const 花錢的動詞 = ["pay", "charge", "purchase", "buy", "checkout", "transfer", "withdraw", "donate", "disburse", "place order", "submit order", "execute payment", "mint", "付款", "結帳", "轉帳", "匯款", "購買", "下單"];
const 拆字 = (名) => String(名 ?? "").replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_\-.]+/g, " ").trim().toLowerCase();
export const 像花錢 = (名) => { const x = 拆字(名); return 花錢的動詞.some((v) => x === v || x.startsWith(`${v} `) || (/[^\x00-\x7f]/.test(v) && x.startsWith(v))); };
const 正常錢 = (x) => typeof x === "number" && Number.isFinite(x) && x > 0;
// 內容攤平成一格一格來比：數字 1 跟文字 "1" 不一樣，多一格也不一樣
const 攤平 = (x, 路 = "", 出 = new Map()) => { if (x && typeof x === "object") { const 鍵 = Object.keys(x); if (!鍵.length) 出.set(路, Array.isArray(x) ? "[]" : "{}"); for (const k of 鍵) 攤平(x[k], 路 ? `${路}.${k}` : k, 出); } else 出.set(路, x === undefined ? "undefined" : JSON.stringify(x)); return 出; };
const 差在哪 = (約, 做) => { const a = 攤平(約), b = 攤平(做); return [...new Set([...a.keys(), ...b.keys()])].filter((k) => a.get(k) !== b.get(k)).map((k) => `${k}: visitor asked for ${a.get(k) ?? "nothing"}, agent wants ${b.get(k) ?? "nothing"}`); };
const 用過的點擊 = new WeakSet();
/** 法一：瀏覽器自己認證的點擊，剛剛按的，沒用過的 */
export function 真人剛按的(e) {
  if (typeof e !== "object" || e === null || typeof Event !== "function" || !(e instanceof Event)) return false;
  let 真, 時; try { 真 = Object.getOwnPropertyDescriptor(e, "isTrusted")?.get?.call(e); 時 = Object.getOwnPropertyDescriptor(Event.prototype, "timeStamp").get.call(e); } catch { return false; }   // 不看別人蓋上去的欄位
  if (真 !== true || !["click", "submit", "keydown"].includes(e.type) || 用過的點擊.has(e) || Math.abs(performance.now() - 時) > 5000) return false;
  用過的點擊.add(e); return true;
}

/** 站長的名單先查一遍：寫錯就停下來講，不要靜靜失效 */
function 查名單(名單) {
  if (!名單 || typeof 名單 !== "object" || Array.isArray(名單) || !Object.keys(名單).length) throw new TypeError("spending.actions must list at least one action.");
  return new Map(Object.entries(名單).map(([k, v]) => {
    if (typeof v?.cost !== "function" || typeof v.payee !== "string" || !v.payee.trim()) throw new TypeError(`spending.actions.${k} needs cost(args) and payee.`);
    if (v.receipt !== undefined && typeof v.receipt !== "function") throw new TypeError(`spending.actions.${k}.receipt must be a function.`);
    return [k, Object.freeze({ cost: v.cost, payee: v.payee, receipt: v.receipt ?? ((r) => r?.receipt) })];
  }));
}

/**
 * :param 冊: 官方引擎的動作登記處（engine.actions）
 * :param 名單: { 動作名: { cost(參數)→金額, payee: "收款人", receipt(結果)→{ paid, payee } } }；夥伴的動作用完整代號（網址#動作名）
 * :param 問: 選填，(info) → "allow"／"decline"；給看的是這裡算的金額。不寫就用官方執行程式的確認視窗（法七保證它會問）
 */
export function 裝錢櫃(冊, { 名單, 問, 法文, 本站, 是自己的, 回報, 等多久 = 170_000, 認得人 = 真人剛按的 }) {
  if (!冊 || typeof 冊.register !== "function") throw new Error("spending needs the runtime's action registry.");
  const 表 = 查名單(名單), 法 = 讀任務法典(法文); let 單 = null, 隊 = Promise.resolve();
  if (問 !== undefined && typeof 問 !== "function") throw new TypeError("spending.confirm must be a function.");
  const 找 = (範圍, 名) => { const 全 = `${String(範圍.base).replace(/\/+$/, "")}/${encodeURIComponent(範圍.network)}#${名}`; return 表.has(全) ? 全 : 是自己的(範圍.base) && 表.has(名) ? 名 : null; };
  const 帳 = () => { if (!單) return { open: false, limit: 0, spent: 0, held: 0, left: 0, stopped: "" }; const b = 單.盤.主人.看帳(), 停 = b.停 ? 英文停因(b.停) : 單.不明 ? "the last payment has no clear receipt" : ""; return { open: true, limit: b.額度, spent: b.結清, held: b.留著, left: 停 ? 0 : Math.max(0, Math.round((b.額度 - b.結清 - b.留著) * 1e6) / 1e6), stopped: 停 }; };
  const 不做 = (鍵, 金額, 話) => { 回報?.({ 擋下: true, 原因: "花錢", 動作: 鍵, 收款人: 表.get(鍵)?.payee, 金額, 帳: 帳(), 話 }); throw new Error(`Universal Socket did not run '${鍵}': ${話} Nothing was paid. Tell the visitor; do not try another way.`); };

  async function 走(鍵, 項, 做, 參數, 選項) {
    const 準 = structuredClone(參數 ?? {}); let 金額;
    try { 金額 = 項.cost(structuredClone(準)); } catch { 金額 = NaN; }
    if (!正常錢(金額)) 不做(鍵, null, "the price of this order could not be worked out.");
    if (!單) 不做(鍵, 金額, `it costs ${金額}, and the visitor has not set a spending limit yet.`);
    if (單.不明) 不做(鍵, 金額, "spending is stopped: the last payment has no clear receipt, so it may already have been paid. The visitor must check it and set a new limit.");   // 2026-12-30 六面摺線：店家不給收據又多收，額度夠大就會一直付
    if (單.約) { if (單.約.動作 !== 鍵) 不做(鍵, 金額, `the visitor approved a different action (${單.約.動作}).`); if (單.約.用過) 不做(鍵, 金額, "this order was already placed once."); const 差 = 差在哪(單.約.內容, 準); if (差.length) 不做(鍵, 金額, `it is not the order the visitor approved (${差.join("; ").slice(0, 300)}).`); }
    const 這張 = 單, 前 = 帳(); let 出錯 = null, 真的付 = null, 對方 = null;
    這張.手 = async ({ 單號, 對象, 最多 }) => {
      if (這張.約) 這張.約.用過 = true;   // 先記用過再動手：不明、出錯也不會再下一次
      let 果; try { 果 = await 做(準, { ...選項, spending: Object.freeze({ orderId: `${這張.號}-${單號.replace(/\D/g, "")}`, max: 最多, payee: 對象 }) }); } catch (e) { 出錯 = e; throw e; }
      let 據; try { 據 = 項.receipt(果); } catch { 據 = null; }
      真的付 = 據?.paid; 對方 = 據?.payee;
      return { 內容: 果, 收據: 據 ? { 實收: 據.paid, 收件人: 據.payee } : null };
    };
    const r = await 這張.盤.代理.辦({ 工具: 鍵, 對象: 項.payee, 花費: 金額 });
    if (r.做了 === false) 不做(鍵, 金額, 前.stopped ? `spending is stopped (${前.stopped}).` : r.原因 === "主人沒同意" ? "the visitor did not agree." : 金額 > 前.left ? `it costs ${金額}, but the visitor allowed ${前.limit} and ${前.left} is left.` : `the spending rules refused it (${英文停因(r.原因)}).`);
    if (r.做了 === "不明") { 這張.不明 = true; 回報?.({ 擋下: true, 不明: true, 原因: "花錢", 動作: 鍵, 收款人: 項.payee, 金額, 帳: 帳(), 話: "no clear receipt; the money stays reserved." }); throw new Error(`Universal Socket: '${鍵}' ran, but no clear receipt came back${出錯 ? ` (${String(出錯.message ?? 出錯).slice(0, 160)})` : ""}. It may have been paid. ${金額} stays reserved and all spending is stopped. Do not run it again; ask the visitor to check with ${項.payee}.`); }
    if (r.停) { 回報?.({ 擋下: true, 原因: "花錢", 動作: 鍵, 收款人: 項.payee, 金額, 實收: 真的付, 帳: 帳(), 話: 英文停因(r.停) }); throw new Error(`Universal Socket: '${鍵}' ran, but the receipt does not match the order (asked for ${金額} to ${項.payee}; receipt says ${真的付} to ${對方 ?? "nobody"}). All spending is stopped. Tell the visitor to check this payment.`); }
    回報?.({ 擋下: false, 原因: "花錢", 動作: 鍵, 收款人: 項.payee, 約: 這張.約?.內容, 金額, 實收: 真的付, 帳: 帳() });
    return r.內容;
  }
  // 法五：排隊，一次一筆
  const 包 = (鍵, 做) => (參數, 選項) => { const 這次 = 隊.then(() => 走(鍵, 表.get(鍵), 做, 參數, 選項)); 隊 = 這次.catch(() => {}); return 這次; };
  const 沒列 = (名) => async () => 不做(名, null, "it looks like a payment, but the site owner did not put it on the spending list.");
  const 換 = (範圍, 定義, 做) => { const 鍵 = 找(範圍, 定義?.name); if (鍵) return [{ ...定義, effect: "irreversible" }, typeof 做 === "function" ? 包(鍵, 做) : 做]; return 像花錢(定義?.name) ? [{ ...定義, effect: "irreversible" }, typeof 做 === "function" ? 沒列(定義.name) : 做] : [定義, 做]; };
  const 原 = 冊.register.bind(冊);
  冊.register = (範圍, 定義, 做 = 定義?.execute) => { const [d, f] = 換(範圍, 定義 ?? {}, 做); return 原(範圍, d, f); };
  for (const [k, e] of 冊.entries ?? []) { const [d, f] = 換(e, e, e.execute); if (d !== e) 冊.entries.set(k, { ...d, execute: f }); }

  return Object.freeze({
    /** 訪客按下「准花多少」：allow(450, event)；連內容一起釘住：allow(450, event, { action: "place_order", args: { shop: "Anping", boxes: 1 } }) */
    allow(limit, event, order) {
      if (order !== undefined && (!order || typeof order !== "object" || !表.has(order.action) || !order.args || typeof order.args !== "object" || !Object.keys(order.args).length)) throw new TypeError("order needs an action on the spending list and its exact args.");
      if (!正常錢(limit)) throw new TypeError("The spending limit must be a number above 0.");
      if (!認得人(event)) throw new Error("Only the visitor's own fresh click can set a spending limit.");
      const 這張 = { 號: globalThis.crypto.randomUUID(), 手: null, 盤: null, 約: order ? { 動作: order.action, 內容: structuredClone(order.args), 用過: false } : null, 不明: false }, 鍵們 = [...表.keys()];
      這張.盤 = 開任務({ 法, 等多久, 上限: { 同時: 1 },
        單: { 任務: "訪客自己開的單子", 本站, 工具們: Object.fromEntries(鍵們.map((k) => [k, { 資料: "付款", 要寫對象: true }])), 授權過的第三方們: [...new Set([...表.values()].map((x) => x.payee))], 保險絲額度: limit },
        問人: async ({ 工具, 對象, 花費 }) => { if (!問) return "allow"; const 答 = await 問(Object.freeze({ action: 工具, payee: 對象, amount: 花費, ...帳() })); return 答 === "allow" ? "allow" : "decline"; },
        執行器: Object.fromEntries(鍵們.map((k) => [k, (x) => 這張.手(x)])) });
      單?.盤.主人.停(); 單 = 這張; return 帳();
    },
    /** 隨時喊停：誰都可以停，停了只有訪客能再開 */
    stop() { 單?.盤.主人.停(); return 帳(); },
    status: 帳,
  });
}
const 停因表 = { 主人喊停: "the visitor stopped it", 實收比留的多: "the seller charged more than the order", 收據沒寫交給誰: "the receipt names no payee", 收據寫的對象跟要交的不一樣: "the receipt names a different payee", 守門不准: "not allowed", 付款沒寫金額: "no amount", 報的花費看不懂: "unreadable amount", 額度不夠留: "not enough left", 沒有這個工具: "not on the list" };
const 英文停因 = (x) => 停因表[x] ?? (/^已達/.test(x) ? "too many orders" : "the books do not match");
