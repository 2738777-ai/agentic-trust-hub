// 配單試算的對外入口：給別家 AI（像 Muse、Claude、ChatGPT）當連接器用。MCP、Streamable HTTP、免登入。
// Remote MCP endpoint (Streamable HTTP, stateless, no login) with ONE read-only tool.
//
// 法（測試 tests/配單.mjs）
//   一　只有一個工具，只做算術：不下單、不付款、不上網、不查庫存，也碰不到帳本、金鑰、計數器、名冊。這個檔不 import 那些東西，入口也拿不到 env。
//   二　不存任何東西。同樣的問題，永遠同樣的答案。所以不用登入，也沒有可以偷的東西。
//   三　問題大小有上限；數量和品項也有上限（在工具自己的表裡），算得再久也有底。
//   四　只報自己真的會的協定版本；別人要的版本不認得，就回自己最新的那一版，不假裝會。
//   五　別人問「要不要登入」（/.well-known/…），老實回 404「沒有這東西」。回 403 會讓連接器以為要登入，跟使用者要一個不存在的用戶端編號（2027-01-01 Muse）。
//   六　人用瀏覽器打開，給看得懂的一段話；程式用 GET 來要串流，回 405（這裡沒有串流）。
import { 讀本體 } from "./來客.js";
import { find_feasible_order, NAME, DESCRIPTION, schema } from "./配單試算.js";

export const 配單法 = { 路: "/mcp", 本體上限: 65_536, 版本們: ["2025-11-25", "2025-06-18", "2025-03-26"] };
const 工具 = { name: NAME, title: "Order planner (estimate only)", description: DESCRIPTION, inputSchema: schema, annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } };
const 共 = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, GET, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization, MCP-Protocol-Version, Mcp-Session-Id", "Cache-Control": "no-store" };
const 回 = (物, 狀態 = 200, 多 = {}) => new Response(JSON.stringify(物), { status: 狀態, headers: { ...共, "Content-Type": "application/json", ...多 } });
const 錯 = (id, code, message, 狀態 = 200) => 回({ jsonrpc: "2.0", id, error: { code, message } }, 狀態);
const 給人看 = "配單試算正在運作。這個網址是給 AI 當連接器用的：類型選遠端 MCP（Streamable HTTP），不用登入，不用用戶端編號。它只算「這個預算、這個數量，怎麼配」，不下單、不付款、不存資料。\n\nThe order planner is running. Add this address to your AI as a remote MCP server (Streamable HTTP). No login, no client ID. It only calculates: no orders, no payments, nothing stored.\n";

/** 不是這裡的路就回 null。故意只收請求和路，不收 env（法一） */
export async function 配單關卡(請求, 路) {
  if (路.startsWith("/.well-known/")) return 請求.method === "OPTIONS" ? new Response(null, { status: 204, headers: 共 }) : 回({ error: "not_found", note: "No login is needed on this server." }, 404);   // 法五
  if (路 !== 配單法.路) return null;
  if (請求.method === "OPTIONS") return new Response(null, { status: 204, headers: 共 });
  if (請求.method === "GET" && (請求.headers.get("Accept") ?? "").includes("text/html")) return new Response(給人看, { headers: { ...共, "Content-Type": "text/plain; charset=utf-8" } });   // 法六
  if (請求.method !== "POST") return 回({ error: "POST only" }, 405, { Allow: "POST, OPTIONS" });
  const 原文 = await 讀本體(請求, 配單法.本體上限);   // 法三
  if (原文 === null) return 回({ error: "Too large" }, 413);
  let p; try { p = JSON.parse(原文); } catch { return 錯(null, -32700, "Parse error", 400); }
  const 有號 = p && typeof p === "object" && (typeof p.id === "string" || Number.isInteger(p.id));
  if (!p || typeof p !== "object" || Array.isArray(p) || p.jsonrpc !== "2.0") return 錯(有號 ? p.id : null, -32600, "Invalid request", 400);
  if (typeof p.method !== "string") return "result" in p || "error" in p ? new Response(null, { status: 202, headers: 共 }) : 錯(有號 ? p.id : null, -32600, "Invalid request", 400);
  if (!("id" in p)) return new Response(null, { status: 202, headers: 共 });   // 通知：收到就好
  if (!有號) return 錯(null, -32600, "Invalid request", 400);
  const 答 = (result) => 回({ jsonrpc: "2.0", id: p.id, result });
  switch (p.method) {
    case "initialize": { const 要 = p.params?.protocolVersion; return 答({ protocolVersion: 配單法.版本們.includes(要) ? 要 : 配單法.版本們[0], capabilities: { tools: {} }, serverInfo: { name: "universal-socket-order-planner", title: "Order planner (estimate only)", version: "1.0.0" }, instructions: "Estimate only. This server cannot order, pay, or look anything up. Amounts are integer hundredths (10000 means 100.00). If a fee is unknown, leave it out and ask the user; never assume zero." }); }   // 法四
    case "ping": return 答({});
    case "tools/list": return 答({ tools: [工具] });
    case "tools/call": {
      if (p.params?.name !== NAME) return 錯(p.id, -32602, "Unknown tool");
      const 果 = find_feasible_order(p.params.arguments);
      return 答({ content: [{ type: "text", text: JSON.stringify(果) }], structuredContent: 果, isError: 果.status === "invalid_input" });
    }
    default: return 錯(p.id, -32601, "Method not found");
  }
}
