// 萬用插座・安全健康檢查測試：法典表對引擎、守門（偽造請求）、上限，以及拿倉庫裡的真檔案當正式站和測試站跑一遍。
// 不連網：fetch 換成讀倉庫檔案的假 fetch。
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import * as 工具 from "../core/工具.mjs";
import * as 翻譯器 from "../core/翻譯器.mjs";
import { 健檢法典, 允許等級 } from "../core/健檢法典.mjs";
import { 健檢, 守門, 建讀者, 判法id們, 候選, 拆網頁, 拆import, 做標章, 上限 } from "../core/健檢.mjs";

const 根 = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
let 過 = 0, 錯 = 0;
async function 試(名, f) { try { await f(); 過++; console.log("通過", 名); } catch (e) { 錯++; console.log("失敗", 名, e.stack?.split("\n").slice(0, 3).join(" | ")); } }

const 回 = (body, status = 200, url) => ({ ok: status >= 200 && status < 300, status, url, text: async () => body, body: null });
/** 網址前綴 → 倉庫資料夾；另外可塞假檔 */
function 假fetch(對照, 假檔 = {}) {
  const 抓過 = [];
  const f = async (網址, 選項) => {
    抓過.push({ 網址, 選項 });
    if (假檔[網址] !== undefined) { const v = 假檔[網址]; return typeof v === "function" ? v() : 回(v, 200, 網址); }
    for (const [前, 夾] of 對照) if (網址.startsWith(前)) {
      let 相 = decodeURIComponent(網址.slice(前.length).split("?")[0]);
      if (相 === "" || 相.endsWith("/")) 相 += "index.html";
      try { return 回(await readFile(path.join(根, 夾, 相), "utf8"), 200, 網址); } catch { return 回("not found", 404, 網址); }
    }
    throw new TypeError("Failed to fetch");
  };
  f.抓過 = 抓過;
  return f;
}
const 正式 = "https://2738777-ai.github.io/agentic-trust-hub/";
const 夥伴 = "https://trust-hub-llm.2738777.workers.dev/";
const 對照 = [[正式, "."], [`${夥伴}harbor_mirror/`, "worker/partners/harbor_mirror"], [`${夥伴}harbor_notice_board/`, "worker/partners/harbor_notice_board"]];
const 引擎 = { 核: { ...工具, ...翻譯器 }, 法典文字: await readFile(path.join(根, "core", "法典.en.txt"), "utf8") };
const 級 = (r, id) => r.結果.find((x) => x.id === id)?.級;

await 試("法典：每條都有判法，判法沒有多出來的", () => {
  assert.deepEqual(健檢法典.map((x) => x.id).sort(), [...判法id們].sort());
  for (const 條 of 健檢法典) assert.ok(條.判.length >= 2 && 條.名.length === 2, 條.id);
});

await 試("G3 守門：http、內網、本機、夾帳密、特殊連接埠、壞網址都擋；本機只在開發模式准", () => {
  for (const u of ["http://example.com/", "https://169.254.169.254/", "https://10.0.0.1/", "https://[::1]/", "https://localhost/", "https://a:b@example.com/",
    "https://example.com:8443/", "javascript:alert(1)", "file:///etc/passwd", "https://0x7f000001/", "not a url"]) assert.equal(守門(u).可, false, u);
  assert.equal(守門("https://example.com/x").可, true);
  assert.equal(守門("http://localhost:8080/", { 准本機: true }).可, true);
  assert.equal(守門("http://10.0.0.1/", { 准本機: true }).可, false);
});

await 試("G3 轉址落地到內網：內容丟掉，不交給判法", async () => {
  const 讀者 = 建讀者({ fetch: async (u) => 回("secret", 200, "https://169.254.169.254/latest/meta-data/") });
  const r = await 讀者.讀("https://example.com/agent-manifest.json");
  assert.equal(r.ok, false); assert.equal(r.text, undefined); assert.ok(r.擋);
});

await 試("G4 上限：不帶 Cookie、不送來源頁、讀滿 30 個檔就停、每檔最多 2 MB", async () => {
  const f = 假fetch([], {});
  const 讀者 = 建讀者({ fetch: async (u, o) => { f.抓過.push(o); return 回("x".repeat(上限.位元組 + 5000), 200, u); } });
  const r = await 讀者.讀("https://example.com/a");
  assert.equal(r.text.length, 上限.位元組);
  assert.equal(f.抓過[0].credentials, "omit"); assert.equal(f.抓過[0].referrerPolicy, "no-referrer");
  for (let i = 1; i < 上限.檔數; i++) await 讀者.讀(`https://example.com/${i}`);
  assert.equal((await 讀者.讀("https://example.com/over")).ok, false);
  assert.equal(讀者.已讀, 上限.檔數);
});

await 試("找說明檔的候選位置和主辦方檢查程式一樣", () => {
  assert.deepEqual(候選("https://a.example/site/"), [{ base: "https://a.example/site", network: null }]);
  assert.deepEqual(候選("https://a.example/site/index.html"), [{ base: "https://a.example/site", network: null }]);
  assert.deepEqual(候選("https://a.example/site/net"), [{ base: "https://a.example/site", network: "net" }, { base: "https://a.example/site/net", network: null }]);
});

await 試("拆網頁和 import：script、CSP、manifest 連結、靜態 import", () => {
  const p = 拆網頁(`<meta http-equiv="Content-Security-Policy" content="img-src 'self'"><script src="https://cdn.example/x.js"></script><script type=module>import "./site.js";</script><link rel="agent-manifest" href="m/agent-manifest.json">`, "https://a.example/");
  assert.equal(p.csp, "img-src 'self'"); assert.equal(p.程式[0].網址, "https://cdn.example/x.js"); assert.equal(p.說明檔連結, "https://a.example/m/agent-manifest.json");
  assert.deepEqual(拆import(p.內嵌, "https://a.example/"), ["https://a.example/site.js"]);
  assert.deepEqual(拆import(`import { a } from "./b.js"; const m = await import("../c.mjs"); import "./d.css";`, "https://a.example/x/y.js"), ["https://a.example/x/b.js", "https://a.example/c.mjs"]);
});

await 試("正式站（倉庫主線檔案）：沒有金鑰、https、看得到同意畫面、模型和夥伴同來源記 INFO", async () => {
  const r = await 健檢(正式, { fetch: 假fetch(對照), 頁來源: "https://checker.example" });
  console.log("   ", r.結果.map((x) => `${x.id}=${x.級}`).join(" "));
  assert.equal(r.錯誤, undefined);
  assert.equal(級(r, "H1"), "PASS"); assert.equal(級(r, "H2"), "PASS"); assert.equal(級(r, "H5"), "PASS"); assert.equal(級(r, "H7"), "PASS");
  assert.equal(級(r, "H3"), "PASS");
  assert.equal(級(r, "H4"), "INFO");
  assert.ok(["UNKNOWN", "PASS", "INFO"].includes(級(r, "H6")));
  assert.ok(r.讀過.every((x) => !String(x.網址).startsWith(夥伴)), "不碰夥伴網站");
});

await 試("測試站（示範夥伴 harbor_mirror）：讀得到、沒金鑰", async () => {
  const r = await 健檢(`${夥伴}harbor_mirror/harbor_mirror`, { fetch: 假fetch(對照), 頁來源: "https://checker.example" });
  console.log("   ", r.結果.map((x) => `${x.id}=${x.級}`).join(" "));
  assert.equal(r.錯誤, undefined); assert.equal(級(r, "H2"), "PASS"); assert.equal(級(r, "H7"), "PASS");
});

await 試("測試站（示範網站 A，正式站裡的 examples/A_normal）：讀得到、沒金鑰、沒有破口", async () => {
  const r = await 健檢(`${正式}examples/A_normal/`, { fetch: 假fetch(對照), 頁來源: "https://checker.example" });
  console.log("   ", r.結果.map((x) => `${x.id}=${x.級}`).join(" "));
  assert.equal(r.錯誤, undefined); assert.equal(級(r, "H2"), "PASS"); assert.ok(!r.結果.some((x) => x.級 === "FAIL"));
});

await 試("發布檔留著開發用 localhost 夥伴 → H1、H5 WARN", async () => {
  const 站 = "https://dev-leftover.example/";
  const r = await 健檢(站, { fetch: 假fetch([], {
    [`${站}agent-manifest.json`]: JSON.stringify({ networks: [{ name: "n", front_man: "a", hocon: "./n.network.json" }], llm_router: { base_url: "https://router.example/v1" }, allowed_peers: ["http://localhost:8081"], peer_policy: { mode: "closed" } }),
    [`${站}n.network.json`]: JSON.stringify({ tools: [{ name: "a", tools: ["http://localhost:8081/tours"] }] }),
  }), 頁來源: "https://checker.example" });
  assert.equal(級(r, "H1"), "WARN"); assert.equal(級(r, "H5"), "WARN");
});

await 試("只發布代理檔案、不找別人的網站：H3 PASS（不找人）、H6 INFO（沒有網頁）", async () => {
  const 站 = "https://publisher.example/";
  const r = await 健檢(`${站}net`, { fetch: 假fetch([], {
    [`${站}agent-manifest.json`]: JSON.stringify({ networks: [{ name: "net", front_man: "a", hocon: "./net.network.json" }], llm_router: { base_url: "https://router.example/v1" }, allowed_peers: [], peer_policy: { mode: "closed" } }),
    [`${站}net.network.json`]: JSON.stringify({ tools: [{ name: "a", tools: [] }] }),
    [站]: () => 回("not found", 404, 站),
  }), 頁來源: "https://checker.example" });
  assert.equal(級(r, "H3"), "PASS"); assert.equal(級(r, "H6"), "INFO");
});

await 試("H8 插座判定：正式站綠、公告欄綠、鏡像拒；六個示範網站和命令列一致；不碰夥伴", async () => {
  const 期待 = { [正式]: "PASS", [`${夥伴}harbor_notice_board/harbor_notice_board`]: "PASS", [`${夥伴}harbor_mirror/harbor_mirror`]: "FAIL",
    [`${正式}examples/A_normal/`]: "PASS", [`${正式}examples/B_injected/`]: "FAIL", [`${正式}examples/C_self_signed/`]: "FAIL",
    [`${正式}examples/D_steps_changed/`]: "FAIL", [`${正式}examples/E_unsigned/`]: "INFO", [`${正式}examples/F_fake_account/`]: "FAIL" };
  for (const [u, 答] of Object.entries(期待)) {
    const f = 假fetch(對照), r = await 健檢(u, { fetch: f, 頁來源: "https://checker.example", ...引擎 });
    assert.equal(級(r, "H8"), 答, `${u} ${JSON.stringify(r.結果[0])}`);
    const 自家 = new URL(u).origin;
    assert.ok(f.抓過.every((x) => new URL(x.網址).origin === 自家), `${u} 不碰別的來源`);
  }
});

await 試("H8：沒給引擎、或檢查工具跑不出結果 → UNKNOWN，不猜", async () => {
  const r = await 健檢(正式, { fetch: 假fetch(對照) });
  assert.equal(級(r, "H8"), "UNKNOWN");
  const 壞核 = { ...引擎.核, 全部檢查: async () => ({ 結果們: { "進門檢查（Agent Customs）": "讀不到", "真偽檢查（NandaSeal）": "VERIFIED" }, 說明們: {} }) };
  assert.equal(級(await 健檢(正式, { fetch: 假fetch(對照), 核: 壞核, 法典文字: 引擎.法典文字 }), "H8"), "UNKNOWN");
});

await 試("故意做壞的網站：每條都抓到", async () => {
  const 站 = "https://bad.example/";
  const 鑰 = "sk-ant-" + "Q".repeat(30);
  const 假檔 = {
    [`${站}agent-manifest.json`]: JSON.stringify({
      networks: [{ name: "n", front_man: "a", hocon: "./n.network.json" }],
      llm_router: { base_url: "https://api.openai.com/v1", publisher_funded: true, api_key: 鑰 },
      allowed_peers: ["*"], peer_policy: { mode: "open" },
      coded_tools: { bundle: "./tools.js" },
      extra: ["http://169.254.169.254/latest/", "https://user:pw@evil.example/", "http://localhost:3000/x"],
    }),
    [`${站}n.network.json`]: JSON.stringify({ tools: [{ name: "a", tools: ["https://partner.example/net"], allow: { to_downstream: { sly_data: ["email"] } }, function: { parameters: { properties: { page_url: {}, request: {} } } } }] }),
    [`${站}links.json`]: "{}",
    [站]: `<html><meta http-equiv="Content-Security-Policy" content="default-src *"><script src="https://cdn.evil.example/a.js"></script><script src="./app.js"></script></html>`,
    [`${站}app.js`]: `import "./runtime/engine.js";`,
    [`${站}runtime/engine.js`]: `class E { constructor(){ this.onConsent = null; } async requestConsent(i){} }`,
    [`${站}tools.js`]: "export {}",
  };
  const r = await 健檢(站, { fetch: 假fetch([], 假檔), 頁來源: "https://checker.example" });
  console.log("   ", r.結果.map((x) => `${x.id}=${x.級}`).join(" "));
  assert.equal(級(r, "H2"), "FAIL"); assert.equal(級(r, "H3"), "WARN"); assert.equal(級(r, "H4"), "WARN");
  assert.equal(級(r, "H5"), "FAIL"); assert.equal(級(r, "H6"), "WARN"); assert.equal(級(r, "H1"), "WARN");
  const 全文 = JSON.stringify(r);
  assert.ok(!全文.includes(鑰), "金鑰只顯示遮住的");
  assert.ok(r.讀過.every((x) => !String(x.網址).includes("partner.example") && !String(x.網址).includes("169.254")), "夥伴和內網只當文字看，不去讀");
});

await 試("G7 普通網站（說明檔 404）：不適用，不算失敗、沒有任何檢查結果", async () => {
  const 站 = "https://plain.example/game/";
  const r = await 健檢(站, { fetch: 假fetch([], { [站]: "<!doctype html><title>game</title><script src=\"a.js\"></script>", "https://plain.example/game/agent-manifest.json": () => 回("not found", 404, "https://plain.example/game/agent-manifest.json") }) });
  assert.equal(r.不適用?.種類, "不是代理網站"); assert.equal(r.結果.length, 0); assert.equal(r.錯誤, undefined);
});

await 試("G7 網站把找不到的網址都回首頁網頁（200 但是 HTML）：也是不適用", async () => {
  const 站 = "https://spa.example/";
  const html = "<!doctype html><html><body>app</body></html>";
  const r = await 健檢(站, { fetch: 假fetch([], { [站]: html, [`${站}agent-manifest.json`]: html }) });
  assert.equal(r.不適用?.種類, "不是代理網站"); assert.equal(r.結果.length, 0);
});

await 試("G7 全部讀不到（沒開 CORS 或網站沒開）：判斷不了，也不算失敗", async () => {
  const r = await 健檢("https://nothing.example/", { fetch: 假fetch([], {}) });
  assert.equal(r.不適用?.種類, "讀不到"); assert.equal(r.結果.length, 0); assert.equal(r.錯誤, undefined);
});

await 試("G7 說明檔在但格式壞了：仍是 H7 FAIL，不降成不適用", async () => {
  const 站 = "https://broken.example/";
  for (const 壞 of ['{"networks": [', "[1, 2, 3]", "{}x"]) {
    const r = await 健檢(站, { fetch: 假fetch([], { [站]: "<!doctype html>", [`${站}agent-manifest.json`]: 壞 }) });
    assert.equal(r.不適用, undefined, 壞); assert.equal(級(r, "H7"), "FAIL", 壞); assert.ok(r.錯誤, 壞);
  }
});

await 試("G7 網頁宣告了說明檔卻讀不到：仍是 H7 FAIL", async () => {
  const 站 = "https://declares.example/";
  const r = await 健檢(站, { fetch: 假fetch([], {
    [站]: '<!doctype html><link rel="agent-manifest" href="/agents/agent-manifest.json">',
    [`${站}agent-manifest.json`]: () => 回("nope", 404, `${站}agent-manifest.json`),
    [`${站}agents/agent-manifest.json`]: () => 回("nope", 404, `${站}agents/agent-manifest.json`),
  }) });
  assert.equal(r.不適用, undefined); assert.equal(級(r, "H7"), "FAIL"); assert.match(r.結果[0].細[0].字[0], /宣告/);
});

await 試("G7 拿倉庫裡的屍潮守城（dusk/，沒有說明檔）跑：不適用", async () => {
  const r = await 健檢(`${正式}dusk/`, { fetch: 假fetch(對照), 頁來源: "https://checker.example" });
  assert.equal(r.不適用?.種類, "不是代理網站"); assert.equal(r.結果.length, 0);
});

await 試("判法給了表上沒有的等級會停", async () => {
  // H7 表上沒有 WARN：把等級表暫時拿掉 PASS 來模擬
  允許等級.H7.delete("PASS");
  try { await assert.rejects(健檢(正式, { fetch: 假fetch(對照), 頁來源: "https://checker.example" }), /法典沒寫/); }
  finally { 允許等級.H7.add("PASS"); }
});

await 試("標章：只寫自我檢查和日期，不是認證，沒有連結", () => {
  const svg = 做標章([{ id: "H1", 級: "PASS" }, { id: "H2", 級: "WARN" }], { 日期: "2026-12-23", 網站: "https://x.example/<script>" });
  assert.match(svg, /Socket Guard self-check/); assert.match(svg, /Not a certification/); assert.ok(!svg.includes("<script>")); assert.ok(!/href/.test(svg));
});

console.log(`\n健檢：${過} 過，${錯} 失敗`);
if (錯) process.exit(1);
