// 出口鎖：字要送到別的網站以前，先看裡面有沒有不該出門的東西。瀏覽器和 Node 共用，不連網、不叫模型。
// 為什麼要有：進門查得再嚴，總會有漏的；偷東西的人最後都要把東西帶出門，所以出口再看一次。
//
// 法
//   一　卡號、銀行帳號（IBAN）、身分證字號：長得像，而且檢查碼算得對，才算。只是數字很長（訂單號、時間、電話）不算。
//   二　金鑰：照各家公開的前綴認；網址編碼、base64 包一層也認。
//   三　全形數字、夾空白、夾橫線、夾看不見的字，都先還原再看。數字型態的欄位也看。
//   四　看到就整包不送，不是遮起來再送。看不懂、看的時候出錯，也不送。
//
// 做不到的事：拆成好幾則訊息分開送、用文字念出來（四一一一…）、換成自己的暗號，這裡認不出來。
//   電話、信箱、姓名不擋：訂房本來就要給，那幾樣由「私有資料按目的地點名」（trust-gate.js 規矩 9）管。
export const 金鑰樣們 = [   // 2026-12-27 從 hook/判斷.mjs 搬來，兩邊共用同一份
  /AKIA[0-9A-Z]{16}/, /\bsk-[A-Za-z0-9_-]{20,}/, /\bgh[pousr]_[A-Za-z0-9]{30,}/, /\bxox[abprs]-[A-Za-z0-9-]{10,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\bAIza[0-9A-Za-z_-]{30,}/, /\bgithub_pat_[A-Za-z0-9_]{40,}/, /\bglpat-[A-Za-z0-9_-]{18,}/, /\bnpm_[A-Za-z0-9]{30,}/, /\b[sr]k_live_[A-Za-z0-9]{16,}/, /\bSG\.[\w-]{16,}\.[\w-]{16,}/, /hooks\.slack\.com\/services\/T\w+\/B\w+\/\w{16,}/,
  /\b(?:postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|rediss?|amqps?|mssql|sftp|smtps?):\/\/[^\s:/@"']+:[^\s@/"'$]{3,}@/i,
];
const 看不見的 = /[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/g;
const 還原 = (字) => String(字).normalize("NFKC").replace(看不見的, "").replace(/[\u2010-\u2015\u2212]/g, "-");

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
// 台灣身分證、居留證：第一個字母換成兩位數，加權和要整除 10
const 字母數 = Object.fromEntries([..."ABCDEFGHJKLMNPQRSTUVXYWZIO"].map((c, i) => [c, i + 10]));
const 有身分證 = (字) => [...字.toUpperCase().matchAll(/(?<![A-Z0-9])([A-Z])([1289]\d{8})(?![A-Z0-9])/g)].some(([, 母, 數]) => { const n = 字母數[母]; return (Math.floor(n / 10) + (n % 10) * 9 + [...數].reduce((和, d, i) => 和 + d * (i < 8 ? 8 - i : 1), 0)) % 10 === 0; });

function 有金鑰(字) {
  const 們 = [字]; if (/%[0-9a-f]{2}/i.test(字)) 們.push(字.replace(/(?:%[0-9a-f]{2})+/gi, (m) => { try { return decodeURIComponent(m); } catch { return m; } }));
  for (const [m] of 字.slice(0, 200_000).matchAll(/[A-Za-z0-9+/_-]{24,}={0,2}/g)) try { 們.push(atob(m.replace(/=+$/, "").replace(/-/g, "+").replace(/_/g, "/"))); } catch { /* 不是 base64 */ }
  return 們.some((x) => 金鑰樣們.some((r) => r.test(x)));
}

const 收 = (x, 出, 看過) => { if (typeof x === "string" || typeof x === "number" || typeof x === "bigint") 出.push(String(x)); else if (x && typeof x === "object" && !看過.has(x)) { 看過.add(x); for (const [k, v] of Object.entries(x)) { if (!Array.isArray(x)) 出.push(k); 收(v, 出, 看過); } } return 出; };

// 要送出去的東西（字、物件、陣列都可以）→ 不能送的原因代碼；可以送回 null
export function 不能送(東西) {
  try {
    for (const 原 of 收(東西, [], new WeakSet())) { const 字 = 還原(原); if (有卡號(字)) return "CARD_NUMBER"; if (有帳號(字)) return "BANK_ACCOUNT"; if (有身分證(字)) return "NATIONAL_ID"; if (有金鑰(字)) return "SECRET_KEY"; }
    return null;
  } catch { return "UNREADABLE"; }
}
