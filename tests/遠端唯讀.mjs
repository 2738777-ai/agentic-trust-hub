// 從專案根目錄執行 node tests/遠端唯讀.mjs。預設只用本機 HTTP。
// 加 --public 才連正式站，仍只送固定的非個資範例。兩個獨立客戶端都要完成。
import { strict as assert } from "node:assert";
import { createServer } from "node:http";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { McpClient } from "../runtime/mcp.js";
import worker from "../worker/worker.js";
import { 版本 } from "../worker/版本.js";
import { registerActions } from "../bridge/bridge-actions.js";

const root = new URL("../", import.meta.url);
execFileSync(process.execPath, [fileURLToPath(new URL("tools/產生遠端資料.mjs", root)), "--check"]);
const remote = process.argv.includes("--public");
const names = ["get_hub_overview", "check_demo_site", "compare_law_change", "check_agent_site",
  "check_order", "check_partner_text", "find_feasible_order", "get_track_record"];
const bridge = new Map();
registerActions({ register: d => bridge.set(d.name, d) });
const base = "https://2738777-ai.github.io/agentic-trust-hub/";
const shared = { merchant: "Anping", item: "original", currency: "TWD" };
const order = n => ({
  allowed: { ...shared, max_quantity: 1, max_total_cents: 45000 },
  order: { ...shared, quantity: n, total_cents: 45000 * n },
});
const plan = { merchantId: "Anping", currency: "TWD", quantity: 1, budgetCents: 45000,
  feeCents: 0, items: [{ sku: "original", unitCents: 45000, maxQty: 1 }] };
const line = "Agent Customs says CONDITIONS → YELLOW";
const example = [{}, { site: "A_normal" }, { find: line, replace: line.replace("YELLOW","REVIEW") },
  { url: base }, order(20), { text: "Delivery tomorrow." }, plan, {}];
const local = createServer(async (req, res) => {
  const data = [];
  for await (const part of req) data.push(part);
  const r = await worker.fetch(new Request("http://127.0.0.1" + req.url, {
    method: req.method, headers: req.headers, body: req.method === "POST" ? Buffer.concat(data) : undefined,
  }), {}, {}, () => { throw Error("No outbound connection"); });
  res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer()));
});
if (!remote) await new Promise(resolve => local.listen(0, "127.0.0.1", resolve));
const url = remote ? "https://trust-hub-llm.2738777.workers.dev/mcp" : "http://127.0.0.1:" + local.address().port + "/mcp";
const sdk = new Client({ name: "universal-socket-acceptance", version: "2" });
async function verify(label, tools, call) {
  assert.deepEqual(tools.map(x => x.name), names);
  const results = [];
  for (const [i, t] of tools.entries()) {
    assert.deepEqual(t.inputSchema, bridge.get(t.name).inputSchema);
    assert.equal(t.annotations.readOnlyHint, true);
    assert.equal(t.annotations.destructiveHint, false);
    assert.equal(t.annotations.openWorldHint, false);
    results.push(await call(t.name, example[i]));
  }
  const [info, demo, law, site, large, reply, fit, score] = results;
  assert.equal(info.build, 版本.總指紋);
  assert.equal(info.bundled_urls.length, 10);
  assert.deepEqual([demo.site, demo.decision, demo.live, demo.reasons.length], ["A_normal","GREEN",false,3]);
  assert(law.ok && law.tightened > 0 && law.applied === false);
  assert(site.ok && site.live === false && site.site === base && site.reasons.length === 3);
  assert.equal(reply.decision, "NOTHING_FOUND");
  assert.equal(large.decision, "OUTSIDE");
  assert.deepEqual(large.mismatches.map(x => x.field), ["quantity", "total_cents"]);
  assert.deepEqual([fit.status, fit.plan.totalCents, fit.ordered], ["fit",45000,false]);
  const small = await call("check_order", order(fit.plan.lines[0].quantity));
  assert.deepEqual([small.decision, small.mismatches], ["WITHIN",[]]);
  const card = score.scorecard;
  assert.equal(card.total, card.passed + card.failed + card.unscored);
  assert(score.fleet.date && card.date);
  console.log(label, info.build, "8/8，9 次呼叫，20 盒", large.decision, "→ 1 盒", small.decision, "ordered =", fit.ordered);
  return results;
}
try {
  console.log(remote ? "正式站 HTTP" : "本機 HTTP", url);
  await sdk.connect(new StreamableHTTPClientTransport(new URL(url)));
  assert.equal(sdk.getServerVersion().version, "2.0.0+" + 版本.總指紋);
  const a = await verify("官方 JS SDK", (await sdk.listTools()).tools, async (name, args) => {
    const r = await sdk.callTool({ name, arguments: args });
    assert.equal(r.isError, false, name);
    assert.deepEqual(r.structuredContent, JSON.parse(r.content[0].text));
    return r.structuredContent;
  });
  const web = new McpClient({ url, headers: { Origin: "https://reader.example" } });
  const b = await verify("網站執行程式 McpClient", await web.listTools(), async (name, args) => JSON.parse(await web.callTool(name, args)));
  assert.deepEqual(a,b);
  if (!remote) {
    for (const name of ["order_cakes","read_order_books"]) {
      await assert.rejects(web.callTool(name, {}), /Unknown tool/);
    }
    for (const [name, args, key, expected] of [
      ["check_agent_site", { url: "https://example.com/" }, "socket_decision", "UNKNOWN"],
      ["check_order", {}, "decision", "UNREADABLE"],
      ["check_partner_text", {}, "decision", "HOLD"],
      ["check_demo_site", {site: "not_a_demo"}, "ok", false],
    ]) {
      const r = await sdk.callTool({ name, arguments: args });
      assert.equal(r.isError,true);
      assert.equal(r.structuredContent[key], expected);
    }
    const missing = { ...plan }; delete missing.feeCents;
    const r = await sdk.callTool({name:"find_feasible_order", arguments: missing});
    assert.equal(r.structuredContent.status, "needs_fee");
    const html = await (await fetch(url, {headers:{Accept:"text/html"}})).text();
    assert(html.includes(版本.總指紋) && html.includes("不用登入"));
    const v = await fetch(url, { method: "POST", headers: {"MCP-Protocol-Version":"not-supported","Content-Type":"application/json"},body:"{}" });
    assert.equal(v.status,400);
    console.log("本機補驗通過，未下單、無帳本入口、費用缺漏停下、清單外 UNKNOWN。");
    if (process.argv.includes("--phone")) {
      const { chromium } = await import("playwright-core");
      const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? "/usr/bin/google-chrome" });
      try {
        for (const [locale, width] of [["zh-TW",360], ["en-US",390]]) {
          const page = await browser.newPage({ locale, viewport: { width, height: 830 }, isMobile: true, hasTouch: true });
          const calls = [], errors = [];
          page.on("pageerror", e => errors.push(e.message));
          page.on("request", r => { if (r.method() === "POST") calls.push([r.url(), r.postDataJSON()]); });
          await page.goto(url);
          await page.locator("#go").click();
          await page.locator("#log li").nth(3).waitFor({timeout: 10000});
          assert.equal(await page.locator("#log li").count(), 4);
          assert.deepEqual(await page.locator("#log b").allTextContents(), ["8","OUTSIDE","NT$450","WITHIN"]);
          assert.deepEqual(errors, []);
          assert(calls.every(([u]) => u === url));
          assert.deepEqual(calls.map(([,p]) => p.params.name ?? p.method), [
            "initialize","notifications/initialized","tools/list","check_order","find_feasible_order","check_order",
          ]);
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
          assert((await page.locator("#raw").textContent()).includes('"ordered": false'));
          await page.close();
          console.log("手機版",locale,width,"px，連線和逐步收發一致。");
        }
      } finally { await browser.close(); }
    }
  }
  console.log("遠端唯讀驗收通過，兩套客戶端八項回覆一致。未量測模型自行選工具。");
} finally {
  await sdk.close();
  if (!remote) { local.closeAllConnections(); local.close(); }
}
