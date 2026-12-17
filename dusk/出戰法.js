// 出戰法：玩家看得到、選得到的技能全是攻擊類；救到的人最多 3 位上場頂替機器人；技能加成疊起來但有上限。
// 吉士 12-17 定的：「要拿高分的人，難道會選加血嗎？」所以三選一只出攻擊類，選哪個都變強，只是強的方向不同。
// 三套技能分開（不可破壞規則 1）：
//   ① 玩家自己：每局攻擊技能三選一（本局技），只加在玩家那個座位。
//   ② 救到的倖存者：保留自己那一個技能，選最多 3 位上場頂替機器人，技能跟著那個座位。
//   ③ 沒上場的居民：之後做庇護所內勤，不進戰鬥（這支法不管）。
// 法典：
// 1. 攻擊類＝規則.攻擊類 列的「類」（game.json 守方.技能.攻擊類）。不是攻擊類、封存的、壞的技能，在戰鬥裡一律當沒有（-1）。
// 2. 攻擊池：技能表裡開放而且是攻擊類的序號，由小到大。
// 3. 三選一：從攻擊池抽 3 個不重複的序號（池子不到 3 個就全給），只看種子、只用整數運算；同種子同結果。
//    有給「濾」（例如這局拿到的武器用不用得上）就只從過得了濾的裡面抽；濾完不到 3 個，才用沒過濾的補滿（玩家永遠有 3 個可選）。
// 4. 選隊：救到名單裡的序號，去掉重複、壞的，照原順序最多留 3 位。舊存檔只有「帶著」的，當成只帶那一位。
// 5. 一鍵最強：先挑攻擊類技能的人；效果不同的先上（同效果會撞上限，浪費）；同等再比數值大的、再比新救到的。攻擊類不夠 3 位才補其他人。
// 6. 座位技能：玩家座位＝本局技（不是攻擊類就 -1）；其他座位照順序放上場隊友的技能（不是攻擊類就 -1），沒人的座位 -1。
// 7. 座位武器：玩家座位用這局隨機發的；上場隊友用他自己帶回來的那把（武器池裡才算，否則用隨機發的）。
// 8. 只看輸入、不改輸入；不准用 Math.random、時間。
// 9. 隊伍加成上限：同一種全隊加成（例如全隊傷害）四個人加起來最多 規則.隊加上限（預設 0.3，就是 +30%），多的不算。這條在 技能法.算加成 執行。

export const 預設攻擊類 = ['武傷', '換彈', '弱點', '射速', '射程', '近傷', '穿透', '爆範圍', '隊傷'];

function 類別(池, 規則, 編) {
  if (!規則 || 規則.開 === false || !Array.isArray(池)) return null;
  if (!Number.isInteger(編) || 編 < 0 || 編 >= 池.length) return null;
  const t = 池[編]; if (!t || typeof t.效果 !== 'string') return null;
  if ((規則.封存 || []).includes(t.效果)) return null;
  const 規 = 規則.效果 && Object.prototype.hasOwnProperty.call(規則.效果, t.效果) ? 規則.效果[t.效果] : null;
  return 規 ? 規.類 : null;
}

export function 是攻擊技(池, 規則, 編) {
  const 類 = 類別(池, 規則, 編); if (!類) return false;
  const 攻 = Array.isArray(規則.攻擊類) ? 規則.攻擊類 : 預設攻擊類;
  return 攻.includes(類);
}

export function 攻擊池(池, 規則) {
  const 出 = []; if (!Array.isArray(池)) return 出;
  for (let i = 0; i < 池.length; i++) if (是攻擊技(池, 規則, i)) 出.push(i);
  return 出;
}

function 亂(種子) { let a = 種子 >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return (t ^ (t >>> 14)) >>> 0; }; }

export function 三選一(種子, 池, 規則, 濾) {
  const 全 = 攻擊池(池, 規則), r = 亂((種子 ^ 0x3C0FFEE) >>> 0), 出 = [];
  const 好 = typeof 濾 === 'function' ? 全.filter(i => 濾(i)) : 全.slice(), 補 = 全.filter(i => !好.includes(i));
  while (出.length < 3 && 好.length) 出.push(好.splice(r() % 好.length, 1)[0]);
  while (出.length < 3 && 補.length) 出.push(補.splice(r() % 補.length, 1)[0]);
  return 出;
}

export function 技編(池, t) { return t && Array.isArray(池) ? 池.findIndex(x => x && x.技能 === t.名) : -1; }

export function 選隊(收藏) {
  const 名單 = 收藏 && Array.isArray(收藏.救到) ? 收藏.救到 : [];
  const 原 = 收藏 && Array.isArray(收藏.隊) ? 收藏.隊 : (收藏 && Number.isInteger(收藏.帶著) && 收藏.帶著 >= 0 ? [收藏.帶著] : []);
  const 出 = [];
  for (const i of 原) if (Number.isInteger(i) && i >= 0 && i < 名單.length && !出.includes(i) && 出.length < 3) 出.push(i);
  return 出;
}

export function 一鍵最強(收藏, 池, 規則) {
  const 名單 = 收藏 && Array.isArray(收藏.救到) ? 收藏.救到 : [];
  const 列 = 名單.map((x, i) => { const 編 = 技編(池, x && x.技能); return { i, 編, 攻: 是攻擊技(池, 規則, 編), 效: 編 >= 0 ? 池[編].效果 : '', 值: 編 >= 0 && Number.isFinite(池[編].數值) ? 池[編].數值 : 0 }; });
  列.sort((a, b) => (b.攻 - a.攻) || (b.值 - a.值) || (b.i - a.i));
  const 出 = [], 用過 = new Set();
  for (const x of 列) if (x.攻 && !用過.has(x.效) && 出.length < 3) { 出.push(x.i); 用過.add(x.效); }
  for (const x of 列) if (x.攻 && !出.includes(x.i) && 出.length < 3) 出.push(x.i);
  for (const x of 列) if (!出.includes(x.i) && 出.length < 3) 出.push(x.i);
  return 出;
}

export function 座位技能(我, 座數, 本局技, 隊友技們, 池, 規則) {
  const 出 = new Array(座數).fill(-1);
  if (我 >= 0 && 我 < 座數) 出[我] = 是攻擊技(池, 規則, 本局技) ? 本局技 : -1;
  let j = 0;
  for (let k = 0; k < 座數; k++) { if (k === 我) continue; const 編 = Array.isArray(隊友技們) ? 隊友技們[j++] : undefined; if (編 === undefined) break; 出[k] = 是攻擊技(池, 規則, 編) ? 編 : -1; }
  return 出;
}

export function 座位武器(我, 發武, 隊友武們, 武池) {
  const 出 = Array.isArray(發武) ? 發武.slice() : [];
  let j = 0;
  for (let k = 0; k < 出.length; k++) { if (k === 我) continue; const w = Array.isArray(隊友武們) ? 隊友武們[j++] : undefined; if (w === undefined) break; if (Array.isArray(武池) && 武池.includes(w)) 出[k] = w; }
  return 出;
}
