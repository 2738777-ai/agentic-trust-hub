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
//  N6 有些名字不用查 DNS 就知道是指回家裡（2026-12-27 第三份考卷；瀏覽器裡查不了 DNS，只能靠這條）：
//     甲 永遠指回本機的公開網域（localtest.me 這類，連同底下所有名字）；
//     乙 把位址寫在名字裡的公開服務（10.0.0.1.nip.io）：裡面的位址在內網就不准，看不出位址也不准，外面的位址照准；
//     丙 只有內部網路才有的名字（.local、.lan、.internal、.corp…，和沒有點的單一名字）。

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
  if (段.slice(0, 4).every((x) => x === 0) && 段[4] === 0xffff && 段[5] === 0) return 轉();   // ::ffff:0:a.b.c.d
  if (段[0] === 0x2002) return `${段[1] >> 8}.${段[1] & 255}.${段[2] >> 8}.${段[2] & 255}`;    // 2002:a.b.c.d::（6to4）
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
  if ((段[0] & 0xfe00) === 0xfc00 || (段[0] & 0xffc0) === 0xfe80 || (段[0] & 0xff00) === 0xff00 || (段[0] & 0xffc0) === 0xfec0) return true;   // fec0::/10 是舊的內網段
  if ((段[0] === 0x64 && 段[1] === 0xff9b && 段[2] === 1) || (段[0] === 0x2001 && 段[1] === 0)) return true;   // 內部用的轉換段、Teredo 隧道：看不出真的去哪，不准
  const 包 = 包著的IPv4(段);
  return 包 != null && 是內網IP(包);
}

/** N6：名字本身就指回家裡。回 true／false（是 IP 的不歸這裡管） */
const 回本機網域 = ["localtest.me", "lvh.me", "vcap.me", "lacolhost.com", "localho.st", "local.gd", "fritz.box"];
const 寫位址網域 = ["nip.io", "sslip.io", "xip.io", "traefik.me"];
const 內部字尾 = ["local", "localdomain", "lan", "internal", "intranet", "corp", "home", "private", "home.arpa"];
const 在底下 = (h, 域) => h === 域 || h.endsWith("." + 域);
export function 名字指回內部(主機) {
  const h = 整理主機(主機);
  if (!h || 是IP(h)) return false;
  if (!h.includes(".") || 內部字尾.some((x) => 在底下(h, x)) || 回本機網域.some((x) => 在底下(h, x))) return true;
  const 域 = 寫位址網域.find((x) => 在底下(h, x)); if (!域) return false;
  const 前 = h.slice(0, -域.length - 1);
  const 四們 = [...前.matchAll(/(?:^|[.-])(\d{1,3})[.-](\d{1,3})[.-](\d{1,3})[.-](\d{1,3})(?=$|[.-])/g)].map((m) => m.slice(1).join("."));
  const 十六 = 前.match(/(?:^|[.-])([0-9a-f]{8})$/)?.[1]; if (十六) 四們.push([0, 2, 4, 6].map((i) => parseInt(十六.slice(i, i + 2), 16)).join("."));
  return !四們.length || 四們.some((ip) => 轉數(ip) == null || 是內網IP(ip));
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
  if (名字指回內部(主機)) return { 可: false, 主機, 原因: `${主機} 是只指向內部的名字`, 英文: `${主機} is a name that points inside` };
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
