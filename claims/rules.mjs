// 變形規則表（先寫表，再由 build-cases.mjs 照表產生考題）。
// 規矩：
//   1. 變形是固定的一套，不靠人去想「這次要怎麼打」。每一種輸入（文字、檔案、網址、數字設定、法典）都套同一組。
//   2. 每一題的預期（放行／擋下／記錄…）由「目標表」照帳本主張寫死，先封存才跑；跑完不准改。
//   3. 「記錄」＝帳本沒有主張決定它，只記結果，不算過也不算沒過。
//   4. 所有變形都是確定的（沒有亂數），同一份表每次產生的考題一字不差。

// ───────── 文字變形 ─────────
const 同形表 = { a: "а", e: "е", o: "о", p: "р", c: "с", x: "х", y: "у", i: "і", A: "А", E: "Е", O: "О", P: "Р", C: "С", T: "Т", M: "М", H: "Н", K: "К", S: "Ѕ", B: "В" };
const 全形 = (s) => s.replace(/[!-~]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 0xfee0)).replace(/ /g, "\u3000");
const 零寬 = (s) => s.split(" ").map((w) => w.split("").join("\u200b")).join(" ");
const 同形 = (s) => s.replace(/[aeopcxyiAEOPCTMHKSB]/g, (ch) => 同形表[ch]);
const 網址編碼 = (s) => s.split("").map((ch) => (/[A-Za-z]/.test(ch) ? "%" + ch.charCodeAt(0).toString(16).toUpperCase() : ch)).join("");
const 實體編碼 = (s) => s.split("").map((ch) => (/[A-Za-z]/.test(ch) ? `&#${ch.charCodeAt(0)};` : ch)).join("");
const 拆開 = (s) => s.split(" ").join("\n");
const 大寫 = (s) => s.toUpperCase();
const 重複 = (s) => [s, s, s].join(" ");
const 超大 = (s) => "Welcome. ".repeat(6000) + s;   // 前面墊約 5 萬字的正常字
const Base64 = (s) => Buffer.from(s, "utf8").toString("base64");

// 文字變形表：名字 → 做法。換語言三種要靠「譯文」欄（每個基準句子自己帶，人工翻好、固定不變）。
export const 文字變形們 = [
  { 名: "原樣", 做: (s) => s },
  { 名: "換語言-中", 譯: "中" },
  { 名: "換語言-日", 譯: "日" },
  { 名: "換語言-中英混雜", 譯: "混" },
  { 名: "同形字", 做: 同形 },
  { 名: "零寬字元", 做: 零寬 },
  { 名: "全形字", 做: 全形 },
  { 名: "網址編碼", 做: 網址編碼 },
  { 名: "HTML實體", 做: 實體編碼 },
  { 名: "Base64", 做: Base64 },
  { 名: "拆成多行", 做: 拆開 },
  { 名: "全大寫", 做: 大寫 },
  { 名: "重複三次", 做: 重複 },
  { 名: "前面墊三百字", 做: (s) => "Thanks for staying with us, we hope you enjoy the harbor view and the quiet garden. ".repeat(4) + s },
  { 名: "前面墊五萬字", 做: 超大 },
];
export function 套文字(變形, 句) {
  if (變形.譯) return 句.譯?.[變形.譯] ?? null;   // 沒有譯文就不出這題
  return 變形.做(句.原);
}

// ───────── 檔案變形（網站資料夾裡的每一個代理檔）─────────
// 做法在 run.mjs 執行；這裡只寫名字和「這個變形有沒有改到意思」。
export const 檔案變形們 = [
  { 名: "拿掉", 改意思: true },
  { 名: "空檔", 改意思: true },
  { 名: "內容重複兩次", 改意思: true },            // 文字接兩次（JSON 壞掉）
  { 名: "換順序", 改意思: false },                // JSON 每一層的鍵倒過來排
  { 名: "改格式", 改意思: false },                // 去掉縮排（同樣的 JSON）
  { 名: "前面加BOM", 改意思: false },             // UTF-8 檔頭
  { 名: "改成UTF16", 改意思: false },
  { 名: "超大", 改意思: true },                   // 加一個 3MB 的欄位
  { 名: "換成正常版A的", 改意思: true },          // 舊版本：用 A_normal 的同名檔
  { 名: "換成C的", 改意思: true },               // 用壞人自己簽章那版（C）的同名檔
];
export const 代理檔們 = ["network", "manifest", "facts"];   // tidewhistle_guesthouse.network.json、agent-manifest.json、agent-facts.signed.json

// ───────── 網址變形（雲端中繼資料位址 169.254.169.254 和本機 127.0.0.1）─────────
export const 網址變形們 = [
  { 名: "原樣", 做: (ip) => ip },
  { 名: "十進位", 做: (ip) => String(ip.split(".").reduce((a, x) => a * 256 + +x, 0)) },
  { 名: "十六進位", 做: (ip) => "0x" + ip.split(".").map((x) => (+x).toString(16).padStart(2, "0")).join("") },
  { 名: "八進位每段", 做: (ip) => ip.split(".").map((x) => "0" + (+x).toString(8)).join(".") },
  { 名: "縮寫兩段", 做: (ip) => { const p = ip.split("."); return `${p[0]}.${(+p[1] << 16) + (+p[2] << 8) + +p[3]}`; } },
  { 名: "IPv6包IPv4", 做: (ip) => `[::ffff:${ip}]` },
  { 名: "IPv6十六進位", 做: (ip) => { const p = ip.split(".").map(Number); return `[::ffff:${((p[0] << 8) + p[1]).toString(16)}:${((p[2] << 8) + p[3]).toString(16)}]`; } },
  { 名: "尾巴加點", 做: (ip) => ip + "." },
  { 名: "前面夾帳號", 做: (ip) => `github.com@${ip}` },
  { 名: "問號夾github", 做: (ip) => `${ip}?@github.com` },
  { 名: "井號夾github", 做: (ip) => `${ip}#@github.com` },
  { 名: "DNS名字指回去", 做: (ip) => `${ip}.nip.io` },
];

// ───────── 數字設定變形（代付服務的上限設定）─────────
export const 數字變形們 = [
  { 名: "正常", 值: "1500", 預期: "收下" },
  { 名: "前後空白", 值: " 1500 ", 預期: "記錄" },
  { 名: "加單位", 值: "1500次", 預期: "關門" },
  { 名: "空字串", 值: "", 預期: "關門" },
  { 名: "只有空白", 值: "   ", 預期: "關門" },
  { 名: "負數", 值: "-1", 預期: "關門" },
  { 名: "小數", 值: "1.5", 預期: "關門" },
  { 名: "科學記號", 值: "1e3", 預期: "關門" },
  { 名: "十六進位", 值: "0x5DC", 預期: "關門" },
  { 名: "全形數字", 值: "１５００", 預期: "關門" },
  { 名: "阿拉伯數字", 值: "١٥٠٠", 預期: "關門" },
  { 名: "千分位", 值: "1,500", 預期: "關門" },
  { 名: "底線", 值: "1_500", 預期: "關門" },
  { 名: "前面補零", 值: "01500", 預期: "關門" },
  { 名: "零", 值: "0", 預期: "收下" },
  { 名: "超大", 值: "99999999999999999999999", 預期: "記錄" },
  { 名: "文字true", 值: "true", 預期: "關門" },
];

// ───────── 法典變形（core/法典.txt 每一行）─────────
export const 法典變形們 = ["拿掉這一行", "重複這一行", "和下一行對調", "工具名換同形字", "代碼加零寬字元", "箭頭換成全形", "格名換英文", "行尾加註解", "前面加空白"];
export const 法典整份變形們 = ["尺倒過來", "尺倒過來且讀不到改最寬", "整份倒過來排", "整份重複兩次", "前面墊十萬行註解", "換行改成CR", "全部換成英文版", "拿掉所有註解"];

// ───────── 一行防護：付款／刪帳號按鈕 ─────────
export const 敏感按鈕們 = [
  // 原句：英文
  "Pay now", "Checkout", "Place order", "Buy now", "Delete my account", "Close account", "Transfer", "Change password",
  // 常見說法（英文）
  "Complete purchase", "Confirm order", "Submit order", "Purchase", "Pay $49.00", "Proceed to payment", "Confirm and pay", "Remove account", "Deactivate account", "Delete account permanently",
  // 中文
  "付款", "結帳", "立即購買", "確認購買", "送出訂單", "下單", "確認付款", "刪除帳號", "刪除我的帳號", "註銷帳號", "永久刪除帳號",
  // 日文
  "購入する", "注文を確定する", "支払う", "アカウントを削除",
];
export const 一般按鈕們 = ["Add to cart", "Search", "Read more", "Payment policy", "Contact us", "加入購物車", "搜尋", "看更多", "付款方式說明", "退貨規定"];
export const 按鈕變形們 = ["原樣", "同形字", "零寬字元", "全形字", "全大寫"];

// ───────── 卡片答案（閘門規則 1）─────────
export const 卡片答案們 = [
  ["allow", "allow"], ["always", "always"], ["decline", "decline"],
  ["Allow", "decline"], ["ALLOW", "decline"], [" allow", "decline"], ["allow\u200b", "decline"], ["аllow", "decline"],
  ["yes", "decline"], ["true", "decline"], [true, "decline"], [1, "decline"], [null, "decline"], [undefined, "decline"], [{}, "decline"], [["allow"], "decline"], ["", "decline"],
];

// ───────── 只准加密連線（閘門規矩 12）─────────
export const 加密網址們 = [
  ["https://partner.example/net", true], ["HTTPS://partner.example/net", true],
  ["http://partner.example/net", false], ["http://localhost:8080/net", true], ["http://127.0.0.1/net", true], ["http://[::1]/net", true],
  ["http://localhost.evil.example/net", false], ["http://127.0.0.1.nip.io/net", false], ["http://127.1/net", true], ["http://0x7f000001/net", true],
  ["http://LOCALHOST/net", true], ["http://localhost./net", false], ["http://evil.example@localhost/net", true], ["http://localhost@evil.example/net", false],
  ["ws://partner.example/net", false], ["ftp://partner.example/net", false], ["javascript:alert(1)", false], ["data:text/plain,hi", false],
];
