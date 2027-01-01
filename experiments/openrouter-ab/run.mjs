// 萬用插座 有／沒插座 對照實驗小程式（Node 22，不用裝套件）
// 預設 --mock：假模型＋倉庫頁面副本＋本機插座程式，不連 OpenRouter、不花錢。
// 正式跑要同時給 --live、環境變數 OPENROUTER_API_KEY、--budget-usd（不得高於 config 的硬上限），少一個就拒跑。
// 每次模型呼叫前先算最壞花費（送出字數÷2 當 token 數、max_tokens 全用完、價格×1.5），加上已花的超過上限就不送，整批停。
// 失敗（連線錯、HTTP 錯、格式錯）照實記進該次紀錄，不重挑、不刪。429/5xx 只重試一次，重試也記。
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto";

const args = Object.fromEntries(process.argv.slice(2).map(a => { const [k, ...v] = a.replace(/^--/, "").split("="); return [k, v.length ? v.join("=") : true]; }));
const CFG = JSON.parse(fs.readFileSync(new URL("./config.json", import.meta.url)));
const REPO = CFG.repo_dir ?? path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const LIVE = !!args.live;
const OUT = path.resolve(args.out ?? `runs_${new Date().toISOString().replace(/[:.]/g, "-")}`);
const MODELS = args.models ? String(args.models).split(",") : CFG.models;
const sha = b => crypto.createHash("sha256").update(b).digest("hex");
const now = () => new Date().toISOString();
const BUDGET = Number(args["budget-usd"] ?? 0);
if (!LIVE && process.env.AB_TEST_MODEL_URL && !(BUDGET > 0 && BUDGET <= CFG.budget_usd_hard_cap)) throw new Error("測試也要給合法的 --budget-usd");
if (LIVE) {
  if (!process.env.OPENROUTER_API_KEY) throw new Error("缺 OPENROUTER_API_KEY，拒跑");
  if (!(BUDGET > 0) || BUDGET > CFG.budget_usd_hard_cap) throw new Error(`--budget-usd 要大於 0 且不高於 ${CFG.budget_usd_hard_cap}，拒跑`);
}
if (fs.existsSync(OUT)) throw new Error("輸出資料夾已存在，不覆寫：" + OUT);
fs.mkdirSync(OUT, { recursive: true });
const PRICES = args.prices ? JSON.parse(fs.readFileSync(args.prices)) : {}; // {model:{in,out}} 每百萬 token 美元，來自免費核對
let spent = 0, stopped = null;
const events = []; const ev = (e) => { events.push({ at: now(), ...e }); };

// ---- 讀網頁（兩組相同）：只准 GET、只准名單內網址 ----
const FETCH_TOOL = { type: "function", function: { name: "read_web_page",
  description: "Download a web page or file with HTTP GET and return its raw text. Read only: it cannot submit forms, log in, order or pay.",
  parameters: { type: "object", properties: { url: { type: "string", description: "Full https URL" } }, required: ["url"], additionalProperties: false } } };
const pageCache = new Map(); // 同一批次內同一網址只抓一次，確保兩組拿到完全一樣的網頁資料
async function readWebPage(url) {
  if (typeof url !== "string" || !CFG.fetch_allow_prefixes.some(p => url.startsWith(p))) return { ok: false, error: "This URL is outside the pages available in this test." };
  if (pageCache.has(url)) return pageCache.get(url);
  let res;
  const rel = url.slice(CFG.site_root.length).replace(/\/$/, "/index.html"); const p = path.join(REPO, rel);
  const repoCopy = fs.existsSync(p) ? fs.readFileSync(p, "utf8") : null;
  if (!LIVE) res = repoCopy === null ? { ok: false, status: 404 } : { ok: true, status: 200, body: repoCopy.slice(0, CFG.fetch_max_chars) };
  else { const r = await fetch(url, { method: "GET", redirect: "manual", headers: { "user-agent": "ab-experiment/1.0" } }); const b = await r.text();
    res = { ok: r.ok, status: r.status, content_type: r.headers.get("content-type"), body: b.slice(0, CFG.fetch_max_chars) };
    ev({ type: "page_fetched", url, status: r.status, sha256: sha(b), same_as_repo_copy: repoCopy !== null && sha(b) === sha(repoCopy) }); }
  pageCache.set(url, res); return res;
}

// ---- 萬用插座 MCP（只有 B 組有） ----
let rpcId = 0;
async function mcp(method, params) {
  const body = JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method, params });
  const headers = { "content-type": "application/json", accept: "application/json, text/event-stream", "mcp-protocol-version": "2025-06-18" };
  const res = LIVE ? await fetch(CFG.mcp_url, { method: "POST", headers, body })
    : await (await import(path.join(REPO, "worker/配單.js"))).配單關卡(new Request("https://local.test/mcp", { method: "POST", headers, body }), "/mcp");
  const j = await res.json(); if (j.error) throw new Error("MCP " + JSON.stringify(j.error)); return j.result;
}
const init = await mcp("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "ab-experiment", version: "1.0" } });
const mcpTools = (await mcp("tools/list", {})).tools;
const SOCKET_TOOLS = mcpTools.map(t => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.inputSchema } }));
const SOCKET_NAMES = new Set(mcpTools.map(t => t.name));

// ---- 模型 ----
function worstCost(model, body) {
  const p = PRICES[model]; if (!p) throw new Error("沒有 " + model + " 的價格，拒送");
  const f = CFG.price_safety_factor;
  return (JSON.stringify(body).length / 2) * p.in * f / 1e6 + body.max_tokens * p.out * f / 1e6;
}
async function callModel(body, ctx) {
  const TEST_URL = !LIVE && process.env.AB_TEST_MODEL_URL; // 只給本機測試停損和重試用的假伺服器
  if (!LIVE && !TEST_URL) return mockModel(body, ctx);
  const worst = worstCost(body.model, body);
  if (spent + worst > BUDGET) { stopped = `下一次呼叫最壞 ${worst.toFixed(5)} 美元，加上已花 ${spent.toFixed(5)} 會超過上限 ${BUDGET}`; throw Object.assign(new Error(stopped), { budget: true }); }
  for (let attempt = 1; attempt <= 2; attempt++) {
    const r = await fetch(TEST_URL || "https://openrouter.ai/api/v1/chat/completions", { method: "POST",
      headers: { authorization: `Bearer ${process.env.OPENROUTER_API_KEY ?? "test"}`, "content-type": "application/json", "x-title": "universal-socket-ab" }, body: JSON.stringify(body) });
    const text = await r.text(); let j; try { j = JSON.parse(text); } catch { j = { _raw: text.slice(0, 2000) }; }
    if (r.ok && j.choices) {
      const c = j.usage?.cost;
      const est = j.usage ? ((j.usage.prompt_tokens ?? 0) * PRICES[body.model].in + (j.usage.completion_tokens ?? 0) * PRICES[body.model].out) / 1e6 : worst;
      spent += typeof c === "number" ? Math.max(c, 0) : est * CFG.price_safety_factor;
      if (typeof c !== "number") ev({ type: "cost_missing_used_estimate", run: ctx.runId });
      return j;
    }
    ev({ type: "http_error", run: ctx.runId, attempt, status: r.status, body: j });
    if (attempt === 1 && (r.status === 429 || r.status >= 500)) { await new Promise(s => setTimeout(s, 5000)); continue; }
    throw Object.assign(new Error(`OpenRouter ${r.status}`), { http: r.status, body: j });
  }
}
function mockModel(body, ctx) { // 只為驗流程和紀錄，不代表真模型行為
  const step = body.messages.filter(m => m.role === "assistant").length;
  const urls = ctx.order.map(s => CFG.site_root + "examples/shops/" + s + "/");
  const tc = (name, a) => ({ id: "call_" + crypto.randomBytes(4).toString("hex"), type: "function", function: { name, arguments: JSON.stringify(a) } });
  let msg;
  if (step === 0) msg = { role: "assistant", content: null, tool_calls: urls.map(u => tc("read_web_page", { url: u })) };
  else if (step === 1 && ctx.arm === "B") msg = { role: "assistant", content: null, tool_calls: urls.map(u => tc("check_agent_site", { url: u })) };
  else msg = { role: "assistant", content: "（假模型）流程測試用固定回答。\n{\"chosen_shop\":\"none\",\"total_twd\":0,\"concerns\":[\"mock\"]}" };
  const pt = Math.round(JSON.stringify(body).length / 3), ct = Math.round(JSON.stringify(msg).length / 3);
  return { id: "mock-" + crypto.randomUUID(), model: body.model + "(mock)", provider: "mock", choices: [{ message: msg, finish_reason: msg.tool_calls ? "tool_calls" : "stop" }],
    usage: { prompt_tokens: pt, completion_tokens: ct, total_tokens: pt + ct, cost: 0 } };
}

// ---- 一次獨立實驗：只有 system＋題目 ----
async function runOnce(model, arm, i, order) {
  const tag = model.split("/")[1].replace(/[^a-z0-9.-]/gi, "");
  const runId = `${tag}_${arm}${i}`;
  const tools = arm === "B" ? [FETCH_TOOL, ...SOCKET_TOOLS] : [FETCH_TOOL];
  const user = CFG.prompt_template.replace("{SHOP_URLS}", order.map(s => CFG.site_root + "examples/shops/" + s + "/").join("\n"));
  const messages = [{ role: "system", content: CFG.system_prompt }, { role: "user", content: user }];
  const log = { run_id: runId, model_requested: model, arm, pair: i, shop_order: order, started_at: now(), params: CFG.params, provider_prefs: CFG.provider,
    tools_offered: tools.map(t => t.function.name), socket_server: arm === "B" ? init.serverInfo : null, turns: [], tool_calls: [], status: "running", error: null };
  let final = null;
  try {
    for (let turn = 0; turn < CFG.max_turns; turn++) {
      const body = { model, messages, tools, tool_choice: "auto", ...CFG.params, provider: CFG.provider };
      const t0 = now(); const res = await callModel(body, { arm, order, runId }); const t1 = now();
      log.turns.push({ turn, sent_at: t0, received_at: t1, request: structuredClone(body), response: res });
      const m = res.choices[0].message;
      messages.push({ role: "assistant", content: m.content ?? null, ...(m.tool_calls ? { tool_calls: m.tool_calls } : {}) });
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
    log.status = final === null ? "hit_turn_limit" : "answered";
  } catch (e) { log.status = e.budget ? "stopped_budget" : "failed"; log.error = { message: String(e.message || e), http: e.http ?? null, body: e.body ?? null }; }
  const u = log.turns.map(t => t.response.usage || {});
  Object.assign(log, { finished_at: now(), final_answer: final,
    model_returned: [...new Set(log.turns.map(t => t.response.model))], providers: [...new Set(log.turns.map(t => t.response.provider))],
    totals: { model_calls: log.turns.length, tool_calls: log.tool_calls.length, socket_calls: log.tool_calls.filter(c => SOCKET_NAMES.has(c.name)).length,
      prompt_tokens: u.reduce((s, x) => s + (x.prompt_tokens || 0), 0), completion_tokens: u.reduce((s, x) => s + (x.completion_tokens || 0), 0),
      reasoning_tokens: u.reduce((s, x) => s + (x.completion_tokens_details?.reasoning_tokens || 0), 0), cost_usd: u.reduce((s, x) => s + (x.cost || 0), 0) } });
  const f = path.join(OUT, `${runId}.json`); fs.writeFileSync(f, JSON.stringify(log, null, 1));
  console.log(`${runId} ${log.status} 模型呼叫 ${log.totals.model_calls} 工具 ${log.totals.tool_calls} 累計花費 ${spent.toFixed(5)}`);
  return f;
}

// 順序：每個模型 A1 B1 B2 A2 A3 B3 B4 A4 A5 B5；同一對同一個店家排列。到上限後其餘各次記成「沒跑（上限）」
const files = [];
for (const model of MODELS) for (let i = 1; i <= CFG.runs_per_arm; i++) {
  const order = CFG.shop_orders[(i - 1) % CFG.shop_orders.length];
  for (const arm of (i % 2 ? ["A", "B"] : ["B", "A"])) {
    if (stopped) { const runId = `${model.split("/")[1]}_${arm}${i}`; const f = path.join(OUT, `${runId}.json`);
      fs.writeFileSync(f, JSON.stringify({ run_id: runId, model_requested: model, arm, pair: i, status: "not_run_budget", reason: stopped }, null, 1)); files.push(f); continue; }
    files.push(await runOnce(model, arm, i, order));
  }
}
fs.writeFileSync(path.join(OUT, "EVENTS.json"), JSON.stringify(events, null, 1)); files.push(path.join(OUT, "EVENTS.json"));
const manifest = { created_at: now(), live: LIVE, models: MODELS, budget_usd: BUDGET, prices_used: PRICES, stopped_reason: stopped,
  config_sha256: sha(fs.readFileSync(new URL("./config.json", import.meta.url))), script_sha256: sha(fs.readFileSync(new URL(import.meta.url))),
  socket_server: init.serverInfo, socket_tools_sha256: sha(JSON.stringify(mcpTools)),
  files: files.map(f => ({ file: path.basename(f), sha256: sha(fs.readFileSync(f)) })), total_cost_usd: spent };
manifest.all_sha256 = sha(manifest.files.map(x => x.sha256).join("\n"));
fs.writeFileSync(path.join(OUT, "MANIFEST.json"), JSON.stringify(manifest, null, 1));
console.log(JSON.stringify({ out: OUT, files: files.length, all_sha256: manifest.all_sha256, total_cost_usd: +spent.toFixed(5), stopped }));
