// 大廳法：大家開的房間清單（像麻將館的牌桌：誰開的、守哪一樓、還缺幾個人）。
// 管清單的那台手機（大廳主）照這裡的規則收報告、下架、排順序；看清單的人只照 列() 畫出來。
// 吉士 12-17 12:56：「在網頁開一個按鈕進去看有沒有人開房」。
//
// 法 1 清單上的房一定是新鮮的：最後一次報告到現在不超過 過期秒。
// 法 2 一個房號只出現一次。
// 法 3 清單上的每一筆都合格：房號 4～6 個房號字、房主名 1～12 字、景是認得的、真人 1～座位數、真人＋空位 ≤ 座位數。
// 法 4 清單最多 最多房 筆；滿了再來新房，擠掉最舊的那筆。
// 法 5 順序：有空位的在前；同樣有空位，還在等人的（不在局中）在前；再來比報告新的在前；最後照房號。
// 法 6 房只能被開房的那條連線改或收；別條連線報同一個房號，在原房過期前不理。
// 法 7 新鮮的房，清單上顯示的就是它最後一次的報告。
// 法 8 開房的那條連線斷了，它報的房全部下架。
export const 房號字 = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const 房號樣 = new RegExp(`^[${房號字}]{4,6}$`);

export function 新表() { return new Map(); }   // 房號 → { 房號, 主名, 景, 真人, 空位, 局中, 時, 源 }

// 別台送來的報告：不合格就回 null（法 3）
export function 清報(m, 規, 景們) {
  if (!m || typeof m !== 'object') return null;
  const 房號 = typeof m.房號 === 'string' ? m.房號 : '', 主名 = typeof m.主名 === 'string' ? m.主名.trim().slice(0, 12) : '';
  const 真人 = m.真人, 空位 = m.空位, 座 = 規.座位數;
  if (!房號樣.test(房號) || !主名 || !景們.includes(m.景)) return null;
  if (!Number.isInteger(真人) || !Number.isInteger(空位) || 真人 < 1 || 空位 < 0 || 真人 + 空位 > 座) return null;
  return { 房號, 主名, 景: m.景, 真人, 空位, 局中: !!m.局中 };
}
const 新鮮 = (r, 時, 規) => 時 - r.時 <= 規.過期秒;

export function 清過期(表, 時, 規) { for (const [k, r] of 表) if (!新鮮(r, 時, 規)) 表.delete(k); }

// 收一筆報告；回傳有沒有收（法 4、6、7）
export function 收報(表, m, 源, 時, 規, 景們) {
  const r = 清報(m, 規, 景們); if (!r || !源) return false;
  清過期(表, 時, 規);
  const 舊 = 表.get(r.房號);
  if (舊 && 舊.源 !== 源) return false;
  if (!舊 && 表.size >= 規.最多房) { let 最舊 = null; for (const x of 表.values()) if (!最舊 || x.時 < 最舊.時 || (x.時 === 最舊.時 && x.房號 < 最舊.房號)) 最舊 = x; 表.delete(最舊.房號); }
  表.set(r.房號, { ...r, 時, 源 });
  return true;
}
// 開房的人自己收掉（法 6）
export function 下架(表, 房號, 源) { const r = 表.get(房號); if (r && r.源 === 源) { 表.delete(房號); return true; } return false; }
// 連線斷了：它的房都下架（法 8）
export function 斷線(表, 源) { for (const [k, r] of 表) if (r.源 === 源) 表.delete(k); }

// 給看清單的人：去掉過期的、排好、不帶「源」（別人不需要知道是哪條連線）（法 1、5）
export function 列(表, 時, 規) {
  return [...表.values()].filter(r => 新鮮(r, 時, 規))
    .sort((a, b) => (b.空位 > 0) - (a.空位 > 0) || a.局中 - b.局中 || b.時 - a.時 || (a.房號 < b.房號 ? -1 : a.房號 > b.房號 ? 1 : 0))
    .map(({ 房號, 主名, 景, 真人, 空位, 局中 }) => ({ 房號, 主名, 景, 真人, 空位, 局中 }));
}
export const 可加入 = r => !!r && r.空位 > 0;
// 清單一列的字（畫面和測試共用）
export function 房字(r, 景名們) {
  const 景 = 景名們[r.景] || r.景;
  return { 題: `${r.主名} 的房間`, 註: `${景}・真人 ${r.真人}・空位 ${r.空位}`, 狀: r.局中 ? '打到一半，加入就頂替機器人' : '等人中', 鈕: r.空位 > 0 ? '加入' : '滿了' };
}
