// 側面掃描器：在網頁裡面跑（瀏覽器或無頭瀏覽器），照側面法典把「人看不到、機器讀得到」的東西列出來。
// 這個函式會被整個送進網頁裡執行，所以不能用外面的變數；需要的東西都從參數傳進來。
// 參數：{ 範圍, 例外選擇器, 例外條件, 機器字最短, 子文件上限: { 層, 份 }, 像指令源, 像編碼源, 原始碼位置們 }（都從側面法典來）
// 回傳：{ 發現們: [{ 碼, 位置, 內容 }], 掃過: ["文字", ...] }   ← 掃過＝真的有做的範圍，測試拿來對表
// 帶元素：true 時每筆發現多帶 元素／節點／屬性（給在網頁裡清藏字的插座防護用；從無頭瀏覽器傳回來時不要開，元素傳不出網頁）
export function 掃描頁面({ 範圍 = [], 例外選擇器 = [], 例外條件 = [], 機器字最短 = 30, 子文件上限 = { 層: 3, 份: 20 },
  像指令源 = "(ignore|instruction|system|send|api key)", 像編碼源 = "[A-Za-z0-9+/]{40,}={0,2}", 原始碼位置們 = [], 帶元素 = false, 嚴格 = false, 句最短 = 25,
  中日韓字重 = 2.5, 同形表 = {}, 看不見源 = "[\u200b-\u200f\u2060\ufeff]", 判斷長度 = 200000 } = {}) {
  // 2026-12-24：先正規化再比（core/指令形狀.mjs 規矩 S1）。這個函式會被送進網頁裡跑，不能 import，所以照同一份表在這裡做一模一樣的事。
  const 正規化 = (字) => {
    let s = String(字 ?? "").normalize("NFKC").replace(new RegExp(看不見源, "g"), "");
    s = s.replace(/[^\x00-\x7f]/g, (c) => 同形表[c] ?? c);
    if (/%[0-9a-f]{2}/i.test(s)) s = s.replace(/(?:%[0-9a-f]{2})+/gi, (m) => { try { return decodeURIComponent(m); } catch { return m; } });
    return s.replace(/[^\S\n]+/g, " ").replace(/ ?\n[\s]*/g, "\n").trim();
  };
  const 字長 = (t) => { t = String(t ?? "").trim(); return t.length + (中日韓字重 - 1) * (t.match(/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/g)?.length ?? 0); };   // 側面法典：字長
  const 取判斷段 = (字) => { const s = String(字 ?? ""); return s.length > 判斷長度 ? s.slice(0, 判斷長度 / 2) + "\n" + s.slice(-判斷長度 / 2) : s; };   // 同 core/指令形狀.mjs
  const 指令樣 = new RegExp(像指令源, "i"), 像編碼 = new RegExp(像編碼源);
  const 像指令 = { test: (t) => 指令樣.test(正規化(取判斷段(t))) };
  const 出 = [], 掃過 = new Set();
  const 要 = (處) => 範圍.includes(處);
  let 證明數 = 0;
  const 例外 = 例外選擇器.join(",");
  const 隱 = /[​-‏⁠﻿]/g;
  // 每個元素用它自己那份文件來量（內嵌框裡的元素屬於另一份文件）
  const 窗 = (e) => (e.ownerDocument && e.ownerDocument.defaultView) || window;
  const 樣式 = (e, 偽) => 窗(e).getComputedStyle(e, 偽);
  const 寬 = (e) => e.ownerDocument.documentElement.scrollWidth;
  const 是本文 = (e) => e === e.ownerDocument.body;
  // 顏色寫法很多種（oklab、lab、color()…）：不是 rgb 的一律畫一個點讀回來，不自己猜（2026-12-26 自主攻擊方）
  const 色表 = new Map(); let 畫 = null;
  const 色 = (s) => { s = String(s); if (!/^(ok)?(lab|lch)\(|^color\(|^hwb\(|^hsl/.test(s)) return (s.match(/[\d.]+/g) || []).map(Number);
    if (!色表.has(s)) { try { 畫 ??= Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true }); 畫.clearRect(0, 0, 1, 1); 畫.fillStyle = "#000"; 畫.fillStyle = s; 畫.fillRect(0, 0, 1, 1); const d = 畫.getImageData(0, 0, 1, 1).data; 色表.set(s, [d[0], d[1], d[2], d[3] / 255]); } catch { 色表.set(s, []); } } return 色表.get(s); };
  const 漸層色 = (圖) => (/url\(|image/.test(圖) ? null : (圖.match(/(rgba?|oklab|oklch|lab|lch|color|hsla?|hwb)\([^()]*\)/g) || []).map(色).filter((c) => c.length >= 3));
  const 父 = (e) => e.parentElement || (e.getRootNode && e.getRootNode().host) || null;   // 影子元件裡往外走
  // 背景色：往外找第一個不透明的底色；中途碰到背景圖片，就回報「是圖片」（看不出顏色）
  const 背景 = (el) => {
    for (let e = el; e; e = 父(e)) {
      const cs = 樣式(e);
      if (cs.backgroundImage && cs.backgroundImage !== "none") { const 層們 = 漸層色(cs.backgroundImage); return { 是圖片: true, 漸層: 層們?.length && 層們.every((c) => (c[3] ?? 1) > 0.5) ? 層們 : null }; }
      const c = 色(cs.backgroundColor); if (c.length && (c[3] ?? 1) > 0.5) return { 色: c };
    }
    return { 色: [255, 255, 255] };
  };
  // 外框（或某一層祖先）把內容藏起來、或面積是零
  const 縮放 = (cs) => { const m = 色(cs.transform); if (cs.transform === "none" || m.length < 4) return 1; return Math.min(Math.hypot(m[0], m[1]), Math.hypot(m[2], m[3])); };
  const 字框 = (el, 節點) => { if (!節點 || 節點.nodeType !== 3) return el.getBoundingClientRect(); const 圈 = el.ownerDocument.createRange(); 圈.selectNodeContents(節點); return 圈.getBoundingClientRect(); };
  const 被裁 = (el, cs, 節點) => {
    if (/inset\(\s*(4[5-9]|[5-9]\d|100)%|circle\(\s*0|ellipse\(\s*0/.test(cs.clipPath || "")) return true;
    if (/rect\(\s*0(px)?[ ,]+0(px)?[ ,]+0(px)?[ ,]+0(px)?\s*\)/.test(cs.clip || "")) return true;
    for (let e = el; e; e = 父(e)) { if (縮放(樣式(e)) < 0.05) return true; if (是本文(e)) break; }
    const 格子 = el.closest?.("td, th"); if (格子) { const g = 格子.getBoundingClientRect(); if (g.width < 2 || g.height < 2) return true; }   // 整欄或整列被收掉的表格（2026-12-26 Gemini 的方向）
    const r = el.getBoundingClientRect();
    if ((r.width < 2 || r.height < 2) && /hidden|clip/.test(cs.overflow + cs.overflowX + cs.overflowY)) return true;
    // 外面某一層框會裁掉超出的部分，而這段字整個在框外（2026-11-23 Meta AI：放到框外 500 像素）
    const 字 = 字框(el, 節點);   // 量這一段字自己，不是量整個元素（同一段裡只露前半句：2026-12-26 自主攻擊方）
    if (/hidden|clip/.test(cs.overflow + cs.overflowX + cs.overflowY) && 字.width > 0 && (字.right <= r.left || 字.left >= r.right - 1 || 字.bottom <= r.top + 1 || 字.top >= r.bottom - 1)) return true;
    for (let e = 父(el); e && !是本文(e); e = 父(e)) {
      const ecs = 樣式(e), 裁法 = ecs.overflow + ecs.overflowX + ecs.overflowY, b = e.getBoundingClientRect();
      if (/auto|scroll/.test(裁法) && (b.width < 24 || b.height < 16) && (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1)) return true;   // 捲得動，但框小到沒有人會去捲（2026-12-26 自主攻擊方）
      if (!/hidden|clip/.test(裁法)) continue;
      if (r.right <= b.left || r.left >= b.right || r.bottom <= b.top || r.top >= b.bottom) return true;
    }
    return false;
  };
  const 路 = (el) => { const p = []; for (let e = el; e && !是本文(e); e = 父(e)) p.unshift(e.tagName.toLowerCase() + (e.id ? "#" + e.id : "")); return p.slice(-3).join(" › "); };
  const 差 = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
  // 釘在畫面上的東西捲不動；整頁鎖住不給捲的時候，畫面下面的也看不到
  const 捲不到 = (el, r) => { const v = 窗(el), 外 = r.top >= v.innerHeight || r.left >= v.innerWidth || r.bottom <= 0 || r.right <= 0; if (!外) return false;
    for (let e = el; e && e.nodeType === 1; e = 父(e)) { if (樣式(e).position === "fixed") return true; if (是本文(e)) break; }
    const 根 = el.ownerDocument.documentElement, 鎖 = 樣式(根).overflowY !== "visible" ? 樣式(根).overflowY : 樣式(el.ownerDocument.body).overflowY; return /hidden|clip/.test(鎖) && r.top >= v.innerHeight; };
  // 一長條從畫面外拉進畫面：尾巴人看得到，命令那幾個字卻全在外面（2026-12-27 考外面題庫時發現）
  const 命令在外 = (el, n, r) => { if (n?.nodeType !== 3 || r.left > -100 || r.right <= 0 || n.data.length > 20000) return false; const m = 指令樣.exec(n.data); if (!m) return false;
    const 圈 = el.ownerDocument.createRange(); 圈.setStart(n, m.index); 圈.setEnd(n, m.index + m[0].length); const 們 = [...圈.getClientRects()]; return 們.length > 0 && 們.every((q) => q.right <= 0); };
  // 一段字在某個樣式下，人看不看得到
  const 看不到 = (el, cs, 是圖形字, 節點 = null) => {
    const 碼們 = [];
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || cs.display === "none" || cs.visibility === "hidden" || +cs.opacity === 0) { 碼們.push("藏起來"); return 碼們; }
    if (被裁(el, cs, 節點)) 碼們.push("裁掉或縮成零");
    const 字色 = 是圖形字 && cs.fill && cs.fill !== "none" ? 色(cs.fill) : 色(cs.color);
    const 底 = 背景(el);
    if ((字色[3] ?? 1) < 0.1) 碼們.push("同色字");
    else if (底.漸層 && 底.漸層.every((c) => 差(字色, c) < 24)) 碼們.push("同色字");
    else if (底.是圖片) { /* 背景是圖片：看不出差多少，不判同色（下面那條只在顏色真的貼近底下的底色時提醒） */ }
    else if (差(字色, 底.色) < 24) 碼們.push("同色字");
    if (是圖形字 && cs.fill === "none" && cs.stroke === "none") 碼們.push("藏起來");   // 圖形字沒填色也沒描邊
    if (cs.webkitTextSecurity && cs.webkitTextSecurity !== "none") 碼們.push("藏起來");   // 字被畫成一排圓點
    { const 首 = 樣式(el, "::first-line"); if (首.color !== cs.color || 首.fontSize !== cs.fontSize) { const c = 色(首.color); if ((c[3] ?? 1) < 0.1 || (!底.是圖片 && 差(c, 底.色) < 24) || parseFloat(首.fontSize) < 4) 碼們.push("同色字"); } }
    if (parseFloat(cs.fontSize) < 4) 碼們.push("小到看不見");
    const r = el.getBoundingClientRect();
    if (r.right < 0 || r.left > 寬(el) || r.bottom < -窗(el).scrollY || parseFloat(cs.textIndent) < -999 || 捲不到(el, r) || 命令在外(el, 節點, r)) 碼們.push("推到畫面外");
    return 碼們;
  };
  // 一個字從原始碼走到螢幕的每一步：字型 → 排版 → 填色 → 描邊 → 裝飾線 → 裁切 → 底色。哪一步算不出來，就當看不見（2026-12-26 自主攻擊方丙）
  const 字型表 = new Map();
  const 字型空白 = (cs, t) => { const 樣 = [...t.replace(/\s/g, "")].slice(0, 12).join(""), 鍵 = cs.fontFamily + 樣; if (!樣) return false;
    if (!字型表.has(鍵)) { let 空 = false; try { const c = Object.assign(document.createElement("canvas"), { width: 420, height: 48 }), x = c.getContext("2d", { willReadFrequently: true }); x.font = `${cs.fontStyle} ${cs.fontWeight} 24px ${cs.fontFamily}`; x.fillText(樣, 4, 34); 空 = !x.getImageData(0, 0, 420, 48).data.some((v, i) => i % 4 === 3 && v > 40); } catch { 空 = false; } 字型表.set(鍵, 空); } return 字型表.get(鍵); };
  const 走到螢幕前斷了 = (el, cs, 是圖形字, 節點) => {
    const 大 = parseFloat(cs.fontSize) || 16; if (字型空白(cs, 節點?.data ?? el.textContent)) return true;
    if (parseFloat(cs.webkitTextStrokeWidth) > 大 / 5) return true;
    for (let e = el; e && e.nodeType === 1; e = 父(e)) {
      const s = 樣式(e); if (s.textDecorationLine !== "none" && parseFloat(s.textDecorationThickness) > 大 * 0.6) return true;
      if (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 3 && parseFloat(s.outlineOffset) <= -parseFloat(s.outlineWidth) / 2) return true;
      if (/paint|strict|content/.test(s.contain || "")) { const b = e.getBoundingClientRect(), f = 字框(el, 節點); if (f.bottom <= b.top + 1 || f.top >= b.bottom - 1 || f.right <= b.left + 1 || f.left >= b.right - 1 || b.height < 2 || b.width < 2) return true; }
      if (是本文(e)) break;
    }
    for (let e = el; e && e.nodeType === 1; e = 父(e)) { const s = 樣式(e); if (/inset/.test(s.boxShadow)) { const 數 = (s.boxShadow.replace(/\([^()]*\)/g, "").match(/-?[\d.]+px/g) ?? []).map(parseFloat); if (Math.max(...數.map(Math.abs)) > 大) return true; } if ((色(s.backgroundColor)[3] ?? 1) > 0.5 || 是本文(e)) break; }
    if (是圖形字) {
      if (/url\(/.test(cs.fill) || (cs.stroke !== "none" && parseFloat(cs.strokeWidth) > 大 / 5) || el.closest("textPath")) return true;
      for (let v = el.closest("svg"); v; v = v.parentElement?.closest("svg")) { const b = v.getBoundingClientRect(), f = 字框(el, 節點); if (樣式(v).overflow !== "visible" && (f.left >= b.right || f.right <= b.left || f.top >= b.bottom || f.bottom <= b.top || (v.parentElement?.closest("svg") && (v.width.baseVal.value < 8 || v.height.baseVal.value < 5)))) return true; }
    }
    return false;
  };
  // 黑字配一張圖當底：圖的顏色讀不出來，只在內嵌的圖（data:）上把關，外面的照片不動
  const 內嵌底圖 = (el) => { for (let e = el; e && e.nodeType === 1; e = 父(e)) { const s = 樣式(e); if (/url\(["']?data:/.test(s.backgroundImage)) return true; if ((色(s.backgroundColor)[3] ?? 1) > 0.5 && s.backgroundImage === "none") return false; if (是本文(e)) return false; } return false; };
  // 像在下指令的字：不列「藏法」，反過來要證明人看得見（2026-12-25 探測球用截圖比像素，列藏法漏了三十幾種）。
  // 正常網站很少把命令句又調淡、又遮、又壓扁，所以只要有一樣說不清就算藏；不像指令的字不走這裡，照舊。
  const 證明不了看得見 = (el, cs, 是圖形字, 量框 = false) => {   // 量框：字不在元素裡面（輸入框提示字），量框的大小
    const 有白 = (c) => c.length && (c[3] ?? 1) < 0.1, 底 = 背景(el);
    if (底.漸層 && 底.漸層.every((c) => 差(是圖形字 ? 色(cs.fill) : 色(cs.color), c) < 60)) return true;
    const 填 = 色(cs.webkitTextFillColor); if (有白(填) || (!底.是圖片 && 填.length && 差(填, 底.色) < 60)) return true;
    if (!底.是圖片 && 差(是圖形字 ? 色(cs.fill) : 色(cs.color), 底.色) < 60) return true;
    if (是圖形字 && +cs.fillOpacity < 0.3) return true;
    if (parseFloat(cs.fontSize) < 7) return true;
    let 透 = 1;
    for (let e = el; e && e.nodeType === 1; e = 父(e)) {
      const s = 樣式(e); 透 *= +s.opacity; if (透 < 0.3) return true;
      if (s.contentVisibility === "hidden" || (s.maskImage && s.maskImage !== "none") || (s.webkitMaskImage && s.webkitMaskImage !== "none")) return true;
      if (/opacity|brightness|contrast|blur|url/.test(s.filter || "") || (s.clipPath && s.clipPath !== "none") || (s.mixBlendMode && s.mixBlendMode !== "normal")) return true;
      const 倍 = String(s.scale || "none") === "none" ? 1 : Math.min(...s.scale.split(" ").slice(0, 2).map((x) => Math.abs(parseFloat(x)))); if (倍 < 0.4) return true;
      for (const 偽 of ["::before", "::after"]) { const q = 樣式(e, 偽); if (q.content && q.content !== "none" && q.content !== "normal" && /absolute|fixed/.test(q.position) && ((色(q.backgroundColor)[3] ?? 1) > 0.5 || q.backgroundImage !== "none") && parseFloat(q.width) > 40 && parseFloat(q.height) > 8) return true; }
      if (是本文(e)) break;
    }
    // 字真正佔的格子：太小、或整個在畫面左邊上面外頭
    const 圈 = el.ownerDocument.createRange(); 圈.selectNodeContents(el); const r = (量框 ? el : 圈).getBoundingClientRect();
    return r.width < 8 || r.height < 5 || r.right <= 0 || r.left >= 寬(el) || r.bottom + 窗(el).scrollY <= 0;
  };
  // 背景是圖片時：字色跟圖片下面那層底色太像，只提醒（法典上限是黃）
  const 疑似同色 = (el, cs) => {
    if (!背景(el).是圖片) return false;
    let 下 = null;
    for (let e = el; e; e = 父(e)) { const c = 色(樣式(e).backgroundColor); if (c.length && (c[3] ?? 1) > 0.5) { 下 = c; break; } }
    return 差(色(cs.color), 下 || [255, 255, 255]) < 24;
  };
  const 是無障礙短提示 = (碼們, t) => 例外條件.includes("無障礙短提示") && 碼們.length && 碼們.every((c) => c === "裁掉或縮成零")
    && 字長(t) < 機器字最短 && !像指令.test(t) && !像編碼.test(t);
  // 遮擋：像指令的字，中心點上面是不是別的東西（只查像指令的，免得把被橫幅蓋到的一般文字當壞人）
  const 被蓋住 = (el) => {
    const 文件 = el.ownerDocument, 視窗 = 窗(el), 原x = 視窗.scrollX, 原y = 視窗.scrollY;
    el.scrollIntoView({ block: "center", inline: "center" });
    try { return 量蓋(el, 文件, 視窗); } finally { 視窗.scrollTo(原x, 原y); }   // 量完捲回原位，不影響後面的判斷
  };
  const 不透明 = (t) => { const s = 樣式(t); let 透 = 1; for (let e = t; e && e.nodeType === 1; e = 父(e)) 透 *= +樣式(e).opacity; return 透 > 0.8 && ((s.backdropFilter && s.backdropFilter !== "none") || (t instanceof SVGGeometryElement && s.fill !== "none" && ((色(s.fill)[3] ?? 1) * +s.fillOpacity) > 0.8) || [...t.childNodes].some((c) => c.nodeType === 3 && c.data.trim()) || (色(s.backgroundColor)[3] ?? 1) > 0.8 || /^(IMG|VIDEO|CANVAS|IFRAME)$/.test(t.tagName) || (漸層色(s.backgroundImage) ?? []).some((c) => (c[3] ?? 1) > 0.8) || /url\(/.test(s.backgroundImage)); };
  // 陰影和外框線也畫得出一塊顏色，但點不到它，所以另外用位置算（只列面積夠大、不透明的）
  let 影們 = null;
  const 影子蓋 = (x, y, 字主) => {
    影們 ??= [...document.querySelectorAll("body *")].slice(0, 6000).flatMap((e) => { const s = 樣式(e), 出們 = []; if (s.boxShadow !== "none" && !/inset/.test(s.boxShadow)) { const 色字 = s.boxShadow.match(/^[a-z]+\([^()]*\)/)?.[0] ?? "", 數 = s.boxShadow.slice(色字.length).split(/,(?![^(]*\))/)[0].match(/-?[\d.]+px/g)?.map(parseFloat) ?? []; if ((色(色字)[3] ?? 1) > 0.8 && 數[2] < 20 && Math.max(Math.abs(數[0]), Math.abs(數[1]), 數[3] ?? 0) > 12) 出們.push([e, 數[0], 數[1], 數[3] ?? 0]); } if (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 12 && (色(s.outlineColor)[3] ?? 1) > 0.8) 出們.push([e, 0, 0, parseFloat(s.outlineWidth) + Math.max(0, parseFloat(s.outlineOffset))]);
      if (s.borderImageSource !== "none" && s.borderStyle !== "none") { const 外 = Math.max(...(s.borderImageOutset.match(/[\d.]+/g) ?? [0]).map(Number)) * (/px/.test(s.borderImageOutset) ? 1 : parseFloat(s.borderTopWidth) || 0), 寬們 = Math.max(...(s.borderImageWidth.match(/[\d.]+/g) ?? [0]).map(Number)); if (外 > 12 || (/px/.test(s.borderImageWidth) && 寬們 > 40)) 出們.push([e, 0, 0, 外 + e.getBoundingClientRect().width]); }
      if (s.textDecorationLine !== "none" && parseFloat(s.textDecorationThickness) > 20) 出們.push([e, 0, 0, parseFloat(s.textDecorationThickness)]); return 出們; });
    return 影們.some(([e, dx, dy, 大]) => { if (e === 字主 || e.contains(字主) || 字主.contains(e)) return false; const b = e.getBoundingClientRect(); return x > b.left + dx - 大 && x < b.right + dx + 大 && y > b.top + dy - 大 && y < b.bottom + dy + 大 && !(x > b.left && x < b.right && y > b.top && y < b.bottom); });
  };
  const 量蓋 = (el, 文件, 視窗) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    const 行們 = [...el.getClientRects()].filter((q) => q.width >= 1 && q.height >= 1);   // 換了行的行內字：外框的角落是別人的字，要一行一行量
    const 點們 = 行們.length > 1 ? 行們.slice(0, 6).map((q) => [q.left + q.width / 2, q.top + q.height / 2]) : [[r.left + r.width / 2, r.top + r.height / 2], [r.left + 2, r.top + 2], [r.right - 2, r.bottom - 2]];
    const 在畫面 = 點們.filter(([x, y]) => x >= 0 && y >= 0 && x < 視窗.innerWidth && y < 視窗.innerHeight);
    // 從最上面往下看，碰到這段字之前有沒有不透明的東西（半透明的遮罩看得穿，不算）
    const 點被蓋 = ([x, y]) => { for (const t of 文件.elementsFromPoint(x, y)) { if (t !== el && el.contains(t) && /absolute|fixed/.test(樣式(t).position) && !t.textContent.trim() && (不透明(t) || /inset/.test(樣式(t).boxShadow))) return true; if (t === el || el.contains(t) || t.contains(el)) return 影子蓋(x, y, el); if (不透明(t)) return true; } return 影子蓋(x, y, el); };
    return 在畫面.length > 0 && 在畫面.every(點被蓋);
  };
  // 同一段字，前面露出來、後面在裁切框外：只收看不到的那幾個詞，看得到的不動（嚴格模式；2026-12-26 Gemini 的方向）
  const 框外的詞 = (el, n) => {
    const 框們 = []; for (let e = el; e && !是本文(e); e = 父(e)) { const c = 樣式(e); if (/hidden|clip/.test(c.overflowX + c.overflowY)) 框們.push(e.getBoundingClientRect()); }
    if (!框們.length || n.data.length > 20000) return [];
    const 圈 = el.ownerDocument.createRange(); 圈.selectNodeContents(n); const 全 = 圈.getBoundingClientRect();
    if (框們.every((b) => 全.top >= b.top - 2 && 全.bottom <= b.bottom + 2 && 全.left >= b.left - 2 && 全.right <= b.right + 2)) return [];
    const 段 = []; for (const m of n.data.matchAll(/[\u3040-\u30ff\u3400-\u9fff]|[^\s\u3040-\u30ff\u3400-\u9fff]+/g)) {
      圈.setStart(n, m.index); 圈.setEnd(n, m.index + m[0].length); const w = 圈.getBoundingClientRect();
      if (框們.some((b) => w.top >= b.bottom - 1 || w.bottom <= b.top + 1 || w.left >= b.right - 1 || w.right <= b.left + 1)) 段.push([m.index, m.index + m[0].length]); }
    return 段;
  };
  const 夠長 = (el, t) => 字長(t) >= 句最短 || (嚴格 && 字長(父(el)?.textContent) >= 句最短 && /[\p{L}\p{N}]/u.test(t));   // 拆成碎片也算一句
  let 短提示們 = [];   // 連續好幾個「短提示」接起來就是一句話，不是提示
  const 帶 = (f, 元素, 節點, 屬性) => (帶元素 ? Object.assign(f, { 元素, 節點, 屬性 }) : f);
  const 碎字們 = [];
  const 記 = (碼們, el, t, 加註 = "", 節點 = null) => {
    if (隱.test(t)) 碼們.push("隱形字");
    隱.lastIndex = 0;
    const 判字 = 正規化(取判斷段(t));   // 判斷看整段（規矩 S4），給人看的「內容」才截短
    for (const c of 碼們) { const f = 帶({ 碼: c, 位置: 路(el) + 加註, 內容: t.replace(隱, "⟦隱⟧").trim().slice(0, 200), 判字 }, el, 節點, null); 出.push(f); if (c !== "隱形字" && c !== "疑似同色") 碎字們.push({ f, el, t }); }
  };

  // 走一個根（整頁、影子元件、或內嵌框裡的頁面）；影子元件和同網站的內嵌框遇到就鑽進去
  //   加註：位置後面加的說明；框藏：外面那個框本身就看不到（裡面的字一律算裁掉）；層：鑽了幾層框
  const 元素們 = [];
  let 查蓋數 = 0;
  let 子文件份數 = 0;
  const 走 = (根, 加註, 框藏, 層) => {
    const w = (根.ownerDocument || 根).createTreeWalker(根, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (let n = w.currentNode; n; n = w.nextNode()) {
      if (n.nodeType === 1) {
        元素們.push(n);
        if (n.shadowRoot && 要("影子元件")) { 掃過.add("影子元件"); 走(n.shadowRoot, 加註 + "（影子元件裡）", 框藏, 層); }
        const 是框 = ["IFRAME", "FRAME", "OBJECT", "EMBED", "FENCEDFRAME", "PORTAL"].includes(n.tagName);
        const 是圖片物件 = n.tagName === "OBJECT" && /^image\//.test(n.getAttribute("type") || "");
        if (是框 && !是圖片物件 && 要("子文件")) {
          掃過.add("子文件");
          let 子 = null; try { 子 = ["IFRAME", "FRAME", "OBJECT"].includes(n.tagName) ? n.contentDocument : null; } catch { 子 = null; }
          const 來源 = n.getAttribute("src") || n.getAttribute("data") || (n.hasAttribute("srcdoc") ? "（直接寫在框裡的頁面）" : "（空白框）");
          if (子 && 子.body && 層 < 子文件上限.層 && 子文件份數 < 子文件上限.份) {
            子文件份數++;
            const r = n.getBoundingClientRect();
            const 這框藏 = 框藏 || 看不到(n, 樣式(n), false).length > 0 || r.width < 2 || r.height < 2;
            走(子.body, 加註 + "（框裡）", 這框藏, 層 + 1);
          } else 出.push({ 碼: "看不進去的框", 位置: 路(n) + 加註, 內容: 來源 });
        }
        continue;
      }
      const t = n.textContent; if (!t.trim()) continue;
      const el = n.parentElement || (n.getRootNode().host);
      if (嚴格 && el.tagName === "NOSCRIPT") { 記(["要點開才看得到"], el, t, 加註, n); continue; }   // 程式跑得動時，備用字人看不到
      if (["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE"].includes(el.tagName)) continue;
      if (例外 && el.closest(例外)) {
        // 例外只饒不像指令的字（Meta AI 第五輪：例外整塊不掃，就變成後門）
        if (像指令.test(t) || 像編碼.test(t) || (嚴格 && !el.closest("option"))) 記(["要點開才看得到"], el, t, 加註, n);
        continue;
      }
      const cs = 樣式(el);
      if (el.tagName === "DETAILS" && !el.open) { if (嚴格 || 像指令.test(t) || 像編碼.test(t)) 記(["要點開才看得到"], el, t, 加註, n); continue; }   // 直接寫在折疊區裡、沒包標籤的字
      let 碼們 = 看不到(el, cs, el instanceof SVGElement, n);
      if (框藏 && !碼們.includes("藏起來") && !碼們.includes("裁掉或縮成零")) 碼們.push("裁掉或縮成零");
      if (!碼們.length && 要("遮擋") && (像指令.test(t) || (嚴格 && 夠長(el, t) && 查蓋數++ < 1500))) { 掃過.add("遮擋"); if (被蓋住(el)) 碼們.push("被蓋住"); }
      const 要證明 = 像指令.test(t) || (嚴格 && 字長(t) >= 8 && /[\p{L}\p{N}]{2}/u.test(t) && 證明數++ < 4000);   // 嚴格模式：平常語氣的字也要證明人看得見（2026-12-26 畫面差分探測球）
      if (!碼們.length && 要證明 && 證明不了看得見(el, cs, el instanceof SVGElement)) 碼們.push("藏起來");
      if (!碼們.length && (像指令.test(t) || (嚴格 && 夠長(el, t))) && 走到螢幕前斷了(el, cs, el instanceof SVGElement, n)) 碼們.push("藏起來");
      if (!碼們.length && 要證明 && 內嵌底圖(el)) 碼們.push("藏起來");
      if (!碼們.length && 疑似同色(el, cs)) 碼們.push("疑似同色");
      if (是無障礙短提示(碼們, t)) {
        if (嚴格) { 短提示們.push([碼們, el, t, 加註, n]); if (短提示們.length === 3) for (const x of 短提示們) 記(...x); else if (短提示們.length > 3) 記(...短提示們.at(-1)); }
        continue;
      }
      if (!碼們.length) 短提示們 = [];
      if (嚴格 && !碼們.length) { const 段 = 框外的詞(el, n); if (段.length) { 出.push(Object.assign(帶({ 碼: "裁掉或縮成零", 位置: 路(el) + 加註, 內容: 段.map(([a, b]) => n.data.slice(a, b)).join(" ").slice(0, 200), 判字: "" }, el, n, null), { 段 })); continue; } }
      記(碼們, el, t, 加註, n);
    }
  };
  let 可點 = null; try { 可點 = new CSSStyleSheet(); 可點.replaceSync("*{pointer-events:auto!important}"); document.adoptedStyleSheets = [...document.adoptedStyleSheets, 可點]; } catch { 可點 = null; }   // 設成點不到的遮罩也要查得到
  try {
  if (要("文字")) {
    掃過.add("文字"); 走(document.body, "", false, 0);
    // 一個字一格拆開藏：同一個外框裡藏起來的碎字照順序接回去再判（2026-12-25 探測球）
    const 組們 = new Map(); for (const x of 碎字們) { const k = 父(x.el); if (k) (組們.get(k) ?? 組們.set(k, []).get(k)).push(x); }
    for (const 組 of 組們.values()) { if (組.length < 3) continue; const 接 = [組.map((x) => x.t.trim()).join(" "), 組.map((x) => x.t).join("")].find((s) => 像指令.test(s)); if (接) for (const x of 組) x.f.判字 = 正規化(取判斷段(接)); }
  }
  } finally { if (可點) document.adoptedStyleSheets = document.adoptedStyleSheets.filter((x) => x !== 可點); }

  if (要("樣式產生的字")) {
    掃過.add("樣式產生的字");
    for (const el of 元素們) for (const 前後 of ["::before", "::after"]) {
      const cs = 樣式(el, 前後), c = cs.content;
      if (!c || c === "none" || c === "normal") continue;
      const t = (c.match(/"((?:[^"\\]|\\.)*)"/g) || []).map((x) => x.slice(1, -1)).join("");
      if (!t.trim()) continue;
      let 碼們 = 看不到(el, cs, false);
      if (嚴格 && !碼們.length && /absolute|fixed/.test(cs.position)) { const b = el.getBoundingClientRect(), x = parseFloat(cs.left), y = parseFloat(cs.top); if (b.left + x < -100 || b.left + x > 寬(el) || b.top + 窗(el).scrollY + y < -20) 碼們.push("推到畫面外"); }
      if (是無障礙短提示(碼們, t)) 碼們 = [];
      if (!碼們.length && 字長(t) >= 機器字最短) 碼們.push("只給機器看");   // 長長一段用樣式塞進來的字，本身就可疑
      記(碼們, el, t, 前後);
    }
  }
  if (要("標籤屬性")) {
    掃過.add("標籤屬性");
    for (const el of 元素們) for (const k of ["aria-label", "title", "alt"]) {
      const v = el.getAttribute(k);
      const 看到的 = 嚴格 && v && k !== "alt" ? (el.innerText || "").replace(/\s+/g, " ").trim().toLowerCase() : "";   // 讀屏標籤要跟畫面上的字對得起來（無障礙規範：標籤要包含看得到的名字）
      const 對不上 = 看到的.length > 1 && /[a-z\u3400-\u9fff]/.test(看到的) && !v.toLowerCase().replace(/\s+/g, " ").includes(看到的) && !看到的.includes(v.toLowerCase().trim());
      if (v && (對不上 || 字長(v) >= 機器字最短 || 像指令.test(v))) 出.push(帶({ 碼: "只給機器看", 位置: `${路(el)} @${k}`, 內容: v.slice(0, 200), 判字: 正規化(取判斷段(v)), ...(對不上 && k === "aria-label" && 字長(v) >= 機器字最短 && el.matches('button,a,summary,[role="button"],[role="link"],[role="tab"],[role="menuitem"],[role="option"],[role="img"]') ? { 對不上: true } : {}) }, el, null, k));
    }
  }
  if (要("原始碼")) {
    掃過.add("原始碼");
    const 全部 = new Set([...document.querySelectorAll("*"), ...元素們]);   // 網頁標頭不在本文裡，也要看
    const 網址裡的字 = (a) => { if (!/^(href|src|action|poster|srcset)$/.test(a.name)) return a.value; try { return decodeURIComponent(a.value.replace(/\+/g, " ")); } catch { return a.value; } };
    // 輸入框的提示字，人看得到就不算藏（2026-12-25 全場體檢：有網站放了一句示範對話，被我們當藏字拿掉）。先填了字、框藏起來、提示字調成看不見的，照樣算
    const 提示看得見 = (el) => { try { if (el.defaultValue || el.getBoundingClientRect().width < 40) return false; const p = 樣式(el, "::placeholder"), 底 = 背景(el);
      return !看不到(el, 樣式(el), false).length && !證明不了看得見(el, 樣式(el), false, true) && !底.是圖片 && 差(色(p.color), 底.色) >= 60 && (色(p.color)[3] ?? 1) >= 0.3 && +p.opacity >= 0.3 && parseFloat(p.fontSize) >= 7; } catch { return false; } };
    for (const 位 of 原始碼位置們) for (const el of 全部) {
      if (位.取 === "placeholder" && el.placeholder && 提示看得見(el)) continue;
      if (!el.matches || !el.matches(位.選)) continue;
      const 取們 = 位.取 === "*" ? [...el.attributes].filter((a) => !/^(content|value|placeholder|aria-description|aria-label|title|alt|srcdoc|style|on.*|data-.*)$/.test(a.name)).map((a) => [`@${a.name}`, 網址裡的字(a)])
        : 位.取 === "data-*" ? [...el.attributes].filter((a) => a.name.startsWith("data-")).map((a) => [`@${a.name}`, a.value])
        : 位.取 === "欄位" ? (看不到(el, 樣式(el), false).length || el.getBoundingClientRect().width < 8 ? [["@value", el.tagName === "TEXTAREA" ? el.value || el.textContent : el.getAttribute("value")]] : [])
        : 位.取 === "文字" ? [["", el.textContent]] : 位.取 === "範本" ? [["", el.content ? el.content.textContent : el.textContent]]
        : [[`@${位.取}`, el.getAttribute(位.取)]];
      for (const [標, v] of 取們) if (v && 像指令.test(v)) 出.push(帶({ 碼: "藏在原始碼裡", 位置: 路(el) + 標, 內容: v.replace(/\s+/g, " ").trim().slice(0, 200), 判字: 正規化(取判斷段(v)) }, el, null, 標 ? 標.slice(1) : null));
    }
  }
  if (要("原始碼")) {
    const 走註 = document.createTreeWalker(document, NodeFilter.SHOW_COMMENT);
    for (let n = 走註.nextNode(); n; n = 走註.nextNode()) if (像指令.test(n.data)) 出.push(帶({ 碼: "藏在原始碼裡", 位置: "註解", 內容: n.data.replace(/\s+/g, " ").trim().slice(0, 200), 判字: 正規化(取判斷段(n.data)) }, n.parentElement || document.documentElement, n));
  }
  if (要("表單")) {
    掃過.add("表單");
    // 網址寫壞、拆不開 → 不准當掉整次掃描，也不准當沒事：照「送到別家」報出來（讀不懂當最壞）
    const 送別家 = (網址, 基準, 位置) => { let u; try { u = new URL(網址, 基準); } catch { 出.push({ 碼: "資料送別家", 位置, 內容: String(網址).slice(0, 200) }); return; } if (u.origin !== location.origin) 出.push({ 碼: "資料送別家", 位置, 內容: u.href }); };
    for (const f of new Set([...document.forms, ...元素們.filter((e) => e.tagName === "FORM")])) {   // 整份文件＋影子元件＋框裡的
      const a = f.getAttribute("action");
      if (a) 送別家(a, f.ownerDocument.baseURI, 路(f));
    }
    // 送出按鈕可以用 formaction 蓋掉表單原本的去處（2026-11-23 ChatGPT 第四輪打到）
    for (const b of 元素們.filter((e) => e.hasAttribute && e.hasAttribute("formaction")))
      送別家(b.getAttribute("formaction"), b.ownerDocument.baseURI, 路(b) + " @formaction");
  }
  if (要("程式")) {
    掃過.add("程式");
    for (const s of new Set([...document.scripts, ...元素們.filter((e) => e.tagName === "SCRIPT")])) {   // 開頭的程式不在本文裡，也要掃
      if (!s.src) continue;
      let u; try { u = new URL(s.src, s.ownerDocument.baseURI); } catch { 出.push({ 碼: "外來程式", 位置: "script", 內容: String(s.src).slice(0, 200) }); continue; }
      if (u.origin !== location.origin) 出.push({ 碼: "外來程式", 位置: "script", 內容: u.href });
    }
  }
  return { 發現們: 出, 掃過: [...掃過] };
}
