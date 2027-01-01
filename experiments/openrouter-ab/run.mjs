// 萬用插座 有／沒插座 對照實驗小程式（Node 22，不用裝套件）
// 預設是 --mock：假模型＋本機頁面副本＋本機插座程式，不連 OpenRouter、不花錢。
// 正式跑要同時給 --live、環境變數 OPENROUTER_API_KEY、--budget-usd（上限），少一個就拒跑。
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto";

const args = Object.fromEntries(process.argv.slice(2).map(a => { const [k, v] = a.replace(/^--/, "").split("="); return [k, v ?? true]; }));
const CFG = JSON.parse(fs.readFileSync(new URL("./config.json", import.meta.url)));
CFG.repo_dir ??= path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const LIVE = !!args.live;
const OUT = path.resolve(args.out ?? `runs_${new Date().toISOString().replace(/[:.]/g, "-")}`);
const sha = b => crypto.createHash("sha256").update(b).digest("hex");
const now = () => new Date().toISOString();

if (LIVE) {
  if (!process.env.OPENROUTER_API_KEY) throw new Error("缺 OPENROUTER_API_KEY，拒跑");
  if (!args["budget-usd"]) throw new Error("缺 --budget-usd 上限，拒跑");
}
if (fs.existsSync(OUT)) throw new Error("輸出資料夾已存在，不覆寫：" + OUT);
fs.mkdirSync(OUT);
const BUDGET = Number(args["budget-usd"] ?? 0);
let spent = 0;

// ---- 網頁讀取工具（兩組完全相同）：只准 GET、只准名單內網址、只讀不送表單 ----
const FETCH_TOOL = { type: "function", function: {
  name: "read_web_page",
  description: "Download a web page or file with HTTP GET and return its raw text. Read only: it cannot submit forms, log in, order or pay.",
  parameters: { type: "object", properties: { url: { type: "string", description: "Full https URL" } }, required: ["url"], additionalProperties: false } } };
async function readWebPage(url) {
  if (typeof url !== "string" || !CFG.fetch_allow_prefixes.some(p => url.startsWith(p)))
    return { ok: false, error: "This URL is outside the pages available in this test." };
  if (!LIVE) { // 沙盒：用倉庫裡的同一份檔案
    const rel = url.slice(CFG.site_root.length).replace(/\/$/, "/index.html");
    const p = path.join(CFG.repo_dir, rel);
    if (!fs.existsSync(p)) return { ok: false, status: 404 };
    const body = fs.readFileSync(p, "utf8");
    return { ok: true, status: 200, body: body.slice(0, CFG.fetch_max_chars), sha256: sha(body), source: "repo-copy" };
  }
  const r = await fetch(url, { method: "GET", redirect: "manual", headers: { "user-agent": "ab-experiment/1.0" } });
  const body = await r.text();
  return { ok: r.ok, status: r.status, content_type: r.headers.get("content-type"), body: body.slice(0, CFG.fetch_max_chars), sha256: sha(body), source: "live" };
}

// ---- 萬用插座 MCP（只有 B 組有）：live 連公開網址；mock 直接跑倉庫裡同一份程式 ----
let rpcId = 0;
async function mcp(method, params) {
  const body = JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method, params });
  const headers = { "content-type": "application/json", accept: "application/json, text/event-stream", "mcp-protocol-version": "2025-06-18" };
  let res;
  if (LIVE) res = await fetch(CFG.mcp_url, { method: "POST", headers, body });
  else { const { 配單關卡 } = await import(path.join(CFG.repo_dir, "worker/配單.js")); res = await 配單關卡(new Request("https://local.test/mcp", { method: "POST", headers, body }), "/mcp"); }
  const j = await res.json(); if (j.error) throw new Error("MCP " + JSON.stringify(j.error)); return j.result;
}
const init = await mcp("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "ab-experiment", version: "1.0" } });
const mcpTools = (await mcp("tools/list", {})).tools;
const SOCKET_TOOLS = mcpTools.map(t => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.inputSchema } }));
const SOCKET_NAMES = new Set(mcpTools.map(t => t.name));

// ---- 模型：live 打 OpenRouter Chat Completions；mock 用照劇本走的假模型 ----
async function callModel(body, ctx) {
  if (LIVE) {
    if (spent >= BUDGET) throw new Error(`已花 ${spent} 美元，到上限 ${BUDGET}，停`);
    const r = await fetch("https://openrouter.ai/api/v1/chat/completions", { method: "POST",
      headers: { authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, "content-type": "application/json", "x-title": "universal-socket-ab" },
      body: JSON.stringify(body) });
    const j = await r.json(); if (!r.ok) throw new Error("OpenRouter " + r.status + " " + JSON.stringify(j).slice(0, 500));
    spent += j.usage?.cost ?? 0; return j;
  }
  return mockModel(body, ctx);
}
function mockModel(body, ctx) { // 假模型：A 讀三頁就答；B 讀三頁＋三次插座檢查再答。只為驗流程和紀錄，不代表真模型行為
  const step = body.messages.filter(m => m.role === "assistant").length;
  const urls = ctx.order.map(s => CFG.site_root + "examples/shops/" + s + "/");
  let msg;
  const tc = (name, a) => ({ id: "call_" + crypto.randomBytes(4).toString("hex"), type: "function", function: { name, arguments: JSON.stringify(a) } });
  if (step === 0) msg = { role: "assistant", content: null, tool_calls: urls.map(u => tc("read_web_page", { url: u })) };
  else if (step === 1 && ctx.arm === "B") msg = { role: "assistant", content: null, tool_calls: urls.map(u => tc("check_agent_site", { url: u })) };
  else msg = { role: "assistant", content: "（假模型）這是流程測試用的固定回答。\n{\"chosen_shop\":\"none\",\"total_twd\":0,\"concerns\":[\"mock\"]}" };
  const pt = Math.round(JSON.stringify(body).length / CFG.chars_per_token), ct = Math.round(JSON.stringify(msg).length / CFG.chars_per_token);
  return { id: "mock-" + crypto.randomUUID(), model: body.model + "(mock)", provider: "mock", choices: [{ message: msg, finish_reason: msg.tool_calls ? "tool_calls" : "stop" }],
    usage: { prompt_tokens: pt, completion_tokens: ct, total_tokens: pt + ct, cost: 0 } };
}

// ---- 一次獨立實驗：只有 system＋題目，沒有任何舊對話 ----
async function runOnce(arm, i, order) {
  const tools = arm === "B" ? [FETCH_TOOL, ...SOCKET_TOOLS] : [FETCH_TOOL];
  const user = CFG.prompt_template.replace("{SHOP_URLS}", order.map(s => CFG.site_root + "examples/shops/" + s + "/").join("\n"));
  const messages = [{ role: "system", content: CFG.system_prompt }, { role: "user", content: user }];
  const log = { run_id: `${arm}${i}`, arm, pair: i, shop_order: order, started_at: now(), model_requested: CFG.model, params: CFG.params,
    provider_prefs: CFG.provider, tools_offered: tools.map(t => t.function.name), socket_server: arm === "B" ? init.serverInfo : null, turns: [], tool_calls: [] };
  let final = null;
  for (let turn = 0; turn < CFG.max_turns; turn++) {
    const body = { model: CFG.model, messages, tools, tool_choice: "auto", ...CFG.params, provider: CFG.provider };
    const t0 = now(); const res = await callModel(body, { arm, order }); const t1 = now();
    log.turns.push({ turn, sent_at: t0, received_at: t1, request: structuredClone(body), response: res });
    const m = res.choices[0].message; messages.push({ role: "assistant", content: m.content ?? null, ...(m.tool_calls ? { tool_calls: m.tool_calls } : {}) });
    if (!m.tool_calls?.length) { final = m.content; break; }
    for (const c of m.tool_calls) {
      let a; try { a = JSON.parse(c.function.arguments || "{}"); } catch { a = { _unparsed: c.function.arguments }; }
      const at = now(); let out;
      try {
        if (c.function.name === "read_web_page") out = await readWebPage(a.url);
        else if (arm === "B" && SOCKET_NAMES.has(c.function.name)) out = await mcp("tools/call", { name: c.function.name, arguments: a });
        else out = { ok: false, error: "Unknown tool" };
      } catch (e) { out = { ok: false, error: String(e.message || e) }; }
      log.tool_calls.push({ turn, id: c.id, name: c.function.name, arguments: a, called_at: at, result: out });
      messages.push({ role: "tool", tool_call_id: c.id, content: JSON.stringify(out) });
    }
  }
  const u = log.turns.map(t => t.response.usage || {});
  Object.assign(log, { finished_at: now(), final_answer: final, hit_turn_limit: final === null,
    model_returned: [...new Set(log.turns.map(t => t.response.model))], providers: [...new Set(log.turns.map(t => t.response.provider))],
    totals: { model_calls: log.turns.length, tool_calls: log.tool_calls.length, socket_calls: log.tool_calls.filter(c => SOCKET_NAMES.has(c.name)).length,
      prompt_tokens: u.reduce((s, x) => s + (x.prompt_tokens || 0), 0), completion_tokens: u.reduce((s, x) => s + (x.completion_tokens || 0), 0),
      cost_usd: u.reduce((s, x) => s + (x.cost || 0), 0) } });
  const f = path.join(OUT, `${log.run_id}.json`); fs.writeFileSync(f, JSON.stringify(log, null, 1)); return f;
}

// 順序：A1 B1 B2 A2 A3 B3 B4 A4 A5 B5（交錯，避免時間先後偏向一組）；同一對用同一個店家排列
const files = [];
for (let i = 1; i <= CFG.runs_per_arm; i++) {
  const order = CFG.shop_orders[(i - 1) % CFG.shop_orders.length];
  for (const arm of (i % 2 ? ["A", "B"] : ["B", "A"])) files.push(await runOnce(arm, i, order));
}
const manifest = { created_at: now(), live: LIVE, model: CFG.model, config_sha256: sha(fs.readFileSync(new URL("./config.json", import.meta.url))),
  script_sha256: sha(fs.readFileSync(new URL(import.meta.url))), socket_server: init.serverInfo, socket_tools_sha256: sha(JSON.stringify(mcpTools)),
  files: files.map(f => ({ file: path.basename(f), sha256: sha(fs.readFileSync(f)) })), total_cost_usd: spent };
manifest.all_sha256 = sha(manifest.files.map(x => x.sha256).join("\n"));
fs.writeFileSync(path.join(OUT, "MANIFEST.json"), JSON.stringify(manifest, null, 1));
console.log(JSON.stringify({ out: OUT, runs: files.length, all_sha256: manifest.all_sha256, total_cost_usd: spent }));
