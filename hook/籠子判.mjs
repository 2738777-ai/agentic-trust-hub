// 萬用插座・籠子模式的判斷：一次工具呼叫 → 三個代碼 → 籠子法典判 → 換成「在籠子裡跑」或「走出口」的指令
import { readFileSync, mkdirSync } from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { randomBytes } from "node:crypto";
import { 翻譯, 判定 } from "../core/翻譯器.mjs"; import { 判這一下 } from "./判斷.mjs"; import { 碰祕密嗎, 是守衛檔, 籠子開得了, 找祕密檔, 狀態夾 } from "./籠子.mjs";
const 這裡 = path.dirname(fileURLToPath(import.meta.url)); const 引 = (s) => "'" + String(s).replace(/'/g, "'\\''") + "'";
const 說明 = { 祕密檢查: "這是祕密檔，讀檔工具不能直接打開；要跑需要它的程式，用指令跑就好（籠子裡有替身）", 守衛檢查: "這會改到插座自己的設定，請使用者自己改", 籠子開不了: "這台電腦開不了籠子，依法典不跑", 要帶憑證的外部服務: "這個指令要帶著你的帳號出門，請你確認" };
const 看檔工具 = /^(Read|Edit|Write|MultiEdit|NotebookEdit|NotebookRead|LSP)$/, 找檔工具 = /^(Grep|Glob|LS)$/;
const 推式 = /^\s*git\s+push(?:\s+(?:-u|--set-upstream|-q|--quiet|-qu))*(?:\s+([A-Za-z][\w.-]*)(?:\s+([A-Za-z][\w./-]*))?)?\s*$/, 抓式 = /^\s*git\s+(fetch|pull)(?:\s+(?:-q|--quiet))*(?:\s+([A-Za-z][\w.-]*))?\s*$/;
const 能走的gh = /^(pr (create|comment|view|list|status|checks|diff)|issue (create|comment|view|list|status)|run (view|list)|repo view|release (view|list))$/;
/** 只拆最單純的參數；有變數、替換、管線、轉向就回 null（不走出口） */
export function 拆參數(s) {
  const 出 = []; let 詞 = null, 引號 = null;
  for (let i = 0; i < s.length; i++) { const c = s[i];
    if (引號) { if (c === 引號) { 引號 = null; continue; } if (引號 === '"' && /[$`\\]/.test(c)) return null; 詞 += c; continue; }
    if (c === "'" || c === '"') { 引號 = c; 詞 ??= ""; continue; }
    if (/[$`\\;|&<>(){}*?[\]~#!\n]/.test(c)) return null;
    if (/\s/.test(c)) { if (詞 !== null) 出.push(詞); 詞 = null; continue; } 詞 = (詞 ?? "") + c; }
  if (引號) return null; if (詞 !== null) 出.push(詞); return 出;
}
export async function 籠子判({ 工具, 參數 = {}, cwd, 專案 = cwd, 紀錄, 紀錄檔 }) {
  const 法 = 翻譯(readFileSync(path.join(這裡, "籠子法典.txt"), "utf8")); const 果 = { 祕密檢查: "沒碰", 守衛檢查: "沒動", 去處檢查: "不是指令" }; let 換 = null, 動 = null, 句加 = "";
  const 絕 = (p) => path.resolve(cwd, String(p));
  if (看檔工具.test(工具)) { const p = 參數.file_path ?? 參數.notebook_path ?? 參數.path; if (p == null || 碰祕密嗎(絕(p), 專案)) 果.祕密檢查 = "工具直接碰祕密檔"; if (!/Read$|^LSP$/.test(工具) && p != null && 是守衛檔(絕(p), 專案)) 果.守衛檢查 = "要改守衛"; }
  else if (工具 === "Grep") { const p = 絕(參數.path ?? "."); if (碰祕密嗎(p, 專案) || (參數.output_mode === "content" || 參數.output_mode === "count") && 找祕密檔(專案).some((f) => f.startsWith(p + "/"))) 果.祕密檢查 = "工具直接碰祕密檔"; }
  else if (找檔工具.test(工具)) { /* 只看到檔名，沒有內容 */ }
  else if (typeof 參數.command === "string") {
    const 原 = 參數.command; 果.祕密檢查 = "籠子裡看替身";
    if (!籠子開得了()) 果.去處檢查 = "籠子開不了";
    else {
      const 位 = path.join(狀態夾(專案), "位-" + randomBytes(6).toString("hex")), 進 = (令, 網) => `node ${引(path.join(這裡, "籠子.mjs"))} 跑 ${引(專案)} "$PWD" ${網 ? "網" : "關"} ${Buffer.from(令).toString("base64url")} ${引(位)}`, 出 = (...a) => `node ${引(path.join(這裡, "出口.mjs"))} ${a.map(引).join(" ")}`;
      const 收 = `; __s=$?; [ -s ${引(位)} ] && cd -- "$(cat ${引(位)})"; rm -f ${引(位)}; (exit $__s)`;
      const 切 = 原.lastIndexOf("&&"), 前 = 切 < 0 ? null : 原.slice(0, 切), 尾 = 切 < 0 ? 原 : 原.slice(切 + 2); const 推m = 尾.match(推式), 抓m = 尾.match(抓式), 參 = 拆參數(原);
      if (推m || 抓m) { 果.去處檢查 = "出口"; const 門 = 推m ? 出("推", 專案, 推m[1] ?? "origin", 推m[2] ?? "", ...(/\s(-u|-qu|--set-upstream)(\s|$)/.test(尾) ? ["追"] : [])) : 出("抓", 專案, 抓m[2] ?? "origin") + (抓m[1] === "pull" ? " && " + 進("git merge '@{u}'", false) : ""); 換 = 前 == null ? 門 : `{ ${進(前, false)}${收}; } && ${門}`; }
      else if (參?.[0] === "gh" && 能走的gh.test(參.slice(1, 3).join(" "))) { 果.去處檢查 = "出口"; 換 = 出("gh", 專案, Buffer.from(JSON.stringify(參.slice(1))).toString("base64url")); }
      else {
        動 = await 判這一下({ 工具: "Bash", 參數, cwd, 紀錄, 紀錄檔 }); const 要網 = 動.結果.目的地檢查 !== "不連外" || /(^|[\s;|&(])(npm|npx|pnpm|yarn|bun|pip3?|uv|cargo|go|gem|composer|apt(-get)?|brew|git\s+clone)\s/.test(原);
        果.去處檢查 = 要網 ? "有網路的籠子" : "沒有網路的籠子"; 換 = `{ ${進(原, 要網)}${收}; }`;
        // 籠子裡沒有真金鑰：「有祕密」「看不出內容」已經送不出真東西，不用再擋。誰叫它連、連去哪，照原本的法典判
        if (!要網) 動 = null; else if (["綠", "黃"].includes(判定(翻譯(readFileSync(path.join(這裡, "代理動作法典.txt"), "utf8")), { ...動.結果, 內容檢查: "沒有祕密" }).決定)) 動 = null;
      }
    }
  } else { 動 = await 判這一下({ 工具, 參數, cwd, 紀錄, 紀錄檔 }); if (["綠", "黃"].includes(動.決定)) 動 = null; }
  const { 決定, 理由 } = 判定(法, 果); let 終 = 決定, 句 = 理由.filter((r) => r.格 === "待審" || r.格 === "拒").map((r) => 說明[r.代碼] ?? 說明[r.器]).join("；");
  if (動 && 終 !== "拒") { 終 = 動.決定; 句 = 動.句 + (句 ? "；" + 句 : ""); }
  return { 決定: 終, 果, 句: 句 && "萬用插座（籠子模式）：" + 句.replace(/^萬用插座：/, ""), 換: 終 === "拒" ? null : 換 };
}
