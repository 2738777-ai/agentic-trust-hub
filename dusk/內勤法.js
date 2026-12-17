// 內勤法（12-17 第四輪）：沒上場的倖存者派到庇護所的崗位，加成在下一局開局算進戰鬥。
// 數字照 Muse 零件說明_系統規格（game.json 庇護所.內勤）。三套技能分開（不可破壞規則 1）：這是第三套，不是玩家技能。
// 法典：
// 1. 每崗最多 規則.每崗上限 人（預設 2）；休息不限人數。
// 2. 上場的人（收藏.隊，最多 3 位）不在任何崗位；一個人只在一個崗位或休息。
// 3. 整理：存檔壞掉、編號超出名單、上場的人、超過上限的（照救到的先後留前面的），一律變休息；整理兩次跟一次一樣。
// 4. 派崗：派到滿的崗位、派上場的人、派不存在的人或崗位 → 收藏不變，回傳為什麼；成功就只改那一個人。
// 5. 一鍵分配：上場的人不動；先把技能對得上的人放到對的崗位（game.json 職配），再照崗位順序補滿（會生效的崗位先補）；
//    補的時候每個會生效的崗位先各放 1 人、再放第 2 人（人少時加成種類多），再補還沒生效的；
//    每個崗位補到上限或沒有閒人為止；同樣輸入同樣結果。
// 6. 勤碼：七個崗位各幾人，用 3 進位壓成一個整數（0..3^7-1），四台手機用這個數字同步；解碼(勤碼(x)) 就是整理後的人數。
//    壞的碼（不是整數、超出範圍）當 0（沒有內勤）。每個崗位的人數不會超過上限。
// 7. 隊內勤：把全隊每個座位的勤碼加起來，變成全隊加成（隊傷、隊血、門血、攀爬慢＝小數；開局手榴彈＝整數，最多 開局手榴彈上限）。
//    生效＝false 的崗位只顯示不加；全部 0 的碼跟沒有內勤一模一樣。跟技能一起算的上限在 技能法.算加成 執行（出戰法第 9 條）。
// 8. 新救到的人預設休息、標「新」；打開庇護所頁或派過崗就不是新的。
// 9. 只看輸入、不改輸入；不准用 Math.random、時間。

export const 預設 = { 每崗上限: 2, 開局手榴彈上限: 2, 崗: [], 職配: {} };
const 規 = 規則 => (規則 && Array.isArray(規則.崗) ? 規則 : 預設);
const 上限 = 規則 => { const v = 規(規則).每崗上限; return Number.isInteger(v) && v >= 1 && v <= 2 ? v : 2; };
export const 崗名們 = 規則 => 規(規則).崗.map(g => g.名);
const 名單 = 收藏 => (收藏 && Array.isArray(收藏.救到) ? 收藏.救到 : []);
const 隊們 = 收藏 => { const n = 名單(收藏).length, 原 = 收藏 && Array.isArray(收藏.隊) ? 收藏.隊 : (收藏 && Number.isInteger(收藏.帶著) && 收藏.帶著 >= 0 ? [收藏.帶著] : []); const 出 = []; for (const i of 原) if (Number.isInteger(i) && i >= 0 && i < n && !出.includes(i) && 出.length < 3) 出.push(i); return 出; };

function 複製(收藏) {
  const 新 = { ...(收藏 || {}) };
  新.救到 = 名單(收藏).map(x => ({ ...x }));
  if (Array.isArray(收藏 && 收藏.隊)) 新.隊 = [...收藏.隊];
  新.勤 = Array.isArray(收藏 && 收藏.勤) ? [...收藏.勤] : [];
  return 新;
}

// 整理：回傳每個人的崗位（'' ＝休息），長度＝名單長
export function 崗位表(收藏, 規則) {
  const n = 名單(收藏).length, 名們 = 崗名們(規則), 上 = 上限(規則), 隊 = 隊們(收藏), 原 = 收藏 && Array.isArray(收藏.勤) ? 收藏.勤 : [];
  const 數 = Object.fromEntries(名們.map(g => [g, 0])), 出 = [];
  for (let i = 0; i < n; i++) {
    const g = 原[i];
    if (typeof g === 'string' && 名們.includes(g) && !隊.includes(i) && 數[g] < 上) { 出.push(g); 數[g]++; } else 出.push('');
  }
  return 出;
}
export function 整理(收藏, 規則) { const 新 = 複製(收藏); 新.勤 = 崗位表(收藏, 規則); return 新; }

export function 派崗(收藏, 第幾, 崗, 規則) {
  const n = 名單(收藏).length, 名們 = 崗名們(規則);
  if (!Number.isInteger(第幾) || 第幾 < 0 || 第幾 >= n) return { 收藏, 成: false, 為: '沒有這個人' };
  if (崗 !== '' && !名們.includes(崗)) return { 收藏, 成: false, 為: '沒有這個崗位' };
  if (隊們(收藏).includes(第幾)) return { 收藏, 成: false, 為: '上場中，不能做內勤' };
  const 表 = 崗位表(收藏, 規則);
  if (崗 !== '' && 表[第幾] !== 崗 && 表.filter(g => g === 崗).length >= 上限(規則)) return { 收藏, 成: false, 為: `${崗}滿了（最多 ${上限(規則)} 人）` };
  const 新 = 複製(收藏); 新.勤 = 表; 新.勤[第幾] = 崗;
  新.救到[第幾] = { ...新.救到[第幾] }; delete 新.救到[第幾].新;
  return { 收藏: 新, 成: true, 為: '' };
}

export function 一鍵分配(收藏, 規則, 技表) {
  const 名們 = 崗名們(規則), 上 = 上限(規則), 隊 = 隊們(收藏), 人 = 名單(收藏), 職配 = 規(規則).職配 || {};
  const 數 = Object.fromEntries(名們.map(g => [g, 0])), 勤 = 人.map(() => '');
  const 閒 = 人.map((_, i) => i).filter(i => !隊.includes(i));
  const 類 = i => { const t = 人[i] && 人[i].技能, 效 = t && t.效果; const 規 = 技表 && 技表.效果 && 效 && Object.prototype.hasOwnProperty.call(技表.效果, 效) ? 技表.效果[效] : null; return 規 ? 規.類 : ''; };
  for (const i of 閒) { const g = 職配[類(i)]; if (typeof g === 'string' && 名們.includes(g) && 數[g] < 上) { 勤[i] = g; 數[g]++; } }
  let 剩 = 閒.filter(i => 勤[i] === '');
  for (const 組 of [規(規則).崗.filter(g => g.生效 !== false), 規(規則).崗.filter(g => g.生效 === false)])
    for (let 輪 = 1; 輪 <= 上; 輪++) for (const g of 組) if (數[g.名] < 輪 && 剩.length) { 勤[剩.shift()] = g.名; 數[g.名]++; }
  const 新 = 複製(收藏); 新.勤 = 勤; 新.救到 = 新.救到.map(x => { const y = { ...x }; delete y.新; return y; });
  return 新;
}

export function 看過(收藏) { const 新 = 複製(收藏); 新.救到 = 新.救到.map(x => { const y = { ...x }; delete y.新; return y; }); return 新; }

export const 碼上限 = 規則 => 3 ** 崗名們(規則).length;
export function 人數(收藏, 規則) { const 表 = 崗位表(收藏, 規則); return 崗名們(規則).map(g => 表.filter(x => x === g).length); }
export function 勤碼(收藏, 規則) { let c = 0; const 數 = 人數(收藏, 規則); for (let k = 數.length - 1; k >= 0; k--) c = c * 3 + 數[k]; return c; }
export function 勤值(碼, 規則) { const 上 = 規則 ? 碼上限(規則) : 2187; return Number.isInteger(碼) && 碼 >= 0 && 碼 < 上 ? 碼 : 0; }
export function 解碼(碼, 規則) {
  const 名們 = 崗名們(規則), 上 = 上限(規則), 出 = []; let c = 勤值(碼, 規則);
  for (let k = 0; k < 名們.length; k++) { 出.push(Math.min(上, c % 3)); c = Math.floor(c / 3); }
  return 出;
}

export const 沒內勤 = () => ({ 傷: 0, 血: 0, 門血: 0, 攀爬: 0, 手榴彈: 0 });
const 類對 = { 隊傷: '傷', 隊血: '血', 門血: '門血', 攀爬慢: '攀爬' };
export function 隊內勤(碼們, 規則) {
  const 出 = 沒內勤(), 崗 = 規(規則).崗;
  if (!Array.isArray(碼們)) return 出;
  for (const 碼 of 碼們) {
    const 數 = 解碼(碼, 規則);
    崗.forEach((g, k) => {
      if (g.生效 === false || !數[k]) return;
      const 每 = Number.isFinite(g.每人) && g.每人 > 0 ? g.每人 : 0;
      if (類對[g.類]) 出[類對[g.類]] += 數[k] * 每 / 100;
      else if (g.類 === '開局手榴彈') 出.手榴彈 += 數[k] * Math.round(每);
    });
  }
  const 雷上 = 規(規則).開局手榴彈上限; 出.手榴彈 = Math.min(Number.isInteger(雷上) && 雷上 >= 0 ? 雷上 : 2, 出.手榴彈);
  return 出;
}

// 給畫面：這個庇護所（自己一個人）帶來的加成，一行一行
const 字名 = { 隊血: ['全隊血量', '+'], 隊傷: ['全隊傷害', '+'], 門血: ['防線血量', '+'], 攀爬慢: ['喪屍爬屍山', '-'], 開局手榴彈: ['全隊開局手榴彈', '+'], 開局物資: ['開局物資', '+'], 急救包: ['急救包', '+'] };
export function 效果字(g, 人 = 1) { const [名, 號] = 字名[g.類 || g.效果] || [g.名, '+']; return `${名} ${號}${(g.每人 || 0) * 人}${g.單位 || ''}`; }
export function 加成字(碼, 規則) {
  const 數 = 解碼(碼, 規則);
  return 規(規則).崗.map((g, k) => 數[k] ? { 崗: g.名, 人: 數[k], 字: 效果字(g, 數[k]), 生效: g.生效 !== false } : null).filter(Boolean);
}
