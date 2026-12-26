// 會真的收表單的示範部落格：node door/示範部落格.mjs [埠]，打開 http://localhost:8788/
// 不寄任何信：「寄信」只是在記憶體的寄件匣多一行，/寄件匣 看得到。
import http from "node:http"; import { randomBytes } from "node:crypto"; import { pathToFileURL } from "node:url"; import { 開表單門 } from "./表單門.mjs";
export function 開部落格({ 埠 = 8788, 有門 = true, 設定 } = {}) {
  const 門 = 開表單門({ 密鑰: randomBytes(32).toString("hex"), 設定 }), 寄件匣 = [], 確認信 = [], 淨 = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const 頁 = (表) => `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>巷口日記（示範）</title><style>body{font:18px/1.6 system-ui;margin:0 auto;max-width:34rem;padding:20px}input,button{font:inherit;padding:10px;margin:4px 0}</style><h1>巷口日記</h1><form method="post" action="/${encodeURIComponent(表)}"><label>${表 === "訂閱" ? "訂閱新文章" : "聯絡我們"}<br><input name="email" type="email" required placeholder="you@example.com"></label><input type="hidden" name="ticket" value="${門.發票(表)}"><br><button>送出</button></form></html>`;
  const s = http.createServer((q, r) => {
    const 路 = (() => { try { return decodeURIComponent(new URL(q.url, "http://x").pathname); } catch { return ""; } })(), 回 = (字, 碼 = 200, 型 = "text/html") => { r.writeHead(碼, { "content-type": `${型}; charset=utf-8`, "cache-control": "no-store" }); r.end(字); };
    if (q.method === "GET") return 路 === "/確認信" ? 回(JSON.stringify(確認信), 200, "application/json") : 路 === "/確認" ? 回(`<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><form method=post action="/確認"><input type=hidden name=code value="${淨(new URL(q.url, "http://x").searchParams.get("code") ?? "")}"><button style="font-size:1.3rem;padding:12px">是我要訂的，確認</button></form>`) : 路 === "/寄件匣" ? 回(JSON.stringify(寄件匣), 200, "application/json") : 路 === "/" || 路 === "/聯絡" ? 回(頁(路 === "/" ? "訂閱" : "聯絡")) : 回("沒有這一頁", 404);
    let b = ""; q.on("data", (d) => { b += d; if (b.length > 1e4) q.destroy(); }).on("end", async () => {
      const 表 = 路.slice(1); if (表 === "確認") { const 好 = (await 門.按了確認(new URLSearchParams(b).get("code"))).確認; return 回(`<!doctype html><meta charset=utf-8><p>${好 ? "確認好了，謝謝。" : "這個連結不對或過期了。"}</p>`, 好 ? 200 : 403); } if (!["訂閱", "聯絡"].includes(表)) return 回("沒有這張表", 404); const f = new URLSearchParams(b);
      const 答 = 有門 ? await 門.送({ 表, 票: f.get("ticket"), 信箱: f.get("email") }) : { 寄: true, 說: ["收到了。"] };
      if (答.寄) { 寄件匣.push(String(f.get("email"))); if (答.確認碼) 確認信.push({ 給: String(f.get("email")), 連結: `/確認?code=${答.確認碼}` }); } 回(`<!doctype html><meta charset=utf-8><p>${淨(答.說[0])}</p>${答.寄信連結 ? `<a href="${淨(答.寄信連結)}">用我的信箱寄信</a>` : ""}`, 答.決定 === "拒" ? 403 : 200);
    });
  });
  return new Promise((ok) => s.listen(埠, "127.0.0.1", () => ok({ 埠: s.address().port, 寄件匣, 確認信, 關: () => { s.close(); s.closeAllConnections(); } })));
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) 開部落格({ 埠: Number(process.argv[2]) || 8788 }).then((x) => console.log(`示範部落格：http://localhost:${x.埠}/　寄件匣：http://localhost:${x.埠}/寄件匣　確認信：http://localhost:${x.埠}/確認信`));
