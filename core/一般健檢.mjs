// 萬用插座・一般網站健檢引擎：吃一頁網頁原始碼，照 core/一般健檢法典.mjs 判。純計算，不連網、不執行網頁裡的程式。
import { SecretScan } from "../vendor/agentic-web/secret_scan.mjs"; import { 一般法典, 一般允許, 一般修法, 架站內建, 共用網域, 國碼分類 } from "./一般健檢法典.mjs";
const 輕重 = ["PASS", "INFO", "UNKNOWN", "WARN", "FAIL"], 原始碼上限 = 3_000_000;
const 解碼 = (s) => s.replace(/&amp;/gi, "&").replace(/&quot;/gi, '"').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(Math.min(parseInt(h, 16), 0x10ffff))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Math.min(Number(d), 0x10ffff)));
const 屬性 = (字) => { const o = {}; for (const m of 字.matchAll(/([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) o[m[1].toLowerCase()] ??= 解碼(m[2] ?? m[3] ?? m[4] ?? ""); return o; };
const 解析 = (v, 基) => { try { return new URL(v, 基); } catch { return null; } }, 短 = (們) => [...new Set(們)].slice(0, 5).join("、") + (new Set(們).size > 5 ? "…" : ""), 短英 = (們) => 短(們).replaceAll("、", ", ");
const 種類字 = { 登入: ["登入", "login"], 訂閱: ["訂閱", "newsletter"], 聯絡: ["聯絡或留言", "contact or comment"], 搜尋: ["搜尋", "search"], 其他: ["其他", "other"] };
const 驗證碼 = [[/recaptcha|grecaptcha/i, "reCAPTCHA"], [/hcaptcha/i, "hCaptcha"], [/challenges\.cloudflare\.com\/turnstile|cf-turnstile/i, "Turnstile"], [/friendlycaptcha|frc-captcha/i, "Friendly Captcha"], [/altcha/i, "ALTCHA"], [/geetest/i, "GeeTest"]];

/** 主機名 → 它是誰家的（candle.com.tw）。IP、單一名稱、住在共用網域、分不出來：回 null，當成外站 */
export function 誰家(主機) {
  const 段 = String(主機 ?? "").toLowerCase().replace(/\.$/, "").split("."); if (段.length < 2 || 段.some((x) => !x) || /^(\d+|0x[0-9a-f]*)$/.test(段.at(-1)) || 段.at(-1).endsWith("]")) return null;
  for (let i = 0; i < 段.length - 1; i++) if (共用網域.has(段.slice(i).join("."))) return null;
  const 要 = 段.at(-1).length === 2 && 國碼分類.has(段.at(-2)) ? 3 : 2; return 段.length < 要 ? null : 段.slice(-要).join(".");
}
/** 從頭到尾只走一遍，切出標籤和文字。註解、程式、樣式裡的東西不當成標籤。壞人寫得再亂也不會越走越慢 */
export function 切標籤(字) {
  const 出 = [], 小 = 字.toLowerCase(), 長 = 字.length; let i = 0;
  while (i < 長) {
    const 開 = 字.indexOf("<", i); if (開 < 0) { 出.push({ 文: 字.slice(i) }); break; }
    if (開 > i) 出.push({ 文: 字.slice(i, 開) });
    if (字.startsWith("<!--", 開)) { const e = 字.indexOf("-->", 開 + 4); if (e < 0) break; i = e + 3; continue; }
    if (!/[a-z/]/.test(小[開 + 1] ?? "")) { i = 開 + 1; continue; }
    let k = 開 + 1, 引 = ""; for (; k < 長; k++) { const c = 字[k]; if (引) { if (c === 引) 引 = ""; } else if (c === '"' || c === "'") 引 = c; else if (c === ">") break; }
    if (k >= 長) break;   // 標籤沒關好：瀏覽器也不會畫，後面不看了
    let n = 開 + 1; while (n < k && !/[\s>]/.test(字[n]) && (字[n] !== "/" || n === 開 + 1)) n++;
    const 名 = 小.slice(開 + 1, n); 出.push({ 名, 屬: 名[0] === "/" ? {} : 屬性(字.slice(n, k)) }); i = k + 1;
    if (/^(script|style|template|noscript|title)$/.test(名)) { const e = 小.indexOf("</" + 名, i); if (e < 0) break; i = e; }
  }
  return 出;
}
/** 網頁原始碼 → 事實（有哪些表單、外站程式、CSP…）。不下判斷 */
export function 看一頁(html, 網址) {
  const 原 = String(html ?? "").slice(0, 原始碼上限), 頁址 = 解析(網址), 流 = 切標籤(原), 標籤 = (名) => 流.filter((x) => x.名 === 名).map((x) => x.屬);
  const 基 = 解析(標籤("base").find((a) => a.href)?.href ?? 頁址?.href, 頁址?.href) ?? 頁址;
  const 程式們 = 標籤("script").filter((a) => a.src).map((a) => ({ 址: 解析(a.src, 基), 驗: Boolean(a.integrity) })).filter((x) => x.址);
  const 零件 = [...程式們.map((x) => x.址), ...標籤("iframe").map((a) => 解析(a.src ?? "", 基)), ...標籤("link").filter((a) => /stylesheet|preload/i.test(a.rel ?? "")).map((a) => 解析(a.href ?? "", 基))].filter(Boolean);
  const 盒們 = []; let 盒 = null;
  for (const x of 流) { if (x.名 === "form" && !盒) 盒們.push((盒 = { a: x.屬, 欄: [], 文: "" })); else if (x.名 === "/form") 盒 = null; else if (盒) { if (x.文 !== undefined) { if (盒.文.length < 4000) 盒.文 += " " + x.文.slice(0, 500); } else if (/^(input|textarea|select)$/.test(x.名) && 盒.欄.length < 300) 盒.欄.push({ 標: x.名, 屬: x.屬 }); } }
  const 表單們 = 盒們.slice(0, 100).map(({ a, 欄, 文 }) => {
    const 話 = `${JSON.stringify(a)} ${欄.map(({ 屬: x }) => [x.name, x.id, x.placeholder, x["aria-label"]].join(" ")).join(" ")} ${文}`.slice(0, 8000), 有 = (f) => 欄.some(({ 標, 屬: x }) => f(x, 標)), 型 = (r) => 有((x) => r.test(x.type ?? ""));
    const 信箱 = 型(/^email$/i) || 有((x) => /e-?mail|信箱|電郵/i.test(`${x.name ?? ""} ${x.placeholder ?? ""}`));
    const 種 = 型(/^password$/i) ? "登入" : 型(/^search$/i) || 有((x) => /^(s|q|query|keyword|search)$/i.test(x.name ?? "")) || /\bsearch\b/i.test(a.role ?? "") ? "搜尋" : 有((x, 標) => 標 === "textarea") || 型(/^tel$/i) || /contact|comment|inquiry|聯絡|聯繫|留言|諮詢|預約|訂位|預訂|reserv|booking/i.test(話) ? "聯絡" : 信箱 || /subscri|newsletter|訂閱|電子報/i.test(話) ? "訂閱" : "其他";
    const 藏 = (x) => /display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(?![.\d])|(left|top)\s*:\s*-\d{3,}/i.test(x.style ?? "") || "hidden" in x;   // 人看不到、卻是一般文字格：這就是陷阱欄位的長相
    const 有碼格 = 有((x) => /captcha|驗證碼|verif(y|ication)_?code/i.test(`${x.name ?? ""} ${x.id ?? ""} ${x.placeholder ?? ""}`));
    const 陷阱 = 有((x, 標) => (標 === "input" && /^(text|email|url|tel|)$/i.test(x.type ?? "") && 藏(x)) || /honey|_gotcha|bot-?field|hp_|^hp$|leave.?(this|blank)/i.test(`${x.name ?? ""} ${x.id ?? ""} ${x.class ?? ""}`)), 票 = 有((x) => /^hidden$/i.test(x.type ?? "") && /csrf|token|nonce|authenticity|ticket|__requestverification/i.test(x.name ?? ""));
    const 送 = a.action ? 解析(a.action, 基) : null, 程式送 = (!("action" in a) && (Object.keys(a).some((k) => /^(on|data-|@|v-|x-|hx-|wire:)/.test(k)) || !欄.some(({ 屬: x }) => x.name))) || /^(javascript:|#)/i.test(a.action ?? "");
    return { 種, 信箱, 陷阱, 票, 有碼格, 寫了方法: "method" in a, 方法: (a.method ?? "get").toLowerCase(), 送: 程式送 ? null : 送 ?? 頁址, 程式送 };
  });
  const 程式話 = 標籤("script").map((a) => JSON.stringify(a)).join(" "); if (/\/portal(\.min)?\.js|@tryghost\/portal|"data-ghost"/i.test(程式話)) 表單們.push({ 種: "訂閱", 信箱: true, 畫的: "Ghost Portal", 程式送: true, 送: null, 方法: "post", 寫了方法: true });
  const CSP = 標籤("meta").find((a) => /^content-security-policy$/i.test(a["http-equiv"] ?? ""))?.content ?? null;
  const 找碼 = 程式話 + " " + 流.filter((x) => x.屬 && (x.屬.class || x.屬["data-sitekey"])).slice(0, 5000).map((x) => `${x.名} ${x.屬.class ?? ""}`).join(" ");
  return { 網址: 頁址, 太長: String(html ?? "").length > 原始碼上限, 程式們, http們: 零件.filter((u) => u.protocol === "http:").map((u) => u.href), 表單們, CSP, 驗證碼: 驗證碼.filter(([r]) => r.test(找碼)).map(([, n]) => n), 金鑰們: SecretScan.scan(原), 像金鑰: [...new Set([...原.matchAll(/\b([a-z_]{0,20}(?:api_?key|secret_?key|client_?secret|access_?token|private_?key))["']?\s{0,3}[:=]\s{0,3}["']([A-Za-z0-9_-]{16,200})["']/gi)].filter((m) => /\d/.test(m[2])).map((m) => `${m[1]}＝${m[2].slice(0, 6)}…`))].slice(0, 5), 像網頁: 流.some((x) => /^(html|head|body|form|div|main|article|p)$/.test(x.名 ?? "")) };
}
const 判們 = {
  G1: (f) => f.網址?.protocol === "http:" && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(f.網址.hostname) ? [["G1.整頁", "WARN", "這個網址是 http 開頭。如果會自動跳到 https 就沒事，不會跳的話，整頁內容和填的資料路上都看得到", "This address starts with http. Fine if it jumps to https by itself; if not, everything on the page and everything typed can be read on the way"]] : f.http們.length ? [["G1.http", "WARN", `用 http 載入：${短(f.http們)}`, `Loaded over http: ${短英(f.http們)}`, [...new Set(f.http們)].map((x) => x.replace(/^http:/, "https:")).join("\n")]] : [["G1.好", "PASS", "這一頁沒看到用 http 載入的東西", "Nothing on this page loads over http"]],
  G2: (f) => f.金鑰們.length ? f.金鑰們.slice(0, 8).map((k) => k.firebase ? ["G2.firebase", "INFO", `Firebase 網頁金鑰 ${k.masked}（Firebase 說可公開）`, `Firebase web key ${k.masked} (public by design, says Firebase)`] : ["G2.金鑰", "FAIL", `網頁裡找到 ${k.name} 金鑰 ${k.masked}`, `Found a ${k.name} ${k.noun} in the page: ${k.masked}`]) : f.像金鑰.length ? [["G2.像", "INFO", `有名字像金鑰的值：${f.像金鑰.join("、")}。分不出是可公開的還是私密的`, `Values named like keys: ${f.像金鑰.join(", ")}. Can't tell public ones from private ones`]] : [["G2.好", "PASS", "這一頁沒看到金鑰。別的頁和程式檔沒有查", "No keys on this page. Other pages and script files were not read"]],
  G3(f) { const 外 = f.程式們.filter((x) => x.址.host !== f.網址?.host), 庫 = /(^|\.)(jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com|esm\.sh|skypack\.dev|bootcdn\.(cn|net)|staticfile\.(org|net))$/i, 沒鎖 = 外.filter((x) => !x.驗 && 庫.test(x.址.hostname) && !/@v?\d+\.\d+\.\d+|\/v?\d+\.\d+\.\d+\//.test(decodeURIComponent(x.址.pathname))), 內建 = 沒鎖.filter((x) => 架站內建.some((y) => y.址.test(x.址.href))), 真沒鎖 = 沒鎖.filter((x) => !內建.includes(x)), 我家 = 誰家(f.網址?.hostname), 剩 = 外.filter((x) => !x.驗 && !沒鎖.includes(x)), 自家 = 剩.filter((x) => 我家 && 誰家(x.址.hostname) === 我家), 沒驗 = 剩.filter((x) => !自家.includes(x));
    const 細 = []; if (真沒鎖.length) 細.push(["G3.沒鎖", "WARN", `沒鎖版本，內容隨時會變：${短(真沒鎖.map((x) => x.址.href))}`, `Not pinned, so the code can change any time: ${短英(真沒鎖.map((x) => x.址.href))}`]);
    if (內建.length) { const 家 = [...new Set(內建.map((x) => 架站內建.find((y) => y.址.test(x.址.href)).名))].join("、"), 件 = 內建.map((x) => x.址.pathname.split("/")[2].replace(/@.*/, "")); 細.push(["G3.架站", "INFO", `${家} 出廠就帶的程式，會自動跟著小版本更新：${短(件)}`, `Built into ${家}; it follows minor updates by itself: ${短英(件)}`]); }
    if (自家.length) 細.push(["G3.自家", "INFO", `從同一個網域（${我家}）載入，看起來是你自己架的：${短(自家.map((x) => x.址.host))}`, `Loaded from the same domain (${我家}), so probably yours: ${短英(自家.map((x) => x.址.host))}`]); if (沒驗.length) 細.push(["G3.沒驗", "INFO", `這些外站的程式可以改你的網頁：${短(沒驗.map((x) => x.址.host))}`, `Scripts from these sites can change your page: ${短英(沒驗.map((x) => x.址.host))}`]); return 細.length ? 細 : [["G3.好", "PASS", 外.length ? "外站程式都有驗證碼" : "沒看到外站程式", 外.length ? "Every third-party script has an integrity hash" : "No third-party scripts seen"]]; },
  G4: (f) => f.CSP == null ? [["G4.沒看到", "UNKNOWN", "網頁裡沒寫 CSP。可能寫在伺服器回應裡，這裡看不到", "No CSP in the page. It may be in the server's response, which can't be seen here"]] : /(default|script)-src[^;]*(\s\*(\s|;|$)|\shttps?:(\s|;|$))/i.test(f.CSP) || !/(default|script)-src/i.test(f.CSP) ? [["G4.太寬", "INFO", "有寫 CSP，但程式來源沒有限制", "There is a CSP, but it does not limit where scripts come from"]] : [["G4.好", "PASS", "網頁裡寫了 CSP", "The page sets a CSP"]],
  G5(f) { const 數 = {}; for (const x of f.表單們) 數[x.種] = (數[x.種] ?? 0) + 1; const k = Object.keys(數), 註 = ["。有些表單是程式後來才畫的，這裡看不到", ". Some forms are drawn later by scripts and can't be seen here"]; return [k.length ? ["G5.有", "INFO", `看到 ${f.表單們.length} 張：${k.map((x) => `${種類字[x][0]} ${數[x]}`).join("、")}${註[0]}`, `${f.表單們.length} seen: ${k.map((x) => `${種類字[x][1]} ${數[x]}`).join(", ")}${註[1]}`] : ["G5.沒有", "INFO", `沒看到表單${註[0]}`, `No forms seen${註[1]}`]]; },
  G6(f) { const 寄 = f.表單們.filter((x) => x.種 === "訂閱" || x.種 === "聯絡"); if (!寄.length) return [["G6.沒表單", "PASS", "這一頁沒看到會寄信的表單", "No form on this page appears to send mail"]];
    return 寄.map((x) => { const 有 = [...f.驗證碼.map((n) => [`驗證碼 ${n}`, `${n} CAPTCHA`]), ...(x.有碼格 ? [["驗證碼格子", "a code field"]] : []), ...(x.陷阱 ? [["陷阱欄位", "a honeypot field"]] : []), ...(x.票 ? [["通行票", "a form token"]] : [])], [名, 英] = 種類字[x.種]; return 有.length ? ["G6.看得到", "INFO", `${名}表單：網頁上看得到${有.map((y) => y[0]).join("、")}。有沒有效要看伺服器`, `${英} form: the page shows ${有.map((y) => y[1]).join(", ")}. Whether it works depends on the server`] : ["G6.看不到", "UNKNOWN", `${名}表單${x.畫的 ? `（${x.畫的}）` : ""}：網頁上看不出有沒有擋機器人。不是說沒有，可能在伺服器那邊擋`, `${英} form${x.畫的 ? ` (${x.畫的})` : ""}: the page doesn't show whether bots are stopped. The server may still do it`, "https://github.com/2738777-ai/agentic-trust-hub/blob/main/door/表單門.md"]; }); },
  G7(f) { const 細 = []; for (const x of f.表單們.filter((y) => y.種 !== "搜尋")) { const [名, 英] = 種類字[x.種]; if (!x.送) { 細.push(["G7.程式送", "UNKNOWN", `${名}表單由程式送出，看不出送到哪`, `${英} form is sent by a script; the destination can't be seen`]); continue; } const 外 = x.送.host !== f.網址?.host;
      if (x.送.protocol === "http:") 細.push(["G7.http", "FAIL", `${名}表單用 http 送出，路上的人看得到內容`, `${英} form is sent over http; anyone on the way can read it`]); if (x.種 === "登入" && x.方法 !== "post") 細.push(x.寫了方法 ? ["G7.密碼寫網址", "FAIL", "登入表單會把密碼寫進網址", "The login form puts the password in the address"] : ["G7.沒寫方法", "WARN", "登入表單沒寫 method。網頁的程式一沒載入好，密碼就會被寫進網址", "The login form has no method. If the page's script fails to load, the password goes into the address"]);
      if (x.種 !== "登入" && x.信箱 && x.方法 === "get") 細.push(["G7.信箱寫網址", "INFO", `${名}表單會把信箱寫進網址，瀏覽紀錄和伺服器紀錄都會留下`, `${英} form puts the email in the address, where history and server logs keep it`]);
      if (外 && x.種 === "登入") 細.push(["G7.密碼外站", "WARN", `密碼送到別的網站：${x.送.host}`, `Passwords are sent to another site: ${x.送.host}`]); else if (外) 細.push(["G7.外站", "INFO", `${名}表單送到 ${x.送.host}`, `${英} form is sent to ${x.送.host}`]); }
    return 細.length ? 細 : [["G7.好", "PASS", f.表單們.length ? "看到的表單都送回自己的網站" : "沒有表單要看", f.表單們.length ? "Every form seen goes back to the site itself" : "No forms to check"]]; },
};
/** 回 { 結果: [{ id, 級, 細: [{ 碼, 級, 字: [中, 英], 修 }] }] }；不像網頁就回 { 錯誤: [中, 英] } */
export function 一般健檢(html, 網址) {
  const u = 解析(網址); if (!u || !/^https?:$/.test(u.protocol)) return { 錯誤: ["網址看不懂", "That address can't be parsed"], 結果: [] };
  const f = 看一頁(html, u.href); if (!f.像網頁) return { 錯誤: ["貼進來的不像網頁原始碼", "That doesn't look like a page's source"], 結果: [] };
  const 結果 = 一般法典.map(({ id }) => { const 細 = 判們[id](f).map(([碼, 級, 中, 英, 抄]) => { if (!一般允許[id].has(級)) throw Error(`${id} 不准出現 ${級}`); const 修 = 一般修法[碼]; if (級 !== "PASS" && id !== "G5" && !修) throw Error(`${碼} 沒有修法`); return { 碼, 級, 字: [中, 英], 修: 修 ? { 說: 修, 抄: 抄 ?? null } : null }; }); return { id, 級: 細.reduce((a, b) => (輕重.indexOf(b.級) > 輕重.indexOf(a) ? b.級 : a), "PASS"), 細 }; });
  return { 網址: u.href, 結果, 要自查: 結果.find((x) => x.id === "G6").細.some((x) => x.碼 === "G6.看不到"), 太長: f.太長 };
}
