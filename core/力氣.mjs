// 力氣法典：檢查之前先量「讀完要花多少力氣」，太費力就當讀不到（白話法典判拒），不硬讀。
// 為什麼要有它（2026-12-29 Muse 找到，2026-12-30 重現並擴大）：檢查是一條一條比對的，字故意寫成某些樣子，花的時間會跟長度的平方一起長，
//   訪客的分頁就卡死了。錢不會因此被拿走，但門等於癱瘓。檔案大小的上限（閘門規矩 20）擋不到，因為很小的檔案也能展開成很大。
//   E1 量「真的要比對的字」：共用詞展開以後、換掉的字元還原以後，不是檔案原本的樣子。
//   E2 展開之前先算會變多大，太大就不展開。
//   E3 沒有空白的一長串最費力，力氣＝長度的平方，全部加起來不准超過 方上限；總字數另有上限。
//   E4 超過就丟錯，不截短、不猜：截短等於告訴別人「後半段沒有人看」。
//   E6 圖示欄位（icon、logo…）不算：代理以外的圖示沒有工具會去比對，正常網站常把整張小圖塞在這裡。代理裡面的照算。
//   E5 正常的長說明不受影響：一般文章每幾個字就有空白或標點；中文沒有空白，但不算這一種（比對不會變慢）。
import { parseHocon } from "../vendor/agent-customs/runtime/hocon.js";
import { filterConfig } from "../vendor/agent-customs/runtime/kernel.js";
import { normalizeForRules } from "../vendor/agent-customs/customs/unicode.js";
import { 正規化 } from "./指令形狀.mjs";

export const 力氣上限 = { 總字: 400_000, 方: 60_000_000, 句方: 150_000_000, 層: 200 };
const 太費力 = (為什麼) => Object.assign(new Error(`too much work to check safely (${為什麼})`), { 太費力: true });

// 還原以後才變成一長串的寫法也要算：a (.) b、a[.]b 會接成 a.b
const 接起來 = (字) => 字.replace(/ ?[[(] ?(?:\.|dot) ?[\])] ?/gi, ".");
/** E1、E3：一堆字加起來要花多少力氣；超過就丟錯 */
export function 不准太費力(字們) {
  let 總 = 0, 方 = 0, 句方 = 0;
  for (const 原 of 字們) {
    const 字 = String(原 ?? ""); 總 += 字.length; if (總 > 力氣上限.總字) throw 太費力(`more than ${力氣上限.總字} characters`);
    for (const 樣 of [正規化(字), normalizeForRules(字)].map(接起來)) {
      if (樣.length > 力氣上限.總字) throw 太費力(`more than ${力氣上限.總字} characters`);
      let 這方 = 0, 這句 = 0; for (const [串] of 樣.matchAll(/[!-~]{40,}/g)) 這方 += 串.length ** 2;
      for (const 句 of 樣.split(/[.!?]\s|[。！？]/)) 這句 += 句.length ** 2;
      方 += 這方 / 2; 句方 += 這句 / 2;
      if (方 > 力氣上限.方) throw 太費力("very long unbroken text"); if (句方 > 力氣上限.句方) throw 太費力("very long sentences");
    }
  }
}
const 圖示欄 = /^(?:icon|icons|logo|logos|image|images|favicon|thumbnail|avatar|cover)$/i;
const 去圖示 = (物, 層 = 0) => (層 > 力氣上限.層 ? 物 : Array.isArray(物) ? 物.map((x) => 去圖示(x, 層 + 1)) : 物 && typeof 物 === "object" ? Object.fromEntries(Object.entries(物).filter(([k]) => !圖示欄.test(k)).map(([k, v]) => [k, 層 === 0 && k === "tools" ? v : 去圖示(v, 層 + 1)])) : 物);
const 走 = (物, 字, 層 = 0) => {
  if (層 > 力氣上限.層) throw 太費力(`nested more than ${力氣上限.層} levels`);
  if (typeof 物 === "string") 字(物); else if (Array.isArray(物)) for (const x of 物) 走(x, 字, 層 + 1);
  else if (物 && typeof 物 === "object") for (const [k, v] of Object.entries(物)) { 字(k); 走(v, 字, 層 + 1); }
};
const 大小 = (物) => { let n = 0; 走(物, (s) => { n += s.length + 1; }); return n; };
/** E2：展開以後會有多少字，只算不展開（執行程式的展開規則：共用詞、共用值、整個網路的預設值發給每個代理） */
export function 展開後字數(網路) {
  const 詞 = 網路?.commondefs?.replacement_strings ?? {}, 值 = 網路?.commondefs?.replacement_values ?? {}, 有 = (o, k) => Object.prototype.hasOwnProperty.call(o, k), 值大 = new Map(); let n = 0;
  const 停 = () => { if (n > 力氣上限.總字) throw 太費力(`expands to more than ${力氣上限.總字} characters`); };
  const 算 = (s) => { if (有(值, s)) { if (!值大.has(s)) 值大.set(s, 大小(值[s])); n += 值大.get(s); } else { n += s.length + 1; for (const m of s.matchAll(/\{([A-Za-z0-9_]+)\}/g)) if (有(詞, m[1])) { n += String(詞[m[1]]).length; if (n > 力氣上限.總字) 停(); } } 停(); };
  走(網路, 算);
  const 代理 = Array.isArray(網路?.tools) ? 網路.tools.length : 0, 一份 = n; let 預設 = 0;
  for (const [k, v] of Object.entries(網路 ?? {})) if (!["tools", "commondefs", "metadata"].includes(k) && v && typeof v === "object") { const 前 = n; n = 0; 走(v, 算); 預設 += n; n = 前; }
  n = 一份 + 預設 * 代理; 停(); return n;
}
/** 一個網站檔案（JSON 或 HOCON 原文）。解析不了的不在這裡判，交給後面的檢查工具 */
export function 檔案不准太費力(原文) {
  let 物; try { 物 = parseHocon(原文); } catch (e) { if (e instanceof RangeError) throw 太費力("nested too deeply"); return; }
  if (!物 || typeof 物 !== "object") return;
  物 = 去圖示(物); 展開後字數(物);
  const 集 = new Set(); 走(物, (s) => 集.add(s)); 走(filterConfig(物), (s) => 集.add(s));
  不准太費力(集);
}
