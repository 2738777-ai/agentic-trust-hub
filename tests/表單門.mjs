// 表單門測試：法典窮舉、每一關、真的 HTTP 示範部落格
import { 窮舉檢查 } from "../core/翻譯器.mjs"; import { 開表單門, 整理信箱, 讀表單法典 } from "../door/表單門.mjs"; import { 開部落格 } from "../door/示範部落格.mjs";
let 過 = 0, 錯 = 0; const 驗 = (c, n) => { c ? 過++ : 錯++; console.log((c ? "通過 " : "失敗 ") + n); }; const 鑰 = "x".repeat(32);
{ const r = 窮舉檢查(讀表單法典()); 驗(r.違反.length === 0, `表單門法典：${r.組合數} 種組合窮舉，沒有違反`); }
驗(["V.ic.Tim+a@Gmail.com", "victim@googlemail.com", " victim+9@gmail.com "].every((x) => 整理信箱(x) === "victim@gmail.com") && 整理信箱("a.b@x.tw") === "a.b@x.tw" && [null, "a", "a@b", "a@b.c\nBcc: x@y.z", "<a@b.cc>", "+a@b.cc"].every((x) => 整理信箱(x) === null), "信箱整理：變花樣算同一個人；夾帶換行、怪寫法不收");
let 時 = 1_800_000_000; const 開 = (設定) => 開表單門({ 密鑰: 鑰, 現在: () => 時, 設定 });
{ const g = 開(), 送 = (票, 信箱 = "a@x.tw", 表 = "訂閱") => g.送({ 表, 票, 信箱 }); const t = g.發票("訂閱");
  驗((await 送(null)).決定 === "拒" && (await 送("a.b.c.d")).決定 === "拒" && (await 送(t.slice(0, -2) + "xx")).決定 === "拒", "沒票、假票、改過的票：不收");
  驗((await 送(g.發票("聯絡"))).理由[0] === "別張表的票", "A 的票拿去 B：不收"); 驗((await 送(t)).寄, "正常的票：寄"); 驗((await 送(t, "b@x.tw")).理由[0] === "用過的票", "同一張票用第二次：不收");
  { const u = g.發票("訂閱"); 時 += 86401; 驗((await 送(u, "c@x.tw")).理由[0] === "過期的票", "過期的票：不收"); }
  const 再 = await 送(g.發票("訂閱"), "A+z@x.tw"), 新 = await 送(g.發票("訂閱"), "d@x.tw"); 驗(!再.寄 && 再.決定 === "黃" && 再.說[0] === 新.說[0], "同一個人七天內第二次：不寄，畫面說的跟第一次一模一樣（試不出誰訂過）");
  時 += 7 * 86400; 驗((await 送(g.發票("訂閱"))).寄, "過了七天：可以再寄"); }
{ const g = 開(); let 寄 = 0, 請 = 0; for (let i = 0; i < 200; i++) { const r = await g.送({ 表: "訂閱", 票: g.發票("訂閱"), 信箱: `v${i}@x.de` }); 寄 += r.寄; 請 += r.決定 === "待審"; 時 += 60; } 驗(寄 === 6 && 請 === 194, `突然爆量：寄 ${寄} 封就停，其他請本人寄信來`);
  時 += 2 * 86400; 驗((await g.送({ 表: "訂閱", 票: g.發票("訂閱"), 信箱: "v199@x.de" })).寄, "爆量時沒寄到的人，過後可以正常訂"); }
{ const g = 開(), 日寄 = []; for (let d = 0; d < 30; d++) { let n = 0; for (let i = 0; i < 100; i++) { n += (await g.送({ 表: "訂閱", 票: g.發票("訂閱"), 信箱: `w${d}_${i}@x.de` })).寄; 時 += 800; } 時 += 86400 - 80000; 日寄.push(n); } 驗(Math.max(...日寄) <= 6 && 日寄.reduce((a, b) => a + b) <= 60, `機器人天天頂滿三十天：上限養不大（最多一天 ${Math.max(...日寄)} 封、共 ${日寄.reduce((a, b) => a + b)} 封）`); }
{ const g = 開(); let 寄 = 0; for (let i = 0; i < 40; i++) { const r = await g.送({ 表: "訂閱", 票: g.發票("訂閱"), 信箱: `fan${i}@gmail.com` }); 寄 += r.寄; if (r.寄) await g.按了確認(r.確認碼); 時 += 120; } 驗(寄 === 40, "文章被轉貼，四十個真人都有按確認：一個都沒擋"); }
{ const g = 開(); let 陌 = 0; for (let i = 0; i < 400; i++) { const 自 = i % 2, r = await g.送({ 表: "訂閱", 票: g.發票("訂閱"), 信箱: 自 ? `m${i}@evil.test` : `v${i}@x.de` }); if (自 && r.寄) await g.按了確認(r.確認碼); if (!自) 陌 += r.寄; 時 += 60; } 驗(陌 <= 9, `壞人用自己的網域生信箱、自己按確認：同網域只算 3 個，陌生人只收到 ${陌} 封`); }
{ const g = 開(), r = await g.送({ 表: "訂閱", 票: g.發票("訂閱"), 信箱: "a@x.tw" }), 壞 = await g.按了確認(r.確認碼.slice(0, -2) + "xx"), 票當碼 = await g.按了確認(g.發票("訂閱")), 沒認 = await g.送({ 表: "聯絡", 票: g.發票("聯絡"), 信箱: "a@x.tw" }); await g.按了確認(r.確認碼); const 認了 = await g.送({ 表: "聯絡", 票: g.發票("聯絡"), 信箱: "a@x.tw" }), 又 = await g.送({ 表: "聯絡", 票: g.發票("聯絡"), 信箱: "a@x.tw" }); 驗(!壞.確認 && !票當碼.確認 && !沒認.寄 && 認了.寄 && !又.寄, "按過確認的人：訂閱之後可以再留言，每張表各一封；假的確認碼不算"); }
{ const g = 開(), t = g.發票("訂閱"); const r = await Promise.all(Array.from({ length: 20 }, () => g.送({ 表: "訂閱", 票: t, 信箱: "r@x.tw" }))); 驗(r.filter((x) => x.寄).length === 1, "同一張票同時送二十次：只寄一封"); }
{ const g = 開(); const r = await Promise.all(Array.from({ length: 80 }, (_, i) => g.送({ 表: "訂閱", 票: g.發票("訂閱"), 信箱: `p${i}@x.de` }))); const n = r.filter((x) => x.寄).length; 驗(n === 6, `八十個不同信箱同時送：只寄 ${n} 封`); }
{ const g = 開表單門({ 密鑰: 鑰, 帳: { 用票() { throw Error("壞了"); } } }); 驗(!(await g.送({ 表: "訂閱", 票: g.發票("訂閱"), 信箱: "a@x.tw" })).寄, "資料庫壞了：不寄"); let 丟 = false; try { 開表單門({ 密鑰: "短" }); } catch { 丟 = true; } 驗(丟, "密鑰太短：不開門"); 驗(g.本人來信({ 寄件人: "a@x.tw", 驗證: "pass" }).算本人 && !g.本人來信({ 寄件人: "a@x.tw", 驗證: "fail" }).算本人, "本人來信：沒通過郵件驗證不算"); }
for (const 有門 of [false, true]) { const b = await 開部落格({ 埠: 0, 有門 }), 站 = `http://127.0.0.1:${b.埠}`, 送 = (表, 體) => fetch(`${站}/${encodeURIComponent(表)}`, { method: "POST", body: new URLSearchParams(體) }), 拿 = async (路) => (await (await fetch(站 + 路)).text()).match(/name="ticket" value="([^"]+)"/)[1];
  for (let i = 0; i < 30; i++) await 送("訂閱", { email: `v${i}@x.de` }); const 直 = b.寄件匣.length; const A = await 拿("/" + encodeURIComponent("聯絡")); await 送("訂閱", { email: "z@x.de", ticket: A }); const 跨 = b.寄件匣.length - 直; const r = await 送("訂閱", { email: "real@x.tw", ticket: await 拿("/") });
  驗(有門 ? 直 === 0 && 跨 === 0 && r.status === 200 && b.寄件匣.join() === "real@x.tw" : 直 === 30 && 跨 === 1, 有門 ? "示範部落格（有門）：直接打 30 筆 0 封，A 票去 B 0 封，真人 1 封" : "示範部落格（沒門）：直接打 30 筆就寄了 30 封"); if (有門) { const 連 = b.確認信[0].連結, 開 = await fetch(站 + 連), 按 = (碼) => fetch(站 + "/" + encodeURIComponent("確認"), { method: "POST", body: new URLSearchParams({ code: 碼 }) }), 碼 = 連.split("code=")[1]; 驗((await 開.text()).includes("<button") && (await 按(碼 + "x")).status === 403 && (await 按(碼)).status === 200, "示範部落格：確認信的連結打開只看到按鈕，按下去才算"); } b.關(); }
console.log(`表單門：${過} 過、${錯} 錯`); process.exit(錯 ? 1 : 0);
