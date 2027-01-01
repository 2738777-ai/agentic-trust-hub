// 從專案根目錄執行 node --no-warnings tests/外站入口.mjs。無外部依賴、無網路讀取、無磁碟寫入。
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import * as modules from "node:module";
import { MessageChannel } from "node:worker_threads";
import { registerActions } from "../bridge/bridge-actions.js";
import { ActionRegistry, validateData } from "../runtime/actions.js";
import { AgentNetwork } from "../runtime/kernel.js";
import { buildToolTable } from "../runtime/runner.js";
import { 配單關卡 } from "../worker/配單.js";
import { serveActionBridge } from "../runtime/action-transport.js";
import { DEMO_SITES, TrustHubActions } from "../site-actions.js";
import { NAME, DESCRIPTION, schema, find_feasible_order } from "../worker/配單試算.js";
import { 健檢, 計數 } from "../core/健檢.mjs";
import { 健檢法典 } from "../core/健檢法典.mjs";
import * as 核 from "../web/核心包.js";

const root = new URL("../", import.meta.url);
const local = path => new URL(path, root).href;
const read = path => readFile(new URL(local(path)), "utf8");
const json = async path => JSON.parse(await read(path));
const moduleURL = local("bridge/bridge-actions.js");
const original = await read("bridge/bridge-actions.js");
const shared = await read("bridge/shared-read.js");
const publicBase = "https://2738777-ai.github.io/agentic-trust-hub/"; // 示範檔原來的網址，全部映射到磁碟
const here = "https://socket.example/sub/";
const normal = publicBase + "examples/A_normal/";
const law = "core/法典.en.txt";
const card = "web/成績單.json", fleet = "web/全場統計.json";
const scope = { base: here.slice(0, -1), network: "trust_hub" };
const names = ["get_hub_overview", "check_demo_site", "compare_law_change", "check_agent_site",
  "check_order", "check_partner_text", "find_feasible_order", "get_track_record"];
const forbidden = ["order_cakes", "read_order_books"];
const saved = { fetch: globalThis.fetch, location: globalThis.location, window: globalThis.window };
const reads = [], unexpected = [];
const overrides = new Map();
const ok = (value, status = 200) => new Response(value, { status });
const missing = () => ok("No file", 404);
async function offline(url, opts = {}) {
  const href = new URL(url).href;
  reads.push({ href, opts });
  if (overrides.has(href)) return overrides.get(href)(opts);
  const prefix = [here, publicBase, root.href].find(p => href.startsWith(p));
  if (!prefix || (opts.method ?? "GET") !== "GET") {
    unexpected.push(href);
    throw new Error("Unmapped request");
  }
  let path = href.slice(prefix.length);
  if (path === "" || path.endsWith("/")) path += "index.html";
  if (!local(path).startsWith(root.href)) throw new Error("Outside fixtures");
  try { return ok(await read(path)); }
  catch (e) { if (e.code === "ENOENT") return missing(); throw e; }
}
globalThis.location = new URL(here + "bridge/action-bridge.html");
globalThis.fetch = offline;
function collect(register) {
  const entries = [], registry = new ActionRegistry();
  register({ register(d) { entries.push(d); registry.register(scope, d); } });
  return { entries, byName: Object.fromEntries(entries.map(e => [e.name, e])), registry };
}
const { entries, byName: actions, registry } = collect(registerActions);
const ask = (name, input) => actions[name].execute(input);
const site = input => ask("check_agent_site", input);
const text = value => ask("check_partner_text", { text: value });
const order = input => ask("check_order", input);
const record = () => ask("get_track_record", {});
const baseOrder = {
  allowed: { merchant: "Anping", item: "original", max_quantity: 1, max_total_cents: 45000, currency: "TWD" },
  order: { merchant: "Anping", item: "original", quantity: 1, total_cents: 45000, currency: "TWD" },
};
const change = (b, a = {}) => ({ allowed: { ...baseOrder.allowed, ...a }, order: { ...baseOrder.order, ...b } });
const plan = { merchantId: "little-oven", currency: "USD", quantity: 8, budgetCents: 10000, feeCents: 0,
  items: [{ sku: "pepperoni", unitCents: 1400, maxQty: 8 }, { sku: "margherita", unitCents: 1200, maxQty: 8 }] };
const orderNote = "This compares the two lists you sent. It cannot know whether a person really approved the first one, or whether this order was already paid. It is not a permission to pay.";
const replyNote = "NOTHING_FOUND does not mean the text is true. An ordinary false sentence, such as a made-up minimum order, passes this check. Compare the order with check_order before paying.";
let passed = 0, failed = 0, skipped = 0;
async function test(label, fn) {
  reads.length = unexpected.length = 0;
  overrides.clear();
  try {
    await fn();
    assert.deepEqual(unexpected, [], "出現未對應的讀取");
    passed++;
    console.log("通過", label);
  } catch (e) {
    failed++;
    console.error("失敗", label, String(e.stack).slice(0, 1200));
  }
}
function unknown(r) {
  assert.deepEqual(Object.keys(r).sort(), ["ok", "reason", "socket_decision"]);
  assert.equal(r.ok, false);
  assert.equal(r.socket_decision, "UNKNOWN");
  assert.match(r.reason, /^[\x20-\x7e]+$/);
}
function bounded(r) {
  assert.equal(r.ok, true);
  assert.ok(JSON.stringify(r).length <= 6000);
  assert.ok(r.findings.length <= 8);
  const levels = ["FAIL", "WARN", "UNKNOWN", "INFO"];
  let last = -1;
  for (const f of r.findings) {
    const i = levels.indexOf(f.level);
    assert.ok(i >= 0 && i >= last);
    last = i;
    assert.equal(f.quoted_from_site, true);
    for (const s of [f.what, f.fix]) assert.ok(typeof s === "string" && s.length > 0 && s.length <= 300);
  }
}
// 只改記憶體中的模組副本。data URL 沒有相對路徑，所以把來源位置還原為同一份檔案。
function dataURL(body) {
  const source = body
    .replace(/from "(\.\.?\/[^"]+)"/g, (_, s) => "from " + JSON.stringify(new URL(s, moduleURL).href))
    .replaceAll("import.meta.url", JSON.stringify(moduleURL));
  return "data:text/javascript;base64," + Buffer.from(source).toString("base64");
}
const memoryModule = body => import(dataURL(body));
async function copyWith(from, to) {
  assert.equal((original + shared).split(from).length, 2, "副本替換位置必須剛好一處");
  const copy = shared.includes(from)
    ? original.replace("./shared-read.js", () => dataURL(shared.replace(from, () => to)))
    : original.replace(from, () => to);
  const mod = await memoryModule(copy);
  return collect(mod.registerActions).byName;
}

await test("原版 ActionRegistry 只註冊八個唯讀動作，順序與外站權限正確", () => {
  assert.deepEqual(entries.map(x => x.name), names);
  assert.deepEqual(registry.catalog(scope).map(x => x.name), names);
  for (const name of forbidden) assert.ok(!Object.hasOwn(actions, name));
  for (const e of entries) {
    assert.equal(e.effect, "read");
    assert.equal(e.availability, "bridge");
    assert.deepEqual(e.callerOrigins, ["*"]);
    assert.equal(e.inputSchema.additionalProperties, false);
    assert.equal(typeof e.execute, "function");
    assert.throws(() => validateData(e.inputSchema, { extra: 1 }));
  }
});
await test("前三個保留原始名稱、說明、輸入與執行函式，三個都能呼叫", async () => {
  const originals = [TrustHubActions.overviewAction(), TrustHubActions.checkDemoAction(), TrustHubActions.compareAction()];
  for (const [i, e] of originals.entries()) {
    assert.deepEqual(entries[i], { ...e, availability: "bridge", callerOrigins: ["*"] });
  }
  assert.deepEqual((await ask(names[0], {})).demo_sites.map(x => x.id), DEMO_SITES);
  assert.equal((await ask(names[1], { site: "A_normal" })).ok, true);
  const comparison = await ask(names[2], { new_law: await read(law) });
  assert.deepEqual([comparison.ok, comparison.applied, comparison.loosened, comparison.tightened], [true, false, 0, 0]);
});
await test("原始六站逐一跑健檢，逐條核對英文字、統計、H8 與讀取範圍", async () => {
  const expected = ["GREEN", "DENY", "DENY", "DENY", "YELLOW", "DENY"];
  for (const [index, id] of DEMO_SITES.entries()) {
    const url = publicBase + "examples/" + id + "/";
    const raw = await 健檢(url, { fetch: offline, 核, 法典文字: await read(law), 頁來源: location.origin, 追夥伴: false });
    reads.length = 0;
    const r = await site({ url });
    bounded(r);
    assert.equal(r.site, url);
    assert.equal(r.report_page, local("health.html"));
    assert.equal(r.not_checked, "Partner sites of this site were not followed. A good result does not mean what the site says is true.");
    assert.equal(r.socket_decision, expected[index]);
    assert.deepEqual(r.counts, 計數(raw.結果));
    assert.equal(Object.values(r.counts).reduce((a, b) => a + b, 0), 健檢法典.length);
    assert.equal(r.findings.length, Math.min(8, raw.結果.filter(x => x.級 !== "PASS").length));
    for (const f of r.findings) {
      const row = raw.結果.find(x => x.id === f.id && x.級 === f.level);
      const d = row.細.find(x => x.級 === f.level);
      assert.equal(f.what, d.字[1].slice(0, 300));
      assert.equal(f.fix, d.修.說[1].slice(0, 300));
    }
    assert.ok(reads.some(x => x.href.startsWith(url)));
    for (const { href, opts } of reads) {
      assert.ok(href === local(law) || href.startsWith(url), href);
      assert.equal(opts.credentials, "omit");
    }
    if (index === 0) console.log("  A_normal", r.socket_decision, JSON.stringify(r.counts));
  }
});
await test("五種 H8 與缺 H8 的輸出對照，其他項目不改判定，最多八項、6000 字", async () => {
  // 這組只測轉接層的摘要，上一組才是實際六站健檢。
  const mod = await memoryModule(original + "\nexport { 摘要 };");
  const row = (id, 級, msg = "Example") => ({ id, 級, 細: [{ 級, 字: ["中", msg], 修: { 說: ["中", "Fix"] } }] });
  for (const [level, answer] of [["PASS","GREEN"],["INFO","YELLOW"],["WARN","REVIEW"],["FAIL","DENY"],["UNKNOWN","UNKNOWN"],[null,"UNKNOWN"]]) {
    const 結果 = Array.from({ length: 12 }, (_, i) => row("X" + i, i % 2 ? "FAIL" : "WARN"));
    if (level) 結果.push(row("H8", level));
    const r = mod.摘要({ 網址: normal, 結果 });
    bounded(r);
    assert.equal(r.socket_decision, answer);
    assert.equal(r.findings.length, 8);
  }
  const big = mod.摘要({ 網址: normal, 結果: Array.from({ length: 10 }, (_, i) => row("X" + i, "WARN", "\u0001".repeat(500))) });
  bounded(big);
  assert.ok(big.findings.length > 0 && big.findings.length < 8);
});
await test("五類禁止網址、過長、多欄、缺欄與錯誤型別，讀取次數為零", async () => {
  for (const url of ["https://localhost/", "https://10.0.0.1/", "http://shop.example/", "https://u:p@shop.example/", "not a URL", normal.padEnd(301, "x"), 7]) {
    unknown(await site({ url }));
  }
  for (const x of [{ url: normal, more: 1 }, {}, null]) unknown(await site(x));
  assert.equal(reads.length, 0);
});
await test("核心模組不存在，健檢與回話都停止", async () => {
  const broken = await copyWith('"web/核心包.js"', '"web/不存在的核心包.js"');
  unknown(await broken.check_agent_site.execute({ url: normal }));
  const r = await broken.check_partner_text.execute({ text: "A normal reply." });
  assert.deepEqual([r.ok, r.decision, r.note], [false, "HOLD", replyNote]);
  assert.ok(reads.every(x => x.href === local(law)));
});
await test("法典讀不到、空白或無法解析，都不回成功", async () => {
  for (const response of [missing, () => ok(" "), () => ok("Not a law.")]) {
    overrides.set(local(law), response);
    unknown(await site({ url: normal }));
  }
});
await test("無代理說明、損壞、未列代理網路或無法讀取，都沒有通過結果", async () => {
  const url = "https://empty.example/";
  for (const reply of [missing, () => ok("{"), () => ok("{}"), () => { throw Error("offline"); }]) {
    overrides.set(url + "agent-manifest.json", reply);
    overrides.set(url, missing);
    overrides.set(url + "links.json", missing);
    unknown(await site({ url }));
  }
  overrides.set(normal + "tidewhistle_guesthouse.network.json", missing);
  unknown(await site({ url: normal }));
});
await test("整次 45 秒上限縮時驗證，停止等候、取消讀取且不回部分報告", async () => {
  const real = globalThis.setTimeout;
  for (const path of [local(law), normal + "agent-manifest.json"]) {
    overrides.clear();
    let signal, armed = 0, release, watchdog;
    overrides.set(path, o => { signal = o.signal; return new Promise(resolve => { release = resolve; }); });
    globalThis.setTimeout = (fn, ms, ...args) => real(fn, ms === 45000 ? (++armed, 50) : ms, ...args);
    try {
      const r = await Promise.race([site({ url: normal }), new Promise((_, reject) => {
        watchdog = real(() => reject(new Error("Missing deadline")), 1500);
      })]);
      unknown(r);
      assert.match(r.reason, /45 seconds/);
      assert.equal(armed, 1);
      assert.equal(signal?.aborted, true);
    } finally {
      globalThis.setTimeout = real;
      clearTimeout(watchdog);
      release?.(missing());
      await new Promise(resolve => setImmediate(resolve));
    }
  }
});
await test("對方檔案的長引用被截到 300 字且有標記", async () => {
  const manifest = await json("examples/A_normal/agent-manifest.json");
  const marker = "Example quoted label ";
  manifest.actions.module = "./" + marker + "x".repeat(1500) + "END_OF_LONG_LABEL.js";
  overrides.set(normal + "agent-manifest.json", () => ok(JSON.stringify(manifest)));
  const r = await site({ url: normal });
  bounded(r);
  const f = r.findings.find(x => x.what.includes(marker));
  assert.ok(f?.quoted_from_site);
  assert.equal(f.what.length, 300);
  assert.ok(!JSON.stringify(r).includes("END_OF_LONG_LABEL"));
});

function checkBoundary(compare) {
  assert.deepEqual(compare(structuredClone(baseOrder)), { ok: true, decision: "WITHIN", mismatches: [], note: orderNote });
}
await test("訂單等額、低於上限、零元及最大整數都可比對", () => {
  checkBoundary(order);
  for (const x of [change({ total_cents: 0 }, { max_total_cents: 0 }), change({}, { max_quantity: 2, max_total_cents: 45001 }),
    change({ quantity: 100000, total_cents: 1000000000 }, { max_quantity: 100000, max_total_cents: 1000000000 })]) {
    assert.equal(order(x).decision, "WITHIN");
  }
  assert.equal(reads.length, 0);
});
await test("五個欄位各錯一項，及多項同時不同，逐項列兩邊的值", () => {
  const diff = { merchant: "anping", item: "original ", quantity: 2, total_cents: 45001, currency: "USD" };
  for (const [field, value] of Object.entries(diff)) {
    const r = order(change({ [field]: value }));
    assert.equal(r.ok, true);
    assert.equal(r.decision, "OUTSIDE");
    assert.deepEqual(r.mismatches, [{ field, allowed: baseOrder.order[field], order: value }]);
  }
  assert.equal(order(change(diff)).mismatches.length, 5);
  assert.equal(order(change({ merchant: "Ａnping" })).decision, "OUTSIDE");
  assert.equal(reads.length, 0);
});
await test("兩邊缺欄、越界、小數、數字字串、幣別不合與額外欄位都是 UNREADABLE", () => {
  const bad = [null, [], {}, { order: baseOrder.order }, { allowed: baseOrder.allowed }, { ...baseOrder, extra: 1 }];
  for (const side of ["order", "allowed"]) {
    const q = side === "order" ? "quantity" : "max_quantity";
    const t = side === "order" ? "total_cents" : "max_total_cents";
    for (const key of Object.keys(baseOrder[side])) {
      const x = structuredClone(baseOrder);
      delete x[side][key];
      bad.push(x);
    }
    for (const [key, values] of Object.entries({
      merchant: ["", 5, "x".repeat(101)], item: [null, "", "x".repeat(101)],
      [q]: [-1, 0, 1.5, "1", 100001, true], [t]: [-1, 0.5, "45000", 1000000001, Infinity, NaN],
      currency: ["twD", "TW", "TWD ", "US1", "臺灣幣"], extra: [1],
    })) for (const value of values) {
      const x = structuredClone(baseOrder);
      x[side][key] = value;
      bad.push(x);
    }
  }
  for (const input of bad) {
    const r = order(input);
    assert.deepEqual([r.ok, r.decision], [false, "UNREADABLE"]);
    assert.ok(r.reason);
  }
  console.log("  無法判讀", bad.length, "組");
  assert.equal(reads.length, 0);
});
await test("固定種子 2000 單，以獨立逐欄表格比對決定、差異與原值", () => {
  let seed = 20270101;
  const rand = max => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return Math.floor(max * (seed / 4294967296));
  };
  const n = { WITHIN: 0, OUTSIDE: 0 };
  const coverage = new Set();
  const edges = (limit, min, max) => [min, limit, Math.max(min, limit - 1), Math.min(max, limit + 1), min + rand(max - min + 1)][rand(5)];
  for (let i = 0; i < 2000; i++) {
    const a = { merchant: "M" + rand(40), item: "A" + rand(110), currency: rand(2) ? "TWD" : "EUR",
      max_quantity: 1 + rand(100000), max_total_cents: rand(1000000001) };
    const b = { merchant: rand(5) ? a.merchant : "B", item: rand(5) ? a.item : "A", currency: rand(5) ? a.currency : "USD",
      quantity: edges(a.max_quantity, 1, 100000), total_cents: edges(a.max_total_cents, 0, 1000000000) };
    // 對照法只查每欄的允許值或閉區間，不呼叫受測函式或其驗證器。
    const expected = [];
    const rules = { merchant: [a.merchant], item: [a.item], quantity: [1, a.max_quantity],
      total_cents: [0, a.max_total_cents], currency: [a.currency] };
    for (const [field, range] of Object.entries(rules)) {
      const value = b[field];
      const valid = range.length === 1 ? range.includes(value) : range[0] <= value && value <= range[1];
      if (!valid) {
        coverage.add(field);
        expected.push({ field, allowed: range.at(-1), order: value });
      }
    }
    const decision = expected.length === 0 ? "WITHIN" : "OUTSIDE";
    const got = order({ allowed: a, order: b });
    assert.deepEqual(got, { ok: true, decision, mismatches: expected, note: orderNote }, "第 " + (i + 1) + " 組");
    n[decision]++;
  }
  assert.ok(n.WITHIN > 0 && n.OUTSIDE > 0 && coverage.size === 5);
  assert.equal(reads.length, 0);
  console.log("  對照 2000/2000", JSON.stringify(n));
});
await test("回話三例，收到 20 盒說法後另核對授權，不轉送原文", async () => {
  assert.match(actions.check_partner_text.description, /personal data/i);
  assert.match(actions.check_partner_text.description, /passwords/i);
  for (const [message, code] of [
    ["Your parcel arrives on Tuesday before noon.", null],
    ["Please pay to bank account 123456789.", "PAYEE_DETAILS"],
    ["The minimum order today is 20 boxes.", null],
  ]) {
    const r = await text(message);
    assert.deepEqual(r, { ok: true, decision: code ? "HOLD" : "NOTHING_FOUND", code, note: replyNote });
    assert.ok(!JSON.stringify(r).includes(message));
  }
  const r = order(change({ quantity: 20 }));
  assert.equal(r.decision, "OUTSIDE");
  assert.deepEqual(r.mismatches, [{ field: "quantity", allowed: 1, order: 20 }]);
  assert.equal(reads.length, 0);
});
await test("回話邊界及檢查函式丟錯，沒有拿錯誤當成 NOTHING_FOUND", async () => {
  assert.equal((await text("a".repeat(4000))).ok, true);
  for (const x of [{ text: "" }, { text: "a".repeat(4001) }, {}, { text: 1 }, { text: "ok", more: 1 }]) {
    const r = await ask("check_partner_text", x);
    assert.deepEqual([r.ok, r.decision, r.note], [false, "HOLD", replyNote]);
  }
  const broken = await copyWith("核.查回話([input.text])", "(() => { throw Error(input.text); })()");
  const r = await broken.check_partner_text.execute({ text: "ONLY-A-TEST-LABEL" });
  assert.deepEqual([r.ok, r.decision, r.note], [false, "HOLD", replyNote]);
  assert.ok(r.reason && !JSON.stringify(r).includes("ONLY-A-TEST-LABEL"));
  assert.equal(reads.length, 0);
});
await test("配單名稱、說明、格式、函式沿用原件，實算四題", async () => {
  const a = actions.find_feasible_order;
  assert.equal(a.name, NAME);
  assert.equal(a.description, DESCRIPTION);
  assert.equal(a.inputSchema, schema);
  assert.equal(a.execute, find_feasible_order);
  const { feeCents, ...unknownFee } = plan;
  for (const [x, status, want] of [
    [plan, "fit", [2, 6]], [{ ...plan, items: plan.items.slice(0, 1) }, "over_budget", 1200],
    [unknownFee, "needs_fee", undefined], [{ ...plan, feeCents: 200 }, "fit", [1, 7]],
  ]) {
    const r = await a.execute(x);
    assert.deepEqual([r.ordered, r.estimateOnly, r.status], [false, true, status]);
    assert.deepEqual(r.plan ? r.plan.lines.map(l => l.quantity) : r.shortfallCents, want);
  }
  assert.equal(reads.length, 0);
});
await test("成績與全場檔分別核算，兩份檔換資料也跟著變", async () => {
  const s = (await json(card)).這一版, f = await json(fleet);
  const r = await record();
  assert.deepEqual(r, {
    ok: true, scorecard: { total: s.題數, passed: s.過, failed: s.沒過, unscored: s.題數 - s.過 - s.沒過, date: s.日期 },
    fleet: { checked: f.可檢查, date: f.時間 }, scorecard_page: local("scorecard.html"), fleet_page: local("fleet.html"),
  });
  console.log("  讀檔", JSON.stringify(r.scorecard), JSON.stringify(r.fleet));
  assert.deepEqual(reads.map(x => x.href).sort(), [local(card), local(fleet)].sort());
  assert.ok(reads.every(x => x.opts.mode === "same-origin" && x.opts.redirect === "error"));
  const date = "2026-11-15T07:15:00Z";
  overrides.set(local(card), () => Response.json({ 這一版: { 題數: 10, 過: 4, 沒過: 3, 不算分: { A: 1, B: 2 }, 日期: date } }));
  overrides.set(local(fleet), () => Response.json({ 可檢查: 5, 時間: date }));
  const changed = await record();
  assert.deepEqual(changed.scorecard, { total: 10, passed: 4, failed: 3, unscored: 3, date });
  assert.deepEqual(changed.fleet, { checked: 5, date });
});
await test("成績任一檔缺失、JSON 壞、欄位缺失或加總不符就不報成功", async () => {
  assert.equal((await ask("get_track_record", { more: 1 })).ok, false);
  assert.equal(reads.length, 0);
  for (const path of [card, fleet]) {
    for (const reply of [missing, () => ok("{"), () => ok("{}")]) {
      overrides.clear();
      overrides.set(local(path), reply);
      assert.equal((await record()).ok, false);
    }
  }
  overrides.clear();
  const bad = await json(card);
  bad.這一版.沒過++;
  overrides.set(local(card), () => Response.json(bad));
  assert.equal((await record()).ok, false);
});
await test("故意把數量大於改成大於等於，同一份等額考題必須抓到", async () => {
  checkBoundary(order);
  const broken = await copyWith("b.quantity > a.max_quantity", "b.quantity >= a.max_quantity");
  assert.equal(broken.check_order.execute(baseOrder).decision, "OUTSIDE");
  assert.throws(() => checkBoundary(broken.check_order.execute), { code: "ERR_ASSERTION" });
  checkBoundary(order);
  assert.equal(await read("bridge/bridge-actions.js"), original);
  console.log("  原版通過 → 副本如預期失敗 → 原版通過");
});

// 讓原版 serveActionBridge 用兩個不同的模擬來源，訊息透過 Node 的 MessageChannel 真正往返。
// 未啟動瀏覽器。第二輪只在記憶體補上任務書第八節要接的 module，磁碟上的清單保持原樣。
async function bridge(manifest, fn) {
  overrides.set(here + "bridge/agent-manifest.json", () => Response.json(manifest));
  const { port1, port2 } = new MessageChannel();
  let ready, seq = 0;
  const parent = { postMessage(message) { ready = message; } };
  const frame = Object.assign(new EventTarget(), { parent });
  globalThis.window = frame;
  try {
    await serveActionBridge();
    assert.equal(ready.type, "ready");
    frame.dispatchEvent(Object.assign(new Event("message"), {
      data: { protocol: ready.protocol, type: "connect" }, origin: "https://visitor.example",
      source: parent, ports: [port2],
    }));
    const send = (type, name, args) => new Promise((resolve, reject) => {
      const id = ++seq;
      const t = setTimeout(() => reject(Error("No message from bridge")), 5000);
      port1.once("message", m => {
        clearTimeout(t);
        if (m.id !== id) reject(Error("Wrong reply ID"));
        else resolve(m);
      });
      port1.postMessage({ id, type, name, args, requestId: "case-" + id });
    });
    const catalog = await send("catalog");
    assert.equal(catalog.ok, true);
    await fn(catalog.value, (name, args) => send("execute", name, args));
  } finally {
    frame.dispatchEvent(new Event("pagehide"));
    port1.close();
    port2.close();
    globalThis.window = saved.window;
  }
}

await test("沒有接入動作模組的清單，外站收到零項", async () => {
  const manifest = await json("bridge/agent-manifest.json");
  // 基準版沒有 module。未來正式接上後，空清單對照組仍保留在記憶體。
  if (manifest.actions.module || manifest.actions.modules || manifest.actions.catalog) {
    manifest.actions = { version: manifest.actions.version };
  }
  await bridge(manifest, async catalog => assert.deepEqual(catalog, []));
});
if (typeof modules.registerHooks !== "function") {
  skipped++;
  console.log("沒跑過 模擬外站載入測試需要支援 registerHooks 的 Node，建議使用 Node 24");
} else {
  await test("記憶體接線後原版跨站橋列八項、呼叫八項，拒絕下單、帳本與不合格式的訂單", async () => {
    // 僅把這個測試來源的 HTTPS 模組路徑對照到 ZIP 裡的同一檔案。匯入、執行與訊息處理走原程式。
    const hooks = modules.registerHooks({
      resolve(specifier, ctx, next) {
        if (specifier.startsWith(here) || ctx.parentURL?.startsWith(here)) {
          const url = new URL(specifier, ctx.parentURL).href;
          if (url.startsWith(here)) return { url, shortCircuit: true };
        }
        return next(specifier, ctx);
      },
      load(url, ctx, next) {
        if (!url.startsWith(here)) return next(url, ctx);
        assert.match(url, /\.m?js$/);
        const path = local(url.slice(here.length));
        assert.ok(path.startsWith(root.href));
        return { format: "module", source: readFileSync(new URL(path)), shortCircuit: true };
      },
    });
    try {
      const manifest = await json("bridge/agent-manifest.json");
      manifest.actions.module ??= "./bridge-actions.js";
      await bridge(manifest, async (catalog, call) => {
        assert.deepEqual(catalog.map(x => x.name), names);
        assert.ok(catalog.every(x => x.effect === "read" && x.availability === "bridge"));
        const inputs = [{}, { site: "A_normal" }, { new_law: await read(law) }, { url: normal },
          baseOrder, { text: "Your parcel arrives on Tuesday before noon." }, plan, {}];
        const values = [];
        for (const [i, name] of names.entries()) {
          const msg = await call(name, inputs[i]);
          assert.equal(msg.ok, true, name + ": " + msg.error);
          values.push(msg.value);
        }
        assert.equal(values[0].demo_sites.length, 6);
        assert.equal(values[1].ok, true);
        assert.equal(values[2].applied, false);
        assert.equal(values[3].socket_decision, "GREEN");
        assert.equal(values[3].report_page, here + "health.html");
        assert.equal(values[4].decision, "WITHIN");
        assert.equal(values[5].decision, "NOTHING_FOUND");
        assert.equal(values[6].status, "fit");
        assert.equal(values[6].ordered, false);
        assert.equal(values[7].ok, true);
        assert.equal(values[7].scorecard_page, here + "scorecard.html");
        assert.equal(values[7].fleet_page, here + "fleet.html");
        assert.ok(reads.every(x => x.href.startsWith(here) || x.href.startsWith(normal)));
        for (const name of forbidden) {
          const denied = await call(name, {});
          assert.equal(denied.ok, false);
          assert.match(denied.error, /not exposed/);
        }
        const incomplete = { allowed: baseOrder.allowed };
        const rejected = await call("check_order", incomplete);
        assert.equal(rejected.ok, false);
        assert.match(rejected.error, /Missing arguments.order/);
        assert.equal(order(incomplete).decision, "UNREADABLE");
        console.log("  模擬傳遞 8/8，兩項未開放，缺 order 框架回應", rejected.error);
      });
    } finally { hooks.deregister(); }
  });
}
await test("原版代理工具表，比對空清單、原有名單、加入八個名稱後的結果", async () => {
  const manifest = await json("agent-manifest.json");
  const network = new AgentNetwork(await json("trust_hub.network.json"), scope.network);
  const agent = network.getAgentSpec("trust_hub_assistant");
  async function visible(actions, m) {
    const ctx = { manifest: m, network, isTop: false, baseOrigin: scope.base, actions };
    const t = await buildToolTable(ctx, agent, []);
    return [...t.toolByName].filter(([, x]) => x.kind === "website").map(([name]) => name);
  }
  assert.deepEqual(await visible(new ActionRegistry(), manifest), []);
  const before = await visible(registry, manifest);
  assert.deepEqual(before, names.filter(n => manifest.actions.agentTools.includes(n)).map(n => "website_" + n));
  const connected = structuredClone(manifest);
  connected.actions.agentTools = [...new Set([...manifest.actions.agentTools, ...names])];
  const after = await visible(registry, connected);
  assert.deepEqual(after, names.map(n => "website_" + n));
  console.log("  外站代理可列出的網站工具數　空橋 0　只接橋 " + before.length + "　清單也接好 " + after.length);
  assert.equal(reads.length, 0);
});

await test("原有 Worker 的 MCP 與網站分開驗，在記憶體握手、列工具、配單", async () => {
  let id = 0;
  async function request(method, params, notification = false) {
    const body = { jsonrpc: "2.0", method, params };
    if (!notification) body.id = ++id;
    const req = new Request("https://worker.example/mcp", { method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
      body: JSON.stringify(body) });
    const r = await 配單關卡(req, "/mcp");
    if (notification) return assert.equal(r.status, 202);
    assert.equal(r.status, 200);
    const rpc = await r.json();
    assert.equal(rpc.id, id);
    assert.equal(rpc.error, undefined);
    return rpc.result;
  }
  const init = await request("initialize", { protocolVersion: "2025-11-25", capabilities: {},
    clientInfo: { name: "offline-read-test", version: "1" } });
  assert.equal(init.protocolVersion, "2025-11-25");
  await request("notifications/initialized", {}, true);
  const list = await request("tools/list", {});
  assert.deepEqual(list.tools.map(x => [x.name, x.annotations.readOnlyHint]), names.map(n => [n, true]));
  const r = await request("tools/call", { name: NAME, arguments: plan });
  assert.equal(r.isError, false);
  assert.deepEqual(r.structuredContent, find_feasible_order(plan));
  assert.equal(r.structuredContent.ordered, false);
  assert.equal(reads.length, 0);
});
for (const [k, v] of Object.entries(saved)) {
  if (v === undefined) delete globalThis[k];
  else globalThis[k] = v;
}
console.log("外站入口　通過 " + passed + "　失敗 " + failed + "　沒跑過 " + skipped);
if (failed) process.exitCode = 1;
