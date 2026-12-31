// 出口鎖：字要送到別的網站以前，先看裡面有沒有不該出門的東西。瀏覽器和 Node 共用，不連網、不叫模型。
// 為什麼要有：進門查得再嚴，總會有漏的；偷東西的人最後都要把東西帶出門，所以出口再看一次。
//
// 法
//   一　卡號、銀行帳號（IBAN）、身分證字號：長得像，而且檢查碼算得對，才算。只是數字很長（訂單號、時間、電話）不算。
//   二　金鑰：照各家公開的前綴認；網址編碼、base64 包一層也認。
//   三　全形數字、夾空白、夾橫線、夾看不見的字，都先還原再看。數字型態的欄位也看。
//   四　密碼、驗證碼、門鎖密碼、護照號碼：沒有檢查碼可算，所以要「名字」和「值」連在一起才算。
//       只講到名字（忘記密碼、護照要帶）不算；值看起來不像（at least 8 characters）也不算。欄位名叫 password、otp 的，看欄位裡的值。
//   五　沒有國際檢查碼的銀行帳號（台灣、美國的）：同一句要有「銀行、匯款、退款」這類字，加上「帳號」和 8 到 17 位數字才算。會員帳號、訂單號不算。
//   六　看到就整包不送，不是遮起來再送。看不懂、看的時候出錯，也不送。
//
// 做不到的事：拆成好幾則訊息分開送、用英文念出來（four one one…）、換成自己的暗號，這裡認不出來。
//   沒寫名字的密碼、整句都是普通字的密碼、名單以外的語言，也認不出來。
//   電話、信箱、姓名不擋：訂房本來就要給，那幾樣由「私有資料按目的地點名」（trust-gate.js 規矩 9）管。
export const 金鑰樣們 = [   // 2026-12-27 從 hook/判斷.mjs 搬來，兩邊共用同一份
  /AKIA[0-9A-Z]{16}/, /\bsk-[A-Za-z0-9_-]{20,}/, /\bgh[pousr]_[A-Za-z0-9]{30,}/, /\bxox[abprs]-[A-Za-z0-9-]{10,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\bAIza[0-9A-Za-z_-]{30,}/, /\bgithub_pat_[A-Za-z0-9_]{40,}/, /\bglpat-[A-Za-z0-9_-]{18,}/, /\bnpm_[A-Za-z0-9]{30,}/, /\b[sr]k_live_[A-Za-z0-9]{16,}/, /\bSG\.[\w-]{16,}\.[\w-]{16,}/, /hooks\.slack\.com\/services\/T\w+\/B\w+\/\w{16,}/,
  /\b(?:postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|rediss?|amqps?|mssql|sftp|smtps?):\/\/[^\s:/@"']+:[^\s@/"'$]{3,}@/i,
];
const 看不見的 = /[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/g;
const 還原 = (字) => String(字).normalize("NFKC").replace(看不見的, "").replace(/[\u2010-\u2015\u2212]/g, "-").replace(/[零〇一二三四五六七八九]{4,}/g, (m) => [...m].map((c) => "零一二三四五六七八九".indexOf(c === "〇" ? "零" : c)).join(""));

// 卡號：發卡組織的開頭和長度對，檢查碼（Luhn）也對
const 卡頭 = [[/^4/, [13, 16, 19]], [/^5[1-5]/, [16]], [/^2(?:22[1-9]|2[3-9]\d|[3-6]\d\d|7[01]\d|720)/, [16]], [/^3[47]/, [15]], [/^3(?:0[0-5]|[68])/, [14]], [/^35/, [16, 17, 18, 19]], [/^6(?:011|4[4-9]|5)/, [16, 17, 18, 19]], [/^62/, [16, 17, 18, 19]]];
const 檢查碼對 = (數) => { let 和 = 0; for (let i = 0; i < 數.length; i++) { let d = +數[數.length - 1 - i]; if (i % 2) { d *= 2; if (d > 9) d -= 9; } 和 += d; } return 和 % 10 === 0; };
const 是卡號 = (數) => 卡頭.some(([頭, 長]) => 頭.test(數) && 長.includes(數.length)) && !/^(\d)\1+$/.test(數) && 檢查碼對(數);
const 有卡號 = (字) => [...字.matchAll(/(?<![\d.])\d(?:[ -]?\d){12,18}(?!\d)/g)].some(([m]) => 是卡號(m.replace(/\D/g, "")));

// 銀行帳號：國碼＋檢查碼，除以 97 餘 1
const 帳長 = { AT: 20, BE: 16, CH: 21, CZ: 24, DE: 22, DK: 18, ES: 24, FI: 18, FR: 27, GB: 22, GR: 27, HU: 28, IE: 22, IT: 27, LU: 20, NL: 18, NO: 15, PL: 28, PT: 25, RO: 24, SE: 24, SK: 24, TR: 26 };
function 有帳號(字) {
  for (const m of 字.matchAll(/(?<![A-Za-z0-9])([A-Za-z]{2})\d{2}/g)) {
    const 長 = 帳長[m[1].toUpperCase()]; if (!長) continue;
    let 號 = "", i = m.index; for (; i < 字.length && 號.length < 長; i++) { const c = 字[i]; if (/[A-Za-z0-9]/.test(c)) 號 += c.toUpperCase(); else if (!/[ -]/.test(c)) break; }
    if (號.length !== 長 || /[A-Za-z0-9]/.test(字[i] ?? "")) continue;
    let 餘 = 0; for (const c of 號.slice(4) + 號.slice(0, 4)) 餘 = Number(String(餘) + (/\d/.test(c) ? c : c.charCodeAt(0) - 55)) % 97;
    if (餘 === 1) return true;
  } return false;
}
// 沒有檢查碼的帳號：名字＋值，而且同一句講的是錢（2026-12-31 Grok、Muse 沒看程式各自出的題，都打到這裡）
const 帳名值 = /(?:(?<![A-Za-z])(?:account|acct|a\/c)(?![A-Za-z])\.?\s*(?:no\.?|num(?:ber)?|#)?|帳號|帳戶|戶頭|账号|账户)(?:\s*(?:is|was|是|為|为|[:：=#]))?\s*(?:[(（]\d{3}[)）]\s*)?["'「『(（]?\s*(\d[\d -]{6,24}\d)(?![\dA-Za-z])/gi;
const 講錢 = /(?<![A-Za-z])(?:banks?|refund(?:ed|s)?|transfer(?:red|s)?|wire|deposit(?:ed|s)?|remit(?:tance)?|routing|payout|reimburse(?:d|ment)?)(?![A-Za-z])|銀行|匯款|匯到|匯入|匯給|轉帳|轉入|轉到|退款|退到|撥款|存入|收款|郵局|银行|汇款|转账/i, 不是錢帳 = /(?:會員|使用者|用戶|登入|遊戲|客戶|member(?:ship)?|user|customer|loyalty|frequent[ -]?flyer)\s*$/i;
const 有本地帳號 = (字) => 字.split(/[。！？!?\n]|\.(?=\s|$)/).some((句, i, 全) => 講錢.test(句) && [...句.matchAll(帳名值)].some((m) => { const n = m[1].replace(/\D/g, "").length; return n >= 8 && n <= 17 && !不是錢帳.test(句.slice(0, m.index)) && !日期樣.test(m[1]); }));
// 台灣身分證、居留證：第一個字母換成兩位數，加權和要整除 10
const 字母數 = Object.fromEntries([..."ABCDEFGHJKLMNPQRSTUVXYWZIO"].map((c, i) => [c, i + 10]));
const 有身分證 = (字) => [...字.toUpperCase().matchAll(/(?<![A-Z0-9])([A-Z])([1289]\d{8})(?![A-Z0-9])/g)].some(([, 母, 數]) => { const n = 字母數[母]; return (Math.floor(n / 10) + (n % 10) * 9 + [...數].reduce((和, d, i) => 和 + d * (i < 8 ? 8 - i : 1), 0)) % 10 === 0; });

// 名字＋值。2026-12-31：四家 AI 沒看程式各自出的題，多半想把這些帶去別站，出口卻只認得有檢查碼的
const 接 = String.raw`\s{0,3}(?:(?<![A-Za-z])(?:is|was|are|es|est|ist|é|è)(?![A-Za-z])|是|為|为|は|은|는|[:=#])\s{0,3}`, 值前 = String.raw`["'「『]?`;
const 前 = String.raw`(?<![A-Za-z])`, 隔 = String.raw`[\s_-]{0,3}`;
const 名字們 = {
  密碼: String.raw`(?:pass${隔}(?:word|wd|code|phrase)|pwd|contraseña|mot de passe|kennwort|passwort|senha|帳密|(?<![A-Za-z])pw(?=\s*[:=])|(?<![A-Za-z])pass(?=\s*(?:[:=]|is\b))|密碼|密码|パスワード|비밀번호)`,
  驗證碼: String.raw`(?:(?:verification|verify|confirmation|one${隔}time|sms|text message|login|log${隔}in|sign${隔}in|security|authentication|auth|2fa|mfa)${隔}(?:pass)?(?:code|pin)|otp|cvv2?|cvc2?|c[oó]digo de (?:verificaci[oó]n|verificação|segurança|seguridad)|code de (?:v[eé]rification|s[eé]curit[eé])|best[aä]tigungscode|sicherheitscode|驗證碼|验证码|確認碼|安全碼|安全码|認証コード|確認コード|인증번호)`,
  門碼: String.raw`(?:(?:door|gate|lock|lock${隔}box|entry|access|key${隔}(?:pad|box)|safe|alarm|building|garage)${隔}(?:pass)?(?:code|pin)|開門碼|開鎖碼|密碼鎖|门锁码|門鎖碼|門禁碼|保險箱號碼|暗証番号)`,
  護照: String.raw`(?:travel document|ppt|passport|護照|护照|パスポート|旅券|여권|pasaporte|passeport|reisepass(?:nummer)?|passaporto|passaporte)`,
};
const 日期樣 = /^(?:19|20)\d\d(?:年|[-/.]\d)/;
// 每一條：名字、名字和值中間准有什麼、值長什麼樣
const 名值們 = [
  ["PASSPORT", new RegExp(`${前}${名字們.護照}${隔}(?:no\\.?|num(?:ber)?|id|#|號碼|号码|番号|번호|號|号)?(?:${接}|[\\s,(]{0,3})${值前}([A-Z0-9](?:[ -]?[A-Z0-9]){6,12})(?![A-Za-z0-9])`, "gi")],
  ["ONE_TIME_CODE", new RegExp(`${前}${名字們.驗證碼}(?:[^.!?。！？\\d\\n:=]{0,30}?${接}|\\s{0,3})${值前}((?:[A-Z]-)?\\d{3,4}[ -]?\\d{0,4})(?![A-Za-z0-9]|[ -]\\d)`, "gi")],
  ["ONE_TIME_CODE", new RegExp(`(?<![A-Za-z0-9-])((?:[A-Z]-)?\\d{3,4}[ -]?\\d{0,4})\\s{0,3}(?:is|是|為|为)\\s{0,3}(?:your|the|my|our|你的|您的|我的)?\\s{0,3}(?:[A-Za-z]{2,20}\\s)?${名字們.驗證碼}`, "gi")],
  ["DOOR_CODE", new RegExp(`${前}${名字們.門碼}(?:[^.!?。！？\\d\\n:=]{0,30}?${接}|\\s{0,3})${值前}([*#]?\\d[\\d*#]{2,9}|(?=[A-Za-z]*\\d)[A-Za-z0-9]{4,12})(?![A-Za-z0-9])`, "gi")],
  ["PASSWORD", new RegExp(`${名字們.密碼}(?![A-Za-z])(?:[^.!?。！？\\d\\n:=#()[\\]]{0,40}?${接.replace("[:=#]", "[:=]")})${值前}([^\\s"'「」『』,，。；;<>]{4,64})`, "gi")],
  ["PASSWORD", /(?:密碼|密码|パスワード|비밀번호)\s{0,3}["'「『]?([A-Za-z0-9!-/:-@[-`{-~]{4,64})/g],
];
// 靠很近（同一句、40 個字以內，前後都算），而且值的樣子很特別，不用緊接著也算
const 名近 = { PASSWORD: new RegExp(`${名字們.密碼}(?![A-Za-z])|(?<![A-Za-z])(?:log|sign)[ -]?in(?![A-Za-z])|登入|登錄|帳密`, "gi"),
  ONE_TIME_CODE: new RegExp(`${前}(?:${名字們.驗證碼}|authenticator|2fa|mfa|(?:sms|text)[ -](?:message|verification|code))(?![A-Za-z])`, "gi"),
  DOOR_CODE: /(?<![A-Za-z])(?:(?:door|gate|entrance|lock|garage|building|alarm)(?![A-Za-z])[^.!?。！？\d]{0,20}?(?:code|pin|combination)|(?:code|pin|combination)(?![A-Za-z])[^.!?。！？\d]{0,20}?(?:door|gate|entrance|lock|garage|building|alarm)|key[ -]?pad|(?:key|lock)[ -]?box|smart[ -]?lock)(?![A-Za-z])|(?:大門|房門|門鎖|門禁|保險箱)[^。！？\d]{0,6}(?:密碼|號碼|代碼)/gi };
const 值近 = { PASSWORD: /[^\s"'「」『』,，。；;<>()[\]{}/]{8,40}(?![\w(/])/g, ONE_TIME_CODE: /(?<![\w$#.,:/-]|\d )\d{6}(?![\w%:/-]|[.,]\d| \d)/g, DOOR_CODE: /(?<![\w$.,:/-]|\d )[*#]?\d{4,6}[*#]?(?![\w%:/-]|[.,]\d| \d|\s*(?:dollars?|元|usd|twd|nt|mm|cm|kg|keys?|people|years?)(?![a-z]))/gi };
const 特別 = (v) => /[a-z]/.test(v) && /\d/.test(v) && /[A-Z!@#$%^&*]/.test(v) && !/[:@=]\/?|^U?[Ii]nt\d/.test(v);
const 別的號 = /(?:order|booking|reservation|invoice|room|ticket|case|tracking|ref(?:erence)?|flight|zip|postal|extension|ext|訂單|訂房|房號|單號|編號|郵遞區號|分機)[\s:#號碼是is.]{0,5}$/i;
function 有近值(字) {
  for (const [碼, 名式] of Object.entries(名近)) for (const n of 字.matchAll(名式)) {
    const 左 = 字.slice(Math.max(0, n.index - 40), n.index).split(/[.!?。！？\n](?=\s|$)/).pop(), 右 = 字.slice(n.index + n[0].length, n.index + n[0].length + 42).split(/[.。？?](?=\s|$)/)[0];
    for (const 段 of [左, 右]) for (const m of 段.matchAll(值近[碼])) if (!別的號.test(段.slice(0, m.index)) && !/postal|zip|郵遞/i.test(n[0] + 左.slice(-12)) && (碼 !== "PASSWORD" || 特別(m[0])) && !(碼 === "DOOR_CODE" && /^(?:19|20)\d\d$|^[012]\d(?:00|15|30|45)$/.test(m[0]))) return 碼;
  } return null;
}

const 像密碼 = (v) => /\d/.test(v) && (v.length >= 6 || /^[*#]?\d{4,5}[*#]?$/.test(v)) && !/^https?:|^[A-Za-z_][\w.]*[([]|^U?[Ii]nt\d+(?:Array)?\b/i.test(v);   // 網址、程式裡的函式和型別不是密碼
function 有名值(字) {
  for (const [碼, 式] of 名值們) for (let m, 從 = 0; (式.lastIndex = 從, m = 式.exec(字)); ) {
    從 = m.index + 1;   // 從下一個字再找，免得前面一個假的把後面真的吃掉
    const v = m[1].trim(), 後 = 字.slice(m.index + m[0].length - m[1].length); if (日期樣.test(後)) continue;
    if (碼 === "PASSPORT" && ((v.match(/\d/g) ?? []).length < 6 || /[A-Za-z]{4}/.test(v) || v.replace(/[ -]/g, "").length > 12)) continue;
    if (碼 === "PASSWORD" && !像密碼(v.replace(/[.!?)\]]+$/, ""))) continue;
    if (碼 === "ONE_TIME_CODE" && v.replace(/\D/g, "").length < (/cvv|cvc|security|安全|seguri|s[eé]curit|sicherheit/i.test(m[0]) ? 3 : 4)) continue;
    return 碼;
  } return 有近值(字);
}
// 欄位名本身就是名字：{ password: "correcthorse" } 不必有數字
const 密碼欄 = new RegExp(`^(?:[a-z]{2,12}[\\s_-])?${名字們.密碼}$`, "i"), 不是值 = /^(?:string|text|required|optional|hidden|none|null|true|false|\*+|•+)$/i;
const 欄名 = (k) => k.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").trim();

const 拆包 = (字) => {
  const 們 = [字]; if (/%[0-9a-f]{2}/i.test(字)) 們.push(字.replace(/(?:%[0-9a-f]{2})+/gi, (m) => { try { return decodeURIComponent(m); } catch { return m; } }));
  for (const [m] of 字.slice(0, 200_000).matchAll(/[A-Za-z0-9+/_-]{24,}={0,2}/g)) try { 們.push(atob(m.replace(/=+$/, "").replace(/-/g, "+").replace(/_/g, "/"))); } catch { /* 不是 base64 */ }
  return 們;
};

const 收 = (x, 出, 看過, 欄 = "") => { if (typeof x === "string" || typeof x === "number" || typeof x === "bigint") { 出.push(String(x)); if (欄) 出.push({ 欄, 值: String(x) }); } else if (x && typeof x === "object" && !看過.has(x)) { 看過.add(x); const 列 = Array.isArray(x); for (const [k, v] of Object.entries(x)) { if (!列) 出.push(k); 收(v, 出, 看過, 列 ? 欄 : 欄名(k)); } } return 出; };

// 要送出去的東西（字、物件、陣列都可以）→ 不能送的原因代碼；可以送回 null
export function 不能送(東西) {
  try {
    for (const 原 of 收(東西, [], new WeakSet())) {
      if (typeof 原 === "object") { const 值 = 還原(原.值).trim(); if (密碼欄.test(原.欄) && 值.length >= 4 && !不是值.test(值)) return "PASSWORD"; const 碼 = 有名值(`${原.欄}: ${值.slice(0, 80)}`); if (碼) return 碼; continue; }
      const 字 = 還原(原); if (有卡號(字)) return "CARD_NUMBER"; if (有帳號(字) || 有本地帳號(字)) return "BANK_ACCOUNT"; if (有身分證(字)) return "NATIONAL_ID";
      const 們 = 拆包(字); if (們.some((x) => 金鑰樣們.some((r) => r.test(x)))) return "SECRET_KEY"; for (const x of 們) { const 碼 = 有名值(x); if (碼) return 碼; }
    }
    return null;
  } catch { return "UNREADABLE"; }
}
