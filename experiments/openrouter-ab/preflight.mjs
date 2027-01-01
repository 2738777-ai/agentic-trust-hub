// 免費核對：不呼叫任何模型、不花錢。只讀公開價目、金鑰用量、插座工具清單、三家店頁面。
// 用法：node preflight.mjs <輸出檔>
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto";
const CFG = JSON.parse(fs.readFileSync(new URL("./config.json", import.meta.url)));
const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const sha = b => crypto.createHash("sha256").update(b).digest("hex");
const out = { checked_at: new Date().toISOString(), models: {}, key: null, socket: null, pages: [] };
const need = ["tools", "tool_choice", "max_tokens"];
for (const id of CFG.models) {
  try {
    const r = await fetch(`https://openrouter.ai/api/v1/models/${id}/endpoints`); const j = await r.json();
    const eps = j.data?.endpoints ?? [];
    out.models[id] = { http: r.status, endpoint_count: eps.length, endpoint_field_names: Object.keys(eps[0] ?? {}),
      endpoints: eps.map(e => ({ provider: e.provider_name, tag: e.tag, status: e.status, quantization: e.quantization,
        price_in_per_m: Number(e.pricing?.prompt) * 1e6, price_out_per_m: Number(e.pricing?.completion) * 1e6,
        has_needed_params: need.every(p => (e.supported_parameters ?? []).includes(p)), missing_params: need.filter(p => !(e.supported_parameters ?? []).includes(p)),
        data_policy: e.data_policy ?? null, zdr: e.zdr ?? e.is_zdr ?? null, uptime_30m: e.uptime_last_30m ?? null })) };
  } catch (e) { out.models[id] = { error: String(e) }; }
}
try {
  const r = await fetch("https://openrouter.ai/api/v1/key", { headers: { authorization: `Bearer ${process.env.OPENROUTER_API_KEY}` } });
  const d = (await r.json()).data ?? {};
  out.key = { http: r.status, field_names: Object.keys(d), usage_usd: d.usage ?? null, limit_usd: d.limit ?? null, limit_reset: d.limit_reset ?? null, limit_remaining: d.limit_remaining ?? null, is_free_tier: d.is_free_tier ?? null,
    data_policy: d.data_policy ?? null, allowed_data_regions: d.allowed_data_regions ?? null, budgets: d.budgets ?? null, effective_budget: d.effective_budget ?? null };
} catch (e) { out.key = { error: String(e) }; }
try {
  const r = await fetch("https://openrouter.ai/api/v1/endpoints/zdr"); const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch {}
  const list = j?.data ?? [];
  out.zdr_list = { http: r.status, total: Array.isArray(list) ? list.length : null, sample_fields: Object.keys(list[0] ?? {}),
    for_models: Object.fromEntries(CFG.models.map(m => [m, (Array.isArray(list) ? list : []).filter(e => JSON.stringify(e).includes(m)).map(e => ({ provider: e.provider_name ?? e.provider, tag: e.tag, name: e.name }))])) };
} catch (e) { out.zdr_list = { error: String(e) }; }
try {
  const h = { "content-type": "application/json", accept: "application/json, text/event-stream", "mcp-protocol-version": "2025-06-18" };
  const call = async (method, params, id) => (await (await fetch(CFG.mcp_url, { method: "POST", headers: h, body: JSON.stringify({ jsonrpc: "2.0", id, method, params }) })).json()).result;
  const init = await call("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "ab-preflight", version: "1" } }, 1);
  const live = (await call("tools/list", {}, 2)).tools;
  const { 配單關卡 } = await import(path.join(REPO, "worker/配單.js"));
  const loc = (await (await 配單關卡(new Request("https://l/mcp", { method: "POST", headers: h, body: JSON.stringify({ jsonrpc: "2.0", id: 3, method: "tools/list" }) }), "/mcp")).json()).result.tools;
  out.socket = { server: init.serverInfo, tool_count: live.length, tool_names: live.map(t => t.name), live_tools_sha256: sha(JSON.stringify(live)), same_as_repo_copy: sha(JSON.stringify(live)) === sha(JSON.stringify(loc)) };
} catch (e) { out.socket = { error: String(e) }; }
for (const s of ["lake", "pine", "rose"]) for (const f of ["", "agent-manifest.json", "shop.network.json", "agent-facts.signed.json"]) {
  const url = `${CFG.site_root}examples/shops/${s}/${f}`; const p = path.join(REPO, "examples/shops", s, f || "index.html");
  try { const r = await fetch(url); const b = await r.text();
    out.pages.push({ url, http: r.status, same_as_repo_copy: fs.existsSync(p) ? sha(b) === sha(fs.readFileSync(p, "utf8")) : (r.status === 404 ? "both_missing?" : false) });
  } catch (e) { out.pages.push({ url, error: String(e) }); }
}
fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 1)); console.log(JSON.stringify(out, null, 1));
