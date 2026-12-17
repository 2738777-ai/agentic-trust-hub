// 養成法（P4 養成展示頁）：只看不改。
// 法典：
// 1. 角色庫每位倖存者照名單順序列一次；救到次數＝收藏裡同編號的筆數；名單外的編號算「名單外」，不丟。
//    所有救到次數加起來＋名單外筆數＝收藏總筆數。
// 2. 救到幾位＝救到次數大於 0 的人數，不會超過名單人數。
// 3. 救到的人照最新的排前面，每筆都在；帶著上場的那位剛好標一個（帶著不在範圍就一個都不標）。
// 4. 只讀：不改收藏、不改名單；收藏壞掉（空的、不是陣列、缺欄位）也不出錯。
// 5. 封存的東西（升級、買武器、技能）一律不能按，展示頁沒有任何花錢或改數值的入口。
// 6. 角色不綁武器（發武法）：角色卡上沒有武器；「拿過」＝這個角色每次救到時帶的武器，不重複、照第一次拿到的順序。
//    救到的人每一筆各自記那次帶的武器和技能，同一個角色拿不同武器、技能的筆數並存。
// 7. 開放：有給開放名單時，角色卡標開放／鎖著（鎖著的照樣列出、照樣算救到次數）；沒給就全部當開放。
export const 封存項 = Object.freeze([
  Object.freeze({ 名: '升級倖存者', 說: '救到的人升等變強，之後再開' }),
  Object.freeze({ 名: '買武器', 說: '用物資買新武器，之後再開' }),
  Object.freeze({ 名: '倖存者技能', 說: '每位倖存者的專長，之後再開' }),
]).map(x => ({ ...x, 能按: false }));
const 列 = 收藏 => (收藏 && Array.isArray(收藏.救到) ? 收藏.救到 : []).filter(x => x && typeof x === 'object');
export function 圖鑑(名單, 收藏, 有圖, 開放) {
  const 開 = Array.isArray(開放) ? new Set(開放) : null;
  const 人們 = Array.isArray(名單) ? 名單 : [], 圖 = 有圖 && typeof 有圖 === 'object' ? 有圖 : {}, 筆 = 列(收藏);
  const 有編 = new Set(人們.map(p => p.編));
  const 卡 = 人們.map(p => {
    const 我的 = 筆.filter(x => x.編 === p.編);
    const 名字們 = [...new Set(我的.map(x => String(x.名 ?? '')).filter(n => n && n !== p.角色))];
    const 拿過 = [...new Set(我的.map(x => String(x.武器 ?? '')).filter(Boolean))];
    return { 編: p.編, 角色: p.角色, 開放: !開 || 開.has(p.角色), 拿過, 圖: Number.isInteger(圖[p.角色]) ? 圖[p.角色] : -1, 救到次數: 我的.length, 名字們 };
  });
  return { 卡, 總數: 卡.length, 開放數: 卡.filter(c => c.開放).length, 救到幾位: 卡.filter(c => c.救到次數 > 0).length, 名單外: 筆.filter(x => !有編.has(x.編)).length };
}
export function 我的救到(收藏) {
  const 筆 = 列(收藏), 帶 = 收藏 && Number.isInteger(收藏.帶著) ? 收藏.帶著 : -1, 隊 = 收藏 && Array.isArray(收藏.隊) ? 收藏.隊 : [帶];   // 12-17：最多 3 位上場（收藏.隊），舊存檔只有帶著
  return 筆.map((x, i) => ({ i, 名: String(x.名 || x.角色 || '無名'), 角色: String(x.角色 || ''), 武器: String(x.武器 || ''), 技能: x.技能 && typeof x.技能 === 'object' ? { 名: String(x.技能.名 || ''), 效果: String(x.技能.效果 || ''), 數值: Number(x.技能.數值) || 0 } : null, 帶著: 隊.includes(i) })).reverse();
}
