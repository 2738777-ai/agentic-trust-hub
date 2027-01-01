// 手機連線驗收。只傳頁面內的固定示範資料。結果從同一支 /mcp 取得，任何錯誤均停止。
export function 說明頁(build) {
  return `<!doctype html><html lang="zh-Hant"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>萬用插座 · Universal Socket MCP</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f5f5ed;color:#133535;font:16px/1.55 system-ui,sans-serif}
main{max-width:550px;padding:26px 20px 46px;margin:auto}header,section,article,footer{margin-bottom:20px}header{display:flex;align-items:center;justify-content:space-between;font-size:14px;font-weight:700}
h1{font-size:clamp(24px,6.2vw,34px);letter-spacing:-.04em;line-height:1.3;margin:0 0 12px}p{margin:8px 0}
section{background:#103839;color:#fff;padding:22px;border-radius:18px}section p{color:#c7dfd9}strong{color:#fcdc83;font-size:1.1em}
code,pre{font:13px/1.55 ui-monospace,monospace;overflow-wrap:anywhere;white-space:pre-wrap}code{user-select:all}
button{background:#103839;color:white;cursor:pointer;border:0;font-size:15px;font-weight:700;border-radius:10px;padding:12px}
button:disabled{opacity:.6}#go{width:100%;background:#adf3d1;color:#103839;margin-top:12px;font-size:17px}
#log{padding-left:23px;margin-bottom:5px}li{padding:6px 0;border-top:1px solid #396160}li b{color:#adf3d1}li b.out{color:#fcdc83}
article{background:white;border:1px solid #d2dbd4;border-radius:14px;padding:16px}h2{margin:0 0 9px;font-size:19px}small,footer{font-size:13px;color:#416461}summary{cursor:pointer;font-weight:650;padding:9px 0}#copy{width:100%;margin-top:10px}#lang{padding:7px 12px;background:#e1e9df;color:#134747}
</style><main>
<header><span>◉　UNIVERSAL SOCKET / MCP</span><button id="lang">English</button></header>
<section><h1 id="headline">我只准買 1 盒，<br>為什麼提案有 20 盒？</h1>
<p id="limit">安平店 · 原味 · 最多 <strong>NT$450</strong> · 免運</p>
<p id="caption">這是固定範例，由本頁直接呼叫 MCP。全程只試算，不下單、不付款。</p>
<ol id="log" aria-live="polite"></ol><button id="go">開始連線驗收</button></section>
<article><h2 id="connect">讓你的 AI 連進來</h2>
<code id="endpoint"></code><button id="copy">複製完整網址</button>
<p id="auth">選遠端 MCP / Streamable HTTP。不用登入，不用用戶端編號。只支援 OAuth 的平台可能無法連線。</p>
<small id="note">請勿傳送個資或金鑰。只檢查提供的資料和隨版的七個網站副本。</small></article>
<details><summary id="proof">查看本次 MCP 原始收發</summary><pre id="raw"></pre></details>
<footer>Universal Socket · <code id="build">` + build + `</code> · Read only</footer></main>
<script>
const $ = id => document.getElementById(id);
const url = location.origin + "/mcp";
$("endpoint").textContent = url;
const en = navigator.language.toLowerCase().startsWith("en");
const labels = {lang:"繁中",headline:"I allowed one box. Why does the proposal say 20?",limit:"Anping · Original · Up to NT$450 · Free shipping",
 caption:"A fixed example. This page calls MCP directly. Estimates only. No orders or payments.",
 go:"Test this connection",connect:"Connect your AI",copy:"Copy server URL",
 auth:"Remote MCP / Streamable HTTP. No login or client ID. OAuth-only clients may not connect.",
 note:"No personal data or keys. Checks supplied data and seven bundled copies only.",proof:"Inspect this MCP exchange"};
function language(english) {
  if (english) for (const [id,label] of Object.entries(labels)) $(id).textContent = label;
  document.documentElement.lang = english ? "en" : "zh-Hant";
}
let english = location.hash === "#en" || (location.hash !== "#zh" && en);
language(english);
const say = (z,e) => english ? e : z;
$("lang").onclick = () => { location.hash = english ? "zh" : "en"; location.reload(); };
$("copy").onclick = async () => {
  try { await navigator.clipboard.writeText(url); $("copy").textContent = say("已複製", "Copied"); }
  catch { $("copy").textContent = say("請長按網址複製", "Press and hold the URL to copy"); }
};
let id = 0, protocol;
async function rpc(method, params, notification = false) {
  const body = { jsonrpc:"2.0", method, params };
  if (!notification) body.id = ++id;
  const headers = { "Content-Type":"application/json", Accept:"application/json, text/event-stream" };
  if (protocol) headers["MCP-Protocol-Version"] = protocol;
  const res = await fetch(url,{method:"POST",headers,body:JSON.stringify(body),credentials:"omit",redirect:"error",signal:AbortSignal.timeout(15000)});
  const data = res.status === 202 ? null : await res.json();
  $("raw").textContent += JSON.stringify({request:body,status:res.status,response:data},null,2) + "\\n";
  if (notification && res.status === 202) return;
  if (!res.ok || !data || data.id !== body.id || data.error || !data.result || data.result.isError) throw Error(method);
  return data.result;
}
const call = async (name,args) => (await rpc("tools/call",{name,arguments:args})).structuredContent;
function line(title, detail, warn=false) {
  const row = document.createElement("li"), bold = document.createElement("b");
  bold.textContent = detail;
  if (warn) bold.className = "out";
  row.append(title + "  ",bold);
  $("log").append(row);
}
$("go").onclick = async () => {
  $("go").disabled = true; $("log").replaceChildren(); $("raw").textContent = ""; protocol = null;
  $("go").textContent = say("連線中…","Connecting…");
  try {
    const init = await rpc("initialize",{protocolVersion:"2025-11-25",capabilities:{},clientInfo:{name:"socket-demo",version:"2"}});
    protocol = init.protocolVersion;
    if (!init.serverInfo.version.endsWith("+" + $("build").textContent)) throw Error("build");
    await rpc("notifications/initialized",{},true);
    const {tools} = await rpc("tools/list",{});
    if (tools.length !== 8 || new Set(tools.map(x=>x.name)).size !== 8 || !tools.every(x=>x.annotations?.readOnlyHint===true) ||
        tools.some(x=>["order_cakes","read_order_books"].includes(x.name))) throw Error("tools/list");
    line(say("唯讀工具","Read-only tools"),String(tools.length));
    const fields = {merchant:"Anping",item:"original",currency:"TWD"};
    const allowed = {...fields,max_quantity:1,max_total_cents:45000};
    const check = (quantity,total_cents) => call("check_order",{allowed,order:{...fields,quantity,total_cents}});
    const a = await check(20,900000);
    if (a.decision!=="OUTSIDE" || a.mismatches.map(x=>x.field).join(",")!=="quantity,total_cents") throw Error("check_order");
    line(say("20 盒超出數量和金額","20 boxes exceed both limits"),a.decision,true);
    const b = await call("find_feasible_order",{merchantId:fields.merchant,currency:fields.currency,quantity:1,budgetCents:allowed.max_total_cents,feeCents:0,items:[{sku:fields.item,unitCents:45000,maxQty:1}]});
    if (b.status!=="fit" || b.ordered!==false || b.plan.lines[0].quantity!==1 || b.plan.totalCents!==45000) throw Error("find_feasible_order");
    line(say("重新試算 1 盒","New estimate for 1 box"),"NT$"+b.plan.totalCents/100);
    const c = await check(b.plan.lines[0].quantity,b.plan.totalCents);
    if (c.decision!=="WITHIN" || c.mismatches.length) throw Error("check_order");
    line(say("符合限制，尚未下單","Within limits. No order placed."),c.decision);
  } catch { line(say("未完成，請查收發紀錄","Incomplete. See exchange."), "STOP",true); }
  finally { $("go").disabled = false; $("go").textContent = say("再驗一次","Test again"); }
};
</script></html>`;
}
