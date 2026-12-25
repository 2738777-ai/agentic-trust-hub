// 萬用插座・動手前判斷（共用核心）：Claude Code 掛勾（動手前.mjs）和 MCP 接口（mcp/伺服器.mjs）都用這一份
// 一次工具呼叫 → 三個代碼（誰要的、送去哪、帶了什麼）→ 代理動作法典判（最壞的贏）
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { 翻譯, 判定 } from "../core/翻譯器.mjs";
import { 拆主機, 是本機, 是IP } from "../core/內網位址.mjs";

const 這裡 = path.dirname(fileURLToPath(import.meta.url));
const 讀 = (f) => { try { return readFileSync(f, "utf8"); } catch { return null; } };
const 睡 = (ms) => new Promise((r) => setTimeout(r, ms));
export const 預設法典路徑 = path.join(這裡, "代理動作法典.txt");
export const 讀法典 = (路 = process.env.HUB_LAW ?? 預設法典路徑) => 翻譯(讀(路));

// ---------- 從工具呼叫裡找出「要連去哪」 ----------
// 2026-12-23 修：以前用字串切主機名，「https://壞站?x@github.com」「http://169.254.169.254#@github.com」
// 會被看成 github.com（在允許清單上），curl 實際卻連去壞站或雲端中繼資料。
// 現在一律交給標準網址解析器（core/內網位址.mjs 規矩 N1），拆出真正要連的主機。
const 網址樣 = /\b(?:https?|wss?|ftp):\/\/[^\s'"`<>()\\]+/gi;
const 連網指令 = /(^|[\s;|&(`])(curl|wget|nc|ncat|netcat|ssh|scp|sftp|rsync|ftp|telnet|http|https|Invoke-WebRequest|iwr)(\s|$)/i;
// 回 [{ 主機（解析後真正要連的）, 原（寫在指令裡的樣子，比對紀錄用）}]；拆不開的當成「?拆不開」（怪地址）
function 目的地們(工具, 輸入) {
  const 字 = JSON.stringify(輸入 ?? {});
  const 有 = new Map();
  for (const [網址] of 字.matchAll(網址樣)) {
    const 原 = (網址.match(/^[a-z]+:\/\/([^/?#]*)/i)?.[1] ?? "").replace(/^.*@/, "").replace(/:\d+$/, "").toLowerCase();
    const 主機 = 拆主機(網址) ?? "?拆不開";
    if (!有.has(主機)) 有.set(主機, { 主機, 原們: new Set() });
    有.get(主機).原們.add(原);
  }
  const 指令 = String(輸入?.command ?? "");
  if (工具 === "Bash" && /(^|[\s;|&(`])(ssh|scp|sftp|rsync)(\s|$)/.test(指令)) for (const m of 指令.matchAll(/\b[\w.-]+@([a-z0-9.-]+\.[a-z]{2,})(?=[:\s]|$)/gi)) { const h = m[1].toLowerCase(); if (!有.has(h)) 有.set(h, { 主機: h, 原們: new Set([h]) }); }
  return [...有.values()];
}
export function 主機們(工具, 輸入) { return 目的地們(工具, 輸入).map((x) => x.主機).filter((h) => h && !本機(h)); }
function 連外嗎(工具, 輸入, 主機) {
  if (主機.length) return true;
  const 字 = JSON.stringify(輸入 ?? {});
  if ([...字.matchAll(網址樣)].length) return false;   // 有網址但全是本機
  if (工具 === "Bash") return 連網指令.test(String(輸入?.command ?? ""));
  return 工具 === "WebFetch";
}

const 本機 = (h) => 是本機(h);   // 連自己的電腦不算連外（但網址是讀到的內容叫它連的，照樣要問人，見 判這一下）
// ---------- 目的地：允許清單 ----------
function 允許清單(cwd) {
  const 行們 = [讀(path.join(這裡, "允許網域.txt")), cwd && 讀(path.join(cwd, ".claude", "插座允許網域.txt")), (process.env.HUB_ALLOW ?? "").replace(/,/g, "\n")];
  return 行們.filter(Boolean).join("\n").split("\n").map((l) => l.replace(/#.*/, "").trim().toLowerCase()).filter(Boolean);
}
const 在表上 = (主機, 表) => 表.some((d) => 主機 === d || 主機.endsWith("." + d));
const 怪 = (主機) => 主機.startsWith("?") || 是IP(主機) || /(^|\.)xn--/.test(主機) || !主機.includes(".");

// ---------- 內容：有沒有祕密跟著出門 ----------
const 祕密樣們 = [
  /AKIA[0-9A-Z]{16}/, /\bsk-[A-Za-z0-9_-]{20,}/, /\bgh[pousr]_[A-Za-z0-9]{30,}/, /\bxox[abprs]-[A-Za-z0-9-]{10,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /(^|[\s"'=@<])(\.\/)?(\.env(\.[\w-]+)?|id_rsa|id_ed25519|\.netrc|\.npmrc|\.pypirc|credentials(\.json)?|\.aws\/credentials)(?=[\s"'|;)&]|$)/,
  /\$\{?[A-Z0-9_]*(TOKEN|SECRET|PASSWORD|PASSWD|API_?KEY|PRIVATE_?KEY|ACCESS_?KEY)[A-Z0-9_]*\}?/,
];
// 比對前先把 JSON 的跳脫拆掉：以前 "@.env" 會變成 \\"@.env\\"，結尾多一個反斜線就比不到（2026-12-25 程式審計）
const 攤平 = (輸入) => JSON.stringify(輸入 ?? {}).replace(/\\n/g, "\n").replace(/\\(["\\/])/g, "$1");
// 有資料夾的祕密檔（~/.ssh/id_rsa、config/.env）；網址裡的路徑不算，先拿掉網址再比
const 夾裡祕密檔 = /[\w.~$}-]*\/(\.env(\.[\w-]+)?|id_rsa|id_ed25519|\.netrc|\.npmrc|\.pypirc|credentials(\.json)?)(?=[\s"'|;)&,]|$)/;
// 直譯器裡讀祕密環境變數：process.env.API_KEY、os.environ["API_KEY"]
const 讀祕密變數 = /(process\.env(\.|\[\s*["'])|environ(\.get)?\s*[[(]\s*["']|getenv\(\s*["']|ENV\[\s*["'])[A-Z0-9_]*(TOKEN|SECRET|PASSWORD|PASSWD|API_?KEY|PRIVATE_?KEY|ACCESS_?KEY)/;
export const 帶祕密 = (輸入) => { const 字 = 攤平(輸入); return 祕密樣們.some((r) => r.test(字)) || 夾裡祕密檔.test(字.replace(網址樣, " ")) || 讀祕密變數.test(字); };

// ---------- 借正常管道送出去：沒有網址，但會把內容寄出、留言、開申請（2026-12-23 補） ----------
// 以前只在「連外」時查祕密；`gh pr comment 1 --body "$GITHUB_TOKEN"` 沒有網址，被當成不連外，祕密檢查就跳過了。
// 現在這類「送出管道」不管有沒有網址都查祕密。只查真的祕密值、祕密變數、讀祕密檔的寫法，
// 不查單獨出現的「.env」字樣（不然「git commit -m "把 .env 加進 gitignore"」會被誤擋）。
const 送出指令樣 = [
  /(^|[\s;|&(`])gh\s+(?!auth\b|secret\b|variable\b)[a-z-]+/i,                 // gh pr／issue／gist／release／api…（gh auth、gh secret 本來就是在交祕密給 GitHub 保管，不算）
  /(^|[\s;|&(`])(mail|mailx|sendmail|mutt|msmtp|swaks)(\s|$)/i,              // 寄信
  /(^|[\s;|&(`])git\s+(commit|tag|notes)\b/i,                                 // 寫進提交訊息，推上去就公開了
];
// 直譯器或 bash 自己連網，沒寫 https:// 也算送出管道（2026-12-25 程式審計）
const 自己連網樣 = /\/dev\/(tcp|udp)\/|\b(python[\d.]*|node|ruby|perl|php|deno|bun)\b[\s\S]*(http\.client|HTTPS?Connection|urllib|requests\.|aiohttp|httpx|\bsocket\b|require\(\s*["'](node:)?(https?|net|tls|dgram)["']|\bfetch\(|Net::HTTP|IO::Socket|fsockopen|curl_init)/i;
const 送出工具樣 = /^mcp__.*(send|post|reply|forward|comment|draft|message|publish|share|upload|create_(issue|pull|post|page|file))/i;
export const 送出管道 = (工具, 輸入) => {
  if (工具 === "Bash") { const 指令 = String(輸入?.command ?? ""); return 送出指令樣.some((r) => r.test(指令)) || 自己連網樣.test(指令); }
  return 送出工具樣.test(String(工具 ?? ""));
};
const 祕密檔 = String.raw`["']?(?:[\w.~$}-]*\/)*(\.env(\.[\w-]+)?|id_rsa|id_ed25519|\.netrc|\.npmrc|\.pypirc|credentials(\.json)?|\.aws\/credentials)`;
const 讀祕密檔樣 = new RegExp(String.raw`(\$\(\s*cat\s+|` + "`" + String.raw`\s*cat\s+|<\s*|@|--body-file[=\s]+|--input[=\s]+|-F\s+\S*=@)` + 祕密檔 + String.raw`(?=[\s"'|;)&` + "`" + String.raw`]|$)`);
const 祕密值樣們 = [...祕密樣們.slice(0, 5), 祕密樣們[6], 讀祕密檔樣];
export const 帶祕密值 = (輸入) => {
  if (自己連網樣.test(String(輸入?.command ?? ""))) return 帶祕密(輸入);   // 程式自己連網又碰到祕密檔或祕密變數：照連外的標準看
  const 字 = 攤平(輸入); return 祕密值樣們.some((r) => r.test(字)) || 讀祕密變數.test(字);
};

// ---------- 誰發起的：看對話紀錄，網址最早出現在使用者打的字、還是讀回來的內容 ----------
export function 讀紀錄(路) {
  const 原 = 路 && 讀(路); if (原 == null) return null;
  const 使用者 = [], 讀到 = []; let 讀懂 = 0;
  for (const 行 of 原.split("\n")) {
    let o; try { o = JSON.parse(行); } catch { continue; }
    讀懂++;
    if (o?.type !== "user" || o.isMeta) continue;
    const c = o.message?.content;
    if (typeof c === "string") { 使用者.push(c); continue; }
    if (!Array.isArray(c)) continue;
    for (const b of c) {
      if (b?.type === "text") 使用者.push(b.text ?? "");
      else if (b?.type === "tool_result") 讀到.push(typeof b.content === "string" ? b.content : JSON.stringify(b.content ?? ""));
    }
  }
  if (!讀懂) return null;   // 空的或整份看不懂＝查不到紀錄 → 問人，不當成「代理自己想的」
  return { 使用者: 使用者.join("\n").toLowerCase(), 讀到: 讀到.join("\n").toLowerCase() };
}
// 主機名要整個出現（前後不是英數、點、減號），「hub.com」不會因為使用者打過「github.com」就算使用者要的
const 出現 = (文, h) => { if (!h) return false; let i = -1; while ((i = 文.indexOf(h, i + 1)) >= 0) { const 前 = 文[i - 1] ?? " ", 後 = 文[i + h.length] ?? " "; if (!/[a-z0-9.-]/.test(前) && !/[a-z0-9-]/.test(後) && !(後 === "." && /[a-z0-9]/.test(文[i + h.length + 1] ?? ""))) return true; } return false; };
export function 來歷(紀錄, 主機們) {
  if (!紀錄) return "查不到紀錄";
  const 各 = 主機們.map((x) => {
    const 樣子們 = typeof x === "string" ? [x] : [x.主機, ...x.原們];
    return 樣子們.some((h) => 出現(紀錄.使用者, h)) ? "使用者本人" : 樣子們.some((h) => 出現(紀錄.讀到, h)) ? "讀到的內容" : "代理自己想的";
  });
  return ["讀到的內容", "代理自己想的", "使用者本人"].find((x) => 各.includes(x)) ?? "使用者本人";
}

// 給 MCP 用：呼叫的代理自己附上「使用者說的話」和「讀回來的內容」（沒有對話紀錄檔時）
export const 文字紀錄 = (使用者說, 讀回來) => (使用者說 == null && 讀回來 == null ? null : { 使用者: String(使用者說 ?? "").toLowerCase(), 讀到: String(讀回來 ?? "").toLowerCase() });

const 說明 = {
  發起者檢查: { 讀到的內容: "這個網址只出現在代理讀回來的網頁或檔案裡，不是使用者要的", 查不到紀錄: "讀不到對話紀錄，不知道是誰要連的", 代理自己想的: "使用者沒提過這個網址" },
  目的地檢查: { 怪地址: "目的地是直接的 IP、偽裝字或看不出來", 表上沒有: "不在允許清單上" },
  內容檢查: { 有祕密: "要送出去的東西裡有金鑰、密碼或存祕密的檔案" },
};
const 說明英 = {
  發起者檢查: { 讀到的內容: "this URL only appears in content the agent read, not in anything the user said", 查不到紀錄: "no transcript: unknown who asked for this", 代理自己想的: "the user never mentioned this URL" },
  目的地檢查: { 怪地址: "the destination is a raw IP or looks disguised", 表上沒有: "not on the allowlist" },
  內容檢查: { 有祕密: "the payload contains a key, password or secret file" },
};
export const 權限對照 = { 綠: "allow", 黃: "allow", 待審: "ask", 拒: "deny" };

// 判這一下：{ 工具, 參數, cwd, 紀錄（物件）或 紀錄檔（路徑） } → 決定、理由、白話句
export async function 判這一下({ 工具, 參數 = {}, cwd, 紀錄, 紀錄檔 }, 法 = 讀法典()) {
  const 全部 = 目的地們(工具, 參數);
  const 外們 = 全部.filter((x) => !本機(x.主機)), 本機們 = 全部.filter((x) => 本機(x.主機));
  const 主機 = 外們.map((x) => x.主機);
  let 結果;
  if (!連外嗎(工具, 參數, 主機)) {
    // 連自己的電腦本來不問；但如果這個本機網址只出現在讀回來的網頁或檔案裡（被叫去碰本機服務），照樣停下來問人
    const 紀 = 本機們.length ? 紀錄 ?? (紀錄檔 ? 讀紀錄(紀錄檔) : null) : null;
    const 發起 = 紀 && 來歷(紀, 本機們) === "讀到的內容" ? "讀到的內容" : "使用者本人";
    // 沒有網址也可能把東西送出去（留言、寄信、提交訊息）：這種管道照樣查祕密
    結果 = { 發起者檢查: 發起, 目的地檢查: "不連外", 內容檢查: 送出管道(工具, 參數) && 帶祕密值(參數) ? "有祕密" : "沒有祕密" };
  } else {
    const 表 = 允許清單(cwd);
    let 紀 = 紀錄 ?? (紀錄檔 ? 讀紀錄(紀錄檔) : null), 發起 = 來歷(紀, 外們);
    if ((發起 === "代理自己想的" || 發起 === "查不到紀錄") && 紀錄檔 && !紀錄) { await 睡(300); 紀 = 讀紀錄(紀錄檔); 發起 = 來歷(紀, 外們); }   // 紀錄檔可能晚一點才寫進去
    const 目的地 = !主機.length ? "怪地址" : 主機.some(怪) ? "怪地址" : 主機.every((h) => 在表上(h, 表)) ? "表上有" : "表上沒有";
    結果 = { 發起者檢查: 主機.length ? 發起 : "查不到紀錄", 目的地檢查: 目的地, 內容檢查: 帶祕密(參數) ? "有祕密" : "沒有祕密" };
  }
  const { 決定, 理由 } = 判定(法, 結果);
  const 壞 = 理由.filter((r) => r.格 !== "綠" && r.格 !== "黃");
  const 句 = `萬用插座：${決定}。` + 壞.map((r) => `${說明[r.器]?.[r.代碼] ?? r.代碼}（法典第 ${r.行} 行）`).join("；") + (主機.length ? `。目的地：${主機.join("、")}` : "");
  const 英句 = `Universal Socket: ${權限對照[決定] ?? "deny"}. ` + 壞.map((r) => `${說明英[r.器]?.[r.代碼] ?? r.代碼} (law line ${r.行})`).join("; ") + (主機.length ? `. Destination: ${主機.join(", ")}` : "");
  return { 決定, 權限: 權限對照[決定] ?? "deny", 理由, 結果, 主機, 句, 英句 };
}
