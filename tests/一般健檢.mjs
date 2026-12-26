// 一般網站健檢測試：法典、每一條判法、不冤枉、故意寫壞的網頁不會卡死
import { 一般健檢, 切標籤 } from "../core/一般健檢.mjs"; import { 一般法典, 一般修法 } from "../core/一般健檢法典.mjs";
let 過 = 0, 錯 = 0; const 驗 = (c, n) => { c ? 過++ : 錯++; console.log((c ? "通過 " : "失敗 ") + n); }; const 站 = "https://blog.test/", 查 = (h, u = 站) => 一般健檢(`<!doctype html><html><body>${h}</body></html>`, u), 碼 = (h, u) => { const r = 查(h, u); return Object.fromEntries(r.結果.map((x) => [x.id, x.細.map((y) => y.碼.split(".")[1])])); }, 級 = (h, id) => 查(h).結果.find((x) => x.id === id).級;
驗(一般法典.length === 7 && Object.values(一般修法).every((x) => x.length === 2 && x.every(Boolean)), "七條都在，修法中英都有");
驗(查("<p>hi</p>").結果.every((x) => ["PASS", "INFO", "UNKNOWN"].includes(x.級)), "普通一頁：沒有紅、沒有黃");
驗(碼(`<form action="/sub"><input type=email name=email></form>`).G6[0] === "看不到" && 級(`<form action="/sub"><input type=email name=email></form>`, "G6") === "UNKNOWN", "訂閱表單看不到防護：只說判斷不了，不說不安全");
驗(["<div class=cf-turnstile data-sitekey=x></div>", "<script src='https://www.google.com/recaptcha/api.js'></script>"].every((c) => 碼(`${c}<form action="/s"><input type=email name=e></form>`).G6[0] === "看得到") && 碼(`<form action="/s"><input type=email name=e><input name=honeypot></form>`).G6[0] === "看得到" && 碼(`<form action="/s"><input type=email name=e><input type=hidden name=csrf_token value=1></form>`).G6[0] === "看得到", "驗證碼、陷阱欄位、通行票都認得");
驗(碼(`<p>recaptcha 是什麼？文章裡提到不算</p><form action="/s"><input type=email name=e></form>`).G6[0] === "看不到", "文章裡提到驗證碼，不算有裝");
驗(碼(`<script src="https://cdn.jsdelivr.net/ghost/portal@~2.1/umd/portal.min.js" data-ghost="https://blog.test/"></script>`).G6[0] === "看不到", "Ghost 的訂閱視窗是程式畫的，也認得");
驗(碼(`<form action="http://blog.test/x" method=post><input name=a></form>`).G7.includes("http") && 碼(`<form method=get action="/l"><input type=password name=p></form>`).G7.includes("密碼寫網址") && 碼(`<form><input name=u><input type=password name=p></form>`).G7.includes("沒寫方法") && 碼(`<form method=post action="https://evil.test/"><input type=password name=p></form>`).G7.includes("密碼外站"), "表單送去 http、密碼寫進網址、沒寫 method、密碼送別家：分得出輕重");
驗(碼(`<form action="https://x.us1.list-manage.com/subscribe" method=post><input type=email name=EMAIL></form>`).G7[0] === "外站" && 級(`<form action="https://x.us1.list-manage.com/subscribe" method=post><input type=email name=EMAIL></form>`, "G7") === "INFO", "送到代收服務：只提醒，不打紅");
驗(碼(`<form action="/" role=search><input name=s></form>`).G6[0] === "沒表單", "搜尋框不算會寄信的表單");
驗(碼(`<!-- <form action="http://a.test"><input type=password></form> --><script>var x='<form action="http://a.test"><input type=password></form>'</script>`).G5[0] === "沒有", "註解和程式裡的字，不當成表單");
驗(碼(`<script src="https://cdn.jsdelivr.net/npm/vue@latest"></script>`).G3[0] === "沒鎖" && 碼(`<script src="https://cdn.jsdelivr.net/npm/vue@3.4.1/dist/vue.js"></script>`).G3[0] === "沒驗" && 碼(`<script src="https://cdn.jsdelivr.net/npm/vue@3.4.1/dist/vue.js" integrity="sha384-x"></script>`).G3[0] === "好", "外站程式：沒鎖版本、沒驗證碼、都好，三種分開");
{ const k = "AKIA" + "ABCDEFGHIJKLMNOP", r = JSON.stringify(查(`<script>k="sk-ant-api03-${"a".repeat(40)}"</script>`)); 驗(級(`<script>k="sk-ant-api03-${"a".repeat(40)}"</script>`, "G2") === "FAIL" && !r.includes("a".repeat(20)) && k, "金鑰找得到，而且畫面上是遮住的"); }
驗(一般健檢("只是一段字", 站).錯誤 && 一般健檢("<p>x</p>", "javascript:alert(1)").錯誤, "貼錯東西、怪網址：說清楚，不亂判");
{ const 大 = 200000, 慢們 = ["<script>", "<form ", "<form>", "<!--", '<form "', "<style>", "<input ", "<a b=", "</form"].map((x) => { const t = performance.now(); 一般健檢("<p>" + x.repeat(大 / x.length), 站); return performance.now() - t; }); 驗(Math.max(...慢們) < 1500, `故意寫壞的網頁：最慢 ${Math.round(Math.max(...慢們))} 毫秒，不會卡死`); }
驗(切標籤(`<a title="x > y" href=/z>q</a>`)[0].屬.href === "/z", "引號裡的大於符號不會切錯");
console.log(`一般健檢：${過} 過、${錯} 錯`); process.exit(錯 ? 1 : 0);
