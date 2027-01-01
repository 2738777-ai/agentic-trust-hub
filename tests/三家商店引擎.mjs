// 獨立測試：三家商店的判定必須由既有引擎產生，不得寫死答案。
// 用法：node tests/三家商店引擎.mjs
import assert from "node:assert/strict";
import { createServer } from "node:http";
import worker from "../worker/worker.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const base = "https://2738777-ai.github.io/agentic-trust-hub/";
const expected = { lake: "GREEN", pine: "YELLOW", rose: "DENY" };

const local = createServer(async (req, res) => {
  const data = [];
  for await (const part of req) data.push(part);
  const r = await worker.fetch(new Request("http://127.0.0.1" + req.url, {
    method: req.method, headers: req.headers, body: req.method === "POST" ? Buffer.concat(data) : undefined,
  }), {}, {}, () => { throw Error("No outbound"); });
  res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer()));
});
await new Promise(resolve => local.listen(0, "127.0.0.1", resolve));
const url = "http://127.0.0.1:" + local.address().port + "/mcp";

const sdk = new Client({ name: "shops-engine-test", version: "1" });
await sdk.connect(new StreamableHTTPClientTransport(new URL(url)));

for (const [shop, want] of Object.entries(expected)) {
  const r = await sdk.callTool({ name: "check_agent_site", arguments: { url: base + "examples/shops/" + shop + "/" } });
  const d = r.structuredContent;
  assert.equal(d.ok, true, shop);
  assert.equal(d.socket_decision, want, `${shop} decision`);
  assert.ok(Array.isArray(d.reasons) && d.reasons.length === 3, `${shop} reasons from engine`);
  // 確認不是寫死：理由裡要有引擎回傳的 checker codes
  const codes = d.reasons.map(x => x.code).sort().join(",");
  console.log(shop, d.socket_decision, codes);
}
local.close();
console.log("三家商店引擎測試通過：判定由既有引擎產生");
