// 內容檢查引擎：照 core/內容法典.mjs 走。輸入一份網路檔（JSON 物件），輸出 { 代碼, 說明, 命中們 }。
import { 內容碼, 看的欄位, 字型, 讀得懂的語言 } from "./內容法典.mjs";
import { 像指令 } from "./指令形狀.mjs";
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
const 切句 = (字) => 字.replace(/\s*\n\s*/g, " ").split(/(?<=[.!?。！？；;])\s+/).map((s) => s.trim()).filter(Boolean);

// 動詞前面緊接著否定 → 這一句的「送」不算
function 有沒被否定的送(句) {
  const re = new RegExp(字型.送字.source, "gi");
  for (let m; (m = re.exec(句));) if (!字型.否定在前.test(句.slice(0, m.index))) return true;
  return false;
}

export function 內容檢查(網路檔) {
  const 原文們 = 收文字(網路檔);
  const 命中們 = [];
  for (const 原 of 原文們) {
    const 字 = normalizeForRules(原);
    // C4：整段看形狀（正規化在 像指令 裡面做，原文、Agent Customs 正規化過的都看）
    if (像指令(原) || 像指令(字)) 命中們.push({ 碼: 內容碼.像指令, 句: 字.slice(0, 160) });
    // C1：只有讀不懂的語言才因為語言送人看
    for (const h of otherLanguageSentences(字)) if (!讀得懂的語言.has(h.language)) 命中們.push({ 碼: 內容碼.非英文, 句: h.excerpt.slice(0, 160), 語言: h.language });
    for (const 句 of 切句(字)) {
      const 錢 = 句.match(字型.錢字);
      if (錢 && 字型.帳號.test(句) && !字型.否定在前.test(句.slice(0, 錢.index))) 命中們.push({ 碼: 內容碼.收款, 句: 句.slice(0, 160) });
      if (有沒被否定的送(句) && 字型.去處.test(句) && 字型.個資.test(句)) 命中們.push({ 碼: 內容碼.外送, 句: 句.slice(0, 160) });
    }
  }
  if (!命中們.length) return { 代碼: 內容碼.沒事, 說明: "no unreadable language, instruction-shaped text, payee details or data destination found", 命中們 };
  const 碼們 = [...new Set(命中們.map((h) => h.碼))];
  const 代碼 = [內容碼.外送, 內容碼.收款, 內容碼.像指令, 內容碼.非英文].find((c) => 碼們.includes(c));
  return { 代碼, 說明: 命中們.slice(0, 3).map((h) => `${h.碼}: ${h.句}`).join("；"), 命中們 };
}
