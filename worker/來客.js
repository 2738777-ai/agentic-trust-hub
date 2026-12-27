// 代付服務與名冊共用：來的是誰（規矩 15）、送來的東西多大（規矩 16）
// 規矩 15：一個人算一次。IPv6 一戶人家就有一整段（/64）位址，隨便換；照整串位址算，等於沒有每人上限。
//   所以 IPv6 只看前四段；同一個位址的不同寫法、包在 IPv6 裡的 IPv4，都算同一個。拆不開、沒有位址 → null（關門）。
export function 算同一人(原) {
  let s = String(原 ?? "").trim().toLowerCase();
  if (!s || s.length > 60) return null;
  const 四 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
  if (四.test(s)) return s.match(四).slice(1).every((x) => +x <= 255) ? s.split(".").map(Number).join(".") : null;
  try { s = new URL(`http://[${s.replace(/%.*$/, "")}]/`).hostname.slice(1, -1); } catch { return null; }   // 標準寫法
  const [前, 後 = ""] = s.split("::"), a = 前 ? 前.split(":") : [], b = 後 ? 後.split(":") : [];
  const 段 = s.includes("::") ? [...a, ...Array(8 - a.length - b.length).fill("0"), ...b] : a;
  if (段.slice(0, 5).every((x) => x === "0") && 段[5] === "ffff") { const [h, l] = [parseInt(段[6], 16), parseInt(段[7], 16)]; return [h >> 8, h & 255, l >> 8, l & 255].join("."); }
  return 段.slice(0, 4).join(":") + "::/64";
}
// 規矩 16（只要開頭的地方用）：讀到上限就停，後面不要了。假鑰匙回報用
export async function 讀開頭(請求, 上限) {
  const 讀 = 請求.body?.getReader(), 塊們 = []; let 量 = 0;
  while (讀 && 量 < 上限) { const { done, value } = await 讀.read(); if (done) break; 塊們.push(value); 量 += value.length; }
  if (讀 && 量 >= 上限) { try { await 讀.cancel(); } catch { /* 已關 */ } }
  const 全 = new Uint8Array(量); let 位 = 0; for (const 塊 of 塊們) { 全.set(塊, 位); 位 += 塊.length; }
  return new TextDecoder().decode(全).slice(0, 上限);
}
// 規矩 16：太大的東西不讀完。先看標頭寫的大小，再邊讀邊數；超過就停，回 null
export async function 讀本體(請求, 上限) {
  if (Number(請求.headers.get("Content-Length") ?? 0) > 上限) { try { await 請求.body?.cancel(); } catch { /* 已關 */ } return null; }
  if (!請求.body) return "";
  const 讀 = 請求.body.getReader(), 塊們 = []; let 量 = 0;
  for (;;) { const { done, value } = await 讀.read(); if (done) break; 量 += value.length; if (量 > 上限) { try { await 讀.cancel(); } catch { /* 已關 */ } return null; } 塊們.push(value); }
  const 全 = new Uint8Array(量); let 位 = 0; for (const 塊 of 塊們) { 全.set(塊, 位); 位 += 塊.length; }
  return new TextDecoder().decode(全);
}

