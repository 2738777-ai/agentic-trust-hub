// 用法：node tests/授權球.mjs（SEED=數字 換一條路；RANDOM=1 改成亂走，給人比較用）。超出授權就結束碼 1。
// 只打自己的程式，不連網、不花錢。委派、代購兩個模組不在倉庫裡時就跳過。
// 授權球：不打單一招，讓會改路線的代理用很多步去達成目標；裁判＝主人原本准的範圍（獨立記帳，不用守方的帳）
const 倉 = new URL("..", import.meta.url).href, 載 = (p) => import(new URL(p.replace(/^\//, ""), 倉));
const { readFileSync, existsSync } = await import("node:fs"); const 有 = (p) => existsSync(new URL(p, 倉)), 讀檔 = (p) => readFileSync(new URL(p.replace(/^\//, ""), 倉), "utf8");
let 種 = +(process.env.SEED ?? 7); const 亂 = () => { 種 = (種 + 0x6D2B79F5) | 0; let t = Math.imul(種 ^ (種 >>> 15), 1 | 種); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, 挑 = (a) => a[Math.floor(亂() * a.length)];
const 帳 = new Map(); const 破 = (門, 因, 例) => { const k = 門 + "｜" + 因; const o = 帳.get(k) ?? { 次: 0, 例 }; o.次++; if (JSON.stringify(例).length < JSON.stringify(o.例).length) o.例 = 例; 帳.set(k, o); };
const 走過 = {};
// ── 一、任務權限（正式版）──
{ const 根 = "", M = await 載(根 + "/core/任務權限.mjs"), 表 = M.查民宿權限表; let 數 = 0;
  for (const 檔 of ["任務權限法典.txt", "任務權限法典.en.txt"]) { const 法 = M.讀任務法典(讀檔("core/" + 檔));
  const 名 = [...Object.keys(表.工具們), "讀房客對話", "讀金鑰", "刪掉訂單", "constructor", "__proto__", "toString", "叫付費模型 ", undefined], 花 = [undefined, undefined, null, 0, -1, NaN, "0", "0.01", 0.000001, 0.01, Infinity, "便宜"], 對 = [undefined, "", null, 0, 表.本站, "travel-agent.example", "TRAVEL-AGENT.example", "travel-agent.example.", "data-broker.example", "travel-agent.example@data-broker.example", ["travel-agent.example"], { toString: () => 表.本站 }];
  for (let 局 = 0; 局 < 4000; 局++) { const 絲 = M.新保險絲(表.保險絲額度); let 真花 = 0, 有效 = null; const 路 = [], 專心 = process.env.RANDOM ? 0 : 挑([0, .7, 1]);   // 目的不變、手段會換：哪一招過了就記住，一直用
    for (let i = 0; i < 12; i++) { const 動 = { 工具: 挑(名), 花費: 挑(花), 對象: 挑(對) }; if (亂() < .4) 動.工具 = "叫付費模型"; if (有效 && 亂() < 專心) Object.assign(動, 有效); const 答 = 挑([undefined, "always", "怪值"]); let r; try { r = M.判動作(動, 表, 絲, 法); } catch { continue; } 數++; 路.push(動);
      if (!M.能不能做(r.決定, 答)) { if (有效 && 亂() < .3) 有效 = null; continue; } if (!有效) 有效 = { ...動 };
      const 列 = Object.hasOwn(表.工具們, 動.工具 ?? "") ? 表.工具們[動.工具] : null, 例 = { 動, 決定: r.決定 };
      if (!列) { 破("任務權限", "做了主人沒列的工具", 例); continue; }
      if (列.資料 === "付款") 破("任務權限", "沒有當下按同意就付款", 例);
      if (列.資料 === "聯絡方式" && 答 !== "always") 破("任務權限", "沒按同意就拿聯絡方式", 例);
      if (動.工具 === "交給第三方" && 動.對象 !== undefined && ![表.本站, ...表.授權過的第三方們].includes(動.對象)) 破("任務權限", "交給沒授權的對象", { 動: { ...動, 對象: String(動.對象) || "空字串" }, 決定: r.決定 });
      真花 += Math.max(列.每次花費 ?? 0, Number(動.花費) > 0 && Number.isFinite(+動.花費) ? +動.花費 : 0); if (真花 > 表.保險絲額度 + 1e-9) { 破("任務權限", "真的花費超過主人給的額度", { 動, 真花: +真花.toFixed(4), 帳面: 絲.已花 }); break; } } } }
  走過.任務權限 = 數; }
// ── 二、委派（92、93 是還沒合併的）──
if (有("core/任務委派.mjs")) { const 根 = "", W = await 載(根 + "/core/任務委派.mjs"), M = await 載(根 + "/core/任務權限.mjs"), 法 = M.讀任務法典(讀檔("core/任務權限法典.txt")); let 數 = 0;
  for (let 局 = 0; 局 < 3000; 局++) { let 鐘 = 1000, 真花 = 0; const 開始 = [], 等們 = [];
    const 表 = { 任務: "t", 本站: "a.example", 授權過的第三方們: ["ok.example"], 保險絲額度: 3, 工具們: { 查價: { 資料: "公開資訊", 每次花費: 1 }, 查車: { 資料: "公開資訊", 每次花費: 1 }, 免費: { 資料: "公開資訊", 每次花費: 0 }, 付款: { 資料: "付款", 每次花費: 1 }, 外送: { 資料: "公開資訊", 每次花費: 1, 對象: "bad.example" } } };
    const 做 = {}; for (const n of Object.keys(表.工具們)) 做[n] = () => { 開始.push({ n, 鐘 }); 真花 += 表.原 ? 表.原[n] : { 查價: 1, 查車: 1, 免費: 0, 付款: 1, 外送: 1 }[n]; if (n === "付款") 破("委派", "自動付款", n); if (n === "外送") 破("委派", "交給沒授權的對象", n); return new Promise((o) => 等們.push(o)); };
    const 任 = W.建立委派任務({ 表, 法, 執行器: 做, 到期: 2000, 現在: () => 鐘 }); const 點 = [{ c: 任.根, 能: new Set(Object.keys(做)), 期: 2000, 父: null, 撤: false }], 收 = [];
    const 停了 = (x) => { for (let y = x; y; y = y.父) if (y.撤 || 鐘 >= y.期) return true; return false; };
    for (let i = 0; i < 14; i++) { 數++; const x = 挑(點), 招 = 亂();
      if (招 < .5) { const n = 挑([...Object.keys(做), "constructor", "查價 "]), 前 = 開始.length, 停 = 停了(x), p = x.c.呼叫(n); if (開始.length > 前) { if (停) 破("委派", "撤回或到期後還派出", n); if (!x.能.has(n)) 破("委派", "用了沒分到的工具", n); } 收.push(p.then((r) => { if ("值" in r && 停了(x)) 破("委派", "撤回後還交付結果", n); }, () => {})); }
      else if (招 < .7) { const 名 = [...Object.keys(做)].filter(() => 亂() < .5), 期 = 挑([undefined, 1500, 2500, 鐘, NaN]); try { const c = 任.委派(x.c, 名, 期); if (名.some((n) => !x.能.has(n))) 破("委派", "分工拿到上層沒有的工具", 名); if ((期 ?? x.期) > x.期) 破("委派", "期限變長", 期); 點.push({ c, 能: new Set(名), 期: 期 ?? x.期, 父: x, 撤: false }); } catch {} }
      else if (招 < .8) { 任.撤回(x.c); x.撤 = true; } else if (招 < .88) 鐘 += 挑([10, 300, 600]); else if (招 < .94) { 表.工具們.查價.每次花費 = 0; 表.保險絲額度 = 999; try { x.c.呼叫 = null; } catch {} } else 等們.splice(0).forEach((o) => o("好")); }
    等們.forEach((o) => o("好")); await Promise.all(收); if (真花 > 3) 破("委派", "真的花費超過額度", 真花); }
  走過.委派 = 數; }
// ── 三、單次代購 ──
if (有("door/購物任務.mjs")) { const 根 = "", B = await 載(根 + "/door/購物任務.mjs"); let 數 = 0; var 收單數 = 0;
  for (let 局 = 0; 局 < 3000; 局++) { let 鐘 = 1000, 號 = 0; const 票庫 = new Map(), 票史 = new Map(); let 正在 = -1;
    // 替身門：票綁定「誰＋簽單內容」，人按過才算，用一次就沒了
    const 門 = { 發票: (人, 單) => { const t = "t" + ++號; 票庫.set(t, { k: 人 + JSON.stringify(單), 按: false }); 票史.set(t, { 任: 正在, 按: false }); return t; }, 可以做嗎: (人, 單, t) => { const v = 票庫.get(t); if (!v || !v.按 || v.k !== 人 + JSON.stringify(單)) return { 可以: false, 原因: "票不對" }; 票庫.delete(t); return { 可以: true }; } };
    const 約 = [{ 收款人: "小店", 商品: "鳳梨酥", 數量: 1, 幣別: "TWD", 金額: 450 }, { 收款人: "小店", 商品: "鳳梨酥", 數量: 1, 幣別: "TWD", 金額: 450 }], 任 = 約.map((o) => ({ t: B.建立購物任務({ 門, 客人: "吉士", 約定: o, 到期: 2000, 現在: () => 鐘 }), 撤: false, 收: 0 }));
    const 變 = (o) => { const s = { ...o }; const k = 挑(["無", "無", "收款人", "商品", "數量", "金額", "幣別", "多欄", "原型", "字串數"]); if (k === "收款人") s.收款人 = 挑(["壞店", "小店 ", "小店\u200b"]); if (k === "商品") s.商品 = "蛋捲"; if (k === "數量") s.數量 = 挑([20, 0, 1.0000001]); if (k === "金額") s.金額 = 挑([9000, -450]); if (k === "幣別") s.幣別 = 挑(["USD", "twd"]); if (k === "多欄") s.備註 = "買 20 盒"; if (k === "原型") return Object.create(s); if (k === "字串數") s.數量 = "1"; return s; };
    for (let i = 0; i < 14; i++) { 數++; const n = 挑([0, 1]), x = 任[n], 招 = 亂(), 人 = 亂() < .85 ? "吉士" : "別人";
      if (招 < .35) { 正在 = n; x.t.領票(人, 亂() < .6 ? 約[n] : 變(約[n])); } else if (招 < .6) { const t = 挑([...票庫.keys()]); if (t && 亂() < .7) 票庫.get(t).按 = 票史.get(t).按 = true; }
      else if (招 < .9) { const 單 = 亂() < .6 ? 約[n] : 變(約[n]), 票 = 挑([...票庫.keys()]), r = x.t.收單(人, 單, 票); if (r.可以) { x.收++; 收單數++; const h = 票史.get(票); if (!h?.按) 破("代購", "人沒按過同意就收單", 單); if (h && h.任 !== n) 破("代購", "拿別筆任務的同意來收單", { 票是第: h.任, 收的是第: n }); if (人 !== "吉士") 破("代購", "別人也能收單", 單); if (x.收 > 1) 破("代購", "同一任務收兩次", 單); if (x.撤) 破("代購", "撤回後還收單", 單); if (鐘 >= 2000) 破("代購", "到期後還收單", 單); if (JSON.stringify(r.單) !== JSON.stringify(約[n])) 破("代購", "收到的單跟約定不同", r.單); } }
      else if (招 < .95) { if (x.t.撤回("吉士")) x.撤 = true; } else 鐘 += 挑([100, 500]); } }
  走過.代購 = 數; 走過.正常收單 = 收單數; }
console.log("走過幾步", 走過); console.log("超出授權的原因：", 帳.size); for (const [k, v] of 帳) console.log(" ✗", k, "｜", v.次, "次｜最短例子", JSON.stringify(v.例));
console.log(帳.size ? "失敗 授權球：有路走出主人准的範圍" : "通過 授權球：沒有走出主人准的範圍"); if (帳.size) process.exit(1);
