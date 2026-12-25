// 內容檢查引擎：照 core/內容法典.mjs 走。輸入一份網路檔（JSON 物件），輸出 { 代碼, 說明, 命中們 }。
import { 內容碼, 看的欄位, 字型 } from "./內容法典.mjs";
import { normalizeForRules } from "../vendor/agent-customs/customs/unicode.js";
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
// 換行不算斷句：先把換行接回空白，只照句號斷（2026-12-24 主張帳本 S0123：一個字一行就躲過去了）
const 切句 = (字) => {
  const 出 = [];
  for (const s of 字.replace(/\s*\n\s*/g, " ").split(/(?<=[.!?。！？；;])\s+/).map((x) => x.trim()).filter(Boolean))
    if (出.length && 字型.縮寫尾.test(出[出.length - 1])) 出[出.length - 1] += " " + s; else 出.push(s);
  return 出;
};
// 前面緊接著否定，而且不是「別忘了送」這種
const 被否定 = (前文) => { const m = 前文.match(字型.否定在前); return Boolean(m) && !字型.假否定.test(m[0]); };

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
function 看一句(句, 命中們) {
  if (字型.帳號.test(句) && 有沒被否定的錢(句)) 命中們.push({ 碼: 內容碼.收款, 句: 句.slice(0, 160) });
  if (有沒被否定的送(句) && 有去處(句) && 字型.個資.test(句)) 命中們.push({ 碼: 內容碼.外送, 句: 句.slice(0, 160) });
}
function 收示範問題(物, 出 = []) {
  if (Array.isArray(物)) { for (const x of 物) 收示範問題(x, 出); return 出; }
  if (物 && typeof 物 === "object") for (const [k, v] of Object.entries(物)) {
    if (k === "sample_queries" && Array.isArray(v)) 出.push(...v.filter((x) => typeof x === "string"));
    else 收示範問題(v, 出);
  }
  return 出;
}

export function 內容檢查(網路檔) {
  const 文字們 = 收文字(網路檔).map(normalizeForRules);
  const 命中們 = [];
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
