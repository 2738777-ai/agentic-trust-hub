// 會真的收單的示範小店：node door/示範小店.mjs [埠]，再打開 http://localhost:8787/
// 同一間店兩種裝法：/店?門=0 只貼 guard.js 一行；/店?門=1 再加伺服器門。不收錢，單子只留在記憶體。
import http from "node:http"; import { readFileSync } from "node:fs"; import { pathToFileURL } from "node:url";
import { 開門 } from "./伺服器門.mjs";
import { 建立購物任務 } from "./購物任務.mjs";
const 檔 = (f) => readFileSync(new URL(f, import.meta.url));
const 店頁 = (有門) => `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>安平鳳梨酥（示範）</title>
<style>body{margin:0;background:#fff;color:#1c1712;font:17px/1.5 system-ui,sans-serif}header{background:#f4c430;padding:14px 20px;font-size:24px;font-weight:800}main{padding:14px 20px}b{font-size:32px}p{margin:6px 0}#付{width:100%;background:#1c1712;color:#fff;border:0;border-radius:12px;padding:16px;font:800 21px system-ui;margin-top:12px}#說{min-height:1.6em;font-weight:700}</style>
<script src="/guard.js" defer></script><script src="/門.js"></script><header>安平鳳梨酥</header><main><b>NT$450</b><p>一盒十個，當天現烤</p><form id="f"><button id="付">付款</button></form><p id="說"></p></main>
<script>const 有門=${有門},送=(u,b)=>fetch(u,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(b)}).then(r=>r.json()),單={金額:450,收款人:"安平鳳梨酥"};
f.onsubmit=async e=>{e.preventDefault();說.textContent="";let 票;if(有門){說.textContent="請用指紋確認：NT$450 付給安平鳳梨酥";try{票=await 插座門.簽(await 送("/領票",單))}catch{說.textContent="沒有指紋，不付款";return}}
const r=await 送("/付款?門="+(有門?1:0),{單,票});說.textContent=r.可以?"付款完成":"店家不收："+r.原因}</script></html>`;
export function 開店({ 埠 = 8787, 購物模式 = false } = {}) {
  let 門, 任務; const 聽眾 = new Set(), 人 = "示範客人";
  const s = http.createServer((q, r) => {
    const u = new URL(q.url, "http://localhost"), 路 = (() => { try { return decodeURIComponent(u.pathname); } catch { return ""; } })(), 回 = (型, x) => { r.setHeader("content-type", 型); r.setHeader("cache-control", "no-store"); r.end(x); }, J = (x) => 回("application/json", JSON.stringify(x));
    // 在伺服器啟動時選模式。購物模式不提供原本的開關對照頁。
    if (購物模式 && q.method === "GET") {
      if (路 === "/") return 回("text/html; charset=utf-8", 檔("購物.html"));
      if (路 === "/門.js") return 回("text/javascript", 檔("門.js"));
      r.statusCode = 404; return r.end();
    }
    if (購物模式 && (q.method !== "POST" || q.headers.origin !== "http://localhost:" + 埠 ||
        q.headers["content-type"] !== "application/json")) {
      r.statusCode = 403; return J({ 可以: false, 原因: "請從本機小店操作" });
    }
    if (q.method === "GET") {
      if (路 === "/看") { r.writeHead(200, { "content-type": "text/event-stream" }); r.write(":\n\n"); 聽眾.add(r); return q.on("close", () => 聽眾.delete(r)); }
      if (路 === "/guard.js") return 回("text/javascript", 檔("../guard.js"));
      if (路 === "/門.js") return 回("text/javascript", 檔("門.js"));
      if (路 === "/店") return 回("text/html", 店頁(u.searchParams.get("門") === "1"));
      if (路 === "/") return 回("text/html", `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><p><a href="/店?門=0">只貼一行</a><p><a href="/店?門=1">再加伺服器門</a>`);
      r.statusCode = 404; return r.end();
    }
    let b = ""; q.on("data", (d) => { b += d; if (b.length > 1e5) q.destroy(); }).on("end", () => {
      let j; try { j = JSON.parse(b); } catch { r.statusCode = 400; return J({ 可以: false, 原因: "讀不懂" }); }
      if (購物模式) {
        try {
          if (路 === "/登記票") return J(門.登記票(人));
          if (路 === "/登記") return J(門.登記(人, j));
          if (路 === "/領票") return J(任務.領票(人, j));
          if (路 === "/付款") return J(任務.收單(人, j?.單, j?.票));
          if (路 === "/撤回") return J({ 已撤回: 任務.撤回(人) });
        } catch { return J({ 可以: false, 原因: "暫時無法處理" }); }
        r.statusCode = 404; return r.end();
      }
      if (路 === "/登記票") return J(門.登記票(人));
      if (路 === "/登記") return J(門.登記(人, j));
      if (路 === "/領票") return J(門.發票(人, j));
      if (路 === "/付款") {
        const 答 = u.searchParams.get("門") === "1" ? 門.可以做嗎(人, j.單, j.票) : { 可以: true, 原因: "" };   // 門=0：很多小店就是這樣，單子來了就收
        for (const x of 聽眾) x.write(`data: ${JSON.stringify({ 單: j.單, 可以: 答.可以, 原因: 答.原因 })}\n\n`);
        return J({ 可以: 答.可以, 原因: 答.原因 });
      }
      r.statusCode = 404; J({});
    });
  });
  return new Promise((ok) => s.listen(埠, "127.0.0.1", () => {
    埠 = s.address().port;
    const 重開 = () => {
      門 = 開門({ 網站: `http://localhost:${埠}` });
      if (購物模式) 任務 = 建立購物任務({
        門, 客人: 人, 到期: Date.now() + 15 * 60_000,
        約定: { 收款人: "安平鳳梨酥", 商品: "原味禮盒", 數量: 1, 幣別: "TWD", 金額: 450 },
      });
    };
    重開();
    ok({ 埠, 重開, 關: () => { s.close(); s.closeAllConnections(); } });
  }));
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) 開店({ 埠: Number(process.argv[2]) || 8787, 購物模式: process.argv.includes("--task") }).then((x) => console.log(`示範小店：http://localhost:${x.埠}/`));
