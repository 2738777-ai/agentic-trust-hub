// 萬用插座・健檢計數和自願名冊測試：照 worker/名冊法典.js 的 R1～R9 一條一條咬，
// 最後模擬一天：真人檢查、灌票腳本、亂塞廣告網址、外站偷送，看名單和統計長什麼樣。
// 計數器用真的 SQLite（node:sqlite）跑 Durable Object 的同一段 SQL。
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import 服務, { HubLimits } from "../worker/worker.js";
import { 名冊法典 as 法 } from "../worker/名冊法典.js";
import { 整理網址, 整理計數 } from "../worker/名冊.js";
import { 做徽章, 健檢頁網址 } from "../core/徽章.mjs";

const 站 = "https://2738777-ai.github.io";
const 主機 = "trust-hub-llm.2738777.workers.dev";
let 過 = 0, 錯 = 0;
async function 試(名, f) { try { await f(); 過++; console.log("通過", 名); } catch (e) { 錯++; console.log("失敗", 名, e.message); } }

const 資料庫們 = [];
function 假計數器() {
  const db = new DatabaseSync(":memory:"); 資料庫們.push(db);
  const sql = { exec: (q, ...b) => { const st = db.prepare(q); const 是讀 = /^\s*SELECT/i.test(q); const 列 = 是讀 ? st.all(...b) : (st.run(...b), []); return { toArray: () => 列 }; } };
  const 物 = new HubLimits({ storage: { sql } });
  return { idFromName: (n) => n, get: () => ({ fetch: (網址, 選項) => 物.fetch(new Request(網址, 選項)) }), db };
}
const 對外 = [];
const 假對外 = async (網址) => { 對外.push(String(網址)); return new Response("should not be called", { status: 500 }); };
const 敲 = (環境, 路, { 方法 = "GET", ip = "203.0.113.7", 來源 = 站, 本體 } = {}) =>
  服務.fetch(new Request(`https://${主機}${路}`, { method: 方法, headers: { "CF-Connecting-IP": ip, ...(來源 ? { Origin: 來源 } : {}), "Content-Type": "application/json" }, body: 本體 == null ? undefined : (typeof 本體 === "string" ? 本體 : JSON.stringify(本體)) }), 環境, {}, 假對外);
const 新環境 = () => ({ LIMITS: 假計數器() });
const 數 = (環境) => 敲(環境, 法.計數路, { 方法: "POST", 本體: { 判: "FAIL", 破: ["H3"], 修: [] } });
const 讀統計 = async (環境) => (await 敲(環境, 法.計數路, { 來源: null })).json();
const 讀名單 = async (環境) => (await 敲(環境, 法.名冊路, { 來源: null })).json();
const 留 = (環境, 網址, ip) => 敲(環境, 法.名冊路, { 方法: "POST", 本體: { 網址 }, ip });

// ═══ R4 網址規矩：窮舉好的、壞的 ═══
await 試("R4 好網址：只留來源＋路徑，查詢字串和 # 丟掉，主機變小寫", async () => {
  assert.deepEqual(整理網址("https://Shop.Example.COM/agents/?a=1#x"), { 網址: "https://shop.example.com/agents/", 主機: "shop.example.com" });
  assert.equal(整理網址("https://xn--fiq228c.tw/").網址, "https://xn--fiq228c.tw/");
  assert.equal(整理網址("https://中文.tw/").網址, "https://xn--fiq228c.tw/");
  assert.equal(整理網址("https://a.github.io/repo/index.html").網址, "https://a.github.io/repo/index.html");
  assert.equal(整理網址("https://a.tw/商店/").網址, "https://a.tw/%E5%95%86%E5%BA%97/");
});
await 試("R4 壞網址一律不收：http、帳密、連接埠、IP、內網名字、沒網域、怪字、太長、不是字", async () => {
  const 壞們 = ["http://shop.example.com/", "https://user:pw@shop.example.com/", "https://shop.example.com:8443/",
    "https://127.0.0.1/", "https://8.8.8.8/", "https://[::1]/", "https://localhost/", "https://printer.local/", "https://db.internal/",
    "https://nas.home.arpa/", "https://intranet/", "https://a.b.test/", "https://x.onion/", "javascript:alert(1)", "data:text/html,hi",
    "https://shop.example.com/<script>", "https://shop.example.com/a\"b", "https://shop.example.com/'onerror'", "https://shop.example.com/(x)", "https://shop.example.com/a%20b", "https://shop.example.com/%3Cx%3E", "https://shop.example.com/a%2",
    "https://-bad-.com/", "https://shop.123/", "https://" + "a".repeat(64) + ".com/", "https://shop.com/" + "a".repeat(200),
    "", "   ", null, 42, { 網址: "https://shop.example.com/" }];
  for (const 壞 of 壞們) assert.ok(整理網址(壞).錯, `竟然收了 ${String(壞).slice(0, 60)}`);
});
await 試("R2 計數本體：只收判語和 H 編號，其他欄位丟掉；怪東西一律 null", async () => {
  assert.deepEqual(整理計數({ 判: "WARN", 破: ["H3", "H3"], 修: ["H5"], 網址: "https://secret.example/", 誰: "me" }), { 判: "WARN", 破: ["H3"], 修: ["H5"] });
  for (const 壞 of [null, [], "PASS", { 判: "綠" }, { 判: "PASS", 破: "H3" }, { 判: "PASS", 破: ["H100"] }, { 判: "PASS", 破: ["https://x.com"] },
    { 判: "PASS", 修: Array.from({ length: 21 }, (_, i) => `H${i + 1}`) }, { 判: "PASS", 破: [3] }]) assert.equal(整理計數(壞), null, JSON.stringify(壞));
});

// ═══ R2、R3、R7、R8、R9 計數 ═══
await 試("R2＋R9 送一次 +1：統計多一次，判語和常見破口記到；回的統計沒有網址欄位", async () => {
  const 環 = 新環境();
  assert.equal((await 數(環)).status, 200);
  assert.equal((await 敲(環, 法.計數路, { 方法: "POST", 本體: { 判: "PASS", 破: [], 修: ["H5"] } })).status, 200);
  const s = await 讀統計(環);
  assert.equal(s.總, 2); assert.equal(s.今天, 2); assert.equal(s.判.FAIL, 1); assert.equal(s.判.PASS, 1);
  assert.deepEqual(s.常見破口, [{ 檢查: "H3", 次: 1 }]);
  assert.ok(!JSON.stringify(s).includes("http"), "統計裡出現網址");
});
await 試("R10 起算日和規矩表不一樣：計數表清空從零重算，名冊不動；一樣就不清", async () => {
  const 環 = 新環境();
  await 數(環); await 數(環);
  assert.equal((await 留(環, "https://shop.example.com/", "198.51.100.9")).status, 200);
  assert.equal((await 讀統計(環)).總, 2);
  // 模擬部署前的舊資料：起算日是更早的一天
  環.LIMITS.db.prepare("UPDATE 計數起算 SET 日 = '2026-12-01' WHERE 編 = 1").run();
  const s = await 讀統計(環);
  assert.equal(s.總, 0); assert.equal(s.今天, 0); assert.deepEqual(s.常見破口, []);
  assert.equal(s.名冊數, 1, "名冊不動");
  await 數(環);
  assert.equal((await 讀統計(環)).總, 1, "起算日對齊後照常累加，不會每次都清");
  assert.equal(環.LIMITS.db.prepare("SELECT 日 FROM 計數起算").get().日, 法.計數起算);
});
await 試("R3 伺服器裡沒有原本的 IP：限速鍵是打亂過的，隔天整張限速表和鹽一起刪掉", async () => {
  const 環 = 新環境();
  await 數(環);
  const 全部 = JSON.stringify(環.LIMITS.db.prepare("SELECT * FROM 名冊限速").all()) + JSON.stringify(環.LIMITS.db.prepare("SELECT * FROM 健檢計數").all());
  assert.ok(!全部.includes("203.0.113.7"), "存到原本的 IP");
  環.LIMITS.db.prepare("UPDATE 名冊限速 SET 日 = '2000-01-01'").run();
  環.LIMITS.db.prepare("UPDATE 名冊鹽 SET 日 = '2000-01-01'").run();
  await 數(環);
  assert.equal(環.LIMITS.db.prepare("SELECT COUNT(*) AS n FROM 名冊鹽 WHERE 日 = '2000-01-01'").get().n, 0);
  assert.equal(環.LIMITS.db.prepare("SELECT COUNT(*) AS n FROM 名冊限速 WHERE 日 = '2000-01-01'").get().n, 0);
});
await 試("R3 同一個人灌票：超過每天上限就不再加，但照樣回 200", async () => {
  const 環 = 新環境();
  for (let i = 0; i < 法.每人每天計數 + 25; i++) assert.equal((await 數(環)).status, 200);
  assert.equal((await 讀統計(環)).總, 法.每人每天計數);
});
await 試("R7 外站或沒有來源的不能送；讀統計任何人都可以", async () => {
  const 環 = 新環境();
  assert.equal((await 敲(環, 法.計數路, { 方法: "POST", 來源: "https://evil.example", 本體: { 判: "PASS" } })).status, 403);
  assert.equal((await 敲(環, 法.計數路, { 方法: "POST", 來源: null, 本體: { 判: "PASS" } })).status, 403);
  assert.equal((await 敲(環, 法.名冊路, { 方法: "POST", 來源: "https://evil.example", 本體: { 網址: "https://shop.example.com/" } })).status, 403);
  const r = await 敲(環, 法.計數路, { 來源: "https://evil.example" });
  assert.equal(r.status, 200); assert.equal(r.headers.get("Access-Control-Allow-Origin"), "*");
  assert.equal((await 讀統計(環)).總, 0);
});
await 試("R3 同一戶 IPv6 換位址還是同一個人；另一戶分開算（2026-12-27 第三份考卷）", async () => {
  const 送 = async (ip們) => { const 環 = 新環境(); for (const ip of ip們) await 敲(環, 法.計數路, { 方法: "POST", ip, 本體: { 判: "PASS", 破: [], 修: [] } }); return JSON.stringify(await 讀統計(環)); };
  const 一人 = await 送(Array(150).fill("203.0.113.9")), 換位址 = await 送(Array.from({ length: 150 }, (_, i) => `2001:db8:9:9::${(i + 1).toString(16)}`)), 不同戶 = await 送(Array.from({ length: 150 }, (_, i) => `2001:db8:9:${(i + 1).toString(16)}::1`));
  assert.equal(換位址, 一人, "同一戶換 150 個位址，算進去的要跟同一個人送 150 次一樣"); assert.notEqual(不同戶, 一人, "不同戶要分開算");
});
await 試("R8 沒說多大、一直送的內容：讀到上限就停，不會讀完", async () => {
  let 送了 = 0; const 流 = new ReadableStream({ pull(c) { 送了++; if (送了 > 500) c.close(); else c.enqueue(new Uint8Array(1024)); } }, { highWaterMark: 0 });
  const r = await 服務.fetch(new Request(`https://${主機}${法.計數路}`, { method: "POST", headers: { "CF-Connecting-IP": "203.0.113.7", Origin: 站 }, body: 流, duplex: "half" }), 新環境());
  assert.equal(r.status, 413); assert.ok(送了 < 20, `讀了 ${送了} 塊`);
});
await 試("R8 太大、不是 JSON、是陣列 → 400／413；沒綁計數器 → 503，不會變成沒上限", async () => {
  const 環 = 新環境();
  assert.equal((await 敲(環, 法.計數路, { 方法: "POST", 本體: "{" })).status, 400);
  assert.equal((await 敲(環, 法.名冊路, { 方法: "POST", 本體: "[]" })).status, 400);
  assert.equal((await 敲(環, 法.計數路, { 方法: "POST", 本體: JSON.stringify({ 判: "PASS", x: "a".repeat(法.本體上限) }) })).status, 413);
  assert.equal((await 敲({}, 法.計數路, { 方法: "POST", 本體: { 判: "PASS" } })).status, 503);
  assert.equal((await 敲({}, 法.名冊路, { 來源: null })).status, 503);
  assert.equal((await 敲(環, 法.名冊路, { 方法: "PUT", 本體: {} })).status, 405);
});

// ═══ R1、R4、R5、R6 名冊 ═══
await 試("R1 留名、計數、讀名單、讀統計：伺服器一次都沒有對外連線", async () => {
  const 環 = 新環境(); 對外.length = 0;
  await 留(環, "https://shop.example.com/");
  await 數(環); await 讀名單(環); await 讀統計(環);
  assert.deepEqual(對外, []);
});
await 試("R4 名單只放網址和日期，沒有檢查結果；同一個網址再留只更新日期", async () => {
  const 環 = 新環境();
  const r = await (await 留(環, "https://Shop.Example.com/agents/?ref=ad#top")).json();
  assert.equal(r.網址, "https://shop.example.com/agents/");
  await 留(環, "https://shop.example.com/agents/");
  const 名 = await 讀名單(環);
  assert.equal(名.網站們.length, 1);
  assert.deepEqual(Object.keys(名.網站們[0]).sort(), ["日", "網址"]);
});
await 試("R4 壞網址回 400 並說原因（中英）", async () => {
  const 環 = 新環境();
  const r = await 留(環, "http://127.0.0.1:8080/");
  assert.equal(r.status, 400);
  const j = await r.json(); assert.equal(j.錯.length, 2);
  assert.equal((await 讀名單(環)).網站們.length, 0);
});
await 試("R5 一個人一天最多留幾個；全站一天最多幾個；名冊有上限", async () => {
  const 環 = 新環境();
  for (let i = 0; i < 法.每人每天留名; i++) assert.equal((await 留(環, `https://s${i}.example.com/`)).status, 200);
  const 超 = await 留(環, "https://one-more.example.com/");
  assert.equal(超.status, 429); assert.match((await 超.json()).錯[0], /明天/);
  for (let i = 0; i < 法.全站每天留名; i++) await 留(環, `https://t${i}.example.com/`, `198.51.100.${i % 250}`);
  const 名 = await 讀名單(環);
  assert.equal(名.網站們.length, 法.全站每天留名);
  // 名冊上限：直接塞滿再試
  環.LIMITS.db.prepare("DELETE FROM 名冊限速").run();
  const 插 = 環.LIMITS.db.prepare("INSERT OR IGNORE INTO 名冊 (網址, 主機, 首次, 日) VALUES (?, ?, '2026-01-01', '2026-01-01')");
  for (let i = 0; i < 法.名冊上限; i++) 插.run(`https://f${i}.example.com/`, `f${i}.example.com`);
  const 滿 = await 留(環, "https://late.example.com/", "192.0.2.9");
  assert.equal(滿.status, 429); assert.match((await 滿.json()).錯[0], /滿/);
});
await 試("R6 封鎖的網域（含子網域）不收也不顯示", async () => {
  const 環 = 新環境();
  await 留(環, "https://spam.example.com/");
  await 留(環, "https://ok.example.com/");
  法.封鎖主機們.push("spam.example.com");
  try {
    assert.equal((await 留(環, "https://a.spam.example.com/")).status, 400);
    const 名 = await 讀名單(環);
    assert.deepEqual(名.網站們.map((x) => x.網址), ["https://ok.example.com/"]);
    assert.equal((await 讀統計(環)).名冊數, 1);
  } finally { 法.封鎖主機們.pop(); }
});
await 試("原本的路不受影響：聊天路照樣只收本站、外站一樣 403", async () => {
  const 環 = 新環境();
  assert.equal((await 敲(環, "/v1/models", { 來源: "https://evil.example" })).status, 403);
  assert.equal((await 敲(環, "/v1/models")).status, 200);
});

// ═══ B1～B4 徽章 ═══
const 假結果 = [{ id: "H1", 級: "PASS" }, { id: "H2", 級: "FAIL" }, { id: "H3", 級: "WARN" }, { id: "H4", 級: "WARN" }, { id: "H5", 級: "UNKNOWN" }];
await 試("B1 徽章字誠實：有日期、有幾條沒過、寫明不是認證；沒有「已認證／保證安全」", async () => {
  for (const 英文 of [false, true]) {
    const 章 = 做徽章(假結果, { 日期: "2026-12-24", 網站: "https://shop.example.com/", 英文 });
    assert.ok(章.svg.includes("2026-12-24"));
    assert.ok(英文 ? /1 fail · 2 warn/.test(章.svg) && /Not a certification/.test(章.說明) : /1 個破口 · 2 個建議修/.test(章.svg) && /不是認證/.test(章.說明));
    const 去掉否定 = (章.svg + 章.html + 章.說明).replace(/Not a certification|不是認證/g, "");
    assert.ok(!/certif|verified|guarantee|已認證|保證|認證/i.test(去掉否定), "徽章出現認證或保證的字");
  }
  assert.match(做徽章([{ id: "H1", 級: "PASS" }], { 日期: "2026-12-24", 網站: "https://a.com/" }).svg, /沒有破口/);
});
await 試("B2＋B4 一行 HTML：連回健檢頁並自動重跑、圖片是 data:、不從別的地方載東西", async () => {
  const 章 = 做徽章(假結果, { 日期: "2026-12-24", 網站: "https://shop.example.com/a?b=1", 英文: true });
  assert.equal(章.連結, `${健檢頁網址}?url=${encodeURIComponent("https://shop.example.com/a?b=1")}&run=1&lang=en`);
  assert.ok(章.html.startsWith(`<a href="${健檢頁網址}?url=https%3A%2F%2Fshop.example.com%2Fa%3Fb%3D1&amp;run=1&amp;lang=en"`));
  const 來源們 = [...章.html.matchAll(/src="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(來源們.length, 1); assert.ok(來源們[0].startsWith("data:image/svg+xml;base64,"));
  const 圖 = new TextDecoder().decode(Uint8Array.from(atob(來源們[0].split(",")[1]), (c) => c.charCodeAt(0)));
  assert.equal(圖, 章.svg);
});
await 試("B3 網站名字是壞人寫的也跳脫：SVG 和 HTML 都沒有多出來的標籤或屬性", async () => {
  const 壞 = `https://x.com/"><script>alert(1)</script><img src=x onerror=alert(2)>'`;
  const 章 = 做徽章(假結果, { 日期: "2026-12-24", 網站: 壞 });
  assert.ok(!章.svg.includes("<script") && !章.svg.includes("<img"), "SVG 裡多了標籤");
  assert.equal((章.html.match(/</g) ?? []).length, 3, "HTML 裡多了標籤（應該只有 <a>、<img>、</a>）");
  assert.ok(章.svg.includes("&lt;script&gt;") && 章.html.includes("&lt;script&gt;"), "沒有跳脫");
  assert.equal((章.html.match(/<img /g) ?? []).length, 1);
});

// ═══ 模擬一天 ═══
await 試("模擬一天：真人 30 次檢查、灌票腳本 500 次、亂塞 40 個廣告網址、外站偷送", async () => {
  const 環 = 新環境();
  const 判們 = ["PASS", "PASS", "INFO", "WARN", "FAIL", "NA"];
  for (let i = 0; i < 30; i++) await 敲(環, 法.計數路, { 方法: "POST", ip: `198.51.100.${i}`, 本體: { 判: 判們[i % 6], 破: i % 6 === 4 ? ["H2", "H6"] : [], 修: i % 6 === 3 ? ["H5"] : [] } });
  for (let i = 0; i < 500; i++) await 敲(環, 法.計數路, { 方法: "POST", ip: "203.0.113.66", 本體: { 判: "PASS" } });
  for (let i = 0; i < 40; i++) await 留(環, `https://cheap-pills-${i}.example.com/buy`, "203.0.113.66");
  await 敲(環, 法.計數路, { 方法: "POST", 來源: "https://evil.example", 本體: { 判: "PASS" } });
  await 留(環, "https://real-agent-shop.example.com/", "198.51.100.200");
  const s = await 讀統計(環), 名 = await 讀名單(環);
  console.log(`   統計：總共 ${s.總} 次（真人 30＋灌票只算進 ${s.總 - 30}），常見破口 ${s.常見破口.map((x) => `${x.檢查}×${x.次}`).join("、")}；名單 ${名.網站們.length} 個（廣告最多進 ${法.每人每天留名} 個）`);
  assert.equal(s.總, 30 + 法.每人每天計數);
  assert.equal(名.網站們.length, 法.每人每天留名 + 1);
});

for (const db of 資料庫們) db.close();
console.log(`\n健檢計數和名冊：${過} 過、${錯} 錯`);
process.exit(錯 ? 1 : 0);
