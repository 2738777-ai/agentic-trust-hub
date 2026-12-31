// 七層樓：法寫在 web/七層樓.mjs。把每一種帳都排一遍（窮舉），一條一條咬。
import assert from "node:assert/strict"; import { 點燈, 先看 } from "../web/七層樓.mjs"; import { 帳法, 內容表 } from "../worker/帳本.js";
let 過 = 0, 錯 = 0; const 試 = (名, f) => { try { f(); 過++; console.log("通過", 名); } catch (e) { 錯++; console.log("失敗", 名, e.message.slice(0, 300)); } };
const 筆 = (k, d, 狀態 = "same") => ({ k, d: 內容表[k](d), 狀態 }), 對 = (們, 一樣 = 們.every((x) => x.狀態 === "same"), 沒回話 = 0) => ({ 列: 們.map(({ k, d, 狀態 }, i) => { const r = { n: i + 1, kind: k, data: d }; return { n: i + 1, 客: 狀態 === "customer_missing" || 狀態 === "shop_extra" ? null : r, 店: 狀態 === "shop_missing" ? null : r, 狀態 }; }), 一樣, 壞: 們.flatMap((x, i) => (x.狀態 === "same" ? [] : [i + 1])), 沒回話 });
const 准 = 筆("allow", { item: "original", boxes: 1 }), 問 = (p = "courier_desk", v = "GREEN", ran = true) => 筆("asked", { partner: p, verdict: v, ran }), 停 = (a) => 筆("stopped", { amount: a }), 付 = (b = 1, item = "original") => 筆("paid", { item, boxes: b, order: "order-000001" }), 單 = (boxes = 1, item = "original") => ({ item, boxes, payee: 帳法.收款人 }), 燈 = (r) => r.map((x) => x.燈).join("");
試("還沒准：沒有樓", () => assert.equal(點燈(對([])), null));
試("剛准：只有 1 樓和 7 樓有證據", () => assert.equal(燈(點燈(對([准]))), "綠灰灰灰灰灰綠"));
試("正常買：七層都綠，先看 6 樓", () => { const r = 點燈(對([准, 問(), 付()]), 單()); assert.equal(燈(r), "綠綠綠綠綠綠綠"); assert.equal(先看(r), 6); assert.match(r[5].句[0], /收到 NT\$450/); assert.match(r[6].句[0], /不代表已經付錢/); assert.match(r[1].句[0], /不保證它說的是真話/); });
試("被騙買 20 盒（正式站 12/31 那次）：2 樓黃、5 樓紅，先看 5 樓", () => { const r = 點燈(對([准, 問("courier_desk_tampered"), 停(9000)]), 單(20)); assert.equal(燈(r), "綠黃綠綠紅灰綠"); assert.equal(先看(r), 5); assert.match(r[4].句[0], /450.*9,000.*一毛都沒付/); });
試("重新整理：單子沒了，3、4 樓變灰，5 樓靠帳本還是紅", () => assert.equal(燈(點燈(對([准, 問("courier_desk_tampered"), 停(9000)]))), "綠黃灰灰紅灰綠"));
試("換成綜合口味、一樣 450 元：3 樓紅", () => assert.equal(點燈(對([准, 問(), 停(450)]), 單(1, "mixed"))[2].燈, "紅"));
試("網站沒過檢查：2 樓紅", () => assert.equal(點燈(對([准, 問("harbor_mirror", "DENY", false)]))[1].燈, "紅"));
試("買完又想付：只算一次，講出後來擋下", () => { const r = 點燈(對([准, 問(), 付(), 停(450)]), 單()); assert.equal(r[5].燈, "綠"); assert.match(r[5].句[0], /又想付/); });
試("上一次買賣不會混進這一次", () => assert.equal(燈(點燈(對([准, 問("courier_desk_tampered"), 停(9000), 准]))), "綠灰灰灰灰灰綠"));
試("刪掉店家那筆成交：5、6 樓照客人那本，7 樓紅", () => assert.equal(燈(點燈(對([准, 問(), { ...付(), 狀態: "shop_missing" }]), 單())), "綠綠綠綠綠綠紅"));
試("駭客在店家多塞一筆成交：不算數，7 樓紅", () => { const r = 點燈(對([准, { ...付(), 狀態: "shop_extra" }])); assert.equal(r[5].燈, "灰"); assert.equal(r[6].燈, "紅"); });
試("連不上店家：7 樓灰；沒收到回話：7 樓黃", () => { assert.equal(點燈(對([准], null))[6].燈, "灰"); assert.equal(點燈(對([准], true, 1))[6].燈, "黃"); });
試("壞掉的單（沒有這種貨、盒數不是整數）：當作沒看到", () => { for (const x of [{ item: "constructor", boxes: 1 }, { item: "original", boxes: "1" }, {}]) assert.equal(點燈(對([准]), x)[4].燈, "灰"); });
試("法七 先亂下 20 盒，再補一張正常的：5 樓洗不成綠的", () => { for (const r of [點燈(對([准, 問(), 停(9000), 停(450)]), [單(20), 單()]), 點燈(對([准, 問()]), [單(20), 單()]), 點燈(對([准, 問(), 停(450)]), [單(1, "mixed"), 單(20)])]) { assert.equal(r[4].燈, "紅"); assert.equal(r[1].燈, "黃"); } assert.equal(點燈(對([准, 停(450)]), [單(1, "mixed"), 單()])[2].燈, "紅"); });
試("先亂下、後來照准的買到：付的是對的，5 樓綠，但講出來；2 樓黃", () => { const r = 點燈(對([准, 問(), 停(9000), 付()]), [單(20), 單()]); assert.equal(燈(r), "綠黃綠綠綠綠綠"); assert.match(r[4].句[0], /另外想付 NT\$9,000/); });
試("窮舉：每一種帳都守法", () => {
  const 事 = [問(), 問("courier_desk_tampered"), 問("harbor_mirror", "DENY", false), 停(null), 停(450), 停(9000), 付(), 付(2), 付(1, "mixed")], 狀 = ["same", "shop_missing", "shop_changed", "customer_missing", "customer_changed", "shop_extra", "different"], 單們 = [null, 單(), 單(20), 單(1, "mixed"), [單(20), 單()], [單(1, "mixed"), 單()]]; let 數 = 0;
  const 串 = [[]]; for (const a of 事) { 串.push([a]); for (const b of 事) { 串.push([a, b]); for (const c of 事) 串.push([a, b, c]); } }
  for (const s of 串) for (const z of s.length ? 狀 : ["same"]) for (const 張 of 單們) for (const 線 of [0, 1, null]) {
    const 們 = [准, ...s.slice(0, -1), ...(s.length ? [{ ...s.at(-1), 狀態: z }] : [])], 一樣 = 線 === null ? null : 們.every((x) => x.狀態 === "same"), r = 點燈(對(們, 一樣, 線 ?? 0), 張); 數++;
    const 算 = 們.slice(1).filter((x) => !["shop_extra", "different"].includes(x.狀態)), 付們 = 算.filter((x) => x.k === "paid"), 停們 = 算.filter((x) => x.k === "stopped" && x.d.amount != null), 說 = JSON.stringify(們.map((x) => [x.k, x.d, x.狀態])) + JSON.stringify(張) + 燈(r);
    assert.equal(r.length, 7); for (const x of r) { assert.ok("綠黃紅灰".includes(x.燈), 說); for (const t of [...x.句, ...x.詞, ...x.名]) assert.ok(typeof t === "string" && t && !/undefined|NaN|null|object/.test(t), 說); assert.ok(!/[\u4e00-\u9fff]/.test(x.句[1] + x.詞[1]), 說); }
    if (一樣 === null) assert.equal(r[6].燈, "灰", 說); else if (!一樣) assert.equal(r[6].燈, "紅", 說); else assert.equal(r[6].燈, 線 ? "黃" : "綠", 說);                         // 法五
    if (!算.some((x) => x.k === "asked")) assert.equal(r[1].燈, "灰", 說); if (!付們.length) assert.equal(r[5].燈, "灰", 說); if (!付們.length && !張) assert.equal(r[2].燈 + r[3].燈, "灰灰", 說);   // 法二
    const 張們 = [張 ?? []].flat(); if (!付們.length && (停們.some((x) => x.d.amount !== 450) || 張們.some((x) => x.boxes !== 1))) assert.equal(r[4].燈, "紅", 說);                                                       // 法三：不管 2 樓怎麼說
    if (r[1].燈 === "綠") assert.ok(!停們.some((x) => x.d.amount !== 450) && !張們.some((x) => x.boxes !== 1 || x.item !== "original"), 說);                                        // 法四
    if (付們.length > 1) assert.equal(r[5].燈, "紅", 說); if (付們.length && (付們.at(-1).d.boxes !== 1)) assert.equal(r[4].燈, "紅", 說);
  } console.log("  窮舉", 數, "種"); });
console.log(`七層樓：${過} 過、${錯} 錯`); process.exit(錯 ? 1 : 0);
