// 接上的檢查工具。每個工具只交出一個代碼，翻成哪一格由白話法典決定。
// 接新工具＝這裡加一個函式＋法典加幾行。瀏覽器和命令列共用。
import { inspectNetworkUrl } from "../vendor/agent-customs/customs/inspect.js";
import { verifyAgentFacts } from "../vendor/nanda-seal/crypto-seal.js";
import { 內容檢查 } from "./內容檢查.mjs";
import { 讀網路檔 } from "./讀法.mjs";
import { 檔案不准太費力 } from "./力氣.mjs";
export { 查回話 } from "./內容檢查.mjs";
export { 像指令 } from "./指令形狀.mjs";   // 閘門規矩 17：拆成好幾格的回話，接起來再看一次

// 簽章檔讀不出來時，分清楚「沒有這個檔」和「檔在，但壞了」（2026-12-24 主張帳本：清空、接成兩份、存成 UTF-16 都被當沒簽章）。
// 網頁回 HTML（很多網站對不存在的路徑回首頁）算沒有；其他讀得到卻解析不了的算壞了 → UNREADABLE_FACTS（法典判拒）。
const 像網頁 = (字) => /^\s*</.test(字);
// 簽章檔正常只有 1 KB 上下；超過 64 KB 一律當壞了（2026-12-24 主張帳本 F0192：塞 3 MB 的欄位照樣驗過）
const 簽章檔上限 = 64 * 1024;
async function 讀簽章檔(環境) {
  const 檔 = "agent-facts.signed.json";
  if (typeof 環境.讀文字 === "function") {
    let 字;
    try { 字 = await 環境.讀文字(檔); } catch { return { 沒有: true }; }
    if (字 == null || 像網頁(字)) return { 沒有: true };
    if (字.length > 簽章檔上限) return { 壞了: true };
    try { return { 章: JSON.parse(字) }; } catch { return { 壞了: true }; }
  }
  try { const 章 = await 環境.讀JSON(檔); return JSON.stringify(章).length > 簽章檔上限 ? { 壞了: true } : { 章 }; }
  catch (e) {
    if (!(e instanceof SyntaxError)) return { 沒有: true };
    // 只有 讀JSON 時看不到原文：V8 的錯誤訊息會帶開頭幾個字，「<」開頭當網頁
    return /["']\s*</.test(String(e.message)) || /token\s*'?</.test(String(e.message)) ? { 沒有: true } : { 壞了: true };
  }
}

/** 簽章上寫的網址，是不是這個網站：網域要一樣；簽章有寫路徑的，路徑也要一樣或在它底下。看不懂就不算。
 *  簽章寫的是 .local（只在自己電腦上用的測試名字）就不比：它本來就沒說自己是哪個公開網站，抄走也冒不了誰的名 */
export const 同一個網址 = (章上的, 真的) => { try { const a = new URL(章上的), b = new URL(真的), 路 = (u) => decodeURI(u.pathname).replace(/\/+$/, "") + "/"; if (a.hostname.endsWith(".local")) return true; return /^https?:$/.test(a.protocol) && a.origin === b.origin && !a.username && !a.password && 路(b).startsWith(路(a)); } catch { return false; } };

// 網路檔一律用執行程式的讀法（core/讀法.mjs L1）；只給 讀JSON 的舊呼叫法照舊
const 網路內容 = async (環境) => (typeof 環境.讀文字 === "function" ? 讀網路檔(await 環境.讀文字(環境.網路檔名)) : 環境.讀JSON(環境.網路檔名));

// 讀網站檔案的方式由呼叫的人給：瀏覽器用真的 fetch，命令列用讀資料夾的假 fetch。
export const 工具們 = {
  "進門檢查（Agent Customs）": async ({ 網路網址, fetchImpl, pageOrigin, 夥伴層數 }) => {
    const 報告 = await inspectNetworkUrl(網路網址, { fetchImpl, pageOrigin, ...(夥伴層數 == null ? {} : { maxDepth: 夥伴層數 }) });
    return { 代碼: 報告.verdict.code, 說明: 報告.verdict.summary };
  },
  "真偽檢查（NandaSeal）": async (環境) => {
    const { 讀JSON, 網路檔名 } = 環境;
    const 讀 = await 讀簽章檔(環境);
    if (讀.壞了) return { 代碼: "UNREADABLE_FACTS", 說明: "簽章檔在，但讀不出來（空的、壞掉或格式不對）" };
    if (讀.沒有) {
      // 呼叫的人說過「這個夥伴本來有簽章」（閘門選項 signedPartners、命令列 --expect-signed）：簽章不見就是被拿掉
      if (環境.應有簽章) return { 代碼: "SIGNATURE_REMOVED", 說明: "這個夥伴應該有簽章，現在沒有" };
      return { 代碼: "MISSING_FACTS", 說明: "這個網站沒有簽章" };
    }
    const 章 = 讀.章;
    const 結果 = await verifyAgentFacts({ facts: 章, manifest: await 讀JSON("agent-manifest.json"), network: await 網路內容(環境) });
    // 簽章是真的，還要是「給這個網址的」：整站連簽章一起抄到別的網址，內容一字不差也不算（2026-12-30）
    // 呼叫的人知道真正的網址（真網址）才比；命令列讀資料夾沒有網址，不比
    if (結果.status === "VERIFIED" && 環境.真網址 && !同一個網址(章.claims.site_origin, 環境.真網址)) return { 代碼: "WRONG_ADDRESS", 說明: `seal was made for ${String(章.claims.site_origin).slice(0, 120)}, not for ${環境.真網址}` };
    return { 代碼: 結果.status, 說明: (結果.problems || 結果.reasons || []).join("；") || 結果.status };
  },
  // 第三個檢查工具：萬用插座自己的內容檢查（規矩在 core/內容法典.mjs）
  // 解析不了的檔交給 Agent Customs（它會判 INVALID），這裡不重複擋；讀得到但兩種讀法對不起來，丟錯＝讀不到＝拒。
  "內容檢查（萬用插座）": async (環境) => {
    let 網路 = null;
    try { 網路 = await 網路內容(環境); }
    catch (e) { if (/reads differently/.test(String(e?.message))) throw e; }
    if (!網路 || typeof 網路 !== "object") return { 代碼: "CLEAR", 說明: "network file could not be parsed here; Agent Customs judges whether it parses" };
    let 自己 = null; try { const h = new URL(環境.網路網址).hostname; 自己 = h.endsWith(".local") ? null : h; } catch { /* 命令列讀資料夾時沒有真網址 */ }
    const r = 內容檢查(網路, { 自己 });
    return { 代碼: r.代碼, 說明: r.說明 };
  },
};

// 每個工具各跑一次；工具自己出錯，就記成「讀不到」，交給法典的「讀不到結果」那一行處理。
// 檢查之前先量力氣（core/力氣.mjs）：主要的網路檔太費力，三個工具都不跑，一律記「讀不到」；順著夥伴鏈讀到的檔太費力，那一個當讀不到。
export async function 全部檢查(原環境) {
  const 結果們 = {}, 說明們 = {}, 環境 = { ...原環境 };
  if (環境.fetchImpl) 環境.fetchImpl = async (...a) => { const r = await 原環境.fetchImpl(...a); if (!r?.ok || typeof r.clone !== "function") return r; 檔案不准太費力(await r.clone().text()); return r; };
  try { if (typeof 環境.讀文字 === "function") { let 字 = null; try { 字 = await 環境.讀文字(環境.網路檔名); } catch { /* 讀不到的由各工具自己記 */ } if (字 != null) 檔案不准太費力(字); } }
  catch (e) { for (const 器 of Object.keys(工具們)) { 結果們[器] = "讀不到"; 說明們[器] = String(e?.message || e); } return { 結果們, 說明們 }; }
  for (const [器, 跑] of Object.entries(工具們)) {
    try { const r = await 跑(環境); 結果們[器] = r.代碼; 說明們[器] = r.說明; }
    catch (e) { 結果們[器] = "讀不到"; 說明們[器] = String(e?.message || e); }
  }
  return { 結果們, 說明們 };
}
