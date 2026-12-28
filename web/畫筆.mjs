// 畫筆：沒有顯示卡（WebGL）的裝置，用一般運算畫同一個場景。跟 three.js 的畫家同一組用法：setSize、render(景, 眼)。
// 為什麼要有：雲端瀏覽器、公司電腦、AI 代理常常關掉 WebGL，第一屏就只剩一片紫色。這裡讀的是同一份場景，所以劇情、招牌、鏡頭都一樣。
// 法
//   一　只畫，不改場景；結果、文字都不在這裡決定。
//   二　慢了就畫粗一點、少畫幾張，不准卡住按鈕：一張花多久，就至少休息一樣久。
//   三　遠近一點一點比（深度表），所以不會前後穿幫；牌子（Sprite）最後才貼，字用原尺寸畫，不會糊。
import * as T from "../dusk/lib/three.module.min.js";
const 上色 = new Uint8Array(4097); for (let i = 0; i <= 4096; i++) { const x = i / 4096; 上色[i] = Math.round(255 * (x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055)); }
const 碼 = (x) => 上色[x <= 0 ? 0 : x >= 1 ? 4096 : (x * 4096) | 0], 包 = (r, g, b) => (255 << 24 | 碼(b) << 16 | 碼(g) << 8 | 碼(r)) >>> 0;
const 混 = (a, b, k) => { const j = 1 - k; return (255 << 24 | ((a >> 16 & 255) * j + (b >> 16 & 255) * k) << 16 | ((a >> 8 & 255) * j + (b >> 8 & 255) * k) << 8 | ((a & 255) * j + (b & 255) * k)) >>> 0; };
const 階光 = [110 / 255, 185 / 255, 1];   // 卡通三階，跟 web/坐進去.mjs 的材質同一組

export function 做畫筆(台) {
  const 面 = 台.getContext("2d"); if (!面) return null;
  const 小 = document.createElement("canvas"), 筆 = 小.getContext("2d"); let 寬 = 1, 高 = 1, 粗 = 1, 圖, 色, 深, 影, 休到 = 0, 均 = 0, 外寬 = 1, 外高 = 1;
  const 圖庫 = new WeakMap(), 形庫 = new WeakMap(), 投 = new T.Matrix4(), 合 = new T.Matrix4(), 截 = new T.Frustum(), 影陣 = new T.Matrix4(), 法陣 = new T.Matrix3(), v = new T.Vector3();
  const 開 = () => { 寬 = Math.max(2, Math.round(外寬 * 粗)); 高 = Math.max(2, Math.round(外高 * 粗)); 小.width = 寬; 小.height = 高; 圖 = 筆.createImageData(寬, 高); 色 = new Uint32Array(圖.data.buffer); 深 = new Float32Array(寬 * 高); 影 = new Uint8Array(寬 * 高); };
  // 招牌的字：縮成幾種大小備用，遠的時候拿小張，字才不會閃
  const 取圖 = (t, 要寬) => { let 本 = 圖庫.get(t); if (!本 || 本.版 !== t.version) { 本 = { 版: t.version, 張: [] }; let c = t.image; for (;;) { 本.張.push({ w: c.width, h: c.height, d: new Uint32Array(c.getContext("2d").getImageData(0, 0, c.width, c.height).data.buffer) }); if (c.width < 48 || c.height < 24) break; const n = document.createElement("canvas"); n.width = c.width >> 1; n.height = c.height >> 1; const g = n.getContext("2d"); g.drawImage(c, 0, 0, n.width, n.height); c = n; } 圖庫.set(t, 本); } let i = 0; while (i < 本.張.length - 1 && 本.張[i].w > 要寬 * 1.5) i++; return 本.張[i]; };
  const 取形 = (g) => { let f = 形庫.get(g); if (!f) { const p = g.attributes.position; g.boundingSphere ?? g.computeBoundingSphere(); f = { n: p.count, p: p.array, q: g.attributes.normal.array, uv: g.attributes.uv?.array, i: g.index ? g.index.array : Uint32Array.from({ length: p.count }, (_, k) => k), xy: new Float32Array(p.count * 5) }; 形庫.set(g, f); } return f; };

  /** 塗一個三角形。a、b、c＝[x, y, 1/距離, 光, u, v]；塗(格, 1/距離, 光, u, v) */
  let 色階 = [0, 0, 0], 貼 = null, 霧 = 0, 霧近 = 0, 霧遠 = 1, 霧色 = 0, 透 = 1, 模 = 0;
  function 塗(ax, ay, aw, al, au, av, bx, by, bw, bl, bu, bv, cx, cy, cw, cl, cu, cv) {
    const 積 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (積 === 0) return; const 反 = 1 / 積;
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), x1 = Math.min(寬 - 1, Math.floor(Math.max(ax, bx, cx) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), y1 = Math.min(高 - 1, Math.floor(Math.max(ay, by, cy) - 0.5)); if (x0 > x1 || y0 > y1) return;
    const 甲x = (by - cy) * 反, 甲y = (cx - bx) * 反, 乙x = (cy - ay) * 反, 乙y = (ax - cx) * 反;
    const wx = 甲x * (aw - cw) + 乙x * (bw - cw), wy = 甲y * (aw - cw) + 乙y * (bw - cw), lx = 甲x * (al - cl) + 乙x * (bl - cl), ly = 甲y * (al - cl) + 乙y * (bl - cl);
    for (let y = y0; y <= y1; y++) {
      const dy = y + 0.5 - cy; let 左 = x0, 右 = x1; const 甲0 = 甲y * dy - 甲x * (cx - 0.5), 乙0 = 乙y * dy - 乙x * (cx - 0.5), 丙0 = 1 - 甲0 - 乙0, 丙x = -甲x - 乙x;   // 甲＝甲0＋甲x·x，三個都 ≥ 0 才在裡面
      for (const [k, m] of [[甲0, 甲x], [乙0, 乙x], [丙0, 丙x]]) { if (m > 0) 左 = Math.max(左, Math.ceil(-k / m - 1e-4)); else if (m < 0) 右 = Math.min(右, Math.floor(-k / m + 1e-4)); else if (k < -1e-6) 右 = -1; }
      if (左 > 右) continue; const 列 = y * 寬; let w = cw + wx * (左 + 0.5 - cx) + wy * dy, l = cl + lx * (左 + 0.5 - cx) + ly * dy;
      if (模 === 0) { for (let i = 列 + 左, 止 = 列 + 右; i <= 止; i++, w += wx, l += lx) if (w > 深[i]) { 深[i] = w; const c = 色階[l < 0.3333 ? 0 : l < 0.6667 ? 1 : 2]; if (霧) { let k = (1 / w - 霧近) / (霧遠 - 霧近); k = k < 0 ? 0 : k > 1 ? 1 : k; 色[i] = 混(c, 霧色, k * k * (3 - 2 * k)); } else 色[i] = c; } }
      else if (模 === 1) { for (let i = 列 + 左, 止 = 列 + 右; i <= 止; i++, w += wx) if (w > 深[i]) 色[i] = 混(色[i], 色階[2], 透); }   // 透明的柱子：不留深度
      else if (模 === 2) { for (let i = 列 + 左, 止 = 列 + 右; i <= 止; i++, w += wx) if (w > 深[i] * 0.985 && w < 深[i] * 1.03 && !影[i]) { 影[i] = 1; 色[i] = 混(色[i], 0xff3a1428, 0.4); } }   // 影子：只落在地上，一點只暗一次
      else for (let x = 左, i = 列 + 左; x <= 右; x++, i++, w += wx) if (w > 深[i]) {
        const 甲 = 甲0 + 甲x * x, 乙 = 乙0 + 乙x * x, 丙 = 1 - 甲 - 乙, z = 1 / w, u = (甲 * au * aw + 乙 * bu * bw + 丙 * cu * cw) * z, t = 1 - (甲 * av * aw + 乙 * bv * bw + 丙 * cv * cw) * z;
        const fx = Math.max(0, Math.min(貼.w - 1.001, u * 貼.w - 0.5)), fy = Math.max(0, Math.min(貼.h - 1.001, t * 貼.h - 0.5)), ix = fx | 0, iy = fy | 0, o = iy * 貼.w + ix, 上 = 混(貼.d[o], 貼.d[o + 1], fx - ix), 下 = 混(貼.d[o + 貼.w], 貼.d[o + 貼.w + 1], fx - ix); if (貼.d[o] >>> 24 < 128) continue; 深[i] = w; let c = 混(上, 下, fy - iy); if (霧) { let k = (z - 霧近) / (霧遠 - 霧近); k = k < 0 ? 0 : k > 1 ? 1 : k; c = 混(c, 霧色, k * k * (3 - 2 * k)); } 色[i] = c;
      }
    }
  }
  const 近 = 0.05, 剪 = [];
  /** 把一個東西的點搬到畫面上再塗；轉＝影子用的壓扁矩陣 */
  function 畫形(o, f, 陣, 雙, 光向) {
    合.multiplyMatrices(投, 陣); const e = 合.elements, xy = f.xy, p = f.p, q = f.q; 法陣.getNormalMatrix(陣); const n = 法陣.elements; let 要光 = 光向 && 模 === 0;
    for (let k = 0, a = 0, b = 0; k < f.n; k++, a += 3, b += 5) { const x = p[a], y = p[a + 1], z = p[a + 2]; xy[b] = e[0] * x + e[4] * y + e[8] * z + e[12]; xy[b + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; xy[b + 2] = e[3] * x + e[7] * y + e[11] * z + e[15];
      if (要光) { const nx = q[a], ny = q[a + 1], nz = q[a + 2], X = n[0] * nx + n[3] * ny + n[6] * nz, Y = n[1] * nx + n[4] * ny + n[7] * nz, Z = n[2] * nx + n[5] * ny + n[8] * nz; xy[b + 3] = (X * 光向.x + Y * 光向.y + Z * 光向.z) / (Math.hypot(X, Y, Z) || 1) * 0.5 + 0.5; } else xy[b + 3] = 1; }
    const 屏 = (b, 出, 位, 點) => { const w = 1 / xy[b + 2]; 出[位] = (xy[b] * w * 0.5 + 0.5) * 寬; 出[位 + 1] = (0.5 - xy[b + 1] * w * 0.5) * 高; 出[位 + 2] = w; 出[位 + 3] = xy[b + 3]; 出[位 + 4] = f.uv ? f.uv[點 * 2] : 0; 出[位 + 5] = f.uv ? f.uv[點 * 2 + 1] : 0; }, P = 剪, I = f.i;
    for (let k = 0; k < I.length; k += 3) {
      const A = I[k] * 5, B = I[k + 1] * 5, C = I[k + 2] * 5, wa = xy[A + 2], wb = xy[B + 2], wc = xy[C + 2]; if (wa < 近 && wb < 近 && wc < 近) continue;
      if (wa >= 近 && wb >= 近 && wc >= 近) { 屏(A, P, 0, I[k]); 屏(B, P, 6, I[k + 1]); 屏(C, P, 12, I[k + 2]); const 背 = (P[6] - P[0]) * (P[13] - P[1]) - (P[7] - P[1]) * (P[12] - P[0]); if (背 >= 0 && !雙) continue; 塗(P[0], P[1], P[2], P[3], P[4], P[5], P[6], P[7], P[8], P[9], P[10], P[11], P[12], P[13], P[14], P[15], P[16], P[17]); continue; }
      const 進 = [A, B, C], 出 = []; for (let j = 0; j < 3; j++) { const s = 進[j], t = 進[(j + 1) % 3], 內 = xy[s + 2] >= 近, 外 = xy[t + 2] >= 近; if (內) 出.push([xy[s], xy[s + 1], xy[s + 2], xy[s + 3]]); if (內 !== 外) { const m = (近 - xy[s + 2]) / (xy[t + 2] - xy[s + 2]); 出.push([0, 1, 2, 3].map((h) => xy[s + h] + (xy[t + h] - xy[s + h]) * m)); } }   // 腳下那塊地：眼睛後面的部分剪掉
      const 點 = 出.map(([x, y, w, l]) => [(x / w * 0.5 + 0.5) * 寬, (0.5 - y / w * 0.5) * 高, 1 / w, l]); if (模 === 3) continue;
      for (let j = 1; j + 1 < 點.length; j++) { const [a, b, c] = [點[0], 點[j], 點[j + 1]]; if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) >= 0 && !雙) continue; 塗(a[0], a[1], a[2], a[3], 0, 0, b[0], b[1], b[2], b[3], 0, 0, c[0], c[1], c[2], c[3], 0, 0); }
    }
  }
  function render(景, 眼) {
    const 始 = performance.now(); if (始 < 休到) return; 景.updateMatrixWorld(); 眼.updateMatrixWorld(); 投.multiplyMatrices(眼.projectionMatrix, 眼.matrixWorldInverse); 截.setFromProjectionMatrix(投); 深.fill(0); 影.fill(0);
    // 天空：一種顏色，或上下漸層（照每一列看出去的高低角去取）
    if (景.background?.isColor) 色.fill(包(景.background.r, 景.background.g, 景.background.b)); else if (景.background) { const c = 景.background.image, 天 = c.天 ??= new Uint32Array(c.getContext("2d").getImageData(0, 0, 1, c.height).data.buffer), k = 1 - (景.backgroundIntensity ?? 1), 眼位 = v.setFromMatrixPosition(眼.matrixWorld).clone(); for (let y = 0; y < 高; y++) { v.set(0, 1 - (y + 0.5) / 高 * 2, 0.5).unproject(眼).sub(眼位).normalize(); 色.fill(混(天[Math.min(c.height - 1, Math.floor((0.5 - Math.asin(v.y) / Math.PI) * c.height))], 0xff000000, k * 0.8), y * 寬, (y + 1) * 寬); } }
    const f = 景.fog; 霧 = f && f.near < 30 ? 1 : 0; if (霧) { 霧近 = f.near; 霧遠 = f.far; 霧色 = 包(f.color.r, f.color.g, f.color.b); }
    const 實 = [], 透們 = [], 牌們 = []; let 日, 天光; 景.traverseVisible((o) => { if (o.isDirectionalLight) 日 = o; else if (o.isHemisphereLight) 天光 = o; else if (o.isSprite) 牌們.push(o); else if (o.isMesh) { const m = o.material; if (m.transparent && m.opacity < 0.01) return; if (!截.intersectsObject(o)) return; (m.transparent ? 透們 : 實).push(o); } });
    const 光向 = 日.position.clone().normalize(), 日強 = 日.intensity / Math.PI, 天強 = 天光.intensity / Math.PI, 上 = 天光.color, 下 = 天光.groundColor;
    for (const o of 實) { const m = o.material, F = 取形(o.geometry), c = m.color;
      if (m.map) { v.setFromMatrixPosition(o.matrixWorld); const 距 = Math.max(0.3, v.distanceTo(眼.position)); 貼 = 取圖(m.map, 高 / 距 * 1.4); 模 = 3; }
      else { 模 = 0; if (m.isMeshBasicMaterial) 色階 = [0, 1, 2].map(() => 包(c.r, c.g, c.b)); else 色階 = 階光.map((g, i) => { const h = [0.35, 0.55, 0.75][i], 亮 = m.emissiveIntensity, 算 = (k) => c[k] * ((下[k] + (上[k] - 下[k]) * h) * 天強 + 日.color[k] * 日強 * g) + m.emissive[k] * 亮; return 包(算("r"), 算("g"), 算("b")); }); }
      畫形(o, F, o.matrixWorld, m.side === T.DoubleSide, 光向); }
    // 影子：把會擋光的東西順著光壓到地上
    模 = 2; const 地 = 0.012, a = 光向; 影陣.set(1, -a.x / a.y, 0, 地 * a.x / a.y, 0, 0, 0, 地, 0, -a.z / a.y, 1, 地 * a.z / a.y, 0, 0, 0, 1); const 壓 = new T.Matrix4(); for (const o of 實) if (o.castShadow && !o.material.map && o.matrixWorld.elements[13] > 0.05) 畫形(o, 取形(o.geometry), 壓.multiplyMatrices(影陣, o.matrixWorld), true, null);
    for (const o of 透們) { const m = o.material; 模 = 1; 透 = m.opacity; 色階 = [0, 0, 包(m.color.r, m.color.g, m.color.b)]; 畫形(o, 取形(o.geometry), o.matrixWorld, true, null); }
    筆.putImageData(圖, 0, 0); 面.imageSmoothingEnabled = true; 面.imageSmoothingQuality = "high"; 面.drawImage(小, 0, 0, 台.width, 台.height);
    const 列 = 牌們.map((o) => { v.setFromMatrixPosition(o.matrixWorld).applyMatrix4(眼.matrixWorldInverse); const z = -v.z, y軸 = 眼.projectionMatrix.elements[5], x軸 = 眼.projectionMatrix.elements[0], s = v.clone().applyMatrix4(眼.projectionMatrix), e = o.matrixWorld.elements; return { o, z, x: (s.x * 0.5 + 0.5) * 台.width, y: (0.5 - s.y * 0.5) * 台.height, w: Math.hypot(e[0], e[1], e[2]) * x軸 / z * 台.width / 2, h: Math.hypot(e[4], e[5], e[6]) * y軸 / z * 台.height / 2 }; }).filter((k) => k.z > 0.1).sort((p, q) => q.z - p.z);
    for (const k of 列) { 面.globalAlpha = k.o.material.opacity; 面.drawImage(k.o.material.map.image, k.x - k.w / 2, k.y - k.h / 2, k.w, k.h); } 面.globalAlpha = 1;
    const 花 = performance.now() - 始; 均 = 均 ? 均 * 0.85 + 花 * 0.15 : 花; 休到 = performance.now() + Math.min(250, 花); if (均 > 70 && 粗 > 0.36) { 粗 *= 0.82; 均 = 0; 開(); }
  }
  return { 軟: true, render, setSize(w, h) { 外寬 = w; 外高 = h; const 倍 = Math.min(globalThis.devicePixelRatio || 1, 1.5); 台.width = Math.round(w * 倍); 台.height = Math.round(h * 倍); 粗 = Math.min(1, Math.sqrt(260000 / (w * h))); 開(); }, 量: () => ({ 毫秒: Math.round(均), 粗: Number(粗.toFixed(2)), 寬, 高 }) };
}
