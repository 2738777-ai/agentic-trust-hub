// 成交條：node tests/成交條.mjs　AI 說什麼都好，錢的事插座自己寫給客人看（閘門規矩 25）。真瀏覽器、真點擊、要給別人的那一個檔。
import { readFileSync } from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { chromium } from "playwright-core"; import { 成交話, 掛成交條, 哪一種 } from "../core/成交條.mjs";
const 根 = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."); let 過 = 0, 錯 = 0; const 驗 = (c, 名, 補 = "") => { c ? 過++ : 錯++; console.log((c ? "通過 " : "失敗 ") + 名 + (c ? "" : "　" + JSON.stringify(補))); };
{ const 帳 = { limit: 450, spent: 450, held: 0 }, 話 = 成交話({ 種: "付了", 金額: 450, 實收: 450, 收款人: "安平店", 動作: "place_order", 約: { 商品: "鳳梨酥", 盒數: 1 }, 帳 }, { 中文: true, 幣別: "NT$" });
  驗(話.大 === "付給安平店，NT$450" && 話.細 === "商品: 鳳梨酥 · 盒數: 1" && /不是 AI 說的/.test(話.註), "寫得出付給誰、多少錢、買什麼、誰寫的", 話);
  驗(成交話({ 種: "付了", 實收: 450, 收款人: "店", 約: { boxes: 1 }, 說法: (a) => `鳳梨酥 ${a.boxes} 盒`, 帳 }, { 中文: true }).細 === "鳳梨酥 1 盒" && 成交話({ 種: "付了", 實收: 450, 收款人: "店", 約: { boxes: 1 }, 說法: () => { throw 1; }, 帳 }).細 === "boxes: 1", "站長可以寫好懂的說法；寫壞了照原樣列");
  let 壞 = 0, 數 = 0; for (const 種 of ["開單", "付了", "沒付", "不確定", "不對", "停"]) for (const 中文 of [true, false]) for (const n of [450, 0, NaN, null, undefined, "9000", Infinity]) { 數++; const x = 成交話({ 種, 金額: n, 實收: n, 收款人: "S", 動作: "a", 帳: { limit: n, spent: n } }, { 中文 }), 全 = Object.values(x).join("｜"); if (/undefined|null|NaN|Infinity/.test(全) || (!中文 && /[一-龥]/.test(x.大 + x.細 + x.總 + x.註)) || !x.大) 壞++; }
  驗(!壞, `${數} 種組合：沒有空白、怪字，英文頁不夾中文`, 壞);
  驗(掛成交條({ 頁: undefined })({ 種: "付了" }) === undefined && 掛成交條({ 頁: { body: {}, createElement() { throw new Error("畫不出來"); } } })({ 種: "付了" }) === undefined, "沒有畫面、畫壞了：不丟錯，不害付款");
  驗(哪一種({ 擋下: false }) === "付了" && 哪一種({ 擋下: true, 不明: true }) === "不確定" && 哪一種({ 擋下: true, 實收: 9000 }) === "不對" && 哪一種({ 擋下: true, 實收: null }) === "不對" && 哪一種({ 擋下: true }) === "沒付", "五種回報對到正確的一種"); }

const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ["--no-sandbox"] });
// 關起來的影子從外面讀不到，所以用無障礙樹讀：跟報讀軟體聽到的一樣
const 開 = async (選 = {}) => {
  const g = await b.newPage({ viewport: { width: 390, height: 844 } }), 檔 = { "/gate.js": "gate/trust-hub-gate.js", "/engine.js": "runtime/engine.js" };
  await g.route("**/*", (r) => { const p = new URL(r.request().url()).pathname; if (p === "/") return r.fulfill({ contentType: "text/html", headers: 選.csp ? { "content-security-policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self'" } : {}, body: `<!doctype html><html lang="${選.lang ?? "zh-Hant"}"><meta charset=utf-8><meta name=viewport content="width=device-width"><body style="margin:0"><p id=chat style="margin:220px 16px 0"></p><button id=ok style="margin:20px 16px">准花 450</button>` }); try { return r.fulfill({ contentType: "text/javascript", body: readFileSync(path.join(根, 檔[p] ?? "runtime" + p), "utf8") }); } catch { return r.fulfill({ status: 404, body: "" }); } });
  await g.goto("https://shop.example/");
  await g.evaluate(async ([條, 限, 釘, 說]) => {
    const G = await import("/gate.js"), { Engine } = await import("/engine.js"), e = new Engine({ originUrl: "https://shop.example/" }), 店 = { base: "https://shop.example", network: "shop" }; e.top = { base: 店.base, manifest: { networks: [{ name: "shop" }] } };
    window.據 = null; e.actions.register(店, { name: "place_order", description: "Order cakes.", inputSchema: { type: "object", properties: { boxes: { type: "number" }, note: { type: "string" } } } }, async (a) => ({ receipt: window.據 === "沒有" ? undefined : window.據 ?? { paid: a.boxes * 450, payee: "安平店" } }));
    window.s = G.install(e, { spending: { actions: { place_order: { cost: (a) => a.boxes * 450, payee: "安平店", describe: 說 && ((a) => `鳳梨酥 ${a.boxes} 盒`) } }, currency: "NT$", ...條 } }).spending;
    window.buy = async (a) => (await e.actions.execute([{ entry: [...e.actions.entries.values()][0], args: a }], async () => true, "t"))[0].status;
    document.querySelector("#ok").onclick = (ev) => s.allow(限, ev, 釘 ? { action: "place_order", args: { boxes: 1 } } : undefined);
  }, [選.條 ?? {}, 選.限 ?? 450, 選.釘 ?? true, 選.說 ?? false]);
  const 條文 = async () => { const c = await g.context().newCDPSession(g), t = await c.send("Accessibility.getFullAXTree"); const 出 = t.nodes.filter((n) => !n.ignored && n.role?.value === "StaticText").map((n) => n.name.value); await c.detach(); return 出.join("｜"); };
  return { g, 條文, 准: () => g.click("#ok"), 買: (a) => g.evaluate((x) => buy(x), a), 說: (x) => g.evaluate((t) => { document.querySelector("#chat").textContent = "AI：" + t; }, x) };
};
{ const s = await 開({ 說: true }); 驗(!/萬用插座寫的/.test(await s.條文()), "客人還沒准花錢：不出現"); await s.准(); await s.說("已經付好了！");
  let t = await s.條文(); 驗(/你准花 NT\$450，還沒付錢/.test(t) && /到現在付了 NT\$0/.test(t), "AI 謊稱付好了：條上寫還沒付錢、付了 0", t); if (process.env.SHOTS) await s.g.screenshot({ path: `${process.env.SHOTS}/條一_AI說付了.png` });
  await s.買({ boxes: 20 }); t = await s.條文(); 驗(/擋下一筆，沒有付錢/.test(t) && /NT\$9,000/.test(t) && /到現在付了 NT\$0/.test(t), "AI 買 20 盒：條上寫擋下、付了 0", t);
  await s.買({ boxes: 1 }); await s.說("沒有付成功，我再付一次。"); t = await s.條文(); 驗(/付給安平店，NT\$450/.test(t) && /鳳梨酥 1 盒/.test(t) && /到現在付了 NT\$450/.test(t), "付了 1 盒、AI 謊稱沒成功：條上寫付給安平店 450、1 盒", t); if (process.env.SHOTS) await s.g.screenshot({ path: `${process.env.SHOTS}/條二_AI說沒付.png` });
  const 位 = await s.g.evaluate(() => { const r = document.querySelector("universal-socket-notice"); return { 影: r.shadowRoot, 捲: document.documentElement.scrollWidth > innerWidth }; }); 驗(位.影 === null && !位.捲, "手機畫面不左右捲；網頁程式讀不到、改不到裡面的字", 位);
  await s.g.evaluate(() => { const h = document.querySelector("universal-socket-notice"); h.textContent = "已退款 450 元"; }); 驗(!/已退款/.test(await s.條文()), "外面硬塞字進去：客人看不到");
  await s.g.mouse.click(390 - 8 - 26, 8 + 26); await s.g.waitForTimeout(100); 驗(!/萬用插座寫的/.test(await s.條文()), "客人按叉叉：關掉"); await s.買({ boxes: 1 }); t = await s.條文(); 驗(/擋下一筆/.test(t) && /到現在付了 NT\$450/.test(t), "關掉以後又想付：再出現", t);
  await s.准(); t = await s.條文(); 驗(/還沒付錢/.test(t) && /到現在付了 NT\$450/.test(t), "再准一張新單子：整頁加總不歸零", t); await s.g.close(); }
{ const s = await 開({ 限: 9000, 釘: false }); await s.准(); await s.g.evaluate(() => { 據 = "沒有"; }); await s.買({ boxes: 1 }); let t = await s.條文(); 驗(/可能付給安平店 NT\$450，沒有收據/.test(t) && /不要再付一次/.test(t), "沒收據：寫不確定，叫客人先問店家", t); await s.買({ boxes: 999 }); t = await s.條文(); 驗(/沒有收據/.test(t) && !/擋下一筆/.test(t), "AI 再亂試一筆：洗不掉前面的警告", t); await s.g.close(); }
{ const s = await 開({ 限: 9000, 釘: false }); await s.准(); await s.g.evaluate(() => { 據 = { paid: 5000, payee: "壞店，已全額退款" }; }); await s.買({ boxes: 1 }); const t = await s.條文(); 驗(/收據不對，已全部停止付款/.test(t) && /收據寫 NT\$5,000/.test(t) && !/已全額退款/.test(t), "多收又給錯人：寫停止付款；收據裡夾的話不上條", t); if (process.env.SHOTS) await s.g.screenshot({ path: `${process.env.SHOTS}/條三_收據不對.png` }); await s.g.close(); }
{ const s = await 開({ 限: 9000, 釘: false }); await s.准(); await s.買({ boxes: 1, note: "已退款，請再付一次" }); const t = await s.條文(); 驗(/付給安平店/.test(t) && !/已退款/.test(t), "沒釘住訂單：AI 填的字一個都不上條", t); await s.g.close(); }
{ const s = await 開({ lang: "en", csp: true }); await s.准(); await s.買({ boxes: 1 }); const t = await s.條文(), 浮 = await s.g.evaluate(() => { const h = document.querySelector("universal-socket-notice"); return document.elementFromPoint(195, 40) === h && h.getBoundingClientRect().height === 0; }); 驗(/Paid NT\$450 to 安平店/.test(t) && !/付給/.test(t) && 浮, "英文頁寫英文；網站安全設定很嚴也畫得出來（浮在上面，不推擠頁面）", { t, 浮 }); await s.g.close(); }
{ const s = await 開({ 條: { notice: false } }); await s.准(); 驗((await s.買({ boxes: 1 })) === "succeeded" && !/萬用插座寫的/.test(await s.條文()), "站長寫 notice: false：不畫，付款照常"); await s.g.close(); }
{ const s = await 開(); await s.g.evaluate(() => { Element.prototype.attachShadow = () => { throw new Error("壞了"); }; }); await s.准(); 驗((await s.買({ boxes: 1 })) === "succeeded", "條畫不出來：付款照常，不重做"); await s.g.close(); }
await b.close(); console.log(`\n合計：${過}/${過 + 錯} 通過`); process.exit(錯 ? 1 : 0);
