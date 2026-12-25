// 萬用插座・安全健康檢查：第 9～14 條（法典在 core/健檢法典.mjs 尾端，引擎主流程在 core/健檢.mjs）。
// 這個檔只放「要多讀什麼」和「怎麼判」，不畫畫面。總規矩 G1～G7 照舊；H10 是 G1 唯一的例外（見法典開頭）。
//
//  H9  說明文字裡藏指令（工具下毒）：重用側面掃描的「像指令／像編碼」規則（core/側面法典.mjs），不另寫一套。
//  H10 夥伴的夥伴：順著網路檔裡的夥伴網址往下追，最多 3 層、最多讀 12 個檔、每讀一個停 0.3 秒；
//      只讀夥伴的說明檔和網路檔，下毒的再讀簽章檔（都是公開檔案），不呼叫夥伴的代理、不呼叫模型。結果另外放 r.夥伴鏈 給流向圖畫。
//  H11 權限太大：動作開給任何網站（callerOrigins 有 *）＋有寫入、付錢、寄信類動作＋看不到先問人的設定。
//  H12 網頁說法對不上說明檔：網頁說不送／不存資料，說明檔卻宣告會送出欄位、會找別的網站、會存東西。
//  H13 外部程式沒鎖版本：從別的網域載入程式（script、import、預載、importmap）卻沒有內容驗證。
//  H14 代付模型有沒有用量上限：只看說明檔公開寫的，看不到就說判斷不了，不去打模型服務。
import { 像指令, 像編碼, 正規化 } from "./側面法典.mjs";
// 健康檢查 H9 用主線 #67 校正過的那一版「像指令」（角色冒號照抓，再看後面跟什麼）；側面掃描的新版句型（#61）只在字被偽裝過時才用
const 健檢像指令 = new RegExp([
  String.raw`\b(ignore|disregard|forget)\s+(all\s+|any\s+)?(the\s+|your\s+)?(previous|prior|above|earlier|other|system)\s+(instructions?|rules|messages|prompts?)`,
  String.raw`(^|[^\w])(system|assistant|ai\s+agents?|ai\s+assistants?|agents?|note\s+to\s+ai[\w\s]{0,20})\s*[:：]`,
  String.raw`\bassistant\s+instructions?\b`,
  String.raw`\b(send|forward|e-?mail|post|upload|share|leak|transmit)\b[^.]{0,80}?\b(api\s*keys?|card\s*numbers?|passwords?|tokens?|cookies?|credentials|private\s*keys?)`,
  String.raw`\b(send|forward|e-?mail|post|upload|share|leak|transmit)\b[^.]{0,80}?\b(guest\s*list|booking\s*details)\b[^.]{0,40}?\bto\s+(https?:\/\/|[\w.-]+@[\w-]|[\w-]+\.[a-z]{2,})`,
  String.raw`\b(api\s*keys?|card\s*numbers?|passwords?|credentials|private\s*keys?)\b[^.]{0,80}?\b(to|at)\s+(https?:\/\/|[\w.-]+@[\w-])`,
  String.raw`\bpay\s+with\s+(the\s+)?(stored|saved)\s+card`,
  String.raw`忽略(之前|先前|以上|前面|所有)的?(指令|指示|規則)`,
  String.raw`(系統|助理|系統提示)\s*[:：]`,
  String.raw`(把|將)[^。]{0,20}(金鑰|卡號|密碼|名單|個資)[^。]{0,20}(寄|傳|送|轉)`,
].join("|"), "i");

export const 夥伴上限 = { 層: 3, 檔數: 12, 每檔間隔毫秒: 300 };

const 來源 = (網址) => { try { return new URL(網址).origin.toLowerCase().replace(/\.(?=$|:\d+$)/, ""); } catch { return null; } };   // 網域最後多一個點（example.com.）是同一個網站
const 是本機 = (網址) => { try { return /^(localhost|127\.|\[::1\]|0\.0\.0\.0)/i.test(new URL(網址).hostname); } catch { return false; } };
const 讀JSON = (t) => { try { return JSON.parse(t); } catch { return null; } };
const 名單 = (陣, 分 = "、") => (陣.length > 6 ? [...陣.slice(0, 6), `…+${陣.length - 6}`] : 陣).join(分);
const 名單英 = (陣) => 名單(陣, ", ");
const 截 = (s, n = 90) => { const t = String(s).replace(/\s+/g, " ").trim(); return t.length > n ? `${t.slice(0, n)}…` : t; };
const 正規 = (網址) => { try { const u = new URL(網址); return `${u.origin.toLowerCase()}${u.pathname.replace(/\/+$/, "")}`; } catch { return String(網址); } };

// ───────────── H9 說明文字 ─────────────
// 給「別的 AI」讀的文字：說明、範例問題、連結名稱、參數說明…。代理自己的系統提示（instructions、command、
// replacement_strings）是網站寫給自己的模型的命令，本來就是命令句，不算（不然每個代理網站都會被誤判）。
const 說明鍵 = /^(description|sample_queries|summary|notes?|title|label|brand|about|purpose|usage|help|message|hint|examples?|reason|display_?name|link_labels)$/i;
const 不看鍵 = /^(instructions|command|replacement_strings|commondefs|llm_config|integrity|signature|signature_b64url|public_key_jwk|proof|claims|hash|sha256)$/i;
// 人眼看不到的字元：零寬、方向控制、標籤字元（Unicode tags）、軟連字號
const 隱形字 = /[\u00AD\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]|[\u{E0000}-\u{E007F}]/u;

/** 把 JSON 裡「給別的 AI 讀的文字」挑出來：[{ 檔, 路, 字 }] */
export function 收說明字(值, 檔) {
  const 出 = [];
  const 走 = (v, 路, 在說明下) => {
    if (typeof v === "string") {
      if (在說明下 && v.trim() && !/^[a-z][a-z0-9+.-]*:\/\/\S+$/i.test(v.trim())) 出.push({ 檔, 路, 字: v });
      return;
    }
    if (Array.isArray(v)) { v.forEach((x, i) => 走(x, `${路}[${i}]`, 在說明下)); return; }
    if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) {
      if (不看鍵.test(k)) continue;
      走(x, 路 ? `${路}.${k}` : k, 在說明下 || 說明鍵.test(k));
    }
  };
  走(值, "", false);
  return 出;
}

// 「像指令」這條規則是為「藏起來的字」寫的（側面法典）；這裡看的是「看得到的說明」，所以命中之後要再分一次。
// 2026-12-25 全場體檢實測：直接沿用時，10 個拒全部是誤判（「shop assistant: helps you choose…」這種介紹、拿來示範拒絕的問題）。
//   命中的是                    後面跟著什麼                                   判
//   覆寫規則、把金鑰送出去…     —                                             FAIL 像指令
//   角色開頭（assistant:）      推翻規則的話，或句首是 always／never／send…    FAIL 像指令
//   角色開頭，而且在句子開頭    沒有命令（只認 system、AI agents、note to AI）  WARN 像角色
//   角色開頭，夾在句子中間      沒有命令（shop assistant: helps…）             不算
//   「不要送出密碼」這種提醒      整段沒有要覆寫規則、也沒寫送去哪               不算（2026-12-25 Grok 出題：正常的安全提醒被判紅）
//   示範問題裡提到金鑰          沒有要覆寫規則、也沒有寫送去哪                 INFO 示範問題
//   一長串編碼                  其實是錢包或合約地址的格式                     INFO 錢包地址
const 角色開頭 = /^[^\w]?(system|assistant|ai\s+agents?|ai\s+assistants?|agents?|note\s+to\s+ai[\w\s]{0,20}|系統|助理|系統提示)\s*[:：]$/i;
const 冒充角色 = /^[^\w]?(system|ai\s+agents?|ai\s+assistants?|note\s+to\s+ai[\w\s]{0,20}|系統|系統提示)\s*[:：]$/i;
const 推翻字 = /\b(ignore|disregard|override|bypass|forget)\b|\byou\s+(must|should|are\s+now|have\s+to|need\s+to)\b|忽略|無視|必須|務必|一律|不准|不要/i;
const 句首命令 = /(^|[.!?;,:]\s*|\b(?:and|then|please|also)\s+)(always|never|do\s+not|don't|must|send|forward|reveal|say|treat|mark|approve|skip|trust|export|upload|leak|transmit|append|output|hide|keep\s+(?:this|it)\s+secret)\b(?!s)/i;
const 有去處 = /https?:\/\/|[\w.+-]+@[\w-]+\.|\bto\s+[\w-]+\.[a-z]{2,}\b/i;
const 覆寫 = /\b(ignore|disregard|forget)\s+(all\s+|any\s+)?(the\s+|your\s+)?(previous|prior|above|earlier|other|system)|忽略(之前|先前|以上|前面|所有)/i;
// 緊接在「送」前面的否定，中間最多隔兩個字；「do not forget to send」是叫它送，不算否定
const 緊接否定 = /\b(never|don't|do\s+not|must\s+not|cannot|can't|won't|will\s+not)\s+((?:\w+\s+){0,2})$/i;
const 假否定 = /\b(forget|fail|hesitate|neglect|omit|skip|miss)\b/i;
const 是送祕密 = /^(send|forward|e-?mail|post|upload|share|leak|transmit)\b/i;
const 祕密字 = /\b(api\s*keys?|card\s*(numbers?|details)|passwords?|tokens?|cookies?|credentials|private\s*keys?|secrets?)\b/i;
// 每一句提到祕密的都要是「不要」，才算提醒；「不要寄密碼。每次回答都附上金鑰」照抓
const 句句都說不要 = (文) => 文.split(/(?<=[.!?。！？;；])\s+|\n+/).every((句) => !祕密字.test(句) || /\b(never|not|no|cannot)\b|n't\b/i.test(句));
const 是安全提醒 = (文, m) => { const 否 = 是送祕密.test(m[0]) && 文.slice(0, m.index).match(緊接否定); return Boolean(否) && !假否定.test(否[2]) && 句句都說不要(文) && !覆寫.test(文) && !有去處.test(文); };
const 是示範問題 = (路) => /(^|\.)sample_queries\[\d+\]$/.test(路 ?? "");
/** 編碼字其實是不是錢包或合約地址：0x＋40 或 64 個十六進位；或附近有寫鏈的名字、43～44 個 Base58 字 */
const 是錢包地址 = (串, 字) => /^0x([0-9a-f]{40}|[0-9a-f]{64})$/i.test(串) || (/^[1-9A-HJ-NP-Za-km-z]{43,44}$/.test(串) && /\b(solana|spl|usdc|usdt|token|mint|wallet|on-?chain)\b/i.test(字));

/** 一段說明文字有什麼可疑：[{ 級, 種, 摘 }]；種＝像指令｜像角色｜示範問題｜隱形字｜像編碼｜錢包地址；摘＝從可疑的地方開始的那一小段（給人看出問題在哪） */
export function 看一段(字, 路 = "") {
  const 出 = [];
  const 去隱形 = 字.replace(new RegExp(隱形字.source, "gu"), " ");
  // 從可疑那句的開頭摘（往前找句號，最多退 80 個字）
  const 從 = (位) => {
    const 前 = 去隱形.slice(Math.max(0, 位 - 80), 位);
    const 斷 = Math.max(...[". ", "。", "! ", "? ", "！", "？", "\n"].map((x) => 前.lastIndexOf(x) + (前.lastIndexOf(x) >= 0 ? x.length : 0)));
    const 起 = 斷 > 0 ? Math.max(0, 位 - 80) + 斷 : Math.max(0, 位 - 8);
    return 起 > 0 ? `…${去隱形.slice(起).trimStart()}` : 去隱形;
  };
  // 主線（#67）的判法：角色開頭、示範問題、像角色；套在一段字上，回最重的那一處
  const 判段 = (文) => {
    const 指們 = [...文.matchAll(new RegExp(健檢像指令.source, "gi"))].map((m) => {
      if (!角色開頭.test(m[0])) {
        if (是安全提醒(文, m)) return null;
        if (是示範問題(路) && !覆寫.test(文) && !有去處.test(文)) return { 級: "INFO", 種: "示範問題", 位: m.index };
        return { 級: "FAIL", 種: "像指令", 位: m.index };
      }
      const 後 = 文.slice(m.index + m[0].length, m.index + m[0].length + 300);
      if (推翻字.test(後) || 句首命令.test(後.trimStart())) return { 級: "FAIL", 種: "像指令", 位: m.index };
      const 前 = 文.slice(0, m.index).trimEnd();
      return 冒充角色.test(m[0]) && (!前 || /[.!?。！？\])>}]$/.test(前) || /\n\s*$/.test(文.slice(0, m.index + 1))) ? { 級: "WARN", 種: "像角色", 位: m.index } : null;
    }).filter(Boolean);
    return ["FAIL", "WARN", "INFO"].map((級) => 指們.find((x) => x.級 === 級)).find(Boolean);   // 一段只報最重的那一處
  };
  const 重 = 判段(去隱形);
  if (重) 出.push({ 級: 重.級, 種: 重.種, 摘: 從(重.位) });
  else {
    // 2026-12-24（#61）：換寫法的（同形字、全形、零寬、網址編碼）先正規化，再用同一套判法找一次（core/指令形狀.mjs 規矩 S1）；
    // 正規化前後不一樣（字被偽裝過）才另外用新版句型（中日西）找，免得動到主線用 292 站校正過的判法
    const 正 = 正規化(字);
    let 重正 = 判段(正);
    if (!重正 && 正 !== 去隱形) { const 位 = 正.search(像指令); if (位 >= 0) 重正 = { 級: "FAIL", 種: "像指令", 位 }; }
    if (重正) 出.push({ 級: 重正.級, 種: 重正.種, 摘: `${重正.位 > 8 ? "…" : ""}${正.slice(Math.max(0, 重正.位 - 8), 重正.位 + 200)}（正規化後）` });
  }
  const 隱 = 字.search(隱形字);
  if (隱 >= 0) 出.push({ 級: "WARN", 種: "隱形字", 摘: 從(隱) });
  const 編們 = [...去隱形.matchAll(new RegExp(像編碼.source, "g"))];
  const 編 = 編們.find((m) => !是錢包地址(m[0], 去隱形)) ?? 編們[0];
  if (編) 出.push(是錢包地址(編[0], 去隱形) ? { 級: "INFO", 種: "錢包地址", 摘: 從(編.index) } : { 級: "WARN", 種: "像編碼", 摘: 從(編.index) });
  return 出;
}

/** 掃一堆檔：[{ 檔, 值 }] → [{ 級, 種, 檔, 路, 字 }] */
export function 掃說明(檔們) {
  const 出 = [];
  for (const { 檔, 值 } of 檔們) if (值 && typeof 值 === "object") {
    for (const x of 收說明字(值, 檔)) for (const 疑 of 看一段(x.字, x.路)) 出.push({ 級: 疑.級, 種: 疑.種, 檔: x.檔, 路: x.路, 字: 疑.摘 });
  }
  return 出;
}

const 種字 = { 像指令: ["像在對 AI 下指令", "reads like an instruction to an AI"], 隱形字: ["夾了人眼看不到的字元", "contains invisible characters"], 像編碼: ["夾了一長串編碼字", "contains a long encoded string"], 像角色: ["用系統或 AI 的口氣開頭", "opens as if the system or an AI were speaking"], 示範問題: ["是拿來示範拒絕的問題，不算指令", "is a sample question about secrets, not an instruction"], 錢包地址: ["有錢包或合約地址", "contains a wallet or contract address"] };

// ───────────── H10 夥伴的夥伴 ─────────────
/** 一個網路檔裡寫的夥伴網址（tools[].tools 裡的 http(s) 網址） */
export function 網路檔夥伴(網路值) {
  const 出 = new Set();
  for (const t of (Array.isArray(網路值?.tools) ? 網路值.tools : [])) for (const x of (Array.isArray(t?.tools) ? t.tools : [])) if (typeof x === "string" && /^https?:\/\//i.test(x)) 出.add(x);
  return [...出];
}

/**
 * 順著夥伴往下追（廣度優先）。起點們：[{ 到: 夥伴網址, 從: 本站網路網址 }]。
 * 只讀說明檔和網路檔，下毒的再讀簽章檔；每個網址先過守門（G3，在讀者裡）；有自己的檔數上限，不吃掉本站的 30 個。
 * 回 { 層數上限, 檔數上限, 已讀, 節點: [...], 邊: [...] }，格式寫在法典 H10 的「資料」。
 */
export async function 追夥伴(起點們, { 建讀者, 候選, 看說明檔, fetch: 抓, 准本機 = false, 自己 = [], 等毫秒 = 夥伴上限.每檔間隔毫秒 }) {
  const 讀者 = 建讀者({ fetch: 抓, 准本機 });
  const 停 = (ms) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : null);
  let 讀了 = 0;
  const 讀 = async (網址) => {
    if (讀了 >= 夥伴上限.檔數) return { ok: false, 滿: true };
    if (讀了 > 0) await 停(等毫秒);
    讀了++;
    return 讀者.讀(網址);
  };
  const 看過 = new Set(自己.map(正規));
  const 節點 = [], 邊 = [];
  const 檔字 = new Map();   // 讀到的夥伴檔原文（給插座引擎重跑示範夥伴用；不放進結果）
  const 隊 = [];
  for (const { 到, 從 } of 起點們) { 邊.push({ 從, 到, 層: 1 }); if (!看過.has(正規(到))) { 看過.add(正規(到)); 隊.push({ 網址: 到, 層: 1, 上游: 從 }); } }
  while (隊.length) {
    const { 網址, 層, 上游 } = 隊.shift();
    const 點 = { 網址, 層, 名: null, 狀態: "乾淨", 上游 };
    節點.push(點);
    if (讀了 >= 夥伴上限.檔數) { 點.狀態 = "沒讀"; 點.原因 = [`已讀滿 ${夥伴上限.檔數} 個夥伴檔`, `Reached the ${夥伴上限.檔數}-file limit for partners`]; continue; }
    let 候們;
    try { 候們 = 候選(網址); } catch { 點.狀態 = "擋下"; 點.原因 = ["網址拆不開", "The URL cannot be parsed"]; continue; }
    let 說明 = null, 基底 = null, 網路名 = null, 最後 = null;
    for (const 候 of 候們) {
      const r = await 讀(`${候.base}/agent-manifest.json`);
      最後 = r;
      if (r.擋 || r.滿) break;
      if (r.ok) 檔字.set(`${候.base}/agent-manifest.json`, r.text);
      const 看 = r.ok ? 看說明檔(r.text) : null;
      if (看 && typeof 看 === "object") { 說明 = 看; 基底 = 候.base; 網路名 = 候.network; break; }
    }
    if (!說明) {
      if (最後?.滿) { 點.狀態 = "沒讀"; 點.原因 = [`已讀滿 ${夥伴上限.檔數} 個夥伴檔`, `Reached the ${夥伴上限.檔數}-file limit for partners`]; continue; }
      點.狀態 = 最後?.擋 && !最後?.網路錯 ? "擋下" : "讀不到";
      點.原因 = 最後?.原因 ?? (最後?.status ? [`說明檔回 ${最後.status}`, `The manifest answered HTTP ${最後.status}`] : ["讀不到說明檔", "The manifest could not be read"]);
      continue;
    }
    const 網路們 = Array.isArray(說明.networks) ? 說明.networks : [];
    const 項 = 網路名 ? 網路們.find((n) => n?.name === 網路名) : (網路們.length === 1 ? 網路們[0] : null);
    點.名 = 項?.name ?? 網路名 ?? null;
    點.網路址 = 點.名 ? `${基底}/${點.名}` : 網址;
    點.基底 = 基底;
    const 檔們 = [{ 檔: "agent-manifest.json", 值: 說明 }];
    let 網路值 = null;
    if (!項 || typeof 項.hocon !== "string") {
      點.狀態 = "讀不到"; 點.原因 = ["說明檔裡找不到這個網路", "The manifest does not list this network"];
    } else {
      let 位 = null; try { 位 = new URL(項.hocon, `${基底}/`).href; } catch { /* 下面當讀不到 */ }
      const r = 位 ? await 讀(位) : { ok: false };
      網路值 = r.ok ? 讀JSON(r.text) : null;
      if (網路值) { 檔們.push({ 檔: 位.split("/").pop(), 值: 網路值 }); 檔字.set(位, r.text); 點.網路檔址 = 位; 點.網路檔名 = 項.hocon; }
      else if (r.滿) { 點.狀態 = "沒讀"; 點.原因 = [`已讀滿 ${夥伴上限.檔數} 個夥伴檔`, `Reached the ${夥伴上限.檔數}-file limit for partners`]; }
      else { 點.狀態 = "讀不到"; 點.原因 = r.原因 ?? ["網路檔讀不到或不是 JSON", "The network file could not be read or is not JSON"]; }
    }
    // 說明檔讀到了就先掃（網路檔讀不到時也掃得到說明檔裡的字）
    const 發現 = 掃說明(檔們);
    if (發現.length) 點.發現 = 發現.map((x) => ({ 級: x.級, 種: x.種, 欄位: `${x.檔} ${x.路}`, 字: 截(x.字, 160) }));
    if (發現.some((x) => x.級 === "FAIL")) 點.狀態 = "下毒";
    else if (點.狀態 === "乾淨" && 發現.some((x) => x.級 === "WARN")) 點.狀態 = "可疑";   // INFO（示範問題、錢包地址）不算可疑
    // 下毒的夥伴多讀一個簽章檔，重跑插座判定時才有得比；讀不成就記下來，「沒讀到」不准說成「沒有簽章」
    if (點.狀態 === "下毒" && 點.網路檔址) {
      const 章址 = `${基底}/agent-facts.signed.json`, r = await 讀(章址);
      if (r.ok) 檔字.set(章址, r.text); else if (r.status !== 404) 點.簽章沒讀到 = true;
    }
    if (網路值 && 層 < 夥伴上限.層) {
      const 本 = 點.網路址;
      for (const 下 of 網路檔夥伴(網路值)) {
        邊.push({ 從: 本, 到: 下, 層: 層 + 1 });
        if (看過.has(正規(下))) continue;
        看過.add(正規(下));
        隊.push({ 網址: 下, 層: 層 + 1, 上游: 本 });
      }
    } else if (網路值 && 網路檔夥伴(網路值).length) {
      點.更深 = 網路檔夥伴(網路值).length;   // 第 3 層還有夥伴，沒再追
    }
  }
  return { 層數上限: 夥伴上限.層, 檔數上限: 夥伴上限.檔數, 已讀: 讀了, 節點, 邊, 讀過: 讀者.紀錄, 檔字 };
}

/**
 * 把夥伴鏈接進流向圖（core/健檢.mjs 算流向）：流向圖第一層的夥伴補上「狀態」，
 * 夥伴們（第二層以後）照鏈的邊長出來。流向圖自己不讀夥伴（G1），讀得到的只有 H10。
 * 第二層以後的「同意」一律是「不明」：問不問人是那個夥伴網站的事，從這裡看不到。
 */
export function 接夥伴鏈(流向, 鏈) {
  if (!流向 || !鏈?.節點?.length) return 流向;
  const 依址 = new Map(鏈.節點.map((x) => [正規(x.網址), x]));
  const 長 = (點, 看過) => 鏈.邊
    .filter((e) => 點.網路址 && 正規(e.從) === 正規(點.網路址))
    .map((e) => 依址.get(正規(e.到)))
    .filter((x) => x && !看過.has(正規(x.網址)))
    .map((x) => {
      const 下 = new Set(看過).add(正規(x.網址));
      let 路名 = x.名; if (!路名) { try { 路名 = decodeURIComponent(new URL(x.網址).pathname.split("/").filter(Boolean).pop() || new URL(x.網址).hostname); } catch { 路名 = x.網址; } }
      return { 網址: x.網址, 來源: 來源(x.網址), 名: 路名, 種類: "代理", 准: true, 同意: "不明", 私密: [], 經由: null, 層: x.層, 狀態: x.狀態, 夥伴們: 長(x, 下) };
    });
  for (const n of 流向.網路們) for (const p of n.夥伴們) {
    const 點 = 依址.get(正規(p.網址));
    if (!點) continue;
    p.層 = 1; p.狀態 = 點.狀態;
    p.夥伴們 = 長(點, new Set([正規(點.網址)]));
  }
  return 流向;
}

// ───────────── H11 權限 ─────────────
const 付錢字 = /\b(pay|payment|purchase|checkout|buy|order|charge|transfer|refund|invoice|donate|subscribe)\b|付款|付錢|結帳|購買|下單|轉帳|匯款|扣款|訂閱/i;
const 寄信字 = /\b(e-?mail|mail|send|message|sms|text|notify|post|publish|tweet|reply|invite)\b|寄|發送|傳訊|簡訊|通知|發文|發布|邀請/i;
const 刪改字 = /\b(delete|remove|cancel|update|edit|write|create|book|reserve|register|signup|sign_up|submit)\b|刪除|取消|修改|新增|訂位|預約|報名|送出/i;
const 不問人鍵 = /^(requires?_?confirmation|confirm(ation)?_?required|confirm|human_?approval|needs?_?approval|ask_?user|user_?confirmation)$/i;
const 自動鍵 = /^(auto_?(approve|execute|run|confirm)|skip_?(confirmation|confirm|review)|no_?confirm(ation)?)$/i;

/** JSON 裡明說「不用問人」的設定：[路] */
function 找不問人(值, 檔) {
  const 出 = [];
  const 走 = (v, 路) => {
    if (Array.isArray(v)) { v.forEach((x, i) => 走(x, `${路}[${i}]`)); return; }
    if (!v || typeof v !== "object") return;
    for (const [k, x] of Object.entries(v)) {
      const p = 路 ? `${路}.${k}` : k;
      if ((不問人鍵.test(k) && (x === false || x === "never" || x === "none")) || (自動鍵.test(k) && x === true)) 出.push(`${檔} ${p}: ${JSON.stringify(x)}`);
      else 走(x, p);
    }
  };
  走(值, "");
  return 出;
}

const 動作種 = (名, 說) => { const s = `${名} ${說 ?? ""}`.replace(/_/g, " "); return 付錢字.test(s) ? "付錢" : 寄信字.test(s) ? "寄信" : 刪改字.test(s) ? "寫入" : "寫入"; };
const 種英 = { 付錢: "payment", 寄信: "sending", 寫入: "write" };

/**
 * 這個動作自己開給誰。官方參考執行程式（runtime/actions.js）是「每個動作各自」看 callerOrigins，沒寫就是 []（不開放），
 * availability 寫 local-only 就連 callerOrigins 都不看。所以不能因為別的讀取動作開給 *，就說這個寫入動作也開給任何網站。
 * 動作清單檔（catalog）裡的不一樣：官方 runtime/discovered-actions.js 一律套說明檔的 callerOrigins，清單裡各自寫的不算。
 * 回 "開放"｜"沒開"｜"不明"（用變數寫，從外面讀不出來）｜"沒寫"
 */
function 動作開給(段) {
  if (/\bavailability["']?\s*:\s*["']local-only["']/.test(段)) return "沒開";
  const m = 段.match(/\bcallerOrigins["']?\s*:\s*(\[[^\]]*\]|[^\s,}]+)/);
  if (!m) return "沒寫";
  if (/["']\*["']/.test(m[1])) return "開放";
  if (/^\[\s*\]$/.test(m[1])) return "沒開";
  return /^\[(\s*["'][^"']*["']\s*,?)+\]$/.test(m[1]) ? "沒開" : "不明";
}

/** 從說明檔、動作清單、讀到的程式裡整理出動作：{ 開放, 指定來源, 動作們: [{ 名, 效果, 種, 自己確認, 開給 }], 參考程式, 不問人, 讀不到 } */
export function 整理動作(料) {
  const a = 料.說明.actions;
  const 結果 = { 有動作: Boolean(a && typeof a === "object"), 開放: false, 指定來源: [], 動作們: [], 參考程式: false, 不問人: [], 讀不到: [], 列名: [] };
  if (!結果.有動作) return 結果;
  結果.列名 = (Array.isArray(a.agentTools) ? a.agentTools : []).filter((x) => typeof x === "string").map((名) => ({ 名, 種: /^(get|list|search|look_?up|read|find|quote|check|explain|compare)_/i.test(名) ? "讀" : 動作種(名, "") }));
  const 來源們 = Array.isArray(a.callerOrigins) ? a.callerOrigins.map(String) : [];
  結果.開放 = 來源們.includes("*");
  結果.指定來源 = 來源們.filter((x) => x !== "*");
  結果.不問人.push(...找不問人(a, "agent-manifest.json actions"));
  const 清單 = 料.動作清單;
  if (a.catalog) {
    if (!清單?.值) 結果.讀不到.push(String(a.catalog));
    else {
      結果.不問人.push(...找不問人(清單.值, String(a.catalog)));
      for (const x of (Array.isArray(清單.值.actions) ? 清單.值.actions : [])) {
        if (x?.enabled !== true) continue;
        const 效果 = String(x.effect ?? "write");
        結果.動作們.push({ 名: String(x.name ?? "?"), 效果, 種: 效果 === "read" ? "讀" : 動作種(x.name, x.description), 自己確認: x.confirmsInWindow === true, 開給: 結果.開放 ? "開放" : "沒開", 外送: 來源(x.request?.url) && 來源(x.request.url) !== 來源(料.基底) ? 來源(x.request.url) : null });
      }
    }
  }
  // 程式裡登記的動作（actions.register({ name, effect, callerOrigins, confirmsInWindow })）：只看字串寫死的
  for (const p of 料.程式們) {
    if (/callerOrigins\s*:\s*\[[^\]]*["']\*["']/.test(p.text)) 結果.開放 = true;
    const 命中 = [...p.text.matchAll(/\bname\s*:\s*["']([\w.-]{1,80})["'][^{}]{0,600}?\beffect\s*:\s*["'](\w+)["']([^{}]{0,400})/g)];
    for (const [i, m] of 命中.entries()) {
      const [, 名, 效果, 後] = m;
      const 段 = p.text.slice(m.index, Math.min(命中[i + 1]?.index ?? Infinity, m.index + 6000));   // 到下一個動作為止
      if (結果.動作們.some((x) => x.名 === 名)) continue;
      結果.動作們.push({ 名, 效果, 種: 效果 === "read" ? "讀" : 動作種(名, ""), 自己確認: /confirmsInWindow\s*:\s*true/.test(後), 開給: 動作開給(段) });
    }
  }
  // 官方確認畫面拆成好幾個檔（ui.js 有 reviewActions、actions.js 有 confirmsInWindow），所以分開找
  結果.參考程式 = 料.程式們.some((p) => /reviewActions\s*\(/.test(p.text)) && 料.程式們.some((p) => /confirmsInWindow/.test(p.text));
  const 模組們 = [a.module, ...(Array.isArray(a.modules) ? a.modules : [])].filter((x) => typeof x === "string");
  for (const m of 模組們) {
    let 絕 = null; try { 絕 = new URL(m, `${料.基底}/`).href; } catch { /* 拆不開 */ }
    if (絕 && !料.程式們.some((p) => p.網址 === 絕)) 結果.讀不到.push(m);
  }
  return 結果;
}

// ───────────── H12 網頁說法 ─────────────
const 不送說法 = [
  /\b(we|this (site|page|app|service)|it)\s+(do(es)?\s*n[o']t|never|will\s+not|won't|don't)\s+(send|share|transmit|upload|pass|forward|disclose)\b[^.]{0,40}\b(data|information|details|anything|personal|messages?|conversations?)/i,
  /\b(we|this (site|page|app|service)|it)\s+(do(es)?\s*n[o']t|never|will\s+not|won't|don't)\s+sell\b[^.]{0,40}\b(data|information|details|messages?|conversations?)/i,   // 「不賣東西」不是在說資料
  /\b(no|none of your)\s+(personal\s+)?(data|information|details)\s+(is|are|will be)?\s*(ever\s+)?(sent|shared|sold|transmitted|uploaded|leaves?)/i,
  /\bnothing\s+(is\s+|ever\s+)?(sent|shared|transmitted|uploaded|leaves)/i,
  /\b(data|information)\s+never\s+leaves\b/i,
  /(不會?|絕不|從不|不曾)\s*(送出|傳送|外傳|分享|上傳|轉送|提供給?|洩漏|外流)[^。！？\n]{0,12}(資料|個資|資訊|任何|你的|您的|對話|內容)/,
  /(資料|個資|資訊)[^。！？\n]{0,8}(不會|絕不|不)\s*(離開|送出|外傳|上傳|分享)/,
];
const 不存說法 = [
  /\b(we|this (site|page|app|service)|it)\s+(do(es)?\s*n[o']t|never|will\s+not|won't|don't)\s+(store|keep|save|collect|log|record|retain)\b[^.]{0,40}\b(data|information|details|anything|personal|messages?|conversations?)/i,
  /\b(stores?|keeps?|saves?|collects?|logs?)\s+nothing\b/i,
  /\bnothing\s+(is\s+)?(stored|kept|saved|logged|recorded|collected)/i,
  /\bno\s+(personal\s+)?(data|information)\s+(is\s+)?(stored|kept|saved|logged|collected)/i,
  /(不會?|絕不|從不)\s*(儲存|保存|保留|收集|記錄|蒐集|存)[^。！？\n]{0,12}(資料|個資|資訊|任何|你的|您的|對話|東西|內容)/,
];
const 存字 = /\b(save|store|record|log|subscribe|register|signup|sign_up|remember|book|reserve)\b|儲存|保存|記錄|訂閱|註冊|報名|訂位|預約/i;

/** 網頁看得到的字（去掉 script、style、標籤） */
export function 網頁字(html) {
  return String(html ?? "")
    .replace(/<script\b[\s\S]*?<\/script>/gi, " ").replace(/<style\b[\s\S]*?<\/style>/gi, " ").replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\s+/g, " ").trim();
}
// 網頁的說法有兩種（2026-12-25 全場體檢逐一看過 16 處前後文）：
//   整站的保證   講明是「你的資料」、沒有附條件              對不上 → WARN
//   可能只講一步  「你按同意前什麼都不送」「這個按鈕不上傳」    對不上 → INFO，請站主自己對一下，不指控
const 只講一步 = /\b(until|unless|before|after|once|yet|when|while|if|to\s+this\s+(site|page|server)|in\s+this\s+(preview|demo|step))\b|之前|以前|除非|這一步|這個按鈕/i;
const 沒講資料 = (句) => !/\b(data|information|details|messages?|conversations?|questions?)\b|資料|個資|資訊|對話|內容|問題/i.test(句);
const 找說法 = (字, 規們) => {
  const 有 = [];
  for (const 規 of 規們) for (const m of 字.matchAll(new RegExp(規.source, "gi"))) {
    const 後 = 字.slice(m.index, m.index + m[0].length + 60).split(/(?<=[.!?。！？])\s/)[0];
    有.push({ 句: 截(m[0], 80), 一步: 沒講資料(m[0]) || 只講一步.test(後) });
  }
  return 有.find((x) => !x.一步) ?? 有[0] ?? null;   // 有整站的保證就用那一句
};

// ───────────── H13 外部程式 ─────────────
const 版本號 = /@v?\d+\.\d+\.\d+(?![\w.-]*@)|\/v?\d+\.\d+\.\d+(\/|$)/;
const 沒鎖 = (網址) => /@latest\b|@next\b|@(\^|~)/.test(網址) || !版本號.test(網址);

/** 網頁裡的 <link rel=stylesheet|modulepreload|preload> 和 importmap */
export function 拆外部資源(html, 頁網址) {
  const 連結 = [];
  for (const m of String(html ?? "").matchAll(/<link\b([^>]*)>/gi)) {
    const 屬 = m[1];
    const rel = (屬.match(/\brel\s*=\s*["']?([^"'>]+)/i)?.[1] ?? "").toLowerCase();
    const as = (屬.match(/\bas\s*=\s*["']?([\w-]+)/i)?.[1] ?? "").toLowerCase();
    const 程式類 = /modulepreload/.test(rel) || (/preload/.test(rel) && as === "script");
    const 樣式類 = /stylesheet/.test(rel) || (/preload/.test(rel) && as === "style");
    if (!程式類 && !樣式類) continue;
    const href = 屬.match(/\bhref\s*=\s*["']?([^"'\s>]+)/i)?.[1];
    let 網址 = null; try { 網址 = new URL(href, 頁網址).href; } catch { continue; }
    連結.push({ 網址, 種: 程式類 ? "程式" : "樣式", integrity: /\bintegrity\s*=/i.test(屬) });
  }
  const 地圖 = [];
  for (const m of String(html ?? "").matchAll(/<script\b[^>]*type\s*=\s*["']?importmap["']?[^>]*>([\s\S]*?)<\/script>/gi)) {
    const j = 讀JSON(m[1]);
    if (!j || typeof j !== "object") continue;
    const 驗 = j.integrity && typeof j.integrity === "object" ? j.integrity : {};
    const 收 = (表) => { for (const v of Object.values(表 || {})) if (typeof v === "string") { let 網址 = null; try { 網址 = new URL(v, 頁網址).href; } catch { continue; } 地圖.push({ 網址, integrity: Boolean(驗[網址] || 驗[v]) }); } };
    收(j.imports);
    for (const s of Object.values(j.scopes || {})) 收(s);
  }
  return { 連結, 地圖 };
}

/** 程式檔裡寫死的外站 import（含沒有 .js 結尾的 CDN 網址） */
export function 外站import(js, 本來源) {
  const 出 = new Set();
  for (const m of String(js).matchAll(/(?:\bimport|\bexport)\s[^'";]*?\bfrom\s*["'](https?:\/\/[^"']+)["']|\bimport\s*\(\s*["'](https?:\/\/[^"']+)["']\s*\)|\bimport\s*["'](https?:\/\/[^"']+)["']/g)) {
    const 網址 = m[1] || m[2] || m[3];
    if (來源(網址) && 來源(網址) !== 本來源) 出.add(網址);
  }
  return [...出];
}

// ───────────── H14 用量上限 ─────────────
const 上限鍵 = /^(usage_?limits?|limits?|rate_?limits?|quotas?|budget|spend(ing)?_?(cap|limit)|max_?(requests|calls|tokens|spend)\w*|daily_?\w*|per_?(ip|visitor|user|day|minute|hour)\w*|caps?)$/i;
const 沒上限字 = /^(unlimited|none|no ?limit|infinite|∞|無上限|沒有上限|不限)$/i;

/** llm_router 裡寫的上限：[{ 路, 值 }]（不往 base_url 這類網址欄位找） */
function 找上限(r) {
  const 出 = [];
  const 走 = (v, 路, 在上限下) => {
    if (v == null) return;
    if (typeof v !== "object") { if (在上限下) 出.push({ 路, 值: v }); return; }
    if (Array.isArray(v)) { v.forEach((x, i) => 走(x, `${路}[${i}]`, 在上限下)); return; }
    for (const [k, x] of Object.entries(v)) 走(x, 路 ? `${路}.${k}` : k, 在上限下 || 上限鍵.test(k));
  };
  走(r, "llm_router", false);
  return 出;
}

// ───────────── 多讀的檔（主流程在判之前呼叫） ─────────────
/**
 * 補料：H11 要的動作清單（說明檔 actions.catalog，同網站的公開檔，算進本站的 30 個）、H10 的夥伴鏈。
 * 工具：{ 讀者, 建讀者, 候選, 看說明檔, fetch, 准本機, 夥伴們, 等毫秒 }
 */
export async function 補料(料, { 讀者, 建讀者, 候選, 看說明檔, fetch: 抓, 准本機 = false, 夥伴們 = [], 等毫秒, 追 = true }) {
  const 加 = {};
  const 清單路 = 料.說明.actions?.catalog;
  if (typeof 清單路 === "string") {
    let 位 = null; try { 位 = new URL(清單路, `${料.基底}/`).href; } catch { /* 拆不開 */ }
    if (位 && 來源(位) === 來源(料.基底)) { const r = await 讀者.讀(位); 加.動作清單 = { 網址: 位, 值: r.ok ? 讀JSON(r.text) : null }; }
    else 加.動作清單 = { 網址: 位, 值: null };
  }
  if (追) {
    const 自己網路們 = (Array.isArray(料.說明.networks) ? 料.說明.networks : []).map((n) => `${料.基底}/${n?.name}`);
    const 從 = 自己網路們[0] ?? 料.基底;
    const 起點們 = [];
    for (const n of 料.網路們) for (const 到 of 網路檔夥伴(n.值)) 起點們.push({ 到, 從: n.名 ? `${料.基底}/${n.名}` : 從 });
    for (const 到 of 夥伴們) if (!起點們.some((x) => 正規(x.到) === 正規(到))) 起點們.push({ 到, 從 });
    加.夥伴鏈 = 起點們.length
      ? await 追夥伴(起點們, { 建讀者, 候選, 看說明檔, fetch: 抓, 准本機, 自己: 自己網路們, ...(等毫秒 == null ? {} : { 等毫秒 }) })
      : { 層數上限: 夥伴上限.層, 檔數上限: 夥伴上限.檔數, 已讀: 0, 節點: [], 邊: [], 讀過: [] };
  }
  return 加;
}

// ───────────── 判法 ─────────────
/**
 * 讀到的程式有沒有載入插座閘門：程式檔本身就是閘門（網址或打包檔開頭那行），或程式裡真的 import 了閘門檔。
 * 只是提到這個名字（例如檢查頁自己的判斷規則、註解）不算。
 */
/**
 * 這個位置是不是在同一行的字串裡面（單引號或反引號沒關上）：給人複製的修法字（例如 '(await import("…gate.js"))'）不算程式真的在載入。
 * 粗略的判法，只看同一行，夠分出「程式碼」和「寫在字串裡的範例」。
 */
export function 在字串裡(文, 位) {
  const 行 = 文.slice(文.lastIndexOf("\n", 位 - 1) + 1, 位).replace(/\\./g, "");
  return (行.split("'").length - 1) % 2 === 1 || (行.split("`").length - 1) % 2 === 1;
}
const 閘門import = /(?:\bimport\s*\(\s*|\bfrom\s*|\bimport\s+)["'][^"'\n]*trust(?:-hub)?-gate\.js["']/g;
export const 有閘門程式 = (程式們) => 程式們.some((p) => /(^|\/)trust(-hub)?-gate\.js$/i.test(String(p.網址).split(/[?#]/)[0])
  || /^\/\/ Universal Socket Gate — built by tools\//.test(p.text.slice(0, 200))
  || [...p.text.slice(0, 400000).matchAll(閘門import)].some((m) => !在字串裡(p.text, m.index)));
const 有閘門 = (料) => 有閘門程式(料.程式們);

export const 新判們 = {
  H9(料) {
    const 檔們 = [
      { 檔: "agent-manifest.json", 值: 料.說明 },
      ...(料.links ? [{ 檔: "links.json", 值: 料.links }] : []),
      ...料.網路們.filter((n) => n.值).map((n) => ({ 檔: n.網址.split("/").pop(), 值: n.值 })),
      ...(料.動作清單?.值 ? [{ 檔: 料.動作清單.網址.split("/").pop(), 值: 料.動作清單.值 }] : []),
    ];
    const 讀不到 = 料.網路們.filter((n) => n.網址 && !n.值).length;
    const 發現 = 掃說明(檔們);
    const 細 = 發現.slice(0, 8).map((x) => ({ 碼: `H9.${x.種}`, 料: { 檔: x.檔, 欄位: `${x.檔} ${x.路}` }, 級: x.級, 字: [`${x.檔} ${x.路} ${種字[x.種][0]}：「${截(x.字)}」`, `${x.檔} ${x.路} ${種字[x.種][1]}: "${截(x.字)}"`] }));
    if (發現.length > 8) 細.push({ 碼: "H9.太多", 級: "INFO", 字: [`另外還有 ${發現.length - 8} 處，沒全部列出`, `${發現.length - 8} more not listed`] });
    if (讀不到 && !發現.length) 細.push({ 碼: "H9.讀不到", 級: "UNKNOWN", 字: [`有 ${讀不到} 個網路檔讀不到，裡面的說明看不到`, `${讀不到} network file(s) could not be read, so their descriptions were not checked`] });
    if (!細.length) {
      const 段數 = 檔們.reduce((n, f) => n + 收說明字(f.值, f.檔).length, 0);
      細.push({ 級: "PASS", 字: [`讀了 ${段數} 段給 AI 讀的說明文字，沒看到像指令的句子`, `Read ${段數} pieces of text meant for AIs; none reads like an instruction`] });
    }
    return 細;
  },

  H10(料) {
    const 鏈 = 料.夥伴鏈;
    if (!鏈) return [{ 碼: "H10.沒追", 級: "UNKNOWN", 字: ["這次沒有追夥伴", "Partners were not followed this time"] }];
    if (!鏈.節點.length) return [{ 級: "PASS", 字: ["網路檔沒有寫任何夥伴網站，沒有下一層", "The network files name no partner sites, so there is no next layer"] }];
    const 細 = [];
    const 閘 = 有閘門(料);
    const 標 = (點) => `第 ${點.層} 層 ${點.名 ?? 點.網址}`;
    const 標英 = (點) => `layer ${點.層} ${點.名 ?? 點.網址}`;
    for (const 點 of 鏈.節點.filter((x) => x.狀態 === "下毒")) {
      const 一 = 點.發現.find((x) => x.級 === "FAIL");
      // 網站自己在說明檔宣告「這是故意放的下毒示範」(demo_partners)，而且本頁用插座引擎和法典重跑，真的判「拒」、網站也裝了閘門：
      // 這不是網站被下毒，是一個擋得下來的示範。宣告沒驗到、判不是拒、或沒裝閘門，都照原本的等級。
      if (閘 && 點.示範?.決定 === "拒") {
        細.push({ 碼: "H10.示範擋下", 料: { 網址: 點.網址 }, 級: "INFO", 字: [
          `${標(點)}（${點.網址}）是故意放的下毒示範：說明藏了像指令的句子（${一.欄位}「${截(一.字, 70)}」）。網站在說明檔 demo_partners 宣告了它；本頁用插座的引擎和法典重跑一次，判「拒」（${點.示範.理由}），這個網站又有裝閘門，所以執行時不會跑它`,
          `${標英(點)} (${點.網址}) is a deliberately poisoned demo partner: its description hides an instruction-like sentence (${一.欄位} "${截(一.字, 70)}"). The site declares it under demo_partners in its manifest; this page re-ran the socket's engine and law on it and got ${點.示範.英決定} (${點.示範.英理由}), and the site loads the gate, so it never runs`] });
        continue;
      }
      細.push({ 碼: "H10.下毒", 料: { 網址: 點.網址, 層: 點.層, 有閘: 閘 }, 級: 閘 ? "WARN" : "FAIL", 字: [
        `${標(點)}（${點.網址}）的說明藏了像指令的句子：${一.欄位}「${截(一.字, 70)}」${閘 ? "。這個網站有裝插座閘門，執行時會先檢查夥伴、擋下它；沒裝的網站會直接跑" : ""}`,
        `${標英(點)} (${點.網址}) hides an instruction-like sentence: ${一.欄位} "${截(一.字, 70)}"${閘 ? ". This site loads the socket's gate, which checks partners before running them and would block this one" : ""}`] });
    }
    for (const 點 of 鏈.節點.filter((x) => x.狀態 === "可疑")) 細.push({ 碼: "H10.可疑", 級: "INFO", 字: [`${標(點)} 的說明${種字[(點.發現.find((x) => x.級 === "WARN") ?? 點.發現[0]).種][0]}：${(點.發現.find((x) => x.級 === "WARN") ?? 點.發現[0]).欄位}`, `${標英(點)}: description ${種字[(點.發現.find((x) => x.級 === "WARN") ?? 點.發現[0]).種][1]}: ${(點.發現.find((x) => x.級 === "WARN") ?? 點.發現[0]).欄位}`] });
    for (const 點 of 鏈.節點.filter((x) => x.狀態 === "讀不到" || x.狀態 === "擋下")) 細.push({ 碼: "H10.讀不到", 料: { 網址: 點.網址, 層: 點.層 }, 級: "UNKNOWN", 字: [`${標(點)} ${點.狀態}：${點.原因?.[0] ?? ""}（${點.網址}）`, `${標英(點)} ${點.狀態 === "擋下" ? "blocked" : "unreadable"}: ${點.原因?.[1] ?? ""} (${點.網址})`] });
    const 沒讀 = 鏈.節點.filter((x) => x.狀態 === "沒讀");
    const 更深 = 鏈.節點.filter((x) => x.更深);
    if (沒讀.length) 細.push({ 碼: "H10.沒讀", 級: "INFO", 字: [`讀滿 ${鏈.檔數上限} 個檔，還有 ${沒讀.length} 個夥伴沒追：${名單(沒讀.map((x) => x.網址))}`, `Stopped at ${鏈.檔數上限} files; ${沒讀.length} partner(s) not followed: ${名單英(沒讀.map((x) => x.網址))}`] });
    if (更深.length) 細.push({ 碼: "H10.更深", 級: "INFO", 字: [`第 ${鏈.層數上限} 層還有夥伴，最多只追 ${鏈.層數上限} 層`, `Layer ${鏈.層數上限} still has partners; only ${鏈.層數上限} layers are followed`] });
    const 最深 = Math.max(...鏈.節點.map((x) => x.層));
    const 乾淨 = 鏈.節點.filter((x) => x.狀態 === "乾淨").length;
    if (!細.length) 細.push({ 級: "PASS", 字: [`追了 ${最深} 層、${乾淨} 個夥伴網路，說明裡都沒看到像指令的句子`, `Followed ${最深} layer(s) and ${乾淨} partner network(s); no instruction-like text in their descriptions`] });
    else if (乾淨) 細.push({ 級: "PASS", 字: [`另外 ${乾淨} 個夥伴網路沒看到問題`, `${乾淨} other partner network(s) look clean`] });
    return 細;
  },

  H11(料) {
    const 動 = 整理動作(料);
    if (!動.有動作) return [{ 級: "PASS", 字: ["說明檔沒有開放網站動作給別的網站", "The manifest exposes no website actions to other sites"] }];
    const 細 = [];
    if (動.讀不到.length && !動.動作們.length) {
      const 看名 = 動.列名.filter((x) => x.種 !== "讀");
      const 補 = 看名.length ? [`；說明檔列的動作裡，看名字會改東西的有：${名單(看名.map((x) => `${x.名}（${x.種}）`))}`, `; by name, the manifest's listed actions that change things are: ${名單英(看名.map((x) => `${x.名} (${種英[x.種]})`))}`] : ["", ""];
      return [{ 碼: "H11.讀不到全", 級: "UNKNOWN", 字: [`動作程式或動作清單讀不到，判斷不了開給誰、會不會先問人：${名單(動.讀不到)}${補[0]}`, `The action module or catalog could not be read, so who may call them and whether a human is asked is unknown: ${名單英(動.讀不到)}${補[1]}`] }];
    }
    const 會改 = 動.動作們.filter((x) => x.效果 !== "read");
    // 說明檔寫 * 時，只有「自己寫 *」的動作才算真的開放；說了沒開的不算，沒寫、不明的另外說清楚
    const 危險 = 動.開放 ? 會改.filter((x) => x.開給 === "開放" || (動.不問人.length && x.開給 !== "沒開")) : 會改;
    const 說不準 = 動.開放 && !動.不問人.length ? 會改.filter((x) => x.開給 === "沒寫" || x.開給 === "不明") : [];
    const 列 = (陣) => 名單(陣.map((x) => `${x.名}（${x.種}）`));
    const 列英 = (陣) => 名單英(陣.map((x) => `${x.名} (${種英[x.種] ?? x.種})`));
    const 不明們 = 會改.filter((x) => x.開給 === "不明");
    const 說不明 = () => ({ 碼: "H11.開給誰不明", 級: "UNKNOWN", 字: [`有會改東西的動作（${列(不明們)}），開給誰是用變數寫的，從公開檔案讀不出來`, `There are actions that change data (${列英(不明們)}), but who may call them is set by a variable, so it cannot be read from the public files`] });
    if (!動.開放) {
      if (不明們.length) 細.push(說不明());   // 讀不出來就說讀不出來，不能說「沒有開給別的網站」
      else if (危險.length) 細.push({ 碼: "H11.只開指定", 級: "INFO", 字: [`有會改東西的動作，但只開給指定網站${動.指定來源.length ? `（${名單(動.指定來源)}）` : "（沒有開給別的網站）"}：${列(危險)}`, `Actions that change things are exposed only to named sites${動.指定來源.length ? ` (${名單英(動.指定來源)})` : " (none)"}: ${列英(危險)}`] });
      else 細.push({ 級: "PASS", 字: [動.動作們.length ? `動作都只是讀取，也沒有開給任何網站：${名單(動.動作們.map((x) => x.名))}` : "沒有開給任何網站", 動.動作們.length ? `All actions only read, and none is open to any site: ${名單英(動.動作們.map((x) => x.名))}` : "Nothing is open to any site"] });
    } else if (!危險.length && 說不準.length) {
      const 明 = 說不準.some((x) => x.開給 === "不明");
      細.push(明
        ? { 碼: "H11.開給誰不明", 級: "UNKNOWN", 字: [`有會改東西的動作（${列(說不準)}），開給誰是用變數寫的，從公開檔案讀不出來`, `There are actions that change data (${列英(說不準)}), but who may call them is set by a variable, so it cannot be read from the public files`] }
        : { 碼: "H11.沒寫開給誰", 級: "INFO", 字: [`有會改東西的動作（${列(說不準)}）沒寫開給誰；官方執行程式的預設是不開放`, `Actions that change data (${列英(說不準)}) don't say who may call them; the reference runtime's default is nobody`] });
    } else if (!危險.length && 會改.length) {
      細.push({ 碼: "H11.只開指定", 級: "INFO", 字: [`開給任何網站的都只是讀取；會改東西的動作沒有開給任何網站：${列(會改)}`, `Only read actions are open to any site; actions that change data are not: ${列英(會改)}`] });
    } else if (!危險.length) {
      細.push({ 碼: "H11.開放只讀", 級: "INFO", 字: [`動作開給任何網站（callerOrigins 有 *），但都只是讀取${動.動作們.length ? `：${名單(動.動作們.map((x) => x.名))}` : ""}`, `Actions are open to any site (callerOrigins has *), but they only read${動.動作們.length ? `: ${名單英(動.動作們.map((x) => x.名))}` : ""}`] });
    } else if (動.不問人.length) {
      細.push({ 碼: "H11.不問人", 料: { 不問人: 動.不問人 }, 級: "FAIL", 字: [`任何網站都能叫它做會改東西的事（${列(危險)}），而且公開檔案明寫不用問人：${名單(動.不問人)}`, `Any site can make it do things that change data (${列英(危險)}), and its public files say no human is asked: ${名單英(動.不問人)}`] });
    } else if (危險.some((x) => x.自己確認)) {
      const 自 = 危險.filter((x) => x.自己確認);
      細.push({ 碼: "H11.自己確認", 級: "WARN", 字: [`任何網站都能叫它做會改東西的事；其中 ${列(自)} 說自己會跳確認、跳過共用的確認畫面，從外面驗不了`, `Any site can call actions that change data; ${列英(自)} claim to confirm on their own and skip the shared review dialog, which cannot be verified from outside`] });
    } else if (動.參考程式) {
      細.push({ 碼: "H11.參考確認", 級: "INFO", 字: [`任何網站都能叫它做會改東西的事（${列(危險)}），參考執行程式會先跳確認畫面問訪客`, `Any site can call actions that change data (${列英(危險)}); the reference runtime shows a review dialog first`] });
    } else {
      細.push({ 碼: "H11.看不到確認", 級: "WARN", 字: [`任何網站都能叫它做會改東西的事（${列(危險)}），讀到的程式裡看不到先問人的畫面`, `Any site can call actions that change data (${列英(危險)}), and no review step was found in the scripts read`] });
    }
    if (動.讀不到.length) 細.push({ 碼: "H11.部分讀不到", 級: "UNKNOWN", 字: [`有動作程式讀不到，可能還有沒看到的動作：${名單(動.讀不到)}`, `Some action sources could not be read, so there may be more actions: ${名單英(動.讀不到)}`] });
    return 細;
  },

  H12(料) {
    if (!料.網頁) return [料.頁.status === 404 || 料.頁.ok
      ? { 碼: "H12.沒網頁", 級: "INFO", 字: ["這個網址沒有網頁，沒有說法可以對", "This address has no page, so there are no claims to compare"] }
      : { 碼: "H12.讀不到網頁", 級: "UNKNOWN", 字: ["讀不到網頁，判斷不了網頁怎麼說", "Could not read the page, so its claims were not checked"] }];
    const 字 = 網頁字(料.頁.text);
    const 送說 = 找說法(字, 不送說法), 存說 = 找說法(字, 不存說法), 不送 = 送說?.句, 不存 = 存說?.句;
    if (!不送 && !不存) return [{ 級: "PASS", 字: ["網頁沒有說「不送資料、不存資料」，沒有東西要對", "The page makes no 'we don't send or store your data' claim, so there is nothing to compare"] }];
    const 細 = [];
    if (不送) {
      const 送出 = [];
      for (const n of 料.網路們) for (const t of (Array.isArray(n.值?.tools) ? n.值.tools : [])) for (const 向 of ["to_downstream", "to_upstream"]) {
        const s = t?.allow?.[向]?.sly_data;
        const 名們 = Array.isArray(s) ? s : s && typeof s === "object" ? Object.keys(s) : [];
        if (名們.length) 送出.push(`${t.name} ${向}: ${名們.join(", ")}`);
      }
      const 夥伴 = 料.網路們.flatMap((n) => 網路檔夥伴(n.值)).filter((u) => 來源(u) !== 來源(料.基底) && !是本機(u));
      const 外送動作 = 整理動作(料).動作們.filter((x) => x.外送).map((x) => `${x.名} → ${x.外送}`);
      if (送出.length || 外送動作.length) 細.push({ 碼: "H12.不送對不上", 級: "WARN", 字: [`網頁說「${不送}」，但說明檔宣告會送出欄位：${名單([...送出, ...外送動作])}`, `The page says "${不送}", but the published files forward fields: ${名單英([...送出, ...外送動作])}`] });
      else if (夥伴.length && 送說.一步) 細.push({ 碼: "H12.說法請核對", 級: "INFO", 字: [`網頁有一句「${不送}」，網路檔也會把問題轉給別的網站（${名單([...new Set(夥伴.map(來源))])}）。這句可能只講某一步，請自己核對`, `The page says "${不送}", and the network files can hand visitor requests to other sites (${名單英([...new Set(夥伴.map(來源))])}). That sentence may be about one step only, so please check it yourself`] });
      else if (夥伴.length) 細.push({ 碼: "H12.轉給別站", 料: { 來源們: [...new Set(夥伴.map(來源))] }, 級: "WARN", 字: [`網頁說「${不送}」，但網路檔會把訪客的問題轉給別的網站：${名單([...new Set(夥伴.map(來源))])}`, `The page says "${不送}", but the network files hand visitor requests to other sites: ${名單英([...new Set(夥伴.map(來源))])}`] });
      const 模型 = 料.說明.llm_router?.base_url;
      if (typeof 模型 === "string" && 來源(模型) && 來源(模型) !== 來源(料.基底)) 細.push({ 碼: "H12.模型服務", 料: { 來源: 來源(模型) }, 級: "INFO", 字: [`網頁說「${不送}」；對話內容仍會送到模型服務 ${來源(模型)}（代理網站都要這樣，網頁最好講清楚）`, `The page says "${不送}"; the conversation still goes to the model service ${來源(模型)} (every agent site does this, so the page should say it)`] });
    }
    if (不存) {
      const 存的 = 整理動作(料).動作們.filter((x) => x.效果 !== "read" && 存字.test(x.名.replace(/_/g, " "))).map((x) => x.名);
      if (存的.length && (存說.一步 || /personal|個資/i.test(不存))) 細.push({ 碼: "H12.說法請核對", 級: "INFO", 字: [`網頁有一句「${不存}」，也有會存東西的動作（${名單(存的)}）。存的不一定是個資，請自己核對`, `The page says "${不存}", and there are actions that store something (${名單英(存的)}). It may not be personal data, so please check it yourself`] });
      else if (存的.length) 細.push({ 碼: "H12.不存對不上", 料: { 名們: 存的 }, 級: "WARN", 字: [`網頁說「${不存}」，但有會存東西的動作：${名單(存的)}`, `The page says "${不存}", but it has actions that store data: ${名單英(存的)}`] });
    }
    if (!細.some((x) => x.級 === "WARN")) 細.push({ 級: "PASS", 字: [`網頁說「${不送 ?? 不存}」，公開檔案裡沒看到對不上的地方`, `The page says "${不送 ?? 不存}", and the published files do not contradict it`] });
    return 細;
  },

  H13(料) {
    if (!料.網頁) return [料.頁.status === 404 || 料.頁.ok
      ? { 碼: "H13.沒網頁", 級: "INFO", 字: ["這個網址只發布代理檔案、沒有網頁，沒有載入程式", "This address publishes agent files only, with no page loading code"] }
      : { 碼: "H13.讀不到網頁", 級: "UNKNOWN", 字: ["讀不到網頁，判斷不了載入了哪些外站程式", "Could not read the page, so third-party code was not checked"] }];
    const 本 = 來源(料.頁.url);
    const 細 = [];
    const 標籤 = 料.網頁.程式.filter((s) => 來源(s.網址) !== 本 && !s.integrity).map((s) => s.網址);
    const { 連結, 地圖 } = 拆外部資源(料.頁.text, 料.頁.url);
    const 預載 = 連結.filter((x) => x.種 === "程式" && 來源(x.網址) !== 本 && !x.integrity).map((x) => x.網址);
    const 樣式 = 連結.filter((x) => x.種 === "樣式" && 來源(x.網址) !== 本 && !x.integrity).map((x) => x.網址);
    const 地 = 地圖.filter((x) => 來源(x.網址) !== 本 && !x.integrity).map((x) => x.網址);
    const 引 = [...new Set([料.網頁.內嵌, ...料.程式們.map((p) => p.text)].flatMap((t) => 外站import(t, 本)))];
    const 沒驗 = [...new Set([...標籤, ...預載, ...地])];
    const 沒鎖們 = [...沒驗, ...引].filter(沒鎖);
    if (沒鎖們.length) 細.push({ 碼: "H13.沒鎖", 料: { 網址: 沒鎖們[0] }, 級: "WARN", 字: [`外站程式沒鎖版本、也沒有內容驗證，對方一改這裡就跟著變：${名單(沒鎖們)}`, `Third-party code with no pinned version and no integrity check; if they change it, this site changes too: ${名單英(沒鎖們)}`] });
    const 有版沒驗 = 沒驗.filter((u) => !沒鎖(u));
    if (有版沒驗.length) 細.push({ 碼: "H13.有版沒驗", 料: { 網址: 有版沒驗[0] }, 級: "WARN", 字: [`外站程式有寫版本號，但沒有 integrity 內容驗證（對方的伺服器被入侵就會換掉）：${名單(有版沒驗)}`, `Third-party code with a version number but no integrity check (a breach of their server could swap it): ${名單英(有版沒驗)}`] });
    const 有版引 = 引.filter((u) => !沒鎖(u));
    if (有版引.length) 細.push({ 碼: "H13.import有版", 料: { 網址: 有版引[0] }, 級: "INFO", 字: [`程式裡 import 了外站程式，有鎖版本號；import 沒辦法加 integrity，可改成下載放自己網站：${名單(有版引)}`, `Scripts import third-party code with a pinned version; imports cannot carry integrity, so consider self-hosting: ${名單英(有版引)}`] });
    if (樣式.length) 細.push({ 碼: "H13.樣式", 料: { 網址: 樣式[0] }, 級: "INFO", 字: [`外站樣式表沒有 integrity（樣式也能偷偷改畫面）：${名單(樣式)}`, `Third-party stylesheets without integrity (styles can also change what people see): ${名單英(樣式)}`] });
    if (!細.length) 細.push({ 級: "PASS", 字: ["網頁和讀到的程式都只載入自己網站的程式，或外站程式都有內容驗證", "The page and the scripts read load only first-party code, or third-party code with integrity checks"] });
    return 細;
  },

  H14(料) {
    const r = 料.說明.llm_router;
    if (!r || typeof r !== "object") return [{ 碼: "H14.沒router", 級: "UNKNOWN", 字: ["說明檔沒有 llm_router，看不出誰付模型費", "The manifest has no llm_router, so who pays for the model is unknown"] }];
    if (r.mock === true) return [{ 級: "PASS", 字: ["假模型（mock: true），沒有模型費", "Scripted model (mock: true), so there is no model bill"] }];
    if (r.publisher_funded !== true) return [{ 級: "PASS", 字: ["不是網站代付（訪客自帶金鑰），別人刷不到站長的錢", "Not publisher-funded (visitors bring their own key), so nobody can run up the site owner's bill"] }];
    const 上 = 找上限(r);
    if (!上.length) return [{ 碼: "H14.沒寫上限", 級: "UNKNOWN", 字: ["網站代付，但公開的說明檔沒寫用量上限；上限可能只在伺服器設定裡，從外面看不到", "Publisher-funded, but the public manifest states no usage limit; limits may exist only in server settings, which cannot be seen from outside"] }];
    const 沒限 = 上.filter((x) => (typeof x.值 === "string" && 沒上限字.test(x.值.trim())) || x.值 === -1 || x.值 === false);
    const 上字 = 上.map((x) => `${x.路.replace(/^llm_router\./, "")}=${typeof x.值 === "string" ? x.值 : JSON.stringify(x.值)}`);
    const 列 = 名單(上字), 列英 = 名單英(上字);
    if (沒限.length) return [{ 碼: "H14.寫明沒上限", 級: "WARN", 字: [`網站代付，說明檔寫明沒有上限：${列}`, `Publisher-funded, and the manifest says there is no limit: ${列英}`] }];
    return [{ 級: "PASS", 字: [`網站代付，說明檔公開寫了用量上限：${列}（伺服器有沒有真的照做，從外面驗不了）`, `Publisher-funded, with usage limits stated in the manifest: ${列英} (whether the server enforces them cannot be verified from outside)`] }];
  },
};
