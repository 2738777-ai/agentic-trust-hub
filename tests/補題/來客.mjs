// 補題：來的是誰、送來的東西多大（worker/來客.js）
// 守：4812173c 193322c8 a61036d9 52615a59 94a2cd63 2af65a90 d77d376d 732f6f08 d0e2d01d
import { strict as assert } from "node:assert"; import { 算同一人, 讀本體 } from "../../worker/來客.js";
const 址 = "2001:db8:1:2::1%";                                                       // 後面接介面名稱，合法但可以很長
assert.equal(算同一人(址 + "a".repeat(80)), null, "太長的位址當成沒有位址");
assert.equal(算同一人(址 + "a".repeat(60 - 址.length)), "2001:db8:1:2::/64", "剛好 60 個字還算數");
assert.equal(算同一人("255.0.0.255"), "255.0.0.255", "255 是合法的數字"); assert.equal(算同一人("256.0.0.1"), null);
assert.equal(算同一人("::1:2:3"), "0:0:0:0::/64", "前面都是 0、但不是包著 IPv4 的，照一戶算");
// 假的請求：記下有沒有真的去讀
const 請 = (長度, 塊們) => { let 讀了 = 0, 關了 = 0; return { 讀了: () => 讀了, 關了: () => 關了, headers: { get: () => 長度 }, body: 塊們 && { cancel: async () => { 關了++; }, getReader: () => ({ read: async () => (讀了 < 塊們.length ? { done: false, value: new Uint8Array(塊們[讀了++]).fill(97) } : { done: true }), cancel: async () => { 關了++; } }) } }; };
{ const r = 請("11", [5]); assert.equal(await 讀本體(r, 10), null); assert.equal(r.讀了(), 0, "標頭就說太大，一口都不讀"); assert.equal(r.關了(), 1); }
assert.equal(await 讀本體(請("10", [10]), 10), "a".repeat(10), "剛好到上限可以");
assert.equal(await 讀本體(請(null, null), 10), "", "沒有內容回空字串");
{ const r = 請(null, [6, 6, 6]); assert.equal(await 讀本體(r, 10), null); assert.equal(r.讀了(), 2, "超過就停，不讀完"); }
console.log("補題：來客 通過");
