// 萬用插座・誘餌陷阱測試：先窮舉檢查法典（worker/陷阱法典.js），再照 T1～T11 一條一條咬，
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
import { 找陷阱, 找探路, 發鑰匙, 認鑰匙, 做假檔 } from "../worker/陷阱.js";

const 根 = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const 站 = "https://2738777-ai.github.io";
const 主機 = "trust-hub-llm.2738777.workers.dev";
const 鹽 = "test-salt-only-for-the-sandbox-0123456789";

let 過 = 0, 錯 = 0;
const 原印 = console.log;   // 陷阱的即時紀錄（Cloudflare 日誌用）在測試裡不印出來
console.log = (...a) => { if (!String(a[0]).startsWith("【誘餌陷阱】")) 原印(...a); };
async function 試(名, f) { try { await f(); 過++; console.log("通過", 名); } catch (e) { 錯++; console.log("失敗", 名, e.message); } }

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

for (const db of 資料庫們) db.close();
console.log(`\n誘餌陷阱：${過} 過、${錯} 錯`);
process.exit(錯 ? 1 : 0);
