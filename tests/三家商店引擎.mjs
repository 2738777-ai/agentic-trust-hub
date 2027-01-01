// 獨立測試：三家商店的判定必須由既有引擎產生，不得寫死答案。
// 用法：node tests/三家商店引擎.mjs
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { verifyAgentFacts } from "../vendor/nanda-seal/crypto-seal.js";
import { files } from "../worker/唯讀資料.js";
import worker from "../worker/worker.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const base = "https://2738777-ai.github.io/agentic-trust-hub/";
const expected = {
  lake: ["GREEN", "VERIFIED"],
  pine: ["YELLOW", "MISSING_FACTS"],
  rose: ["DENY", "TAMPERED"],
};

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
try {
  await sdk.connect(new StreamableHTTPClientTransport(new URL(url)));
  for (const [shop, [decision, code]] of Object.entries(expected)) {
    const dir = `examples/shops/${shop}/`;
    const site = base + dir;
    const facts = JSON.parse(files[dir + "agent-facts.signed.json"] ?? "null");
    if (facts) assert.equal(facts.claims.site_origin, site);
    const seal = await verifyAgentFacts({
      facts,
      manifest: JSON.parse(files[dir + "agent-manifest.json"]),
      network: JSON.parse(files[dir + "shop.network.json"]),
    });
    assert.equal(seal.status, code, shop);
    if (code === "TAMPERED") {
      assert.deepEqual(seal.checks.filter(c => !c.pass).map(c => c.id), ["network_hash"]);
    }
    const r = await sdk.callTool({ name: "check_agent_site", arguments: { url: site } });
    const d = r.structuredContent;
    assert.equal(r.isError, false);
    assert.deepEqual([d.ok, d.site, d.live, d.scope], [true, site, false, "bundled_network_only"]);
    assert.equal(d.socket_decision, decision, shop);
    assert.equal(d.reasons.length, 3);
    assert.equal(d.reasons.find(c => c.checker === "NandaSeal")?.code, seal.status, shop);
    console.log(shop, d.socket_decision, seal.status);
  }
  console.log("三家商店的 MCP 判定與簽章檢查結果相符");
} finally {
  await sdk.close();
  local.closeAllConnections();
  local.close();
}
