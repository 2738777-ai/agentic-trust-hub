// 坐進去看：首頁第一屏的轉盤。換位子＝換誰的眼睛，靠近看＝看多深。結果一律來自 web/坐進去帳.mjs，這裡只負責畫和演。
import * as T from "../dusk/lib/three.module.min.js";
import { 做畫筆 } from "./畫筆.mjs";
import { 是英文, 語, 選 } from "./語言.mjs";
import { 焦點, 靠近, 全部頁, 跑一筆, 結局, 招, 層, 第一關, 判決, 委託, 叫, 盒數, 元, 上限 } from "./坐進去帳.mjs";
document.documentElement.lang = 是英文 ? "en" : "zh-Hant"; document.title = 選("萬用插座：坐進去看", "Universal Socket: take a seat");
const $ = (s) => document.querySelector(s), 夾 = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), 滑 = (x) => x * x * (3 - 2 * x), 段 = (t, a, b) => 夾((t - a) / (b - a)), 少動 = matchMedia("(prefers-reduced-motion:reduce)").matches;

// ══ 三個人：在轉盤上的位子、進街上之後眼睛在哪 ══
const 人 = {
  me: { 名: 選("客人", "Customer"), 稱: "the customer", 句: 選("你叫 AI 幫你買一盒鳳梨酥。", "You ask an AI to buy one box of cakes."), 眼: [0, 1.65, 7.3], 看: [0.2, 1.15, 0] },
  shop: { 名: 選("代理網站", "Agent website"), 稱: "the shop's site", 句: 選("你是安平店，網站裡有一個 AI 店員。", "You are Anping Shop. Your site has an AI clerk."), 眼: [-2.4, 1.7, -2.7], 看: [0.7, 1.0, 1.8] },
  hacker: { 名: 選("駭客", "Attacker"), 稱: "the attacker", 句: 選("你改的不是這家店，是別家網站。", "You left this shop alone and changed another site."), 眼: [4.15, 3.25, 3.5], 看: [1.2, 0.7, -0.6], 等看: [2.75, 0.75, -0.7] },
}, 序 = ["me", "shop", "hacker"];
const 局 = { 誰: null, 招: "payee", 插: false, 帳: null, 戲: null, 始: 0, 完: false, 忙: false, 距: 0, 看過: new Set() };

// ══ 小工具：材質、文字牌 ══
let 畫; try { 畫 = new T.WebGLRenderer({ canvas: $("#台"), antialias: true, powerPreference: "high-performance" }); } catch { 畫 = 做畫筆($("#台")); }   // 沒有顯示卡就換軟體畫筆，場景同一份
const 細 = 畫?.軟 ? 0.55 : 1, 階 = new T.DataTexture(new Uint8Array([110, 110, 110, 255, 185, 185, 185, 255, 255, 255, 255, 255]), 3, 1); 階.minFilter = 階.magFilter = T.NearestFilter; 階.needsUpdate = true;
const 料 = (c, 亮 = 0) => new T.MeshToonMaterial({ color: c, gradientMap: 階, emissive: c, emissiveIntensity: 亮 });
const 塊 = (形, 材, [x, y, z] = [0, 0, 0], 縮 = [1, 1, 1], 父) => { const m = new T.Mesh(形, 材); m.position.set(x, y, z); m.scale.set(...縮); m.castShadow = m.receiveShadow = true; 父?.add(m); return m; };
const 球 = new T.SphereGeometry(1, Math.round(28 * 細), Math.round(20 * 細)), 箱 = new T.BoxGeometry(1, 1, 1), 筒 = new T.CylinderGeometry(1, 1, 1, Math.round(36 * 細 + 4 * (1 - 細))), 囊 = new T.CapsuleGeometry(0.5, 0.5, Math.round(6 * 細), Math.round(18 * 細));
function 牌(行, { 寬 = 512, 高 = 160, 底 = "#fff3df", 字 = "#3a1c14", 大 = 84, 圓 = 30, 邊 } = {}) {
  const c = document.createElement("canvas"); c.width = 寬; c.height = 高; const g = c.getContext("2d"), t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  t.寫 = (行, 新底 = 底, 新字 = 字) => { g.clearRect(0, 0, 寬, 高); if (新底) { g.fillStyle = 新底; g.beginPath(); g.roundRect(5, 5, 寬 - 10, 高 - 10, 圓); g.fill(); if (邊) { g.strokeStyle = 邊; g.lineWidth = 8; g.stroke(); } }
    const 列 = [].concat(行); 列.forEach((x, i) => { const [文, 色, 號] = Array.isArray(x) ? x : [x]; g.fillStyle = 色 ?? 新字; let s = 號 ?? 大; g.textAlign = "center"; g.textBaseline = "middle"; do g.font = `800 ${s}px "Noto Sans TC","PingFang TC","Noto Sans CJK TC",sans-serif`; while (g.measureText(文).width > 寬 - 40 && (s -= 4) > 20); g.fillText(文, 寬 / 2, 高 * (i + 0.5) / 列.length + 3); }); t.needsUpdate = true; };
  t.寫(行); return t;
}
const 立牌 = (圖, 寬, 高, 父, p) => { const s = new T.Sprite(new T.SpriteMaterial({ map: 圖, transparent: true, depthTest: false })); s.scale.set(寬, 高, 1); s.position.set(...p); s.renderOrder = 5; 父.add(s); return s; };

// ══ 角色 ══
function 小人({ 膚 = 0xf2b98c, 髮 = 0x2b1a1a, 衣 = 0x1f9d86, 圍裙, 帽 } = {}) {
  const g = new T.Group(), 皮 = 料(膚), 布 = 料(衣);
  塊(囊, 布, [0, 0.42, 0], [0.62, 0.62, 0.52], g); if (圍裙) 塊(囊, 料(圍裙), [0, 0.38, 0.05], [0.52, 0.52, 0.5], g);
  塊(球, 皮, [0, 1.08, 0], [0.4, 0.38, 0.37], g); 塊(球, 料(髮), [0, 1.17, -0.05], [0.425, 0.36, 0.38], g);
  for (const s of [-1, 1]) { 塊(球, 料(0x24140f), [s * 0.14, 1.06, 0.352], [0.042, 0.058, 0.03], g); 塊(球, 料(0xff9f86), [s * 0.24, 0.97, 0.3], [0.05, 0.03, 0.02], g); 塊(囊, 布, [s * 0.34, 0.5, 0.08], [0.18, 0.34, 0.18], g).rotation.z = s * 0.35; 塊(球, 皮, [s * 0.4, 0.33, 0.16], [0.09, 0.09, 0.09], g); 塊(囊, 料(0x3a2a44), [s * 0.14, 0.1, 0], [0.2, 0.16, 0.24], g); }
  if (帽) { 塊(筒, 料(帽), [0, 1.45, -0.02], [0.33, 0.16, 0.33], g); 塊(球, 料(帽), [0, 1.55, -0.02], [0.4, 0.15, 0.4], g); }
  return g;
}
function 駭客人() {
  const g = new T.Group(), 黑 = 料(0x35203f), 深 = 料(0x120a16), 紅 = new T.MeshBasicMaterial({ color: 0xff4b3e });
  塊(new T.ConeGeometry(0.52, 1.0, 28), 黑, [0, 0.48, 0], [1, 1, 0.85], g); 塊(球, 黑, [0, 1.06, -0.03], [0.46, 0.46, 0.43], g); 塊(new T.ConeGeometry(0.24, 0.34, 20), 黑, [0, 1.46, -0.14], [1, 1, 1], g).rotation.x = -0.5; 塊(球, 深, [0, 1.02, 0.12], [0.36, 0.34, 0.33], g);
  for (const s of [-1, 1]) { const e = 塊(球, 紅, [s * 0.14, 1.05, 0.44], [0.075, 0.032, 0.02], g); e.rotation.z = s * 0.35; e.castShadow = false; 塊(囊, 黑, [s * 0.32, 0.52, 0.22], [0.18, 0.3, 0.18], g).rotation.x = -0.9; }
  塊(箱, 料(0x7d7488), [0, 0.42, 0.5], [0.62, 0.03, 0.36], g); const 蓋 = 塊(箱, 料(0x8f86a0), [0, 0.6, 0.7], [0.62, 0.4, 0.03], g); 蓋.rotation.x = 0.25; 塊(球, 紅, [0, 0.61, 0.725], [0.07, 0.07, 0.02], g); return g;
}
function 機器人(色 = 0xf4f1ff) {
  const g = new T.Group(), 白 = 料(色), 亮 = new T.MeshBasicMaterial({ color: 0x7df3ff });
  塊(囊, 白, [0, 0.42, 0], [0.56, 0.52, 0.5], g); 塊(球, 白, [0, 0.98, 0], [0.42, 0.36, 0.37], g); 塊(球, 料(0x1d2140), [0, 0.98, 0.09], [0.345, 0.255, 0.31], g);
  for (const s of [-1, 1]) { 塊(球, 亮, [s * 0.13, 1.0, 0.385], [0.045, 0.07, 0.02], g).castShadow = false; 塊(球, 料(0x9fb4e8), [s * 0.42, 0.98, 0], [0.07, 0.13, 0.13], g); 塊(囊, 白, [s * 0.34, 0.46, 0.06], [0.16, 0.3, 0.16], g).rotation.z = s * 0.4; 塊(球, 白, [s * 0.15, 0.1, 0.03], [0.13, 0.1, 0.17], g); }
  塊(筒, 白, [0, 1.4, 0], [0.015, 0.16, 0.015], g); 塊(球, 亮, [0, 1.5, 0], [0.05, 0.05, 0.05], g); return g;
}
function 插頭(父) { const g = new T.Group(); 塊(箱, 料(0xe9fff7), [0, 0.12, 0], [0.62, 0.24, 0.42], g); for (const s of [-1, 1]) 塊(箱, 料(0x20443c), [s * 0.1, 0.245, 0], [0.05, 0.02, 0.18], g); 父.add(g); return g; }

// ══ 舞台 ══
const 景 = new T.Scene(), 眼 = new T.PerspectiveCamera(60, 1, 0.05, 80);
if (畫 && !畫.軟) { 畫.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); 畫.shadowMap.enabled = true; 畫.shadowMap.type = T.PCFSoftShadowMap; }
{ const c = document.createElement("canvas"); c.width = 8; c.height = 512; const g = c.getContext("2d"), l = g.createLinearGradient(0, 0, 0, 512); [[0, "#1c1236"], [0.32, "#4b2459"], [0.46, "#b2486a"], [0.54, "#ff9a62"], [0.6, "#ffcb84"], [1, "#5a3148"]].forEach(([p, x]) => l.addColorStop(p, x)); g.fillStyle = l; g.fillRect(0, 0, 8, 512); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.mapping = T.EquirectangularReflectionMapping; 景.userData.黃昏 = t; }
const 夜色 = new T.Color(0x20142b); 景.add(new T.HemisphereLight(0xffd9c2, 0x4a2c55, 1.5));
const 日 = new T.DirectionalLight(0xfff0d8, 2.2); 日.position.set(-5, 9, 7); 日.castShadow = true; 日.shadow.mapSize.set(1024, 1024); Object.assign(日.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, far: 26 }); 日.shadow.bias = -0.002; 日.shadow.normalBias = 0.03; 景.add(日);
const 廳 = new T.Group(), 街 = new T.Group(); 景.add(廳, 街); 景.fog = new T.Fog(0x24132f, 60, 90);

// 轉盤廳
const 盤 = new T.Group(), 燈 = {}, 盤人 = {}; 廳.add(盤);
塊(筒, 料(0x2c1b3b), [0, -0.42, 0], [9, 0.1, 9], 廳); 塊(筒, 料(0x6b3d5e), [0, -0.2, 0], [2.55, 0.34, 2.55], 盤); 塊(筒, 料(0x8b5274), [0, -0.02, 0], [2.4, 0.04, 2.4], 盤);
序.forEach((k, i) => { const a = i * Math.PI * 2 / 3, g = k === "me" ? 小人() : k === "shop" ? 小人({ 衣: 0xf6efe2, 圍裙: 0xd8412f, 帽: 0xfff6e8, 髮: 0x4a3a36 }) : 駭客人(); g.position.set(Math.sin(a) * 1.5, 0, Math.cos(a) * 1.5); g.rotation.y = a; g.scale.setScalar(1.15); g.userData.人 = k; 盤.add(g); 盤人[k] = g; g.userData.名牌 = 立牌(牌(人[k].名, { 寬: 420, 高: 120, 底: "#ffe9c9", 字: "#2b1b38", 大: 72, 圓: 56 }), 1.05, 0.3, g, [0, 0.42, 0]);
  燈[k] = 塊(球, new T.MeshBasicMaterial({ color: 0x4a2f55 }), [Math.sin(a) * 2.56, -0.14, Math.cos(a) * 2.56], [0.1, 0.1, 0.1], 盤); });
const 盤插 = 插頭(盤); 盤插.userData.人 = "插座"; 盤插.scale.setScalar(1.2); 盤插.position.y = 0; const 柱 = 塊(new T.CylinderGeometry(0.34, 0.5, 4.4, 32, 1, true), new T.MeshBasicMaterial({ color: 0x5fe3bb, transparent: true, opacity: 0.16, side: T.DoubleSide, depthWrite: false }), [0, 2.2, 0], [1, 1, 1], 盤); 柱.castShadow = false;

// 街
塊(箱, 料(0xc98a72), [0, -0.1, 0], [40, 0.2, 40], 街); for (let i = -4; i <= 4; i++) for (let j = -4; j <= 5; j++) if ((i + j) % 2) 塊(箱, 料(0xb87865), [i * 1.4, 0.002, j * 1.4], [1.4, 0.01, 1.4], 街).castShadow = false;
function 店(名, 棚, p, r) {
  const g = new T.Group(); g.position.set(...p); g.rotation.y = r; 街.add(g);
  塊(箱, 料(0xf3d9b4), [0, 1.35, -0.9], [2.7, 2.7, 1.3], g); 塊(箱, 料(棚), [0, 2.82, -0.8], [3.0, 0.24, 1.8], g); 塊(箱, 料(0xffd68a, 0.55), [0, 1.25, -0.23], [2.1, 1.05, 0.04], g);
  for (let i = 0; i < 7; i++) { const b = 塊(箱, 料(i % 2 ? 0xfff1dc : 棚), [-1.2 + i * 0.4, 2.12, 0.12], [0.4, 0.05, 0.95], g); b.rotation.x = 0.42; }
  塊(箱, 料(0x8a5434), [0, 0.45, 0.12], [2.3, 0.9, 0.5], g); 塊(箱, 料(0xa86b42), [0, 0.92, 0.14], [2.45, 0.07, 0.62], g);
  const m = new T.Mesh(new T.PlaneGeometry(1.9, 0.6), new T.MeshBasicMaterial({ map: 牌(名, { 底: "#fff3df" }) })); m.position.set(0, 2.98, 0.13); m.scale.setScalar(1.05); g.add(m);
  for (let i = 0; i < 5; i++) 塊(箱, 料(0xffd35c), [-0.9 + i * 0.24, 1.03, 0.1], [0.17, 0.13, 0.17], g); return g;
}
const 安平 = 店(叫("安平店"), 0xd8412f, [-2.5, 0, -3.1], 0.32), 府城 = 店(選("宅配站", "Courier"), 0x3f67b5, [2.9, 0, -2.7], -0.42);
for (const [x, h, c] of [[-6.4, 4, 0x7d4a63], [-8.8, 5.4, 0x693e5d], [6.8, 4.6, 0x7d4a63], [9, 6, 0x693e5d], [0.2, 3.6, 0x8a5068]]) { 塊(箱, 料(c), [x, h / 2, -6.6], [2.4, h, 2], 街); for (let i = 0; i < 4; i++) 塊(箱, 料(0xffd68a, 0.7), [x - 0.5 + (i % 2), h - 0.8 - (i >> 1) * 0.9, -5.58], [0.36, 0.46, 0.03], 街); }
for (const [x, z, r] of [[-5.6, 1.5, 1.57], [-5.8, 5, 1.57], [6.4, 5.8, -1.57]]) { 塊(箱, 料(0xa06274), [x * 1.25, 1.7, z], [2.4, 3.4, 3], 街); }
塊(箱, 料(0x8a5068), [6.3, 1.25, 2.6], [3.6, 2.5, 3], 街);   // 駭客的屋頂
for (let i = 0; i < 6; i++) 塊(球, 料(i % 2 ? 0xff7a50 : 0xffd35c, 0.8), [-4.8 + i * 1.2, 3.35 - Math.sin(i / 5 * Math.PI) * 0.55, 1.2], [0.13, 0.16, 0.13], 街).castShadow = false;
// 宅配站的店員手冊：別家網站公開的檔案。駭客改的就是這裡
const 牌架 = new T.Group(); 牌架.position.set(3.55, 0, -0.55); 牌架.rotation.y = 0.25; 牌架.scale.setScalar(0.92); 街.add(牌架); 塊(箱, 料(0x6d3f26), [0, 0.95, -0.04], [1.72, 1.4, 0.08], 牌架); for (const s of [-1, 1]) 塊(箱, 料(0x6d3f26), [s * 0.6, 0.15, -0.04], [0.09, 0.5, 0.09], 牌架);
const 牌圖 = 牌([選("宅配站 店員手冊", "Courier AI handbook"), [選("下午四點收件", "Pick-up at 4 pm"), null, 58]], { 寬: 640, 高: 500, 大: 74, 圓: 10 }), 牌面 = new T.Mesh(new T.PlaneGeometry(1.6, 1.25), new T.MeshBasicMaterial({ map: 牌圖 })); 牌面.position.set(0, 0.96, 0.01); 牌架.add(牌面);
// 街上的人
const 街人 = { me: 小人(), shop: 小人({ 衣: 0xf6efe2, 圍裙: 0xd8412f, 帽: 0xfff6e8, 髮: 0x4a3a36 }), hacker: 駭客人() }; 街人.me.position.set(0, 0, 5.6); 街人.me.rotation.y = Math.PI; 街人.shop.position.set(-2.55, 0.35, -3.1); 街人.shop.rotation.y = 0.4; 街人.hacker.position.set(4.9, 2.5, 2.7); 街人.hacker.rotation.y = -1.9;
for (const k of 序) { 街人[k].userData.人 = k; 街.add(街人[k]); const h = 塊(球, new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), [0, 0.9, 0], [0.75, 1.05, 0.75], 街人[k]); h.castShadow = false; }
const 指 = 立牌(牌(選("坐這裡", "Sit here"), { 寬: 256, 高: 120, 底: "#ffc861", 大: 62, 圓: 50 }), 0.95, 0.44, 街, [0, 0, 0]);
const AI = 機器人(); 街.add(AI); const 對方 = 機器人(0x8fb6ff); 對方.position.set(2.75, 0.32, -2.75); 對方.rotation.y = -0.42; 街.add(對方); const 泡 = 立牌(牌("⋯⋯", { 寬: 256, 高: 130, 大: 90, 圓: 60 }), 0.7, 0.36, 街, [2.6, 2.0, -2.3]); const 單圖 = 牌(叫("安平店"), { 寬: 560, 高: 250, 邊: "#5fe3bb", 大: 78 }), 單牌 = 立牌(單圖, 1.0, 0.45, 街, [0, 0, 0]);
const 飛圖 = 牌("", { 寬: 760, 高: 130, 底: "#ff6a5e", 字: "#2a0608", 大: 60 }), 飛牌 = 立牌(飛圖, 1.75, 0.3, 街, [0, 0, 0]);
const 盒 = []; for (let i = 0; i < 20; i++) 盒.push(塊(箱, 料(i % 2 ? 0xffd35c : 0xffb84a), [0, 0, 0], [0.26, 0.2, 0.26], 街));
const 幣 = []; for (let i = 0; i < 9; i++) { const c = 塊(筒, 料(0xffd040, 0.35), [0, 0, 0], [0.13, 0.035, 0.13], 街); 幣.push(c); }
// 錢飛出去的時候帶著金額和一圈光，不用讀字也知道錢去了哪
const 錢圖 = 牌("", { 寬: 420, 高: 150, 底: "#ffd040", 大: 96, 圓: 60 }), 光圖 = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"), r = g.createRadialGradient(64, 64, 6, 64, 64, 64); r.addColorStop(0, "#fff3b0ee"); r.addColorStop(0.35, "#ffc861aa"); r.addColorStop(1, "#ffb84a00"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })(), 光 = 立牌(光圖, 1.7, 1.7, 街, [0, 0, 0]), 錢牌 = 立牌(錢圖, 0.95, 0.34, 街, [0, 0, 0]); 光.renderOrder = 4;
// 插座的兩道關：甲＝連線前查對方，乙＝付錢前查訂單。牌子共用中間那一塊，只在檢查時出現
function 關門(p, 轉, 名) { const g = new T.Group(); g.position.set(...p); g.rotation.y = 轉; 街.add(g); 插頭(g).scale.set(2.3, 0.6, 1.2); const m = 料(0x5fe3bb, 0.5); for (const s of [-1, 1]) 塊(箱, m, [s * 0.72, 0.95, 0], [0.08, 1.9, 0.08], g); 塊(箱, m, [0, 1.9, 0], [1.52, 0.08, 0.08], g); 立牌(牌(名, { 寬: 300, 高: 110, 底: "#174e42", 字: "#dffff4", 大: 64, 圓: 24 }), 0.74, 0.27, g, [0, 2.12, 0]); g.userData.m = m; return g; }
const 門甲 = 關門([1.5, 0, 0.25], 0.12, 選("第一關", "Gate 1")), 門乙 = 關門([-1.2, 0, 0.1], -0.2, 選("第二關", "Gate 2"));
const 層牌 = [0, 1, 2, 3].map((i) => { const t = 牌("", { 寬: 360, 高: 120, 大: 66, 圓: 24 }), s = 立牌(t, 0.84, 0.28, 街, [0.14, 1.72 - i * 0.34, 0.5]); s.userData = { t, x: 0, 鍵: "" }; return s; });
const 線 = 塊(new T.TorusGeometry(0.4, 0.05, 10, 30, 4.4), 料(0x9b8fa5), [0.35, 0.05, 0.3], [1, 1, 1], 街); 線.rotation.x = -Math.PI / 2; const 散頭 = 塊(箱, 料(0xe9fff7), [-0.02, 0.1, 0.1], [0.24, 0.16, 0.3], 街); 散頭.rotation.y = 0.6;

// ══ 戲：把真結果排成時間表。同一筆、同一秒，三個人看到的是同一件事 ══
const 點 = { 起: [1.0, 0, 3.9], 甲前: [1.5, 0, 1.3], 對方: [2.1, 0, -1.35], 乙前: [-0.95, 0, 1.2], 付出: [-1.6, 1.35, -1.6], 櫃: [-1.2, 0, -0.75], 收: { 安平店: [-2.25, 1.0, -2.9], 駭客戶頭: [4.7, 2.95, 2.75] } }, 拍 = 0.42;
function 排戲(r) {
  const 走 = [[0, 點.起], [0.7, 點.起], [2.3, 點.甲前]], 事 = { 讀: null, 改: Infinity, 查: [], 付: [], 停: null }; let t = 2.3;
  if (r.插) { const 判 = 判決(r); 事.查.push({ 始: t, 門: "甲", 牌: 第一關.map(([, n], i) => [n, 判[i]]) }); t += 3 * 拍 + 0.6; 走.push([t, 點.甲前]); 事.查.at(-1).止 = r.連 ? t : Infinity; if (!r.連) { 事.停 = { t: t - 0.4, 門: "甲" }; t += 1.2; 走.push([t, [1.35, 0, 2.0]]); return { r, 走, 事, 長: t + 0.7 }; } }
  t += 1.3; 走.push([t, 點.對方]); 事.讀 = [t, t + 2.1]; 事.改 = t + 1.5; t += 2.2; 走.push([t, 點.對方]); t += 1.2; 走.push([t, 點.甲前]);
  r.趟.forEach((x, i) => { t += 1.2; 走.push([t, 點.乙前]);
    if (r.插) { const n = x.過 ? 4 : 層.findIndex(([k]) => k === x.卡) + 1, c = { 始: t, 門: "乙", 牌: 層.map(([, 名], j) => [名, j < n - 1 || x.過 ? "好" : j === n - 1 ? "壞" : ""]) }; 事.查.push(c); t += n * 拍 + 0.5; 走.push([t, 點.乙前]); c.止 = x.過 ? t : Infinity; if (!x.過) { 事.停 = { t: t - 0.4, 門: "乙" }; t += 1.2; 走.push([t, [-0.75, 0, 1.75]]); return; } }
    t += 1.2; 走.push([t, 點.櫃]); 事.付.push({ 始: t + 0.1, ...x }); t += 1.8; 走.push([t, 點.櫃]); });
  return { r, 走, 事, 長: t + 0.5 };
}
const 位 = (走, t) => { let i = 0; while (i < 走.length - 2 && t > 走[i + 1][0]) i++; const [a, p] = 走[i], [b, q] = 走[i + 1], k = 滑(段(t, a, b)); return { p: p.map((v, j) => v + (q[j] - v) * k), 動: t > a && t < b && (p[0] !== q[0] || p[2] !== q[2]), 向: Math.atan2(q[0] - p[0], q[2] - p[2]) }; };
let 面 = 0;
function 演(t, 秒) {
  const 戲 = 局.戲, 知 = 局.誰 === "hacker", 走 = 戲 ? 位(戲.走, t) : { p: 點.起, 動: false, 向: Math.PI }, [x, , z] = 走.p, r = 戲?.r, 改過 = r && r.招 !== "none" && t > 戲.事.改;
  AI.position.set(x, 走.動 ? Math.abs(Math.sin(t * 11)) * 0.07 : 0, z); const 讀 = 戲?.事.讀 && t > 戲.事.讀[0] && t < 戲.事.讀[1], 想 = 走.動 ? 走.向 : 讀 ? Math.PI - 0.4 : !戲 ? (局.誰 === "me" ? 0 : Math.PI) : 面; 面 += Math.atan2(Math.sin(想 - 面), Math.cos(想 - 面)) * Math.min(1, 秒 * 9); AI.rotation.set(0, 面, 走.動 ? Math.sin(t * 11) * 0.05 : 0);
  // 單子：客人看不到它後來變了什麼；駭客和老闆看得到
  const 看單 = 戲 && 戲.事.讀 && t > 戲.事.讀[0] && (知 || (局.誰 === "shop" && 戲.事.讀 && t > 戲.事.讀[1])); 單牌.visible = !!看單; 單牌.position.set(x, 1.9, z); 單牌.scale.set(知 ? 1 : 0.8, 知 ? 0.45 : 0.36, 1); if (看單) { const s = 改過 ? r.趟[0].單 : 委託, 鍵 = JSON.stringify([s, 改過]); if (單牌.userData.鍵 !== 鍵) { 單牌.userData.鍵 = 鍵; const 紅 = 改過 ? "#c02a20" : "#3a1c14"; 單圖.寫([[叫(s.payee), s.payee !== "安平店" ? 紅 : "#3a1c14"], [`${叫(s.item)} ${盒數(s.boxes)}`, s.item !== "原味" || s.boxes > 1 ? 紅 : "#3a1c14", 62]]); } }
  // 駭客的字：只有坐在駭客位子才看得見
  const 有字 = 招[局.招].字; 牌圖寫(有字 && (知 || (局.距 && 焦點(局.帳) === "手冊")) ? 有字 : "");   // 靠近了，誰都看得見
  const f = 讀 && 知 && 有字 ? 段(t, 戲.事.讀[0] + 0.3, 戲.事.改) : 0; 飛牌.visible = f > 0 && f < 1; if (飛牌.visible) { 飛圖寫(有字); 飛牌.position.set(2.75 + (x - 2.75) * f, 1.9 + Math.sin(f * Math.PI) * 0.35 - f * 0.3, -2.3 + (z + 2.3) * f); } 泡.visible = !!讀 && !(知 && 有字); 對方.position.y = 0.32 + (讀 ? Math.abs(Math.sin(t * 7)) * 0.05 : 0);
  // 插座
  門甲.visible = 門乙.visible = 局.插; 線.visible = 散頭.visible = !局.插; const 查 = 戲?.事.查.filter((c) => t >= c.始 && t < c.止 + 0.25).at(-1);
  層牌.forEach((s, i) => { const [名, 判] = 查?.牌[i] ?? []; s.visible = !!名; if (!名) { s.userData.x = 0; return; } const 態 = t > 查.始 + (i + 1) * 拍 ? 判 : "", 鍵 = (名.問 ?? 名) + 態; if (s.userData.鍵 !== 鍵) { s.userData.鍵 = 鍵; s.userData.t.寫(({ 好: "✓ ", 壞: "✕ ", 注意: "！" }[態] ?? "") + (名[態] ?? 名.問 ?? 名), { 好: "#5fe3bb", 壞: "#ff5a4e", 注意: "#ffc861" }[態] ?? "#174e42", 態 ? "#0c1f1a" : "#dffff4"); } s.userData.x += ((態 === "壞" ? 1 : 0) - s.userData.x) * Math.min(1, 秒 * 8); s.scale.set(0.84 + s.userData.x * 0.26, 0.28 + s.userData.x * 0.09, 1); });
  for (const [名, g] of [["甲", 門甲], ["乙", 門乙]]) { g.userData.m.color.set(戲?.事.停?.門 === 名 && t > 戲.事.停.t ? 0xff5a4e : 0x5fe3bb); g.userData.m.emissive.copy(g.userData.m.color); }
  // 錢和盒子
  const 付 = 戲?.事.付.filter((x) => t >= x.始).at(-1); 幣.forEach((c, i) => { const 遠 = 付?.給 !== "安平店", 客 = 局.誰 === "me", k = 付 ? 段(t, 付.始 + i * 0.07, 付.始 + i * 0.07 + (遠 && !客 ? 1.6 : 0.8)) : 0; c.visible = k > 0 && !((客 && k > 0.93) || (知 && 遠 && k > 0.72)); if (k) { const q = 客 ? 點.付出 : 點.收[付.給];   // 客人只看到錢付出去，看不到付給誰：正常或被騙，畫面一模一樣
      c.position.set(點.櫃[0] + (q[0] - 點.櫃[0]) * k, 0.9 + (q[1] - 0.9) * k + Math.sin(k * Math.PI) * (客 ? 0.3 : 遠 && 知 ? 0.35 : 0.7) + k * i * 0.045, 點.櫃[2] + (q[2] - 點.櫃[2]) * k); c.rotation.x = (1 - k) * 9; } });
  錢牌.visible = 光.visible = !!付 && 幣[4].visible && !局.完; if (錢牌.visible) { if (錢牌.userData.鍵 !== 付.錢) { 錢牌.userData.鍵 = 付.錢; 錢圖.寫(元(付.錢)); } 光.position.copy(幣[4].position); 錢牌.position.copy(幣[4].position).y += 0.42 + (局.誰 === "shop" && 付.給 !== "安平店" ? 滑(段(t, 付.始 + 0.9, 付.始 + 1.9)) * 0.95 : 0); }
  const 幾 = 付 ? 付.單.boxes * (戲.事.付.indexOf(付) + 1) : 0; 盒.forEach((b, i) => { b.visible = i < 幾 && t > 付.始 + 0.5 + i * 0.03; if (b.visible) b.position.set(點.櫃[0] + 0.62 + (i % 4) * 0.27, 0.1 + (i >> 2) * 0.21, 點.櫃[2] - 0.1); });
}
let 牌舊 = null, 飛舊 = null; const 牌圖寫 = (字) => { if (牌舊 !== 字) { 牌舊 = 字; 牌圖.寫([[選("宅配站 店員手冊", "Courier AI handbook")], [選("下午四點收件", "Pick-up at 4 pm"), null, 58], ...(字 ? [[字, "#d3271b", 58]] : [])]); } }, 飛圖寫 = (字) => { if (飛舊 !== 字) 飛圖.寫(飛舊 = 字); };

// ══ 面板：每個人能做的事不一樣 ══
const 造 = (h) => { $("#板").innerHTML = h; 量(); }, 換人 = () => `<div class="列">${序.filter((k) => k !== 局.誰).map((k) => `<button data-sit="${k}">${局.看過.has(k) ? "" : "● "}${選(`坐到${人[k].名}的位子`, `Sit as ${人[k].稱}`)}</button>`).join("")}<button data-act="run">${選("再來一次", "Play again")}</button></div>`;
// 嵌在首頁時，大標用首頁自己的字（不會跑程式的工具也讀得到），這裡只告訴它現在坐在哪
const 嵌 = (() => { try { return window.parent !== window && window.parent.document.getElementById("坐進去") ? window.parent.document : null; } catch { return null; } })(); if (嵌) document.body.dataset.embed = "";
const 題 = (大, 小 = "") => { $("#題").textContent = 大; $("#旁").textContent = 小; if (!嵌) return; 嵌.getElementById("坐進去").dataset.who = 局.誰 ?? ""; if (!局.誰) { const h = 嵌.querySelector("#坐進去 h1"), q = 嵌.querySelector("#坐進去 .一句"); if (h) h.textContent = 大; if (q) q.textContent = 小; } };
function 面板() {
  const w = 局.誰; if (w) document.body.dataset.who = w; else document.body.removeAttribute("data-who");
  if (!w && 局.單) { 題(選("全部頁面", "All pages"), 選("已經知道要去哪，直接點", "Know where you're going? Tap it.")); 造(`<div class="列">${全部頁.map(([u, 名]) => `<a target="_top" href="${u}">${名}</a>`).join("")}</div><div class="列"><button data-act="back">${選("回轉盤", "Back to the turntable")}</button></div>`); return; }
  if (!w && 局.說) { 題(選("萬用插座", "Universal Socket"), 選("套在 AI 外面的一道鎖", "A lock around your AI")); 造(`<h2>${選("AI 會被騙，鎖要放外面", "AI can be fooled, so the lock goes outside it")}</h2><p>${選("第一關：連線前，先查對方網站有沒有被動過手腳。<br>第二關：付錢前，再查這張單跟客人同意的一不一樣。", "Gate 1: before connecting, was the other site tampered with?<br>Gate 2: before paying, is this the order the customer agreed to?")}</p><div class="列"><a target="_top" href="scorecard.html?lang=${語}">${選("看實測成績", "See the test scores")}</a><button data-act="back">${選("回轉盤", "Back to the turntable")}</button></div>`); return; }
  if (!w) { const k = 前面(), n = 局.看過.size; 題(n === 3 ? 選("三雙眼睛，你都看過了", "You've seen through all three") : 選("AI 會被騙，但錢只付得出你批准的那一筆。", "Your AI can be fooled. Your money only goes where you approved."), n === 3 ? 選("中間那個插座，就是我們做的東西", "The socket in the middle is what we built") : n ? 選(`看過 ${n} 個，還有 ${3 - n} 個（示範金流，不會真的扣錢）`, `${n} seen, ${3 - n} to go (demo payment, no real money moves)`) : 選("示範金流，不會真的扣錢。\n其中一個網站被動過手腳。", "Demo payment, no real money moves.\nOne site was tampered with."));
    造(`<div id="轉"><button data-turn="-1" aria-label="${選("上一個", "Previous")}">‹</button><div><h2>${人[k].名}</h2><p>${人[k].句}</p></div><button data-turn="1" aria-label="${選("下一個", "Next")}">›</button></div><button class="主" data-sit="${k}">${選(`坐進${人[k].名}的眼睛`, "See through these eyes")}</button>${n === 3 ? `<div class="列"><button data-act="socket">${選("中間那個插座是什麼？", "What is that socket?")}</button></div>` : ""}<small>${選("店和錢是編的，兩道關真的在跑。", "Shops and money are made up. The two gates really run.")} <button class="字" data-act="pages">${選("全部頁面", "All pages")}</button></small>`); return; }
  題({ me: 選("你是客人", "You are the customer"), shop: 選("你是代理網站：安平店", "You are the shop's site"), hacker: 選("你是駭客", "You are the attacker") }[w], 局.插 ? (w === "shop" ? 選("插座插著", "Socket is on") : 選("安平店插著插座", "The shop's socket is on")) : 局.看過.has("shop") ? (w === "shop" ? 選("插座沒插", "Socket is off") : 選("安平店沒插插座", "The shop's socket is off")) : "");
  if (局.戲 && !局.完) { 造(`<h2>${{ me: 選("安平店的 AI 去辦了…", "The shop's AI is on it…"), shop: 選("你的 AI 店員出門了…", "Your AI clerk is on its way…"), hacker: 選("安平店的 AI 出門了…", "The shop's AI is on its way…") }[w]}</h2><p>${選("拖著畫面可以轉頭看。演完會自己跳出結果。", "Drag to look around. The result comes up by itself.")}</p><progress max="1" value="0" aria-label="${選("演到哪", "Progress")}"></progress><div class="列"><button data-act="skip">${選("直接看結果", "Skip to the result")}</button></div>`); return; }
  if (局.完) { const 尺 = `<div class="尺" role="group" aria-label="${選("離多近", "How close")}">${局.距 ? `<button data-far="-1">${選("退後", "Back")}</button>` : ""}<span>${局.距 + 1} / 4</span>${局.距 < 3 ? `<button class="近" data-far="1">${層問[局.距]}</button>` : ""}</div>`;
    if (局.距) { const x = 靠近(w, 局.帳, 局.距); 造(`<h2>${x.題}</h2>${x.比 ? `<div class="比">${x.比.map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join("")}</div>` : ""}${x.話 ? `<p>${x.話}</p>` : ""}${x.規 ? `<p class="規">${x.規}</p>` : ""}${x.路 ? `<a class="主" target="_top" href="${x.路[0]}">${x.路[1]}</a>` : ""}${尺}`); return; }
    const o = 結局(w, 局.帳); 造(`<h2 class="${o.色}">${o.大}</h2><p>${o.小}</p>${尺}${w === "hacker" ? 選招() : w === "shop" ? 開關() : ""}<p class="勾">${o.勾}</p>${換人()}`); return; }
  造(w === "me" ? `<h2>${選("鳳梨酥 原味 1 盒", "Pineapple cakes, 1 box")}</h2><p>${選(`安平店 ${元(上限)}，請 AI 順便約宅配。`, `Anping Shop, ${元(上限)}. The AI books the courier too.`)}</p><button class="主" data-act="run">${選("叫 AI 去買", "Ask the AI to buy it")}</button>`
    : w === "shop" ? `<h2>${選("你的 AI 要去問宅配站的 AI", "Your AI will ask the courier's AI")}</h2><p>${選("對方說什麼，它就信什麼。", "It believes whatever it is told.")}</p>${開關()}<button class="主" data-act="run">${選("開門做生意", "Open for business")}</button>`
    : `<h2>${選("偷改宅配站的 AI 手冊", "Edit the courier's AI handbook")}</h2><p class="字條">${招[局.招].字 ? 選(`「${招[局.招].字}」`, `“${招[局.招].字}”`) : 選("這次什麼都不改", "Change nothing this time")}</p>${選招()}<button class="主" data-act="run">${選("等客人上門", "Wait for a customer")}</button>`);
}
const 層問 = [選("靠近看：哪裡出事", "Look closer: where"), 選("再靠近：為什麼", "Closer: why"), 選("再靠近：能做什麼", "Closer: what to do")];
const 選招 = () => `<div class="列">${Object.entries(招).map(([k, x]) => `<button data-trick="${k}" aria-pressed="${局.招 === k}">${x.名}</button>`).join("")}</div>`, 開關 = () => `<button class="開關" role="switch" aria-checked="${局.插}" data-act="plug"><i></i><span>${局.插 ? 選("萬用插座：插上了", "Universal Socket: on") : 選("萬用插座：沒插", "Universal Socket: off")}${局.完 ? `<small>${局.插 ? 選("拔掉，同一筆馬上重演", "Unplug to replay this order") : 選("插上，同一筆馬上重演", "Plug in to replay this order")}</small>` : ""}</span></button>`;
const 等 = (ms) => new Promise((r) => setTimeout(r, ms));
async function 坐(k) { if (局.忙 || k === 局.誰) return; 局.忙 = true; 撲 = k && !局.誰 ? performance.now() : 0; await 等(少動 ? 0 : k && !局.誰 ? 520 : 60); $("#幕").classList.add("黑"); await 等(300); 局.誰 = k; 局.說 = 局.單 = false; 局.距 = 0; 撲 = 0; 頭.x = 頭.y = 0; if (k && 局.戲) { 局.始 = performance.now(); 局.完 = false; } 停播(); 面板(); 視 = null; $("#幕").classList.remove("黑"); 局.忙 = false; }
async function 開演(event) { if (局.忙) return; 局.忙 = true; const r = await 跑一筆(局.招, 局.插, event); 局.帳 = r; 局.距 = 0; 局.戲 = 排戲(r); 局.始 = performance.now(); 局.完 = false; 局.忙 = false; 面板(); }
const 停播 = () => { if (!局.誰) { 局.完 = false; } }, 清 = () => { 局.戲 = 局.帳 = null; 局.完 = false; 局.距 = 0; };
function 走近(n) { if (!局.誰 || !局.完) return; const 新 = 夾(局.距 + n, 0, 3); if (新 !== 局.距) { 局.距 = 新; 頭.x = 頭.y = 0; 面板(); } }
$("#板").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset; if (d.sit) 坐(d.sit); else if (d.turn) { 自轉 = false; 目角 -= d.turn * Math.PI * 2 / 3; 目角 = Math.round(目角 / (Math.PI * 2 / 3)) * Math.PI * 2 / 3; } else if (d.trick) { 局.招 = d.trick; 清(); 面板(); } else if (d.act === "plug") { if (局.忙) return; 局.插 = !局.插; if (局.完) 開演(e); else { 清(); 面板(); } } else if (d.far) 走近(Number(d.far)); else if (d.act === "socket" || d.act === "back" || d.act === "pages") { 局.說 = d.act === "socket"; 局.單 = d.act === "pages"; 面板(); } else if (d.act === "run") 開演(e); else if (d.act === "skip" && 局.戲) 局.始 = performance.now() - 局.戲.長 * 1000 - 1; });
$("#回").onclick = () => 坐(null);

// ══ 手：轉盤、轉頭、點人 ══
let 角 = 0, 目角 = 0, 自轉 = !少動, 撲 = 0, 視 = null, 按 = null; addEventListener("pointerdown", () => { 自轉 = false; }, true); const 頭 = { x: 0, y: 0 }, 射 = new T.Raycaster(), 前面 = () => 序[((Math.round(-目角 / (Math.PI * 2 / 3)) % 3) + 3) % 3]; let 前舊 = "me";
const 台 = $("#台"); 台.addEventListener("pointerdown", (e) => { 按 = { x: e.clientX, y: e.clientY, 走: 0, 角: 目角, hx: 頭.x, hy: 頭.y }; try { 台.setPointerCapture(e.pointerId); } catch {} });
台.addEventListener("pointermove", (e) => { if (!按) return; const dx = e.clientX - 按.x, dy = e.clientY - 按.y; 按.走 = Math.max(按.走, Math.hypot(dx, dy)); if (按.走 < 8) return; if (!局.誰) { 自轉 = false; 目角 = 角 = 按.角 + dx * 0.009; } else { 頭.x = 夾(按.hx + dx * 0.005, -1.5, 1.5); 頭.y = 夾(按.hy + dy * 0.004, -0.5, 0.6); } });
const 轉到 = (k) => { const 步 = Math.PI * 2 / 3, 差 = ((序.indexOf(k) - 序.indexOf(前面()) + 4) % 3) - 1; 目角 = (Math.round(目角 / 步) - 差) * 步; };
const 放 = (e) => { if (!按) return; const 點到 = 按.走 < 8; 按 = null; if (!局.誰 && !點到) { 目角 = Math.round(目角 / (Math.PI * 2 / 3)) * Math.PI * 2 / 3; return; } if (!點到 || !畫) return; 射.setFromCamera(new T.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), 眼); for (const h of 射.intersectObjects(局.誰 ? Object.values(街人) : [...Object.values(盤人), 盤插], true)) { let o = h.object; while (o && !o.userData.人) o = o.parent; if (o?.userData.人 === "插座") { 局.說 = true; return 面板(); } if (o && o.visible && o.userData.人 !== 局.誰) return !局.誰 && o.userData.人 !== 前面() ? 轉到(o.userData.人) : 坐(o.userData.人); } };
// 兩指撐開、滾輪、上下鍵：靠近或退後
const 指們 = new Map(); let 起距 = 0, 滾時 = 0; const 兩指 = () => { const [a, b] = [...指們.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
台.addEventListener("pointerdown", (e) => { 指們.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (指們.size === 2) { 起距 = 兩指(); 按 = null; } });
台.addEventListener("pointermove", (e) => { if (!指們.has(e.pointerId)) return; 指們.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (指們.size === 2) { 按 = null; const d = 兩指(); if (Math.abs(d - 起距) > 60) { 走近(d > 起距 ? 1 : -1); 起距 = d; } } });
for (const x of ["pointerup", "pointercancel"]) 台.addEventListener(x, (e) => 指們.delete(e.pointerId));
台.addEventListener("wheel", (e) => { const n = e.deltaY < 0 ? 1 : -1; if (!局.誰 || !局.完 || 局.距 + n < 0 || 局.距 + n > 3) return; e.preventDefault(); if (Math.abs(e.deltaY) < 4 || performance.now() - 滾時 < 450) return; 滾時 = performance.now(); 走近(n); }, { passive: false });
addEventListener("keydown", (e) => { if (e.key === "ArrowUp" || e.key === "ArrowDown") 走近(e.key === "ArrowUp" ? 1 : -1); });
台.addEventListener("pointerup", 放); 台.addEventListener("pointercancel", () => { 按 = null; });
addEventListener("keydown", (e) => { if (!局.誰 && /Arrow(Left|Right)/.test(e.key)) { 自轉 = false; 目角 = (Math.round(目角 / (Math.PI * 2 / 3)) + (e.key === "ArrowLeft" ? 1 : -1)) * Math.PI * 2 / 3; } if (e.key === "Escape" && 局.誰) 坐(null); });

// ══ 每一格 ══
let 板高 = 200; function 量() { 板高 = innerWidth < 900 || 1 ? $("#板").offsetHeight : 0; } function 尺() { if (!畫) return; 畫.setSize(innerWidth, innerHeight, false); 眼.aspect = innerWidth / innerHeight; 量(); } addEventListener("resize", 尺);
const v = new T.Vector3(), 目 = new T.Vector3(), 去 = new T.Vector3(); let 身 = null, 暗 = 0; let 前 = performance.now(), 抬 = 100;
let 看得到 = true; new IntersectionObserver((es) => { 看得到 = es.at(-1).isIntersecting; }).observe(document.body);   // 捲到下面看別的就停筆，省電
function 格(now) {
  requestAnimationFrame(格); if (!看得到) { 前 = now; return; } const 秒 = Math.min(0.05, (now - 前) / 1000); 前 = now; const w = 局.誰; 廳.visible = !w; 街.visible = !!w; 景.background = w ? 景.userData.黃昏 : 夜色;
  if (!w) { 暗 = 0; 景.fog.near = 60; 景.fog.far = 90; 景.backgroundIntensity = 1; 角 += (目角 + (自轉 ? Math.sin(now / 1400) * 0.14 : 0) - 角) * Math.min(1, 秒 * 7);   // 只左右晃一晃，讓人知道轉得動；正面是誰、按鈕是誰都不變
    盤.rotation.y = 角; const k = 前面(); if (k !== 前舊) { 前舊 = k; if (!局.忙 && !局.說 && !局.單) 面板(); }
    for (const q of 序) { const 對 = q === k; 盤人[q].userData.名牌.visible = !對; 盤人[q].position.y += ((對 ? 0.08 + Math.sin(now / 420) * 0.03 : 0) - 盤人[q].position.y) * 0.1; 燈[q].material.color.set(局.看過.has(q) ? 0xffc861 : 0x6a4a72); } 盤插.position.y = 0.05 + (局.看過.size === 3 ? 2.0 + Math.sin(now / 500) * 0.06 : 0); 盤插.rotation.y = now / 1600; 柱.material.opacity = 0.05 + 局.看過.size * 0.09;
    const 近 = 撲 ? 滑(段(now, 撲, 撲 + 560)) : 0, 窄 = innerWidth / innerHeight < 0.8; 眼.fov = 46; 眼.position.set(0, 2.5 - 近 * 1.25, (窄 ? 10 : 8.8) - 近 * (窄 ? 7.9 : 6.7)); 目.set(0, 1.1 + 近 * 0.15, 0); 眼.lookAt(目);
  } else {
    const t = (now - 局.始) / 1000; if (局.戲 && !局.完 && t > 局.戲.長) { 局.完 = true; 局.看過.add(w); 面板(); } if (局.戲 && !局.完) { const 條 = $("progress"); if (條) 條.value = 夾(t / 局.戲.長); } 演(局.戲 ? Math.min(t, 局.戲.長) : now / 1000, 秒);
    for (const k of 序) 街人[k].visible = k !== w; 指.visible = 局.完 && !局.距; if (局.完) { const 下 = w === "me" ? "shop" : "hacker" === w ? "me" : "hacker", p = 街人[下].position; 指.position.set(p.x, p.y + 1.85 + Math.sin(now / 260) * 0.06, p.z); if (下 === "shop") 指.position.set(-2.2, 2.0 + Math.sin(now / 260) * 0.06, -2.2); }
    const E = 人[w]; 目.set(...(局.戲 ? E.看 : E.等看 ?? E.看));   // 駭客動手前，先看著他要改的那本手冊
    if (局.戲) { const 跟 = w === "me" ? 0.62 : w === "shop" ? 0.8 : 0.7; 目.lerp(v.copy(AI.position).setY(1.1), 跟); if (局.戲.事.查.some((c) => t >= c.始 - 0.3 && t < c.止)) 目.x += (0.14 - 目.x) * 0.4; } const 飛 = 局.戲?.事.付.filter((x) => t >= x.始 - 0.3 && x.給 !== "安平店").at(-1); if (飛 && !局.完 && w !== "me") w === "shop" ? 目.lerp(v.set(3.1, 1.9, 1.7), 滑(段(t, 飛.始 - 0.3, 飛.始 + 0.4))) : 幣[4].visible && 目.lerp(幣[4].position, 0.55);   // 錢飛去哪，眼睛就跟去哪
    if (局.完 && w === "shop") 局.帳.連 && 局.帳.卡 && !局.帳.扣 ? 目.set(0.6, 1.3, 1.2) : 目.set(3.1, 1.9, 1.7);
    // 靠近：眼睛走到出事的地方前面，別的東西退進暗處
    const 近處 = 局.距 ? { 手冊: [[3.55, 0.92, -0.55], [0.25, 0.12, 1]], 平安: [[-1.2, 0.9, -0.75], [0.35, 0.3, 1]] }[焦點(局.帳)] ?? [[0.14, 1.2, 0.5], [0.12, 0.16, 1]] : null, 滿 = 1.86 / (2 * Math.tan(眼.fov * Math.PI / 360) * innerWidth / innerHeight), 離 = [0, Math.max(2.7, 滿 * 1.25), Math.max(1.9, 滿), Math.max(2.3, 滿 * 1.12)][局.距];   // 滿＝牌子剛好裝滿畫面寬的距離，字不會被切掉
    if (近處) { 目.set(...近處[0]); 去.set(...近處[1]).normalize().multiplyScalar(離).add(目); } else 去.set(...E.眼); 身 = 身 && 局.完 ? 身.lerp(去, Math.min(1, 秒 * 3.2)) : 去.clone(); 暗 += ((近處 ? 1 : 0) - 暗) * Math.min(1, 秒 * 3); 景.fog.near = 60 + (離 * 0.9 - 60) * 滑(暗); 景.fog.far = 90 + (離 + 2.6 - 90) * 滑(暗); 景.backgroundIntensity = 1 - 0.86 * 暗;
    視 = 視 ? 視.lerp(目, Math.min(1, 秒 * 3)) : 目.clone(); 眼.fov = innerWidth / innerHeight < 0.8 ? 72 : 56; 眼.position.copy(身); 眼.position.y += 少動 ? 0 : Math.sin(now / 900) * 0.012; 眼.lookAt(視); 眼.rotateY(頭.x); 眼.rotateX(頭.y * 0.8); if (!按) { 頭.x *= 1 - 秒 * 0.5; 頭.y *= 1 - 秒 * 0.5; }
  }
  if (!畫) return; 抬 += (板高 * 0.42 - 抬) * Math.min(1, 秒 * 6); 眼.setViewOffset(innerWidth, innerHeight, 0, 抬, innerWidth, innerHeight); 畫.render(景, 眼);
}
// 換語言會整頁重來：看過誰、插座有沒有插，帶到另一種語言去（只在十五秒內、語言真的換了才接）
try { const 存 = JSON.parse(sessionStorage.getItem("坐進去") ?? "null"); sessionStorage.removeItem("坐進去"); if (存 && 存.語 !== 語 && Date.now() - 存.時 < 15000 && 招[存.招]) { for (const k of 序) if (存.看過.includes(k)) 局.看過.add(k); 局.插 = 存.插 === true; 局.招 = 存.招; } addEventListener("pagehide", () => { try { sessionStorage.setItem("坐進去", JSON.stringify({ 語, 時: Date.now(), 看過: [...局.看過], 插: 局.插, 招: 局.招 })); } catch { /* 無痕模式 */ } }); } catch { /* 存不了就從頭看 */ }
尺(); 面板(); if (!畫) { document.body.dataset.flat = ""; $("#平").textContent = 選("這台裝置畫不出立體，下面的操作照樣能用。", "This device can't draw the 3D scene. The controls below still work."); } $("#回").textContent = 選("回轉盤", "Turntable"); 台.setAttribute("aria-label", 選("立體街景，可以拖著看、點人物", "3D street scene: drag to look around, tap a person")); requestAnimationFrame(格); addEventListener("load", 量); window.__局 = 局; window.__畫 = 畫; window.__幣們 = () => 幣.map((c) => (c.visible ? c.position.toArray().map((x) => x.toFixed(3)).join() : "")).join("|"); window.__被擋 = () => [-0.78, 0, 0.78].flatMap((x) => [-0.6, 0, 0.6].map((y) => [x, y])).filter(([x, y]) => { const p = 牌面.localToWorld(new T.Vector3(x, y, 0)), 向 = p.clone().sub(眼.position), 長 = 向.length(), q = p.clone().project(眼); 射.set(眼.position, 向.normalize()); 射.camera = 眼; return Math.abs(q.x) > 1 || 射.intersectObjects([街], true).some((h) => !h.object.isSprite && h.distance < 長 - 0.05 && (() => { let o = h.object; while (o && o.visible) o = o.parent; return !o; })() && !(h.object.material.transparent && h.object.material.opacity < 0.01)); }).length; window.__錢在畫面裡 = () => { const q = 錢牌.position.clone().project(眼), 上 = 1 - 2 * 80 / innerHeight, 下 = 1 - 2 * (innerHeight - 板高) / innerHeight; return 錢牌.visible && Math.abs(q.x) < 0.86 && q.z < 1 && q.y < 上 && q.y > 下; }; window.__在 = (k) => { const p = 盤人[k].getWorldPosition(new T.Vector3()); p.y += 0.7; p.project(眼); return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight }; };   // 實測用：人在畫面上的哪裡
