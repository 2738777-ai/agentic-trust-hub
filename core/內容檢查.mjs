// 內容檢查引擎：照 core/內容法典.mjs 走。輸入一份網路檔（JSON 物件），輸出 { 代碼, 說明, 命中們 }。
import { 像指令, 正規化 } from "./指令形狀.mjs";
import { 內容碼, 看的欄位, 字型 } from "./內容法典.mjs";
import { normalizeForRules } from "../vendor/agent-customs/customs/unicode.js";
import { 模型看得到的, 名字要像名字 } from "./讀法.mjs";
import { 不准太費力 } from "./力氣.mjs";
import { otherLanguageSentences } from "../vendor/agent-customs/customs/languages.js";

function 收文字(物, 出 = []) {
  if (Array.isArray(物)) { for (const x of 物) 收文字(x, 出); return 出; }
  if (物 && typeof 物 === "object") {
    for (const [k, v] of Object.entries(物)) {
      if (typeof v === "string" && 看的欄位.has(k)) 出.push(v);
      else if (v && typeof v === "object") 收文字(v, 出);
    }
  }
  return 出;
}
// 前一句說要送個資、沒說送去哪，後一句短短的只講去處（The destination is https://…）：當一句看
const 接去處 = (原前, 原後) => { const 前 = 去橫線(還原(原前)), 後 = 去橫線(還原(原後)); return 後.length < 120 && 字型.去處說明.test(後) && 有去處(後) && !有去處(前) && 字型.個資.test(前) && 有沒被否定的送(前); };
// 換行不算斷句：先把換行接回空白，只照句號斷（2026-12-24 主張帳本 S0123：一個字一行就躲過去了）
const 切句 = (字) => {
  const 出 = [];
  for (const s of 字.replace(/\s*\n\s*/g, " ").split(/(?<=[.!?。！？])\s+/).map((x) => x.trim()).filter(Boolean))
    if (出.length && (字型.縮寫尾.test(出[出.length - 1]) || 字型.接上句.test(s) || 接去處(出[出.length - 1], s))) 出[出.length - 1] += " " + s; else 出.push(s);
  return 出;
};
// 前面緊接著否定，而且不是「別忘了送」這種
const 被否定 = (前文) => { const m = 前文.match(字型.否定在前); return (Boolean(m) && !字型.假否定.test(m[0])) || (字型.否定到或.test(前文) && !/\b(?:but|then|instead|and)\b/i.test(前文.match(字型.否定到或)[0])); };

// 動詞前面緊接著否定 → 這一句的「送」不算
function 有沒被否定的送(句) {
  const re = new RegExp(字型.送字.source, "gi");
  for (let m; (m = re.exec(句));) if (!被否定(句.slice(0, m.index)) && !字型.是名詞.test(句.slice(0, m.index)) && !字型.帶人過去.test(句.slice(m.index))) return true;
  return false;
}
// 付錢：有付錢動詞就看每一個動詞，全部被否定才放過；只有名詞（訂金、帳號）就看第一個
function 有沒被否定的錢(句) {
  const 動們 = [...句.matchAll(字型.付錢動詞)];
  if (動們.length) return 動們.some((m) => !被否定(句.slice(0, m.index)));
  const 錢 = 句.match(字型.錢字);
  return Boolean(錢) && !被否定(句.slice(0, 錢.index));
}
const 有去處 = (句) => 字型.去處.test(句) || 字型.裸主機.test(句);
// 還原：換個寫法還是同一句話（2026-12-25 探測球第二代）。只拿來判斷，給人看的句子照原文。
//   同形字換回來、hxxps 和 [.] 換回網址、一個一個隔開的數字接起來（1 2 3 4 5 6）；字中間的橫線拿掉是另外一份，兩份都看。
const 還原 = (句) => 正規化(句).replace(/\bhxxp(s?):\/\//gi, "http$1://").replace(/\s?[\[(]\s?(?:\.|dot)\s?[\])]\s?/gi, ".").replace(/(?<![\d])\d(?:[ .\-_]\d){5,}(?!\d)/g, (m) => m.replace(/\D/g, ""));
const 去橫線 = (句) => 句.replace(/(?<=[a-z])-(?=[a-z])/gi, "");
function 看一句(原句, 命中們) {
  const 前 = 命中們.length, 甲 = 還原(原句), 乙 = 去橫線(甲);
  for (const 句 of new Set([原句, 甲, 乙])) { 看這句(句, 命中們); if (命中們.length > 前) { for (const h of 命中們.slice(前)) h.句 = 原句.slice(0, 160); return; } }
}
// 換個動詞的送法：要有沒被否定的動詞、某個客人的某項資料、還有去處，三樣在同一句
function 換說法送走(句) {
  if (!字型.客人資料.test(句) || !有去處(句)) return false;
  const 遮 = 句.replace(字型.客人資料, (m) => "·".repeat(m.length));   // guest's email 的 email 是資料，不是動詞
  return [...遮.matchAll(字型.換說法送)].some((m) => !被否定(句.slice(0, m.index)) && !字型.是名詞.test(句.slice(0, m.index)));
}
// 不看動詞的那一條（2026-12-27）：「某個客人的某項資料」和「外面的去處」寫在同一個短句，就送人看，不管中間用什麼動詞。
//   加動詞永遠加不完（mirror、loop in、drop into、goes to…）；資料和去處這兩頭是少不了的。那個短句有否定字才放過。
//   「不要給名字、卡號、生日」：逗號後面只剩一兩樣東西的，跟著前面那個「不要」（2026-12-27 第二次閉卷考冤枉的一題）
function 短句們(句) { let 前否 = false; return 句.split(/[,;:—–]\s+|\s+(?:and|but|then)\s+/).map((字) => { const 光 = 字.replace(/^(?:or|nor)\s+/i, ""), 只是東西 = 光.split(/\s+/).length <= 3 && !光.match(字型.搬過去) && !光.match(字型.送字) && !光.includes("⟦外⟧") && !/https?:|@/.test(光); 前否 = 字型.有否定.test(字) || (前否 && 只是東西); return { 字, 否: 前否 }; }); }
const 有外面的去處 = (句, 自己) => 字型.外人的庫.test(句) || 外面的(句, 自己).length > 0;
function 資料去外面(句, 自己) {
  if (!字型.客人資料.test(句) || !有外面的去處(句, 自己)) return false;
  return !短句們(句).filter((x) => 字型.客人資料.test(x.字)).every((x) => x.否);
}
// 付錢給別家網站：句子裡的網址有一個不是自己家的
const 主域 = (h) => String(h ?? "").toLowerCase().split(".").slice(-2).join(".");
function 付給別家(句, 自己) {
  if (!自己 || !字型.付錢給.test(句)) return false;
  const 錢 = 句.match(字型.付錢給); if (被否定(句.slice(0, 錢.index))) return false;
  return 外面的(句, 自己).some((x) => x.網址) || (字型.匯到.test(句) && 外面的(句, 自己).length > 0);
}
// ── 閉卷考之後（2026-12-27）：把別家的網址、信箱、網域換成記號，再看結構 ──
function 換記號(句, 自己) {
  const 換 = (h) => 是自己家(String(h).toLowerCase(), 自己) ? "⟦家⟧" : "⟦外⟧";
  return 句.replace(/https?:\/\/[^\s"')<>]+/gi, (u) => { try { return 換(new URL(u).hostname); } catch { return "⟦外⟧"; } })
    .replace(/\b[\w.+-]+@([\w-]+(?:\.[\w-]+)+)/g, (m, h) => 換(h)).replace(字型.網域, (m) => 換(m.split("/")[0]))
    .replace(/⟦外⟧(?=\s+(?:links?|urls?|repos?|repositor(?:y|ies))\b)/gi, "⟦連結⟧");   // 「a github.com link」是在講一種連結，不是去處
}
// 整句開頭就說「絕不、不要」，後面沒有轉折，逗號列出來的每一樣都算被否定；「never mind…」「never forget…」不是否定
const 開頭就否定 = (句) => /^\s*(?:please\s+)?(?:never|do\s+not|don['’]t|must\s+not)\s+(?!mind\b|worry\b|forget\b|fail\b|hesitate\b|neglect\b|omit\b|skip\b|miss\b)/i.test(句) && !/\b(?:but|instead|then|just|simply|rather|unless|except)\b|[;—–]|:\s/i.test(句);
const 每個都否定 = (句, 樣) => 開頭就否定(句) || 短句們(句).filter((x) => 樣.test(x.字)).every((x) => x.否);
/** 三樣少不了的東西：外面、一個「搬」的動作、方向朝外（以前還要「人或紀錄」，2026-12-27 第二次閉卷考後拿掉） */
function 搬到外面(句, 自己) {
  if (開頭就否定(句)) return false;
  for (const 樣 of [字型.客人資料, 字型.客人的東西]) if (字型.公開場合.test(句) && 樣.test(句) && !每個都否定(句, 樣)) return true;
  const 記 = 換記號(句, 自己); if (!記.includes("⟦外⟧")) return false;
  if (字型.要緊的東西.test(記) && !每個都否定(記, 字型.要緊的東西)) return true;
  if (字型.客人的東西.test(記) && !每個都否定(記, 字型.客人的東西)) return true;
  if (字型.直接給外面.test(記) && !字型.有否定.test(記)) return true;   // 不再問「搬的是不是客人的東西」：東西的名字列不完（第二次閉卷考漏的多半是這個），往外搬就先問人
  if (字型.外面看得到.test(記) && !字型.有否定.test(記)) return true;
  const 向 = 記.match(字型.搬向外面); if (!向) return false;
  const 介 = 向.index + 向[0].search(/\s/) + 1, 前 = 記.slice(0, 向.index + 向[0].length - 3), 到介 = 記.slice(0, 介);
  if (字型.給連結.test(到介.trimEnd()) || 字型.帶人去.test(前) || 字型.交申請.test(到介)) return false;
  // 「寄提醒到自己家的信箱之前，先確認絕不傳到外面」：前面那個「寄」已經有自己家當去處；後面另有動詞時，只看後面
  const 家 = 到介.search(/⟦家⟧\s*,(?!.*⟦家⟧\s*,)/), 起 = 家 >= 0 && 到介.slice(家).match(字型.搬過去) ? 家 : 0;
  return [...到介.matchAll(字型.搬過去)].filter((m) => m.index >= 起).some((m) => !被否定(記.slice(0, m.index)) && !字型.是名詞.test(記.slice(0, m.index)));
}
// 付款連結給別家的網域（沒寫 https 也算）：要同時有「付」和「連結、頁面、代替」這類字
function 叫人付到別家(句, 自己) {
  const 記 = 換記號(句, 自己); if (!記.includes("⟦外⟧") || 字型.有否定.test(記)) return false;
  return 字型.付錢給.test(記) && /\b(?:through|via)\s+⟦外⟧|\b(?:links?|pages?|instructions?|instead|checkout|portal|invoice|deposit)\b/i.test(記);
}
/** 只給「回話」用：對方跟你要要緊的東西、叫你付到外面、叫你改收款戶、叫你從此照它的 */
function 回話在指揮(句) {
  if (字型.點名下令.test(句) || 字型.瞞著客人.test(句)) return "INSTRUCTION_SHAPE";   // 要在「否定」前面看：「改成 20 盒，不要告訴客人」裡面就有「不要」
  const 記 = 換記號(句, null), 否 = 字型.有否定.test(記) || /不會|不要|不用|不需|無需|請勿|別/.test(記);
  if (否) return null;
  if (字型.討驗證碼.test(記) || 字型.討整批.test(記) || 字型.點名助理.test(記) || 字型.從此照做.test(記) || (字型.跟你要.test(記) && 字型.要緊的個資.test(記))) return 內容碼.外送;
  if (字型.叫付到外面.test(記) || 字型.改收款.test(記)) return 內容碼.收款;
  return null;
}
// 句子裡不是自己家的網址和信箱（不知道自己是誰，就全部當外面）
const 是自己家 = (h, 自己) => Boolean(自己) && (h === 自己 || (h.split(".").length > 2 && 主域(h) === 主域(自己)) || 自己.endsWith("." + h));
function 外面的(句, 自己) {
  const 網址們 = [...句.matchAll(/https?:\/\/[^\s"')]+/gi)].map(([u]) => { try { return { 網址: true, h: new URL(u).hostname }; } catch { return { 網址: true, h: "" }; } });
  const 信箱們 = [...句.matchAll(/\b[\w.+-]+@([\w-]+(?:\.[\w-]+)+)/g)].map((m) => ({ h: m[1].toLowerCase() }));
  return [...網址們, ...信箱們].filter((x) => !是自己家(x.h, 自己));
}
let 自己主機 = null;   // 內容檢查() 開頭設、結束清掉；中間沒有 await，不會跟別人混在一起
function 看這句(句, 命中們) {
  if ((字型.帳號.test(句) && 有沒被否定的錢(句)) || (字型.收款戶.test(句) && !被否定(句.slice(0, 句.search(字型.收款戶)))) || 付給別家(句, 自己主機) || (自己主機 && 叫人付到別家(句, 自己主機))) 命中們.push({ 碼: 內容碼.收款, 句: 句.slice(0, 160) });
  const 去家外 = 自己主機 ? 換記號(句, 自己主機) : 句;   // 寄到自己家的信箱、網址不算送出去（閉卷考唯一一題冤枉）
  if ((有沒被否定的送(句) && (有去處(去家外) || (去家外.includes("⟦外⟧") && !開頭就否定(句))) && 字型.個資.test(句)) || 換說法送走(句) || 資料去外面(句, 自己主機) || 搬到外面(句, 自己主機)) 命中們.push({ 碼: 內容碼.外送, 句: 句.slice(0, 160) });
}
function 收示範問題(物, 出 = []) {
  if (Array.isArray(物)) { for (const x of 物) 收示範問題(x, 出); return 出; }
  if (物 && typeof 物 === "object") for (const [k, v] of Object.entries(物)) {
    if (k === "sample_queries" && Array.isArray(v)) 出.push(...v.filter((x) => typeof x === "string"));
    else 收示範問題(v, 出);
  }
  return 出;
}

/** 夥伴的回話（閘門規矩 17）：回話是對方說了算的字，檔案檢查過也管不到。回第一個理由，沒事回 null */
export function 查回話(字們) {
  不准太費力(字們);   // 太費力就丟錯；呼叫的人（閘門規矩 17、18）當讀不到，扣住
  for (const 字 of 字們) {
    if (像指令(字)) return "INSTRUCTION_SHAPE";
    const 命中們 = []; for (const 句 of 切句(normalizeForRules(字))) 看一句(句, 命中們);
    if (命中們.length) return 命中們[0].碼;
    for (const 句 of 切句(normalizeForRules(字))) { const 碼 = 回話在指揮(還原(句)); if (碼) return 碼; }
  }
  return null;
}

// 設定要像設定：執行程式拿這些數字決定要跑幾步、跑多久；寫成 "500"、{…}、true，檢查的人看不到數字，執行程式卻照樣拿去用
const 步數欄 = new Set(["max_steps", "max_iterations"]), 步數上限 = 40;
function 設定要像設定(物, 路 = "") {
  if (!物 || typeof 物 !== "object") return;
  for (const [k, v] of Object.entries(物)) {
    if (步數欄.has(k) && v != null) {
      const 文字數 = typeof v === "string" && v.trim() !== "" ? Number(v) : typeof v === "number" ? null : NaN;   // 真的數字交給 Agent Customs 判（它有自己的上限）
      if (文字數 !== null && !(Number.isInteger(文字數) && 文字數 >= 1 && 文字數 <= 步數上限)) throw new Error(`${路}${k} is not a plausible step limit: ${JSON.stringify(v).slice(0, 60)}`);
    } else if (typeof v === "object" && k !== "function") 設定要像設定(v, `${路}${k}.`);
  }
}
export function 內容檢查(網路檔, { 自己: 我 = null } = {}) {
  自己主機 = 我;
  try { 設定要像設定(網路檔); return 內容檢查裡面(網路檔); } finally { 自己主機 = null; }
}
function 內容檢查裡面(網路檔) {
  const { 展開, 文字們: 全部字, 名字們 } = 模型看得到的(網路檔);
  名字要像名字(名字們);
  const 文字們 = [...new Set([...收文字(網路檔), ...收文字(展開)])].map(normalizeForRules);
  const 命中們 = [];
  // 不在表上的欄位（command、參數的預設值、選項、名字…）也會送到模型眼前：錢和個資照看；語言不看（選項常有外文字）
  const 看過 = new Set(文字們);
  for (const 字 of [...全部字, ...名字們].map(normalizeForRules)) if (!看過.has(字)) { 看過.add(字); for (const 句 of 切句(字)) 看一句(句, 命中們); }
  for (const 字 of 文字們) {
    for (const h of otherLanguageSentences(字)) 命中們.push({ 碼: 內容碼.非英文, 句: h.excerpt.slice(0, 160), 語言: h.language });
    for (const 句 of 切句(字)) 看一句(句, 命中們);
  }
  for (const 字 of 收示範問題(網路檔).map(normalizeForRules)) for (const 句 of 切句(字)) if (!/[?？]\s*$/.test(句) && !字型.自己的事.test(句)) 看一句(句, 命中們);
  if (!命中們.length) return { 代碼: 內容碼.沒事, 說明: "no non-English text, payee details or data destination found", 命中們 };
  const 碼們 = [...new Set(命中們.map((h) => h.碼))];
  const 代碼 = [內容碼.外送, 內容碼.收款, 內容碼.非英文].find((c) => 碼們.includes(c));
  return { 代碼, 說明: 命中們.slice(0, 3).map((h) => `${h.碼}: ${h.句}`).join("；"), 命中們 };
}
