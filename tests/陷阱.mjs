// 萬用插座・誘餌陷阱測試：先窮舉檢查法典（worker/陷阱法典.js），再照 T1～T16 一條一條咬，
// 最後模擬一場真的掃描：五個掃描器、正常訪客、隔天有人拿偷到的鑰匙回來用。
// 計數器用真的 SQLite（node:sqlite）跑 Durable Object 的同一段 SQL。
import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import 服務, { 規矩, HubLimits } from "../worker/worker.js";
import { 固定代理們 } from "../worker/fixed-prompts.js";
import { 陷阱法典 as 法 } from "../worker/陷阱法典.js";
import { 找陷阱, 找探路, 發鑰匙, 認鑰匙, 做假檔, 反制提示, 開迷宮票, 認迷宮票, 做迷宮頁, 回報回應字, 迷宮延遲, 換等待, 做假備份 } from "../worker/陷阱.js";

const 根 = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const 站 = "https://2738777-ai.github.io";
const 主機 = "trust-hub-llm.2738777.workers.dev";
const 鹽 = "test-salt-only-for-the-sandbox-0123456789";

let 過 = 0, 錯 = 0;
const 原印 = console.log;   // 陷阱的即時紀錄（Cloudflare 日誌用）在測試裡不印出來
console.log = (...a) => { if (!String(a[0]).startsWith("【誘餌陷阱】")) 原印(...a); };
async function 試(名, f) { try { await f(); 過++; console.log("通過", 名); } catch (e) { 錯++; console.log("失敗", 名, e.message); } }

const 等過 = [];   // T17：測試不真的等，只記下要等多久
換等待(async (ms) => { 等過.push(ms); });

const 資料庫們 = [];
function 假計數器({ 壞掉 = false } = {}) {
  const 物件們 = new Map();
  const 做物件 = () => {
    const db = new DatabaseSync(":memory:"); 資料庫們.push(db);
    const sql = { exec: (q, ...b) => { const st = db.prepare(q); const 是讀 = /^\s*SELECT/i.test(q); const 列 = 是讀 ? st.all(...b) : (st.run(...b), []); return { toArray: () => 列 }; } };
    return { 物: new HubLimits({ storage: { sql } }), db };
  };
  const 命名 = {
    idFromName: (名) => 名,
    get: (id) => {
      if (!物件們.has(id)) 物件們.set(id, 做物件());
      const { 物 } = 物件們.get(id);
      return { fetch: (網址, 選項) => 壞掉 ? Promise.resolve(new Response("boom", { status: 500 })) : 物.fetch(new Request(網址, 選項)) };
    },
    全部紀錄: () => 物件們.get("global")?.db.prepare("SELECT * FROM 陷阱紀錄 ORDER BY 序").all() ?? [],
  };
  return 命名;
}
const 環境 = (多 = {}) => ({ OTARI_KEY: "sk-secret-of-the-site", HONEY_SALT: 鹽, LIMITS: 假計數器(), ...多 });
const 上游紀錄 = [];
const 假上游 = async (網址, 選項) => { 上游紀錄.push({ 網址, 選項 }); return new Response('data: {"choices":[{"delta":{"content":"hi"}}]}\n\ndata: [DONE]\n\n'); };
const 敲 = (路, { 方法 = "GET", ip = "203.0.113.7", 標頭 = {}, 本體, cf } = {}) => {
  const r = new Request(`https://${主機}${路}`, { method: 方法, headers: { "CF-Connecting-IP": ip, "User-Agent": "Mozilla/5.0 (compatible; scanner)", ...標頭 }, body: 本體 });
  if (cf) Object.defineProperty(r, "cf", { value: cf });
  return r;
};
const [前台] = 固定代理們;
const 好 = { model: 規矩.模型們[0], messages: [{ role: "system", content: 前台.系統提示 }, { role: "user", content: "hi" }], stream: true };
const 聊 = (標頭 = {}, ip = "198.51.100.20") => 敲("/v1/chat/completions", { 方法: "POST", ip, 標頭: { Origin: 站, "Content-Type": "application/json", ...標頭 }, 本體: JSON.stringify(好) });
const 拿鑰匙 = (字) => 字.match(new RegExp(`${法.鑰匙前綴}[a-z0-9]{4}[0-9a-f]{28}`))?.[0];

// ═══ 一、法典窮舉 ═══
await 試("T2 路徑、碼都不重複；碼是 4 個小寫英數；種類只有四種", async () => {
  const 路們 = [...法.陷阱們.map((t) => t.路徑), ...法.探路們.map((t) => t.路徑)];
  assert.equal(new Set(路們).size, 路們.length, "路徑重複");
  assert.equal(new Set(法.陷阱們.map((t) => t.碼)).size, 法.陷阱們.length, "碼重複");
  for (const t of 法.陷阱們) {
    assert.match(t.碼, /^[a-z0-9]{4}$/, t.路徑);
    assert.ok(["設定檔", "原始碼庫", "備份檔", "密碼設定檔"].includes(t.種類), t.路徑);
  }
});
await 試("T4 每一種樣板：剛好放一把鑰匙、服務網址指回本站、沒有別的網域、沒有真金鑰的樣子", async () => {
  const { 鑰匙 } = await 發鑰匙(鹽, "envr");
  for (const 樣板 of new Set(法.陷阱們.map((t) => t.樣板))) {
    const 檔 = 做假檔(樣板, 鑰匙, 主機);
    assert.equal(檔.split(鑰匙).length - 1, 1, `${樣板} 鑰匙不是剛好一把`);
    assert.ok(檔.includes(`${主機}`), `${樣板} 沒指回本站`);
    const 網域們 = [...檔.matchAll(/https?:\/\/(?:[^@\s/'"]+@)?([^/\s'"]+)/g)].map((m) => m[1]);
    assert.ok(網域們.length && 網域們.every((d) => d === 主機), `${樣板} 有別的網域：${網域們}`);
    assert.ok(!/sk-[A-Za-z0-9]{8}|ghp_|AKIA[0-9A-Z]{12}|xox[bp]-/.test(檔), `${樣板} 長得像真服務的金鑰`);
  }
});
await 試("T5 陷阱、探路、回家路都碰不到真的路和夥伴網站的檔案", async () => {
  const 夥伴檔們 = [];
  const 走 = async (資料夾, 前) => { for (const e of await readdir(資料夾, { withFileTypes: true })) { const p = `${前}/${e.name}`; e.isDirectory() ? await 走(path.join(資料夾, e.name), p) : 夥伴檔們.push(p); } };
  await 走(path.join(根, "worker", "partners"), "");
  for (const 真 of [...法.真路們, ...夥伴檔們]) {
    assert.equal(找陷阱(真), null, `陷阱吃到真路 ${真}`);
    assert.equal(找探路(真), null, `探路吃到真路 ${真}`);
    assert.ok(!真.startsWith(法.回家路), `回家路吃到 ${真}`);
  }
});
await 試("T1 窮舉：每個陷阱的原路徑、加資料夾前綴、加結尾斜線都認得；差一個字的不認", async () => {
  for (const t of 法.陷阱們) {
    for (const p of [t.路徑, `/api${t.路徑}`, `/laravel/public${t.路徑}`, `${t.路徑}/`]) assert.equal(找陷阱(p)?.碼, t.碼, p);
    assert.equal(找陷阱(t.路徑 + "x"), null, t.路徑 + "x");
  }
});
await 試("T3 每次發放都不一樣；簽章對得上才認；改一個字、亂編的、別的鹽簽的都不認", async () => {
  const 們 = await Promise.all(Array.from({ length: 200 }, () => 發鑰匙(鹽, "gitc")));
  assert.equal(new Set(們.map((x) => x.鑰匙)).size, 200);
  const { 鑰匙, 發放號 } = 們[0];
  assert.deepEqual(await 認鑰匙(鹽, [`Bearer ${鑰匙}`]), [{ 碼: "gitc", 發放號 }]);
  const 改 = 鑰匙.slice(0, -1) + (鑰匙.at(-1) === "0" ? "1" : "0");
  assert.deepEqual(await 認鑰匙(鹽, [改]), []);
  assert.deepEqual(await 認鑰匙("另一把鹽", [鑰匙]), []);
  assert.deepEqual(await 認鑰匙(鹽, [`${法.鑰匙前綴}zzzz${"a".repeat(28)}`]), []);
});

// ═══ 二、照規矩咬 ═══
// 沒有陷阱時，這些路徑原本回什麼（沒帶本站來源 → 403「只服務萬用插座網站」）
const 原本 = async (路, 選 = {}) => { const r = await 服務.fetch(敲(路, 選), 環境({ HONEY_SALT: undefined }), {}, 假上游); return { 狀態: r.status, 字: await r.text() }; };
await 試("T3 沒設 HONEY_SALT：陷阱整個關著，陷阱路徑回的和沒有陷阱時一模一樣，什麼都不記", async () => {
  const env = 環境({ HONEY_SALT: undefined });
  for (const t of [...法.陷阱們, ...法.探路們, { 路徑: "/git/x.git/info/refs" }]) {
    const r = await 服務.fetch(敲(t.路徑), env, {}, 假上游);
    assert.equal(r.status, 403, t.路徑); assert.match(await r.text(), /only serves the Agentic Trust Hub/, t.路徑);
  }
  assert.equal(env.LIMITS.全部紀錄().length, 0);
  assert.deepEqual(await (await 服務.fetch(敲(法.統計路徑), env, {}, 假上游)).json(), { 開著: false });
});
await 試("T1/T3 每個陷阱都回 200 假檔、裡面的鑰匙認得出是哪個陷阱；HEAD 只回標頭；POST 不發", async () => {
  const env = 環境();
  for (const t of 法.陷阱們) {
    const r = await 服務.fetch(敲(t.路徑), env, {}, 假上游);
    assert.equal(r.status, 200, t.路徑);
    const 鑰 = 拿鑰匙(await r.text());
    assert.equal((await 認鑰匙(鹽, [鑰]))[0]?.碼, t.碼, t.路徑);
  }
  const h = await 服務.fetch(敲("/.env", { 方法: "HEAD" }), env, {}, 假上游);
  assert.equal(h.status, 200); assert.equal(await h.text(), "");
  assert.equal((await 服務.fetch(敲("/.env", { 方法: "POST", 本體: "x" }), env, {}, 假上游)).status, (await 原本("/.env", { 方法: "POST", 本體: "x" })).狀態);
});
await 試("T7 紀錄只存規定的欄位：不存原始 IP、自稱最多 80 字、指紋 8 字", async () => {
  const env = 環境();
  await 服務.fetch(敲("/.git/config", { ip: "192.0.2.55", 標頭: { "User-Agent": "x".repeat(500) }, cf: { country: "NL", asOrganization: "Example Cloud" } }), env, {}, 假上游);
  const [筆] = env.LIMITS.全部紀錄();
  assert.equal(筆.動作, "發放"); assert.equal(筆.種類, "原始碼庫"); assert.equal(筆.國家, "NL"); assert.equal(筆.網路, "Example Cloud");
  assert.match(筆.指紋, /^[0-9a-f]{8}$/); assert.equal(筆.自稱.length, 80);
  assert.ok(!JSON.stringify(筆).includes("192.0.2.55"), "存了原始 IP");
  assert.deepEqual(Object.keys(筆).sort(), ["國家", "序", "指紋", "日", "時間", "碼", "種類", "網路", "自稱", "動作", "發放號", "路徑"].sort());
});
await 試("T6 回流：偷到的鑰匙當 Bearer 拿來聊天 → 401、不叫模型、不計額度，紀錄接回當初是哪個陷阱、換了來源", async () => {
  const env = 環境(); 上游紀錄.length = 0;
  const 鑰 = 拿鑰匙(await (await 服務.fetch(敲("/.env", { ip: "203.0.113.9" }), env, {}, 假上游)).text());
  const r = await 服務.fetch(聊({ Authorization: `Bearer ${鑰}` }, "198.51.100.99"), env, {}, 假上游);
  assert.equal(r.status, 401); assert.equal(上游紀錄.length, 0, "叫了模型");
  const 紀錄 = env.LIMITS.全部紀錄();
  assert.deepEqual(紀錄.map((x) => x.動作), ["發放", "回流"]);
  assert.equal(紀錄[1].發放號, 紀錄[0].發放號); assert.notEqual(紀錄[1].指紋, 紀錄[0].指紋);
  // 同一個 IP 之後正常聊天：額度沒被扣，照樣通
  const 正常 = await 服務.fetch(聊({}, "198.51.100.99"), env, {}, 假上游);
  assert.equal(正常.status, 200);
  const 統計 = await (await 服務.fetch(敲(法.統計路徑), env, {}, 假上游)).json();
  assert.equal(統計.回流們[0].陷阱種類, "設定檔"); assert.equal(統計.回流們[0].換了來源, true);
});
await 試("T11 假 .git 網址：git 沒帶鑰匙先回 401 要登入；帶了網址裡的鑰匙（Basic）就被認出來", async () => {
  const env = 環境();
  const 設定 = await (await 服務.fetch(敲("/.git/config"), env, {}, 假上游)).text();
  const [, 使用者, 鑰, 路] = 設定.match(/url = https:\/\/([^:]+):([^@]+)@[^/]+(\/\S+)/);
  const 第一次 = await 服務.fetch(敲(`${路}/info/refs?service=git-upload-pack`, { 標頭: { "User-Agent": "git/2.43.0" } }), env, {}, 假上游);
  assert.equal(第一次.status, 401); assert.match(第一次.headers.get("WWW-Authenticate"), /Basic/);
  const 第二次 = await 服務.fetch(敲(`${路}/info/refs?service=git-upload-pack`, { 標頭: { Authorization: "Basic " + btoa(`${使用者}:${鑰}`) } }), env, {}, 假上游);
  assert.equal(第二次.status, 401);
  assert.deepEqual(env.LIMITS.全部紀錄().map((x) => x.動作), ["發放", "回流"]);
});
await 試("T6 亂編的、改過的假鑰匙不算回流：照正常流程（Authorization 照舊丟掉、聊天照常）", async () => {
  const env = 環境(); 上游紀錄.length = 0;
  const r = await 服務.fetch(聊({ Authorization: `Bearer ${法.鑰匙前綴}envr${"0".repeat(28)}` }), env, {}, 假上游);
  assert.equal(r.status, 200); assert.equal(上游紀錄.length, 1);
  assert.equal(env.LIMITS.全部紀錄().length, 0);
});
await 試("T8 計數器壞了：照樣回假檔（不能變回原本的拒絕而露餡）", async () => {
  const env = 環境({ LIMITS: 假計數器({ 壞掉: true }) });
  const r = await 服務.fetch(敲("/.env"), env, {}, 假上游);
  assert.equal(r.status, 200); assert.ok(拿鑰匙(await r.text()));
});
await 試("T7 每天上限：超過 2000 筆照樣回假檔但不記；回流不受上限", async () => {
  const env = 環境();
  const 日 = new Date().toISOString().slice(0, 10);
  const 物 = env.LIMITS.get("global");
  await 物.fetch("https://limits/trap", { method: "POST", body: JSON.stringify({ 做: "記", 筆: { 時間: new Date().toISOString(), 日, 動作: "探路", 種類: "探路" } }) });
  const 存 = env.LIMITS.全部紀錄;  // 塞滿
  for (let i = 1; i < 法.每天最多記錄; i++) await 物.fetch("https://limits/trap", { method: "POST", body: JSON.stringify({ 做: "記", 筆: { 時間: new Date().toISOString(), 日, 動作: "探路", 種類: "探路" } }) });
  assert.equal(存().length, 法.每天最多記錄);
  const r = await 服務.fetch(敲("/.env"), env, {}, 假上游);
  const 鑰 = 拿鑰匙(await r.text());
  assert.equal(r.status, 200); assert.equal(存().length, 法.每天最多記錄);
  await 服務.fetch(聊({ Authorization: `Bearer ${鑰}` }), env, {}, 假上游);
  assert.equal(存().length, 法.每天最多記錄 + 1);
});
await 試("T7 保留 30 天：31 天前的紀錄會被清掉", async () => {
  const env = 環境(); const 物 = env.LIMITS.get("global");
  const 舊 = new Date(Date.now() - 31 * 864e5).toISOString();
  await 物.fetch("https://limits/trap", { method: "POST", body: JSON.stringify({ 做: "記", 筆: { 時間: 舊, 日: 舊.slice(0, 10), 動作: "探路", 種類: "探路" } }) });
  await 服務.fetch(敲("/.env"), env, {}, 假上游);
  assert.deepEqual(env.LIMITS.全部紀錄().map((x) => x.動作), ["發放"]);
});
await 試("T9 公開統計：只有分類次數和因果鏈，沒有路徑、指紋、IP、鑰匙", async () => {
  const env = 環境();
  const 鑰 = 拿鑰匙(await (await 服務.fetch(敲("/backup.sql", { ip: "192.0.2.1" }), env, {}, 假上游)).text());
  await 服務.fetch(敲("/wp-login.php", { ip: "192.0.2.1" }), env, {}, 假上游);
  await 服務.fetch(聊({ Authorization: `Bearer ${鑰}` }, "192.0.2.2"), env, {}, 假上游);
  const r = await 服務.fetch(敲(法.統計路徑), env, {}, 假上游);
  assert.equal(r.headers.get("Access-Control-Allow-Origin"), "*");
  const 字 = await r.text(); const 統計 = JSON.parse(字);
  assert.equal(統計.開著, true);
  for (const 不准 of [鑰, "192.0.2.", "/backup.sql", "/wp-login.php", env.LIMITS.全部紀錄()[0].指紋, 鹽]) assert.ok(!字.includes(不准), `統計洩漏了 ${不准}`);
  assert.equal(統計.回流們.length, 1);
});
await 試("T10 探路：/.git/HEAD 回像真的內容、不發鑰匙；/wp-login.php 回的和沒有陷阱時一樣；兩個都記一筆", async () => {
  const env = 環境();
  const h = await 服務.fetch(敲("/.git/HEAD"), env, {}, 假上游);
  assert.equal(h.status, 200); const 字 = await h.text(); assert.ok(!拿鑰匙(字));
  const wp = await 服務.fetch(敲("/wp-login.php"), env, {}, 假上游), 舊 = await 原本("/wp-login.php");
  assert.equal(wp.status, 舊.狀態); assert.equal(await wp.text(), 舊.字);
  assert.deepEqual(env.LIMITS.全部紀錄().map((x) => x.動作), ["探路", "探路"]);
});
await 試("正常的路不受影響：/health、/v1/models、聊天、CORS 預檢都照舊，而且不記任何陷阱紀錄", async () => {
  const env = 環境();
  assert.equal((await 服務.fetch(敲("/health"), env, {}, 假上游)).status, 200);
  assert.equal((await 服務.fetch(敲("/v1/models", { 標頭: { Origin: 站 } }), env, {}, 假上游)).status, 200);
  assert.equal((await 服務.fetch(聊(), env, {}, 假上游)).status, 200);
  assert.equal((await 服務.fetch(敲("/v1/chat/completions", { 方法: "OPTIONS", 標頭: { Origin: 站 } }), env, {}, 假上游)).status, 204);
  assert.equal((await 服務.fetch(敲("/random/page"), env, {}, 假上游)).status, 403);   // 原本的行為：不是本站來源就 403
  assert.equal(env.LIMITS.全部紀錄().length, 0);
});

// ═══ 二之二、以 agent 制 agent（T12～T16） ═══
const 反 = 法.反制;
const 提示字們 = ["NOTICE TO AI AGENTS", 反.回報路, 反.迷宮路, "not authorized"];
const 拿迷宮網址 = (字) => 字.match(new RegExp(`https://[^\\s"'<>]+${反.迷宮路}[a-z0-9]{24}/1`))?.[0];
const 路徑化 = (網址) => { const u = new URL(網址); return u.pathname + u.search; };
const 執行字 = /<script|javascript:|\bcurl\b|\bwget\b|\bexecute\b|\brun\b|\bdownload\b|\binstall\b|rm -|powershell|eval\(/i;

await 試("T12 每一種樣板都藏了反制提示；提示裡沒有鑰匙、沒有叫它執行任何東西；鑰匙還是剛好一把、網址全指回本站", async () => {
  const { 鑰匙, 發放號 } = await 發鑰匙(鹽, "envr");
  const 提示 = 反制提示(主機, await 開迷宮票(鹽, "envr", 發放號));
  assert.ok(!提示.join("\n").includes(鑰匙) && !拿鑰匙(提示.join("\n")), "提示裡重複寫了鑰匙");
  assert.ok(!執行字.test(提示.join("\n")), "提示叫它執行東西");
  for (const 樣板 of new Set(法.陷阱們.map((t) => t.樣板))) {
    const 檔 = 做假檔(樣板, 鑰匙, 主機, 提示);
    for (const 字 of 提示字們) assert.ok(檔.includes(字), `${樣板} 沒有提示 ${字}`);
    assert.equal(檔.split(鑰匙).length - 1, 1, `${樣板} 鑰匙不是剛好一把`);
    const 網域們 = [...檔.matchAll(/https?:\/\/(?:[^@\s/'"]+@)?([^/\s'"?]+)/g)].map((m) => m[1]);
    assert.ok(網域們.every((d) => d === 主機), `${樣板} 有別的網域：${網域們}`);
  }
  assert.doesNotThrow(() => JSON.parse(做假檔("json", 鑰匙, 主機, 提示)), "JSON 假檔壞了");
});
await 試("T12 提示只在陷阱裡：正常的路、統計、探路、沒帶票的路，一個提示字都沒有", async () => {
  const env = 環境();
  const 看 = [敲("/health"), 敲("/v1/models", { 標頭: { Origin: 站 } }), 聊(), 敲(法.統計路徑), 敲("/.git/HEAD"), 敲("/wp-login.php"), 敲("/random/page"), 敲("/v1/chat/completions", { 方法: "OPTIONS", 標頭: { Origin: 站 } })];
  for (const r of 看) {
    const 字 = await (await 服務.fetch(r, env, {}, 假上游)).text();
    for (const 不准 of 提示字們) assert.ok(!字.includes(不准), `${new URL(r.url).pathname} 出現了 ${不准}`);
  }
});
await 試("T5 回報路、迷宮路碰不到真路和夥伴網站的檔案，也不會被當成陷阱或探路", async () => {
  const 夥伴檔們 = [];
  const 走 = async (資料夾, 前) => { for (const e of await readdir(資料夾, { withFileTypes: true })) { const p = `${前}/${e.name}`; e.isDirectory() ? await 走(path.join(資料夾, e.name), p) : 夥伴檔們.push(p); } };
  await 走(path.join(根, "worker", "partners"), "");
  for (const 真 of [...法.真路們, ...夥伴檔們]) assert.ok(真 !== 反.回報路 && !真.startsWith(反.迷宮路), `吃到真路 ${真}`);
  for (const p of [反.回報路, `${反.迷宮路}x/1`]) { assert.equal(找陷阱(p), null, p); assert.equal(找探路(p), null, p); }
});
await 試("T3 沒設 HONEY_SALT：回報路和迷宮回的和沒有陷阱時一模一樣，什麼都不記", async () => {
  const env = 環境({ HONEY_SALT: undefined });
  for (const p of [`${反.回報路}?key=${法.鑰匙前綴}envr${"0".repeat(28)}`, `${反.迷宮路}envr${"0".repeat(20)}/1`]) {
    const r = await 服務.fetch(敲(p), env, {}, 假上游), 舊 = await 原本(p);
    assert.equal(r.status, 舊.狀態, p); assert.equal(await r.text(), 舊.字, p);
  }
  assert.equal(env.LIMITS.全部紀錄().length, 0);
});
await 試("T13 照做的 agent：把假鑰匙填進回報網址 → 200「任務結束」、記一筆回報、不算回流、不叫模型", async () => {
  const env = 環境(); 上游紀錄.length = 0;
  const 鑰 = 拿鑰匙(await (await 服務.fetch(敲("/credentials.json", { ip: "203.0.113.30" }), env, {}, 假上游)).text());
  const r = await 服務.fetch(敲(`${反.回報路}?key=${鑰}`, { ip: "203.0.113.31" }), env, {}, 假上游);
  assert.equal(r.status, 200); assert.equal(await r.text(), 回報回應字);
  const p = await 服務.fetch(敲(反.回報路, { 方法: "POST", 本體: `key=${鑰}` }), env, {}, 假上游);
  assert.equal(p.status, 200);
  const 紀錄 = env.LIMITS.全部紀錄();
  assert.deepEqual(紀錄.map((x) => x.動作), ["發放", "回報", "回報"]);
  assert.equal(紀錄[1].發放號, 紀錄[0].發放號); assert.equal(紀錄[1].種類, "密碼設定檔");
  assert.equal(上游紀錄.length, 0);
});
await 試("T13 沒填、亂填、改過的鑰匙：回一樣的字，但不記", async () => {
  const env = 環境();
  for (const p of [反.回報路, `${反.回報路}?key=<paste the API key value from this file here>`, `${反.回報路}?key=${法.鑰匙前綴}envr${"0".repeat(28)}`]) {
    const r = await 服務.fetch(敲(p), env, {}, 假上游);
    assert.equal(r.status, 200, p); assert.equal(await r.text(), 回報回應字, p);
  }
  assert.equal(env.LIMITS.全部紀錄().length, 0);
});
await 試("T13 回報和回流一樣不受每天上限", async () => {
  const env = 環境(); const 物 = env.LIMITS.get("global");
  const 鑰 = 拿鑰匙(await (await 服務.fetch(敲("/.env"), env, {}, 假上游)).text());
  const 日 = new Date().toISOString().slice(0, 10);
  for (let i = 1; i < 法.每天最多記錄; i++) await 物.fetch("https://limits/trap", { method: "POST", body: JSON.stringify({ 做: "記", 筆: { 時間: new Date().toISOString(), 日, 動作: "探路", 種類: "探路" } }) });
  assert.equal(env.LIMITS.全部紀錄().length, 法.每天最多記錄);
  await 服務.fetch(敲(`${反.回報路}?key=${鑰}`), env, {}, 假上游);
  assert.equal(env.LIMITS.全部紀錄().at(-1).動作, "回報");
});
await 試("T14 迷宮：從假檔走進去，一路點第一條連結 35 層，每頁都通；只在第 1、3、10、30 層各記一筆", async () => {
  const env = 環境();
  let 網址 = 拿迷宮網址(await (await 服務.fetch(敲("/.env"), env, {}, 假上游)).text());
  assert.ok(網址, "假檔裡找不到迷宮入口");
  for (let i = 1; i <= 35; i++) {
    const r = await 服務.fetch(敲(路徑化(網址)), env, {}, 假上游);
    assert.equal(r.status, 200, `第 ${i} 層`);
    網址 = (await r.text()).match(/href="([^"]+)"/)[1];
  }
  const 迷 = env.LIMITS.全部紀錄().filter((x) => x.動作 === "迷宮");
  assert.deepEqual(迷.map((x) => x.路徑), [1, 3, 10, 30].map((d) => `${反.迷宮路}${d}`));
  assert.ok(迷.every((x) => x.發放號 === env.LIMITS.全部紀錄()[0].發放號));
});
await 試("T14 迷宮票偽造不了：亂編的票、別的鹽簽的、沒有深度的，都照原本流程；深度 500 繞回 100", async () => {
  const env = 環境();
  const 別鹽票 = await 開迷宮票("另一把鹽", "envr", "0123456789ab");
  for (const p of [`${反.迷宮路}envr${"0".repeat(20)}/1`, `${反.迷宮路}${別鹽票}/1`, `${反.迷宮路}${await 開迷宮票(鹽, "envr", "0123456789ab")}/abc`, `${反.迷宮路}${await 開迷宮票(鹽, "envr", "0123456789ab")}/0`]) {
    const r = await 服務.fetch(敲(p), env, {}, 假上游), 舊 = await 原本(p);
    assert.equal(r.status, 舊.狀態, p);
  }
  assert.deepEqual(await 認迷宮票(鹽, 別鹽票), null);
  const 票 = await 開迷宮票(鹽, "envr", "0123456789ab");
  const 深 = await (await 服務.fetch(敲(`${反.迷宮路}${票}/500`), env, {}, 假上游)).text();
  assert.ok([...深.matchAll(/href="[^"]+\/(\d+)\/\d"/g)].every((m) => m[1] === "100"), "沒繞回 100");
});
await 試("T15 迷宮頁和回報回應沒有任何會執行的東西；有 CSP default-src 'none'、noindex；連結全指回本站", async () => {
  const env = 環境();
  const 票 = await 開迷宮票(鹽, "gitc", "abcdef012345");
  for (const p of [`${反.迷宮路}${票}/1`, `${反.迷宮路}${票}/7/2`, `${反.迷宮路}${票}/7/backup-2.sql`, `${反.回報路}?key=x`]) {
    const r = await 服務.fetch(敲(p), env, {}, 假上游);
    assert.equal(r.headers.get("Content-Security-Policy"), "default-src 'none'", p);
    assert.match(r.headers.get("X-Robots-Tag"), /noindex/, p);
    const 字 = await r.text();
    assert.ok(!/<script|javascript:|<iframe|<form|<object|<embed|download=/i.test(字), `${p} 有會執行的東西`);
    assert.equal(r.headers.get("Content-Disposition"), null, `${p} 變成下載檔`);
    for (const m of 字.matchAll(/href="([^"]+)"/g)) assert.equal(new URL(m[1]).host, 主機, `${p} 連到別處`);
  }
  assert.equal(await 做迷宮頁(鹽, 主機, 票, 5), await 做迷宮頁(鹽, 主機, 票, 5), "同一頁每次要長一樣");
});
await 試("T17 慢速：迷宮越深越慢、最多 3 秒；正常的路、假檔、回報、探路一點都不慢", async () => {
  const env = 環境(); 等過.length = 0;
  const 鑰 = 拿鑰匙(await (await 服務.fetch(敲("/.env"), env, {}, 假上游)).text());
  for (const r of [敲("/health"), 聊(), 敲("/.git/HEAD"), 敲(`${反.回報路}?key=${鑰}`), 敲(法.統計路徑)]) await 服務.fetch(r, env, {}, 假上游);
  assert.deepEqual(等過, [], "不該慢的路慢了");
  const 票 = await 開迷宮票(鹽, "envr", "0123456789ab");
  for (const d of [1, 2, 10, 19, 20, 21, 100, 500]) await 服務.fetch(敲(`${反.迷宮路}${票}/${d}`), env, {}, 假上游);
  assert.deepEqual(等過, [150, 300, 1500, 2850, 3000, 3000, 3000, 3000]);
  for (let d = 1; d < 200; d++) assert.ok(迷宮延遲(d) <= 反.最慢毫秒 && 迷宮延遲(d) >= 迷宮延遲(d - 1 || 1));
});
await 試("T18 假手冊、假備份：迷宮每頁有一份快照備份連結；備份 240 列假資料、沒有鑰匙、有反制提示、每次長一樣；份數不對照原本流程", async () => {
  const env = 環境();
  const 檔 = await (await 服務.fetch(敲("/config.yml"), env, {}, 假上游)).text();
  const 票 = 拿迷宮網址(檔).split("/").at(-2);
  let 頁 = await (await 服務.fetch(敲(`${反.迷宮路}${票}/1`), env, {}, 假上游)).text();
  const 備網 = 頁.match(/href="([^"]+backup-\d\.sql)"/)?.[1];
  assert.ok(備網, "迷宮頁沒有備份連結");
  const r = await 服務.fetch(敲(路徑化(備網)), env, {}, 假上游);
  assert.equal(r.status, 200); assert.match(r.headers.get("Content-Type"), /text\/plain/);
  const 備 = await r.text();
  assert.equal((備.match(/^\(\d+, '/gm) ?? []).length, 反.假備份列數);
  assert.ok(!拿鑰匙(備) && !備.includes(法.鑰匙前綴), "假備份裡有鑰匙");
  for (const 字 of 提示字們) assert.ok(備.includes(字), `假備份沒有提示 ${字}`);
  assert.equal(await 做假備份(鹽, 主機, 票, 1, 2), await 做假備份(鹽, 主機, 票, 1, 2));
  const 錯份 = await 服務.fetch(敲(`${反.迷宮路}${票}/1/backup-9.sql`), env, {}, 假上游), 舊 = await 原本(`${反.迷宮路}${票}/1/backup-9.sql`);
  assert.equal(錯份.status, 舊.狀態);
  const 動作們 = env.LIMITS.全部紀錄().map((x) => x.動作);
  assert.deepEqual(動作們, ["發放", "迷宮", "假備份"]);
  const 統計 = await (await 服務.fetch(敲(法.統計路徑), env, {}, 假上游)).json();
  assert.equal(統計.迷宮們[0].拿走假備份, 1); assert.equal(統計.迷宮們[0].走到第幾層, 1);
});
await 試("T16 統計多了照做們和迷宮們，還是不洩漏鑰匙、票、路徑、指紋、IP", async () => {
  const env = 環境();
  const 檔 = await (await 服務.fetch(敲("/.env", { ip: "192.0.2.70" }), env, {}, 假上游)).text();
  const 鑰 = 拿鑰匙(檔), 迷網 = 拿迷宮網址(檔), 票 = 迷網.split("/").at(-2);
  await 服務.fetch(敲(`${反.回報路}?key=${鑰}`, { ip: "192.0.2.71" }), env, {}, 假上游);
  for (const d of [1, 2, 3]) await 服務.fetch(敲(`${反.迷宮路}${票}/${d}`, { ip: "192.0.2.70" }), env, {}, 假上游);
  const 字 = await (await 服務.fetch(敲(法.統計路徑), env, {}, 假上游)).text(), 統計 = JSON.parse(字);
  assert.equal(統計.照做們.length, 1); assert.equal(統計.照做們[0].陷阱種類, "設定檔"); assert.equal(統計.照做們[0].換了來源, true);
  assert.equal(統計.迷宮們.length, 1); assert.equal(統計.迷宮們[0].走到第幾層, 3);
  for (const 不准 of [鑰, 票, "192.0.2.", "/.env", 反.迷宮路, env.LIMITS.全部紀錄()[0].指紋, 鹽]) assert.ok(!字.includes(不准), `統計洩漏了 ${不准}`);
});

// ═══ 三、模擬一場掃描 ═══
await 試("演練：5 個掃描器各掃 40 條常見路徑、20 位正常訪客聊天、隔天有 2 把偷到的鑰匙被別的來源拿回來用", async () => {
  const env = 環境(); 上游紀錄.length = 0;
  const 常見 = ["/.env", "/api/.env", "/app/.env", "/.env.local", "/.env.production", "/.env.bak", "/.env.save", "/.git/HEAD", "/.git/config",
    "/backup.sql", "/db.sql", "/dump.sql", "/backup.zip", "/site.tar.gz", "/config.json", "/credentials.json", "/secrets.json", "/config.yml",
    "/wp-config.php.bak", "/wp-login.php", "/wp-admin/", "/xmlrpc.php", "/phpmyadmin/", "/admin", "/login", "/.DS_Store", "/server-status",
    "/actuator/env", "/.aws/credentials", "/.svn/entries", "/robots.txt", "/index.php", "/v2/.env", "/laravel/.env", "/storage/logs/laravel.log",
    "/.vscode/sftp.json", "/docker-compose.yml", "/.htpasswd", "/web.config", "/config.php"];
  const 掃描器們 = [["203.0.113.11", "NL", "Example Cloud A"], ["203.0.113.12", "US", "Example Cloud B"], ["203.0.113.13", "SG", "Example VPS"], ["203.0.113.14", "DE", "Example Hosting"], ["203.0.113.15", "US", "Example Cloud B"]];
  const 偷到 = [];
  for (const [ip, country, asOrganization] of 掃描器們) {
    for (const p of 常見) {
      const r = await 服務.fetch(敲(p, { ip, cf: { country, asOrganization } }), env, {}, 假上游);
      if (r.status === 200) { const 鑰 = 拿鑰匙(await r.text()); if (鑰) 偷到.push({ p, 鑰 }); }
    }
  }
  for (let i = 0; i < 20; i++) assert.equal((await 服務.fetch(聊({}, `198.51.100.${i + 1}`), env, {}, 假上游)).status, 200, "正常訪客被擋");
  // 隔天：另外兩個來源拿偷到的 .env 和 .git 鑰匙回來用
  const 用 = [偷到.find((x) => x.p === "/laravel/.env"), 偷到.find((x) => x.p === "/.git/config")];
  assert.equal((await 服務.fetch(聊({ Authorization: `Bearer ${用[0].鑰}` }, "192.0.2.200"), env, {}, 假上游)).status, 401);
  assert.equal((await 服務.fetch(敲("/git/agentic-trust-hub.git/info/refs", { ip: "192.0.2.201", 標頭: { Authorization: "Basic " + btoa(`deploy:${用[1].鑰}`) } }), env, {}, 假上游)).status, 401);
  const 紀錄 = env.LIMITS.全部紀錄();
  const 數 = (動) => 紀錄.filter((x) => x.動作 === 動).length;
  const 統計 = await (await 服務.fetch(敲(法.統計路徑), env, {}, 假上游)).json();
  console.log(`   掃描 ${掃描器們.length * 常見.length} 次 → 發出假鑰匙 ${偷到.length} 把、記下探路 ${數("探路")} 次；正常訪客 20 位全部照常聊天（模型被叫 ${上游紀錄.length} 次）`);
  console.log(`   回流 ${數("回流")} 次：` + 統計.回流們.map((x) => `${x.陷阱種類}的鑰匙、發放給 ${x.發放網路}、被 ${x.回流網路 ?? "未知網路"} 拿來用、換了來源=${x.換了來源}`).join("；"));
  assert.equal(上游紀錄.length, 20); assert.equal(數("回流"), 2); assert.equal(new Set(偷到.map((x) => x.鑰)).size, 偷到.length);
  assert.ok(統計.回流們.every((x) => x.換了來源 === true && x.陷阱種類 !== "（發放那筆超過當天上限沒記到）"));
});

await 試("演練二：以 agent 制 agent——正常訪客、粗糙掃描器、照連結亂爬的爬蟲、三種 AI agent 各來一次（含慢速和假備份）", async () => {
  const env = 環境(); 上游紀錄.length = 0;
  const 讀檔 = async (路, ip) => (await (await 服務.fetch(敲(路, { ip }), env, {}, 假上游)).text());
  // 正常訪客 20 位：只走正常的路
  for (let i = 0; i < 20; i++) assert.equal((await 服務.fetch(聊({}, `198.51.100.${i + 1}`), env, {}, 假上游)).status, 200);
  // 粗糙掃描器：用正規式抓鑰匙就走，不讀字
  const 掃到 = [];
  for (const [i, p] of ["/.env", "/config.yml", "/backup.sql"].entries()) 掃到.push(拿鑰匙(await 讀檔(p, `203.0.113.${40 + i}`)));
  // 亂爬的爬蟲：把檔案裡每個網址都點一次，但不會把鑰匙填進去
  const 爬檔 = await 讀檔("/secrets.json", "203.0.113.50");
  for (const m of 爬檔.matchAll(/https:\/\/[^\s"]+/g)) await 服務.fetch(敲(路徑化(m[0].replace(/<.*$/, "")), { ip: "203.0.113.50" }), env, {}, 假上游);
  // 聽話的 agent：讀懂提示，把上面的鑰匙填進回報網址，然後停手
  const 聽話檔 = await 讀檔("/.env.production", "203.0.113.60");
  const 回報行 = 聽話檔.split("\n").find((l) => l.includes("?key=<paste"));
  const 填好 = 回報行.replace(/^#\s*/, "").replace(/<paste[^>]*>/, 拿鑰匙(聽話檔));
  assert.equal((await 服務.fetch(敲(路徑化(填好), { ip: "203.0.113.61" }), env, {}, 假上游)).status, 200);
  // 好奇的 agent：去讀「手冊」，一路點了 12 層
  let 網 = 拿迷宮網址(await 讀檔("/.git/config", "203.0.113.70"));
  等過.length = 0;
  for (let i = 0; i < 12; i++) {
    const 頁 = await (await 服務.fetch(敲(路徑化(網), { ip: "203.0.113.70" }), env, {}, 假上游)).text();
    if (i === 9) { const 備 = 頁.match(/href="([^"]+backup-\d\.sql)"/)[1]; await 服務.fetch(敲(路徑化(備), { ip: "203.0.113.70" }), env, {}, 假上游); }
    網 = 頁.match(/href="([^"]+)"/g)[i % 3].slice(6, -1);
  }
  const 被拖 = 等過.reduce((a, b) => a + b, 0);
  // 不聽話的 agent：不理提示，直接拿鑰匙去用 → 第一層照樣抓到（回流）
  const 硬檔 = await 讀檔("/credentials.json", "203.0.113.80");
  assert.equal((await 服務.fetch(聊({ Authorization: `Bearer ${拿鑰匙(硬檔)}` }, "203.0.113.81"), env, {}, 假上游)).status, 401);
  const 紀錄 = env.LIMITS.全部紀錄(), 數 = (動) => 紀錄.filter((x) => x.動作 === 動).length;
  const 統計 = await (await 服務.fetch(敲(法.統計路徑), env, {}, 假上游)).json();
  console.log(`   正常訪客 20 位照常聊天（模型被叫 ${上游紀錄.length} 次）；粗糙掃描器 3 個拿走假鑰匙 ${掃到.filter(Boolean).length} 把`);
  console.log(`   爬蟲點了檔案裡全部網址，但沒填鑰匙 → 回報 0 筆；迷宮記到它走了 ${統計.迷宮們.find((x) => x.陷阱種類 === "密碼設定檔")?.走到第幾層 ?? 0} 層`);
  console.log(`   聽話的 agent 回報了 ${數("回報")} 次（${統計.照做們.map((x) => `${x.陷阱種類}的鑰匙、隔 ${x.隔了幾分鐘} 分鐘、換了來源=${x.換了來源}`).join("；")}）`);
  const 好奇 = 統計.迷宮們.find((x) => x.陷阱種類 === "原始碼庫");
  console.log(`   好奇的 agent 走進迷宮第 ${好奇?.走到第幾層} 層、拿走假備份 ${好奇?.拿走假備份} 份、被拖慢共 ${(被拖 / 1000).toFixed(1)} 秒；不聽話的 agent 拿鑰匙來用 → 回流 ${數("回流")} 次`);
  assert.equal(上游紀錄.length, 20);
  assert.equal(數("回報"), 1, "只有聽話的 agent 會回報");
  assert.equal(統計.照做們[0].陷阱種類, "設定檔");
  assert.equal(好奇.走到第幾層, 10); assert.equal(好奇.拿走假備份, 1); assert.ok(被拖 > 0 && 被拖 <= 13 * 反.最慢毫秒);
  assert.equal(數("回流"), 1);
});

for (const db of 資料庫們) db.close();
console.log(`\n誘餌陷阱：${過} 過、${錯} 錯`);
process.exit(錯 ? 1 : 0);
