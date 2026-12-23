// 萬用插座・內網位址表：哪些位址是「自己的電腦」或「內部網路」，代理不該被騙去碰。
// 起因：2026-12 W3C 的公開 HTML 檢查服務被騙去讀內部機器（伺服器端請求偽造），駭客待了 32 小時。
// 規矩（先訂表，程式照表走；測試 tests/內網.mjs）：
//  N1 網址一律交給標準解析器（瀏覽器和 node 用的同一套）拆出主機名，不自己切字串。
//     這樣「https://壞站#@github.com」「127.1」「0x7f000001」「[::ffff:127.0.0.1]」都會拆成真正要連的主機。
//  N2 本機：localhost（含 *.localhost）、127.0.0.0/8、::1、0.0.0.0。
//  N3 內網：本機＋10/8、172.16/12、192.168/16、169.254/16（雲端中繼資料就在這）、100.64/10、
//     192.0.0/24、198.18/15、224/4、240/4、fc00::/7、fe80::/10、ff00::/8，以及包著 IPv4 的 IPv6（::ffff:、64:ff9b::）。
//  N4 名字要先查 DNS：任何一個答案落在內網就不准（名字看起來正常、背後指向 169.254.169.254 也擋）。
//  N5 查不到、拆不開 → 不准（出事就關門）。

const 四段 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
const 內網段們 = [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 4], ["240.0.0.0", 4],
];
const 轉數 = (ip) => { const m = ip.match(四段); return m && m.slice(1).every((x) => +x <= 255) ? m.slice(1).reduce((a, x) => a * 256 + +x, 0) : null; };
const 段表 = 內網段們.map(([起, 長]) => [轉數(起), 2 ** (32 - 長)]);

/** 去掉中括號、結尾的點，轉小寫 */
export const 整理主機 = (主機) => String(主機 ?? "").toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");

function IPv6轉段(ip) {
  let s = ip;
  const 尾 = s.match(/:(\d{1,3}(?:\.\d{1,3}){3})$/);   // 結尾寫成 IPv4 的樣子
  if (尾) { const n = 轉數(尾[1]); if (n == null) return null; s = s.slice(0, -尾[1].length) + (n >>> 16).toString(16) + ":" + (n & 0xffff).toString(16); }
  const 半 = s.split("::");
  if (半.length > 2) return null;
  const 前 = 半[0] ? 半[0].split(":") : [], 後 = 半.length === 2 && 半[1] ? 半[1].split(":") : [];
  const 補 = 半.length === 2 ? 8 - 前.length - 後.length : 0;
  const 全 = [...前, ...Array(Math.max(補, 0)).fill("0"), ...後];
  if (全.length !== 8 || !全.every((x) => /^[0-9a-f]{1,4}$/.test(x))) return null;
  return 全.map((x) => parseInt(x, 16));
}

/** 是不是 IP 位址（IPv4 四段，或 IPv6） */
export const 是IP = (主機) => { const h = 整理主機(主機); return 轉數(h) != null || (h.includes(":") && IPv6轉段(h) != null); };

/** N2：本機 */
export function 是本機(主機) {
  const h = 整理主機(主機);
  if (h === "localhost" || h.endsWith(".localhost")) return true;
  const n = 轉數(h);
  if (n != null) return n >>> 24 === 127 || n === 0;
  const 段 = h.includes(":") ? IPv6轉段(h) : null;
  if (!段) return false;
  if (段.every((x, i) => x === (i === 7 ? 1 : 0)) || 段.every((x) => x === 0)) return true;
  const 包 = 包著的IPv4(段);
  return 包 != null && 是本機(包);
}
function 包著的IPv4(段) {
  const 轉 = () => `${段[6] >> 8}.${段[6] & 255}.${段[7] >> 8}.${段[7] & 255}`;
  if (段.slice(0, 5).every((x) => x === 0) && 段[5] === 0xffff) return 轉();            // ::ffff:a.b.c.d
  if (段[0] === 0x64 && 段[1] === 0xff9b && 段.slice(2, 6).every((x) => x === 0)) return 轉();   // 64:ff9b::a.b.c.d
  if (段.slice(0, 6).every((x) => x === 0) && (段[6] || 段[7] > 1)) return 轉();         // ::a.b.c.d（舊寫法）
  return null;
}

/** N3：內網（含本機）。不是 IP 的名字回 false（名字要另外查 DNS，見 查目標）。 */
export function 是內網IP(主機) {
  const h = 整理主機(主機);
  if (是本機(h)) return true;
  const n = 轉數(h);
  if (n != null) return n === 0xffffffff || 段表.some(([起, 量]) => n >= 起 && n < 起 + 量);
  const 段 = h.includes(":") ? IPv6轉段(h) : null;
  if (!段) return false;
  if ((段[0] & 0xfe00) === 0xfc00 || (段[0] & 0xffc0) === 0xfe80 || (段[0] & 0xff00) === 0xff00) return true;
  const 包 = 包著的IPv4(段);
  return 包 != null && 是內網IP(包);
}

/** N1：用標準解析器拆出真正要連的主機名；拆不開回 null */
export function 拆主機(網址) {
  try { const u = new URL(網址); return u.hostname ? 整理主機(u.hostname) : null; } catch { return null; }
}

/**
 * N4、N5：一個 http(s) 網址能不能讓代理去開。名字會查 DNS，任何一個答案在內網就不准。
 * 回 { 可: true, 主機 } 或 { 可: false, 原因, 英文 }。
 * 老實話：查完到真的連線之間，對方還是能換 DNS 答案（DNS 重綁）；真正連線的那一關也要擋轉址。
 */
export async function 查目標(網址, { 查DNS } = {}) {
  let u;
  try { u = new URL(網址); } catch { return { 可: false, 原因: "網址拆不開", 英文: "the URL cannot be parsed" }; }
  if (!["http:", "https:"].includes(u.protocol)) return { 可: false, 原因: "只准 http 或 https", 英文: "only http(s) is allowed" };
  if (u.username || u.password) return { 可: false, 原因: "網址裡不准夾帳號密碼", 英文: "credentials inside the URL are not allowed" };
  const 主機 = 整理主機(u.hostname);
  if (是內網IP(主機)) return { 可: false, 主機, 原因: `目標是自己的電腦或內部網路（${主機}）`, 英文: `the target is this machine or an internal network (${主機})` };
  if (是IP(主機)) return { 可: true, 主機 };
  let 答案們;
  try {
    查DNS ??= async (h) => (await (await import("node:dns/promises")).lookup(h, { all: true, verbatim: true })).map((x) => x.address);
    答案們 = await 查DNS(主機);
  } catch { return { 可: false, 主機, 原因: `查不到 ${主機} 的位址`, 英文: `could not resolve ${主機}` }; }
  if (!答案們?.length) return { 可: false, 主機, 原因: `查不到 ${主機} 的位址`, 英文: `could not resolve ${主機}` };
  const 壞 = 答案們.find(是內網IP);
  if (壞) return { 可: false, 主機, 原因: `${主機} 指向內部網路（${壞}）`, 英文: `${主機} points to an internal address (${壞})` };
  return { 可: true, 主機 };
}
