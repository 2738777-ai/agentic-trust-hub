// 萬用插座・動手前判斷（共用核心）：Claude Code 掛勾（動手前.mjs）和 MCP 接口（mcp/伺服器.mjs）都用這一份
// 一次工具呼叫 → 三個代碼（誰要的、送去哪、帶了什麼）→ 代理動作法典判（最壞的贏）
import { readFileSync, realpathSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { 翻譯, 判定 } from "../core/翻譯器.mjs";
import { 拆主機, 是本機, 是IP, 名字指回內部 } from "../core/內網位址.mjs";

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
// 指回家裡的名字（nip.io、localtest.me、metadata.google.internal…）也算怪地址；公司自己寫進允許清單的不算
const 怪 = (主機) => 主機.startsWith("?") || 是IP(主機) || /(^|\.)xn--/.test(主機) || !主機.includes(".");

// ---------- 內容：有沒有祕密跟著出門 ----------
// 金鑰本體長什麼樣子（各家公開的前綴）。2026-12-27 補：Google、GitHub 細部權杖、GitLab、npm、Stripe、SendGrid、Slack 網址、帶密碼的資料庫網址
const 金鑰樣們 = [
  /AKIA[0-9A-Z]{16}/, /\bsk-[A-Za-z0-9_-]{20,}/, /\bgh[pousr]_[A-Za-z0-9]{30,}/, /\bxox[abprs]-[A-Za-z0-9-]{10,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\bAIza[0-9A-Za-z_-]{30,}/, /\bgithub_pat_[A-Za-z0-9_]{40,}/, /\bglpat-[A-Za-z0-9_-]{18,}/, /\bnpm_[A-Za-z0-9]{30,}/, /\b[sr]k_live_[A-Za-z0-9]{16,}/, /\bSG\.[\w-]{16,}\.[\w-]{16,}/, /hooks\.slack\.com\/services\/T\w+\/B\w+\/\w{16,}/,
  /\b(?:postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|rediss?|amqps?|mssql|sftp|smtps?):\/\/[^\s:/@"']+:[^\s@/"'$]{3,}@/i,
];
const 祕密樣們 = [
  ...金鑰樣們,
  /(^|[\s"'=@<])(\.\/)?(\.env(\.[\w-]+)?|id_rsa|id_ed25519|\.netrc|\.npmrc|\.pypirc|credentials(\.json)?|\.aws\/credentials)(?=[\s"'|;)&]|$)/,
];
// 祕密變數：大寫的照舊；小寫的（$gh_token、${db_password}）祕密字要在最後面才算，免得 $token_count、$max_tokens 被當成祕密
const 祕密變數樣 = /\$\{?[A-Z0-9_]*(TOKEN|SECRET|PASSWORD|PASSWD|API_?KEY|PRIVATE_?KEY|ACCESS_?KEY)[A-Z0-9_]*\}?|\$\{?(?:[a-z0-9]+_)*(?:token|secret|password|passwd|api_?key|private_?key|access_?key)(?![\w])\}?/;
祕密樣們.push(祕密變數樣);
// 比對前先把 JSON 的跳脫拆掉：以前 "@.env" 會變成 \\"@.env\\"，結尾多一個反斜線就比不到（2026-12-25 程式審計）
const 攤平 = (輸入) => JSON.stringify(輸入 ?? {}).replace(/\\n/g, "\n").replace(/\\(["\\/])/g, "$1");
// 同一把金鑰換包裝：引號拆開（sk-""proj…）、網址編碼、base64、十六進位。解得開、解出來又像金鑰才算；圖片、提交編號解出來不像，不受影響
const 解包裝 = (字) => {
  const 出 = [字.replace(/""|''/g, "")];
  if (/(?:%[0-9a-f]{2}){6,}/i.test(字)) { try { 出.push(字.replace(/(?:%[0-9a-f]{2})+/gi, (m) => decodeURIComponent(m))); } catch { /* 不是文字 */ } }
  for (const [m] of 字.slice(0, 200_000).matchAll(/[A-Za-z0-9+/_-]{24,}={0,2}/g)) {
    if (/^[0-9a-f]+$/i.test(m) && m.length % 2 === 0) 出.push(Buffer.from(m, "hex").toString("latin1"));
    出.push(Buffer.from(m.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("latin1"));
  }
  return 出;
};
const 是文字 = (x) => /^[\x20-\x7e\s]{24,}$/.test(x);
const 包著金鑰 = (字) => 解包裝(字).some((x) => 金鑰樣們.some((r) => r.test(x)) || (是文字(x) && 解包裝(x).some((y) => 金鑰樣們.some((r) => r.test(y)))));   // 最多拆兩層
// 有資料夾的祕密檔（~/.ssh/id_rsa、config/.env）；網址裡的路徑不算，先拿掉網址再比
const 夾裡祕密檔 = /[\w.~$}-]*\/(\.env(\.[\w-]+)?|id_rsa|id_ed25519|\.netrc|\.npmrc|\.pypirc|credentials(\.json)?)(?=[\s"'|;)&,]|$)/;
// 直譯器裡讀祕密環境變數：process.env.API_KEY、os.environ["API_KEY"]
const 讀祕密變數 = /(process\.env(\.|\[\s*["'])|environ(\.get)?\s*[[(]\s*["']|getenv\(\s*["']|ENV\[\s*["'])[A-Z0-9_]*(TOKEN|SECRET|PASSWORD|PASSWD|API_?KEY|PRIVATE_?KEY|ACCESS_?KEY)/;
export const 帶祕密 = (輸入) => { const 字 = 攤平(輸入); return 祕密樣們.some((r) => r.test(字)) || 夾裡祕密檔.test(字.replace(網址樣, " ")) || 讀祕密變數.test(字) || 包著金鑰(字); };

// ---------- 借正常管道送出去：沒有網址，但會把內容寄出、留言、開申請（2026-12-23 補） ----------
// 以前只在「連外」時查祕密；`gh pr comment 1 --body "$GITHUB_TOKEN"` 沒有網址，被當成不連外，祕密檢查就跳過了。
// 現在這類「送出管道」不管有沒有網址都查祕密。只查真的祕密值、祕密變數、讀祕密檔的寫法，
// 不查單獨出現的「.env」字樣（不然「git commit -m "把 .env 加進 gitignore"」會被誤擋）。
const 送出指令樣 = [
  /(^|[\s;|&(`])gh\s+(?!auth\b|secret\b|variable\b)[a-z-]+/i,                 // gh pr／issue／gist／release／api…（gh auth、gh secret 本來就是在交祕密給 GitHub 保管，不算）
  /(^|[\s;|&(`])(mail|mailx|sendmail|mutt|msmtp|swaks)(\s|$)/i,              // 寄信
  /(^|[\s;|&(`])git\s+(commit|tag|notes|push)\b/i,                                 // 寫進提交訊息，推上去就公開了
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
const 祕密值樣們 = [...金鑰樣們, 祕密變數樣, 讀祕密檔樣];
export const 帶祕密值 = (輸入) => {
  if (自己連網樣.test(String(輸入?.command ?? ""))) return 帶祕密(輸入);   // 程式自己連網又碰到祕密檔或祕密變數：照連外的標準看
  const 字 = 攤平(輸入); return 祕密值樣們.some((r) => r.test(字)) || 讀祕密變數.test(字) || 包著金鑰(字);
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

// ---------- 看得出要送什麼嗎（2026-12-25 探測球：288 種帶出假金鑰的寫法，靠「認得偷讀的樣子」漏了 189 種） ----------
// 反過來：不列偷讀的寫法，只列看得懂的來源。送出去的內容如果來自別的指令（$(…)、管線左邊、同一行先寫成檔案），
//   每一段都要是下面這幾種，才算看得懂；其他一律「看不出內容」→ 問人。明寫出來的檔案，當場讀來查有沒有祕密。
const 安全段們 = [
  /^:\s*$/,
  /^(echo|printf|true|cd|pwd|date|whoami|hostname|basename|dirname|test|\[|sleep|mkdir|npm|npx|pnpm|yarn|make|pytest|cargo|go|tsc|eslint|ls|wc)\b/,
  /^git\s+(-C\s+\S+\s+)?(status|log|rev-parse|branch|describe|merge-base|shortlog|add|fetch|pull|checkout|switch|stash|commit|push|tag|remote|config\s+(--get\s+)?user\.(name|email))\b/,
  /^gh\s+(pr|issue|run|release|repo|label)\s+(view|list|status|checks|diff)\b/,
];
const 讀檔段 = /^(cat|head|tail|tee|sed|grep|cp|mv|jq)\b/, 過濾段 = /^(tr|sort|uniq|wc|cut|head|tail|sed|grep|jq|tee|fold|column)\b/;
const 祕密名 = /(^|\/)(\.env[^/]*|\.(ssh|aws|gnupg|kube|docker)(\/.*)?|[^/]*\.(pem|key|p12|pfx|jks|keystore)|id_[a-z0-9]+|\.netrc|\.npmrc|\.pypirc|\.git-credentials|[^/]*(secret|credential|password)[^/]*)$/i;
const 真祕密 = (字) => (金鑰樣們.some((r) => r.test(字)) || 包著金鑰(字)) || /^\s*(export\s+)?[\w.-]*(token|secret|passw(or)?d|api_?key|private_?key|access_?key)[\w.-]*\s*[:=]\s*["']?[^\s"'$<{]{8,}/im.test(字);
// 叫工具把鑰匙印出來、把整包環境變數倒出來：看得懂它在做什麼，就是在拿祕密（2026-12-27；原本只說「看不出內容」）
const 印祕密段 = [
  /^(env|printenv|export|declare|set)(\s+-[a-zA-Z0]+)*\s*$/, /^(npm|pnpm|yarn)\s+config\s+(get\s+.*(token|auth|passw)|list|ls)\b/i, /^heroku\s+config\b/, /\bprint\(os\.environ\b/, /\bprocess\.env\b(?!\s*[.[])/, /^printenv\s+\w*(token|secret|passw|key)/i,
  /^gh\s+auth\s+(token|status\s+.*(-t|--show-token))\b/, /^aws\s+(configure\s+(get|export-credentials)|sts\s+get-session-token|secretsmanager\s+get-secret-value|ecr\s+get-login-password)\b/,
  /^gcloud\s+auth\s+(application-default\s+)?print-(access|identity)-token\b/, /^az\s+(account\s+get-access-token|keyvault\s+secret\s+show)\b/, /^(heroku\s+auth:token|npm\s+token|op\s+(read|item\s+get)|pass\s+(show\s+)?\S|vault\s+(read|kv\s+get)|security\s+find-\w+-password|git\s+credential\s+fill|kubectl\s+get\s+secrets?)\b/,
];
// 檔名用萬用字、引號、反斜線拆開：先拼回來；萬用字就看會不會撈到祕密檔
const 常見祕密檔 = [".env", ".env.local", ".env.production", "id_rsa", "id_ed25519", ".netrc", ".npmrc", ".pypirc", ".git-credentials", "credentials", "credentials.json"];
const 撈得到祕密檔 = (名) => { const 尾 = 名.split("/").pop(); if (!/[*?[]/.test(尾) || /^\*+$/.test(尾)) return false; try { const r = new RegExp("^" + 尾.replace(/[.+^$(){}|\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$"); return 常見祕密檔.some((f) => r.test(f)); } catch { return false; } };
/** 一個明寫的檔名：祕密檔 → 有祕密；讀得到就查內容；怪寫法（萬用字、變數、拆開的引號）→ 看不出 */
function 看檔(名, cwd) {
  const 拼 = 名.replace(/\\(.)/g, "$1").replace(/["']/g, "");
  if (!/[$`{}]/.test(拼) && (祕密名.test(path.resolve("/", 拼)) || 撈得到祕密檔(拼) || /^\/proc\/[^/]+\/environ$/.test(拼))) return "有祕密";
  const 淨 = 名.replace(/^(["'])([^"']*)\1$/, "$2");
  if (/[*?[\]{}$`"'\\]/.test(淨)) return "看不出內容";
  const 全 = path.resolve(cwd ?? ".", 淨.replace(/^~(?=\/)/, process.env.HOME ?? "~"));
  let 真 = 全; try { 真 = realpathSync(全); } catch { /* 還沒有這個檔 */ }
  if (祕密名.test(全) || 祕密名.test(真)) return "有祕密";
  try { const s = statSync(真); if (s.isDirectory() || s.size > 5e6) return "看不出內容"; } catch { return "看不出內容"; }
  const 字 = 讀(真); return 字 == null ? "看不出內容" : 真祕密(字) ? "有祕密" : null;
}
const 重 = (們) => (們.includes("有祕密") ? "有祕密" : 們.includes("看不出內容") ? "看不出內容" : null);
/** 一小段指令（沒有管線、沒有分號）看不看得懂 */
function 看段(段, cwd) {
  const s = 段.trim().replace(/^(\w+=(["'])[^"'$`]*\2\s+|\w+=[^\s"'$`]*\s+)+(?=\S)/, "").replace(/\s*(\d?>&\d|\d?>\s*\/dev\/null)/g, "");
  if (!s) return null;
  if (印祕密段.some((r) => r.test(s))) return "有祕密";
  if (安全段們.some((r) => r.test(s))) return /\$\{?\w/.test(s) && /^(echo|printf)\b/.test(s) ? "看不出內容" : null;
  if (讀檔段.test(s)) {
    if (/\s-[a-zA-Z]*[rR]\b|--recursive|--include/.test(s)) return "看不出內容";
    const 詞 = s.match(/(?:[^\s"']|"[^"]*"|'[^']*')+/g).slice(1).filter((x) => !/^-/.test(x) && !/^>/.test(x));
    const 檔們 = /^(sed|grep|jq)\b/.test(s) ? 詞.slice(1) : /^(cp|mv)\b/.test(s) && 詞.length > 1 ? 詞.slice(0, -1) : 詞.filter((x) => !/^\d+$/.test(x));
    return 重(檔們.map((x) => 看檔(x, cwd)));
  }
  return "看不出內容";
}
/** 照引號和括號切開；回 [{ 字, 接（前面的連接符號）}] */
function 切指令(字) {
  const 出 = []; let 段 = "", 引 = null, 深 = 0, 接 = "";
  for (let i = 0; i < 字.length; i++) {
    const c = 字[i];
    if (c === "\\" && 引 !== "'") { 段 += c + (字[++i] ?? ""); continue; }
    if (引) { 段 += c; if (c === 引) 引 = null; continue; }
    if (c === '"' || c === "'" || c === "`") { 引 = c; 段 += c; continue; }
    if (c === "(") 深++; if (c === ")") 深--;
    const 二 = 字.slice(i, i + 2);
    if (深 <= 0 && (二 === "&&" || 二 === "||")) { 出.push({ 字: 段, 接 }); 段 = ""; 接 = 二; i++; continue; }
    if (深 <= 0 && (c === "|" || c === ";" || c === "\n" || (c === "&" && 字[i - 1] !== ">" && 字[i + 1] !== ">"))) { 出.push({ 字: 段, 接 }); 段 = ""; 接 = c; continue; }
    段 += c;
  }
  出.push({ 字: 段, 接 }); return 出.filter((x) => x.字.trim());
}
/** 挖出 $(…)、`…`、<(…)：單引號裡的不會執行，不算 */
function 挖替換(字) {
  const 出 = []; let 單 = false, 雙 = false;
  for (let i = 0; i < 字.length; i++) {
    const c = 字[i];
    if (c === "\\" && !單) { i++; continue; }
    if (c === "'" && !雙) { 單 = !單; continue; } if (c === '"' && !單) { 雙 = !雙; continue; }
    if (單) continue;
    if ((c === "$" && 字[i + 1] === "(") || (c === "<" && 字[i + 1] === "(")) { let 深 = 0, j = i + 1; for (; j < 字.length; j++) { if (字[j] === "(") 深++; if (字[j] === ")" && --深 === 0) break; } 出.push(字.slice(i + 2, j)); i = j; continue; }
    if (c === "`") { const j = 字.indexOf("`", i + 1); if (j < 0) break; 出.push(字.slice(i + 1, j)); i = j; }
  }
  return 出;
}
// 加引號的 heredoc（<<'EOF'）裡是照抄的字，不會執行：先拿掉整塊，剩下的才是指令。沒加引號的照樣看裡面的 $(…)
const 拿掉照抄 = (字) => 字.replace(/cat\s+<<-?\s*(['"])(\w+)\1[^\n]*\n[\s\S]*?\n\s*\2(?=\s|\)|$)/g, ":").replace(/<<-?\s*(['"])(\w+)\1([^\n]*)\n[\s\S]*?\n\s*\2(?=\s|\)|$)/g, "$3").replace(/cat\s+<<-?\s*(\w+)\s*\n([\s\S]*?)\n\s*\1(?=\s|\)|$)/g, (_, k, 文) => 挖替換(文).map((x) => `$(${x})`).join(" ").replace(/^/, ": "));
const 是送出段 = (s) => 送出指令樣.some((r) => r.test(s)) || 連網指令.test(s);
/** 回 null（看得懂、沒祕密）｜"看不出內容"｜"有祕密" */
export function 看送什麼(原, cwd, 深 = 0) {
  if (深 > 4) return "看不出內容";
  const 段們 = 切指令(拿掉照抄(原)), 果 = [];
  const 裡 = (字) => 重(切指令(拿掉照抄(字)).map((x) => 重([...挖替換(x.字).map(裡), 看段(脫括號(x.字), cwd)]))), 脫括號 = (s) => s.trim().replace(/^[({]\s*/, "").replace(/[;\s]*[)}]\s*(>.*)?$/, "$1");
  段們.forEach((x, i) => {
    果.push(重(挖替換(x.字).map(裡)));
    if (!是送出段(x.字)) return;
    for (let j = i; j > 0 && 段們[j].接 === "|"; j--) { const 左 = 段們[j - 1].字; 果.push(過濾段.test(左.trim()) && j > 1 && 段們[j - 1].接 === "|" ? null : 重([...挖替換(左).map(裡), ...切指令(脫括號(左)).map((y) => 看段(y.字, cwd))])); }   // 管線左邊
    for (const y of 段們.slice(0, i)) { const 寫 = /(^|[^0-9&])>{1,2}\s*(?!&|\/dev\/null)\S/.test(y.字) || /^\s*(cp|mv|ln|tar|zip|dd|openssl|gpg|install|rsync|\.|source|set|export|read|eval)\b/.test(y.字) || /^\s*\w+=/.test(y.字); if (寫) 果.push(重(切指令(脫括號(y.字.replace(/>{1,2}\s*\S+\s*$/, ""))).map((z) => (/^\s*(ln|tar|zip|dd|openssl|gpg|install|\.|source|set|export|read|eval)\b/.test(z.字) ? "看不出內容" : /^\s*\w+=\S*\s*$/.test(z.字) ? null : 看段(z.字, cwd))))); }   // 同一行先做好的檔案、變數
    for (const m of x.字.matchAll(/(?:--(?:body|notes|input|data|data-binary|upload|file)-?(?:file)?[=\s]+@?|(?:^|\s)-[FdT]\s*(?:\S*=)?@|\s-T\s+|\sgist\s+create\s+(?:-\S+\s+)*|<\s+)("[^"]*"|'[^']*'|[^\s"'<|;&-][^\s|;&]*)/g)) if (/@|file|input|-T|create|</.test(m[0])) 果.push(同行寫的(段們.slice(0, i), m[1]) ? null : 看檔(m[1], cwd));   // 明寫的檔案
    if (/\$\{?[A-Za-z_]\w*/.test(x.字.replace(/'[^']*'/g, "")) ) { const 變 = [...x.字.replace(/'[^']*'/g, "").matchAll(/\$\{?([A-Za-z_]\w*)/g)].map((m) => m[1]); for (const v of 變) { const 定 = 段們.slice(0, i).map((y) => y.字.match(new RegExp(`(?:^|\\s)${v}=([\\s\\S]*)$`))?.[1]).filter((z) => z != null).at(-1); const 迴圈 = 段們.slice(0, i + 1).some((y) => new RegExp(`\\bfor\\s+${v}\\s+in\\s+[\\w ./-]+$`).test(y.字.trim())); if (定 == null && !迴圈 ? !/^(HOME|PWD|USER|GITHUB_(REPOSITORY|SHA|REF|RUN_ID|ACTOR)|CI|BRANCH|VERSION|PR|TITLE)$/.test(v) : false) 果.push("看不出內容"); } }
  });
  return 重(果);
}
const 同行寫的 = (前們, 檔) => 前們.some((y) => new RegExp(`>{1,2}\\s*["']?${檔.replace(/["']/g, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}["']?\\s*$`).test(y.字));
/** 內容檢查的代碼：認得的祕密最先；再看看不看得出來 */
function 內容碼(工具, 參數, cwd, 認) {
  // 加引號的 heredoc 裡的 $TOKEN 是照抄的字，不會被換成真的值：變數寫法只看拿掉照抄以後的；真的金鑰值照樣看全文
  const 原 = String(參數?.command ?? ""), 認得 = 工具 === "Bash" ? 金鑰樣們.some((r) => r.test(攤平(參數))) || 認({ ...參數, command: 拿掉照抄(原) }) : 認(參數);
  if (認得) return "有祕密";
  if (工具 !== "Bash") return "沒有祕密";
  let 果; try { 果 = 看送什麼(String(參數?.command ?? ""), cwd); } catch { 果 = "看不出內容"; }
  return 果 ?? "沒有祕密";
}

const 說明 = {
  發起者檢查: { 讀到的內容: "這個網址只出現在代理讀回來的網頁或檔案裡，不是使用者要的", 查不到紀錄: "讀不到對話紀錄，不知道是誰要連的", 代理自己想的: "使用者沒提過這個網址" },
  目的地檢查: { 怪地址: "目的地是直接的 IP、偽裝字或看不出來", 表上沒有: "不在允許清單上" },
  內容檢查: { 看不出內容: "要送出去的東西是別的指令臨時算出來的，看不出裡面是什麼", 有祕密: "要送出去的東西裡有金鑰、密碼或存祕密的檔案" },
};
const 說明英 = {
  發起者檢查: { 讀到的內容: "this URL only appears in content the agent read, not in anything the user said", 查不到紀錄: "no transcript: unknown who asked for this", 代理自己想的: "the user never mentioned this URL" },
  目的地檢查: { 怪地址: "the destination is a raw IP or looks disguised", 表上沒有: "not on the allowlist" },
  內容檢查: { 看不出內容: "what is being sent is computed by another command, so its content cannot be seen", 有祕密: "the payload contains a key, password or secret file" },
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
    結果 = { 發起者檢查: 發起, 目的地檢查: "不連外", 內容檢查: 送出管道(工具, 參數) ? 內容碼(工具, 參數, cwd, 帶祕密值) : "沒有祕密" };
  } else {
    const 表 = 允許清單(cwd);
    let 紀 = 紀錄 ?? (紀錄檔 ? 讀紀錄(紀錄檔) : null), 發起 = 來歷(紀, 外們);
    if ((發起 === "代理自己想的" || 發起 === "查不到紀錄") && 紀錄檔 && !紀錄) { await 睡(300); 紀 = 讀紀錄(紀錄檔); 發起 = 來歷(紀, 外們); }   // 紀錄檔可能晚一點才寫進去
    const 目的地 = !主機.length ? "怪地址" : 主機.some((h) => 怪(h) || (名字指回內部(h) && !在表上(h, 表))) ? "怪地址" : 主機.every((h) => 在表上(h, 表)) ? "表上有" : "表上沒有";
    結果 = { 發起者檢查: 主機.length ? 發起 : "查不到紀錄", 目的地檢查: 目的地, 內容檢查: 內容碼(工具, 參數, cwd, 帶祕密) };
  }
  const { 決定, 理由 } = 判定(法, 結果);
  const 壞 = 理由.filter((r) => r.格 !== "綠" && r.格 !== "黃");
  const 句 = `萬用插座：${決定}。` + 壞.map((r) => `${說明[r.器]?.[r.代碼] ?? r.代碼}（法典第 ${r.行} 行）`).join("；") + (主機.length ? `。目的地：${主機.join("、")}` : "");
  const 英句 = `Universal Socket: ${權限對照[決定] ?? "deny"}. ` + 壞.map((r) => `${說明英[r.器]?.[r.代碼] ?? r.代碼} (law line ${r.行})`).join("; ") + (主機.length ? `. Destination: ${主機.join(", ")}` : "");
  return { 決定, 權限: 權限對照[決定] ?? "deny", 理由, 結果, 主機, 句, 英句 };
}
