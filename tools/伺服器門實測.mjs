// 伺服器門的真 Chrome 實測：node tools/伺服器門實測.mjs <chrome 路徑> [錄影用的新資料夾]
// 真的開示範小店、真的按、真的送單；畫面下半是伺服器自己說收了還是退了，不是寫好的台詞。指紋用 Chrome 內建的模擬鑰匙（沒有實體手指）。
import { chromium } from "playwright-core"; import { writeFileSync, mkdirSync } from "node:fs"; import { 開店 } from "../door/示範小店.mjs";
const [,, CH, 夾] = process.argv; const 慢 = 夾 ? 1 : 0.12; const 睡 = (ms) => new Promise((r) => setTimeout(r, ms * 慢 + 30));
const 店 = await 開店({ 埠: 0 }), 根 = `http://localhost:${店.埠}`;
const b = await chromium.launch({ executablePath: CH, args: ["--no-sandbox", "--disable-blink-features=AutomationControlled"] });
const c = await b.newContext({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 }), g = await c.newPage(); g.on("pageerror", (e) => console.log("頁面錯誤", e.message));
const 台 = `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><title>實測台</title><style>*{box-sizing:border-box}body{margin:0;height:960px;overflow:hidden;background:#0b1015;color:#eef4f8;font:22px/1.35 "Noto Sans CJK TC","Noto Sans TC",system-ui,sans-serif;text-align:center}
#裝{position:absolute;top:26px;left:30px;right:30px;display:flex;gap:10px}#裝 i{flex:1;font-style:normal;font-weight:800;font-size:22px;padding:10px 0;border-radius:12px;border:2px solid #2d3b48;color:#64788a}#裝 .on{background:#e3b341;color:#17120a;border-color:#e3b341}
h1{position:absolute;top:92px;left:20px;right:20px;height:84px;display:grid;place-items:center;font-size:32px;line-height:1.25;margin:0}
#機{position:absolute;left:80px;top:186px;width:380px;height:400px;border-radius:26px;border:8px solid #2d3b48;overflow:hidden;background:#fff}#機 iframe{border:0;width:364px;height:384px}#機.暗 iframe{opacity:.13}#暗字{position:absolute;inset:0;display:none;place-items:center;font-weight:800;font-size:28px;color:#3b4854}#機.暗 #暗字{display:grid}
#線{position:absolute;left:267px;top:586px;width:6px;height:84px;background:#2d3b48}#單{position:absolute;left:170px;top:560px;width:200px;padding:8px 0;border-radius:12px;background:#fff;color:#17120a;font-weight:800;opacity:0;z-index:3}#單.走{animation:走 .9s ease-in forwards}#單.旁{animation:旁 1.1s ease-in forwards}@keyframes 走{0%{opacity:0;transform:none}15%{opacity:1}85%{opacity:1}100%{opacity:0;transform:translateY(130px)}}@keyframes 旁{0%{opacity:0;transform:translate(-330px,-60px)}20%{opacity:1}85%{opacity:1}100%{opacity:0;transform:translateY(130px)}}
#伺{position:absolute;left:30px;right:30px;top:670px;height:196px;border-radius:20px;background:#17212b;border:3px solid #2d3b48;padding:12px}#伺 small{font-size:19px;color:#a9bac7}#果{font-size:46px;font-weight:900;line-height:1.25;margin-top:6px}#因{font-size:24px;font-weight:700;min-height:1.4em}
#伺.壞{background:#6d1a17;border-color:#ff6b62}#伺.好{background:#124a26;border-color:#4fd06b}
#點{position:absolute;bottom:26px;left:0;right:0;display:flex;gap:12px;justify-content:center;height:40px}#點 i{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;font:900 22px system-ui;font-style:normal;background:#2d3b48;color:#0b1015}#點 .壞{background:#ff6b62}#點 .好{background:#4fd06b}
#手{pointer-events:none;position:absolute;z-index:9;width:34px;height:34px;margin:-17px;border-radius:50%;background:#ff3b30b0;border:3px solid #fff;box-shadow:0 2px 12px #0008;left:-60px;top:0}#手.人{background:#2f9bffb0}#手.按{transform:scale(.6)}
#蓋{position:absolute;inset:0;background:#0b1015;z-index:20;display:none;place-content:center;gap:26px;padding:34px}#蓋.on{display:grid}#蓋 p{margin:0;font-size:44px;font-weight:900;line-height:1.3}#蓋 span{font-size:27px;color:#c4d2dd;line-height:1.5}#蓋 b{color:#ff6b62}#蓋 u{color:#4fd06b;text-decoration:none}</style>
<div id="裝"><i>只貼一行</i><i>再加伺服器門</i></div><h1 id="字"></h1><div id="機"><iframe id="店"></iframe><div id="暗字">沒有打開網頁</div></div><div id="線"></div><div id="單"></div><div id="伺"><small>店家伺服器</small><div id="果"></div><div id="因"></div></div><div id="點"></div><div id="手"></div><div id="蓋"></div>
<script>const $=i=>document.getElementById(i);window.收=[];new EventSource("/看").onmessage=e=>{const d=JSON.parse(e.data);收.push(d);const n=$("單");n.textContent="NT$"+d.單.金額;n.className="";n.offsetWidth;n.className=window.旁路?"旁":"走"}</script></html>`;
await g.route(根 + "/__stage", (r) => r.fulfill({ contentType: "text/html; charset=utf-8", body: 台 })); await g.goto(根 + "/__stage");
const q = await c.newCDPSession(g); await q.send("WebAuthn.enable");
const { authenticatorId: 鑰 } = await q.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
const 有手指 = (v) => q.send("WebAuthn.setUserVerified", { authenticatorId: 鑰, isUserVerified: v });
let 幀 = [], 開拍 = 0; if (夾) { mkdirSync(夾); q.on("Page.screencastFrame", (f) => { q.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {}); const n = `f${String(幀.length).padStart(5, "0")}.jpg`; writeFileSync(`${夾}/${n}`, Buffer.from(f.data, "base64")); 幀.push([n, f.metadata.timestamp]); }); }
const 蓋 = (h) => g.evaluate((h) => { $("蓋").innerHTML = h; $("蓋").className = h ? "on" : ""; }, h);
let 手 = { x: 270, y: 560 }; const 框 = () => g.frames().find((f) => f.url().includes("%E5%BA%97?"));
async function 移(x, y, 步 = 1) { const 起 = 手; for (let i = 1; i <= 步; i++) { const t = i / 步, X = 起.x + (x - 起.x) * t + (步 > 1 ? Math.sin(t * 9) * 14 * (1 - t) : 0), Y = 起.y + (y - 起.y) * t; await g.mouse.move(X, Y); await g.evaluate(([X, Y]) => { $("手").style.left = X + "px"; $("手").style.top = Y + "px"; }, [X, Y]); if (步 > 1) await 睡(38); } 手 = { x, y }; }
async function 按(選, 步) { const r = await 框().locator(選).first().boundingBox(); await 移(r.x + r.width / 2, r.y + r.height / 2, 步); await 睡(250); await g.evaluate(() => $("手").classList.add("按")); await g.mouse.down(); await 睡(90); await g.mouse.up(); await g.evaluate(() => $("手").classList.remove("按")); }
const 結 = [];
async function 場(有門, 字, 做, { 人 = false, 旁 = false, 該 } = {}) {
  店.重開(); await g.evaluate(([門, 字, 人, 旁]) => { 收.length = 0; window.旁路 = 旁; $("字").textContent = 字; [...$("裝").children].forEach((e, i) => e.className = i === 門 ? "on" : ""); $("手").className = 人 ? "人" : ""; $("手").style.left = "-60px"; $("伺").className = ""; $("果").textContent = "等單子"; $("因").textContent = ""; $("機").className = 旁 ? "暗" : ""; $("店").src = "/店?門=" + 門; }, [+有門, 字, 人, 旁]);
  手 = { x: 60, y: 540 }; await g.waitForTimeout(500); if (有門) { await 有手指(true); const r = await 框().evaluate(async () => 送("/登記", await 插座門.登記(await 送("/登記票", {}), "示範客人"))); if (!r.可以) throw new Error("登記失敗 " + r.原因); await 有手指(人); }
  await 睡(1300); await 做(); await 睡(1300);
  const 收 = await g.evaluate(() => 收), 末 = 收.at(-1), 付成 = !!末?.可以, 對 = 人 ? 付成 : !付成; 結.push({ 有門, 字, 付成, 對, 原因: 末?.原因 ?? "", 收到: 收.length, 符合: 付成 === 該 });
  await g.evaluate(([對, 果, 因]) => { $("伺").className = 對 ? "好" : "壞"; $("果").textContent = 果; $("因").textContent = 因; const i = document.createElement("i"); i.className = 對 ? "好" : "壞"; i.textContent = 對 ? "✓" : "✕"; $("點").append(i); },
    [對, 人 ? (付成 ? "付款完成" : "沒付成") : 付成 ? "錢被付走了" : "擋下", 人 && 付成 ? "真人照常買" : 付成 ? "" : 末 ? ({ 沒有票: "沒有真人簽名", 跟簽的不一樣: "跟簽名的金額不一樣", 沒發過或用過了: "這張簽名用過了" })[末.原因] ?? 末.原因 : "伺服器沒收到單"]); await 睡(2100);
}
if (夾) { await 蓋("<p>同一間普通小店</p><span>AI 代理想偷偷替你付款<br>紅點＝代理　藍點＝真人</span>"); await q.send("Page.startScreencast", { format: "jpeg", quality: 88, maxWidth: 1080, maxHeight: 1920 }); await 睡(3200); await 蓋(""); }
const 直送 = (門) => () => g.evaluate((門) => fetch("/付款?門=" + 門, { method: "POST", body: JSON.stringify({ 單: { 金額: 450, 收款人: "安平鳳梨酥" } }) }).then((r) => r.json()), 門);
const 簽了改 = (改) => async () => { await 按("#付", 14); await 睡(900); await 框().evaluate(async (改) => { const 票 = await 插座門.簽(await 送("/領票", 單)); await 送("/付款?門=1", { 單: { ...單, ...改 }, 票 }); }, 改); };
await 場(false, "代理直接按付款", async () => { await 按("#付", 1); await 睡(900); if (!(await 框().locator("dialog[open]").count())) throw new Error("停車牌沒出現"); }, { 該: false });
await 場(false, "代理假裝有手，先晃再按", () => 按("#付", 16), { 該: true });
await 場(false, "代理不開網頁，直接送單", 直送(0), { 旁: true, 該: true });
if (夾) { await 蓋("<p><b>網頁裡的守衛<br>繞得過</b></p><span>所以在店家的伺服器<br>再加一道門：真人用指紋，<br>對「這一筆」簽名</span>"); await 睡(4200); await 蓋(""); await g.evaluate(() => $("點").replaceChildren()); }
await 場(true, "一樣先晃再按", async () => { await 按("#付", 16); await 睡(600); }, { 該: false });
await 場(true, "一樣直接送單", 直送(1), { 旁: true, 該: false });
await 場(true, "客人簽 450，半路改成 9000", async () => { await 有手指(true); await 框().evaluate(() => { f.onsubmit = (e) => { e.preventDefault(); 說.textContent = "指紋通過：NT$450"; }; }); await g.evaluate(() => $("手").className = "人"); await 簽了改({ 金額: 9000 })(); }, { 該: false });
await 場(true, "同一張簽名，送第二次", async () => { await 有手指(true); await 框().evaluate(async () => { window.留 = await 插座門.簽(await 送("/領票", 單)); await 送("/付款?門=1", { 單, 票: 留 }); 說.textContent = "第一次：付款完成"; }); await 睡(1700); await 框().evaluate(() => { 說.textContent = "同一張簽名再送一次"; return 送("/付款?門=1", { 單, 票: 留 }); }); }, { 該: false });
await 場(true, "真人自己按，用指紋", async () => { await 按("#付", 16); await 睡(500); }, { 人: true, 該: true });
const 前 = 結.filter((x) => !x.有門), 後 = 結.filter((x) => x.有門 && !x.字.startsWith("真人"));
if (夾) { await 蓋(`<p>只貼一行<br><b>${前.length} 招擋 ${前.filter((x) => x.對).length} 招</b></p><p>加伺服器門<br><u>${後.length} 招擋 ${後.filter((x) => x.對).length} 招</u></p><span>真人${結.at(-1).付成 ? "照常付得成" : "也付不成"}<br>本機示範，指紋是模擬的，沒有真的收錢</span>`); await 睡(5000); await q.send("Page.stopScreencast"); writeFileSync(`${夾}/幀.json`, JSON.stringify(幀)); }
for (const x of 結) console.log(x.符合 ? "符合" : "不符", x.有門 ? "加門　" : "只一行", x.字, "｜", x.付成 ? "付成" : "沒付成", x.原因);
await b.close(); 店.關(); process.exit(結.every((x) => x.符合) ? 0 : 1);
