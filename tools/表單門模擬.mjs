// 表單門模擬：六種機器人各跑五天，跟「沒有防」「只看來源次數」比。真人平均一天兩個。數字是模擬，不是真實網站。
import { 開表單門 } from "../door/表單門.mjs"; const 天 = 86400; let s = 7; const 亂 = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff), 選 = (n) => Math.floor(亂() * n);
// 真人：每天平均 2 個新訂閱；一成會重填一次（沒收到信、手滑）；都有先開網頁
const 真人們 = (起, 迄) => { const o = []; for (let d = 起; d < 迄; d++) { const n = 選(5); for (let i = 0; i < n; i++) { const t = d * 天 + 選(天), m = `real${d}_${i}@gmail.com`; o.push({ 時: t, 真: true, 信箱: m, ip: "r" + d + i, ua: "人" + 選(9), 開頁: "同" }); if (亂() < .1) o.push({ 時: t + 40, 真: true, 重: true, 信箱: m, ip: "r" + d + i, ua: "人" + 選(9), 開頁: "同" }); } } return o; };
const 機 = (n, f) => Array.from({ length: n }, (_, i) => ({ 時: 20 * 天 + 選(5 * 天), ip: "b" + 選(60), ...f(i) }));
const 劇 = { "一 文章裡的：直接打、同一個識別字串": () => 機(934, (i) => ({ 信箱: `v${選(400)}@x.de`, ua: "固定", 開頁: null })),
 "二 換掉識別字串，還是直接打": () => 機(934, () => ({ 信箱: `v${選(400)}@x.de`, ua: "人" + 選(9), 開頁: null })),
 "三 先去開別張表拿票，再打這張（A 去 B）": () => 機(934, () => ({ 信箱: `v${選(400)}@x.de`, ua: "人" + 選(9), 開頁: "別" })),
 "四 乖乖開網頁，灌同一個人（信箱加點加號）": () => 機(934, (i) => ({ 信箱: `vic.tim+${i}@gmail.com`, ua: "人" + 選(9), 開頁: "同" })),
 "五 完全學真人：開網頁、換位址、每次不同人": () => 機(934, (i) => ({ 信箱: `v${i}@x.de`, ip: "c" + i, ua: "人" + 選(9), 開頁: "同" })),
 "六 很有耐心：每天只送 3 筆": () => Array.from({ length: 15 }, (_, i) => ({ 時: (20 + Math.floor(i / 3)) * 天 + 選(天), 信箱: `v${i}@x.de`, ip: "c" + i, ua: "人" + 選(9), 開頁: "同" })) };
const 規 = { "沒有防": () => () => "綠",
 "只看來源次數": () => { const c = {}; return (q) => { const k = q.ip + Math.floor(q.時 / 天); c[k] = (c[k] ?? 0) + 1; return c[k] > 5 ? "拒" : "綠"; }; },
 "表單門": () => { let 時 = 0; const g = 開表單門({ 密鑰: "x".repeat(32), 現在: () => 時 }); return async (q) => { 時 = q.時 + 1e9 - 20; const 票 = q.開頁 ? g.發票(q.開頁 === "同" ? "訂閱" : "聯絡") : null; 時 += 20; return (await g.送({ 表: "訂閱", 票, 信箱: q.信箱 })).決定; }; } };
for (const [n, f] of Object.entries(劇)) for (const [r, 做] of Object.entries(規)) { let 陌 = 0, 真 = 0, 收 = 0, 多步 = 0, 被拒 = 0; for (let k = 0; k < 40; k++) { const 判 = 做(); for (const q of [...真人們(0, 25), ...f()].sort((a, b) => a.時 - b.時)) { const d = await 判(q); if (q.真 && !q.重 && q.時 >= 20 * 天) { 真++; if (d === "綠") 收++; else if (d === "待審") 多步++; else 被拒++; } else if (!q.真 && d === "綠") 陌++; } }
  console.log(n, "｜", r, "｜寄給陌生人", Math.round(陌 / 40), "｜真人直接收到", Math.round(100 * 收 / 真) + "%", "多一步", Math.round(100 * 多步 / 真) + "%", "被拒", Math.round(100 * 被拒 / 真) + "%"); }
