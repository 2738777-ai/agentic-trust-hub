// 看門紀錄頁：站長開紀錄、看次數。規矩在 worker/看門法典.js。
// 私人鑰匙只在這個瀏覽器裡做、存在這個瀏覽器；看的時候放在送出去的本體裡，不進網址列、不進伺服器紀錄。
import { 套用, 選, 語 } from "./語言.mjs";
import { 看門法典 as 法 } from "../worker/看門法典.js";
import { 鑰匙變牌子 } from "../worker/看門.js";

套用({
  $標題: ["萬用插座 · 看門紀錄", "Universal Socket · Door log"], 回: ["萬用插座", "Universal Socket"], 大標: ["看門紀錄", "Door log"],
  一句: ["插座在你的網站上擋下東西時，這一頁幫你記次數。", null], 三步: ["只裝插座還看不到。先在這裡開一個紀錄，把拿到的那一行貼到你的網站，再回來看。只有你自己看得到。", null], 開鈕: ["開一個紀錄", null], 免費: ["免費、不用註冊。只記「哪一類」和「幾次」，不記網址，也不記客人的任何資料。", null],
  有鑰標: ["我已經有私人鑰匙", null], 貼鑰: ["私人鑰匙", "Private key"], 打開: ["打開", null], 重看: ["重新整理", null], 測: ["送一筆測試", null], 複製: ["複製", "Copy"],
  裝標: ["裝到你的網站", null], 裝一: ["一般網站：貼在 <code>&lt;/head&gt;</code> 前面。", null], 裝二: ["有自己 AI 店員的網站：裝插座的那一行加上 <code>alerts</code>。", null],
  存標: ["把這個私人網址存起來", null], 存: ["換手機要靠它才看得到這份紀錄。拿到的人都看得到你的次數，不要貼給別人。弄丟了就重開一個。", null], 忘: ["在這台裝置上忘掉它", null],
  懂標: ["次數看得出什麼、看不出什麼", null],
  懂: ["<p>有次數，代表插座<b>當場</b>擋下了東西。密碼早就被偷、有人已經在你的主機裡，這裡看不出來。</p><p>數字是訪客的瀏覽器回報的，貼在網頁上的牌子又是公開的，所以有人可以灌假數字。把它當門鈴，不要當證據。</p><p>有些擋廣告的工具會攔下回報，所以真的次數可能更多。</p><p>要自己打開這一頁看，不會寄信，也不會跳手機通知。日期照世界標準時間算，紀錄留 30 天。</p>", null],
});
const $ = (id) => document.getElementById(id), 服務 = "https://trust-hub-llm.2738777.workers.dev", 存鍵 = "doorlog-key", 看過鍵 = "doorlog-seen";
const 記 = { 讀: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, 寫: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* 無痕模式 */ } } };
const 說 = (...字) => { $("話").textContent = 字.length ? 選(...字) : ""; }, 元 = (標, 字, 類) => { const e = document.createElement(標); if (字 != null) e.textContent = 字; if (類) e.className = 類; return e; };
// 純文字送出：瀏覽器不必先問一次路
async function 問(路, 物) { const r = await fetch(服務 + 路, { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify(物), cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer" }); const j = await r.json().catch(() => null); return { 狀: r.status, 物: j }; }
const 錯話 = (r) => (Array.isArray(r?.物?.error) && r.物.error.length === 2 ? r.物.error.map(String) : ["連不上紀錄本，等一下再試。", "The log can't be reached. Try again in a moment."]);

let 鑰 = null, 牌 = null;
const 類表 = new Map(法.類別們.map(([k, ...x]) => [k, x])), 日字 = (今, n) => new Date(Date.parse(今 + "T00:00:00Z") - n * 864e5).toISOString().slice(0, 10);
/** 伺服器回來的列 → 畫面要的數字。放行和測試不算「擋下」 */
export function 算(物) {
  const 列 = (Array.isArray(物.rows) ? 物.rows : []).filter((x) => 類表.has(x.kind) && Number.isInteger(x.count) && x.count > 0 && /^\d{4}-\d\d-\d\d$/.test(x.day)), 擋 = 列.filter((x) => x.kind !== "ok" && x.kind !== "test"), 和 = (們) => 們.reduce((a, x) => a + x.count, 0);
  const 七 = Array.from({ length: 7 }, (_, i) => { const 日 = 日字(物.today, 6 - i); return { 日, 數: 和(擋.filter((x) => x.day === 日)) }; }), 週 = new Set(七.map((x) => x.日));
  const 類 = [...類表.keys()].map((k) => ({ k, 數: 和(列.filter((x) => x.kind === k && 週.has(x.day))) })).filter((x) => x.數), 重 = (k) => (法.要緊.includes(k) ? 0 : k === "ok" || k === "test" ? 2 : 1); 類.sort((a, b) => 重(a.k) - 重(b.k) || b.數 - a.數);
  return { 今天擋: 七[6].數, 七天擋: 和(七.map((x) => ({ count: x.數 }))), 七, 類, 急: 類.some((x) => 法.要緊.includes(x.k)), 放行: 類.find((x) => x.k === "ok")?.數 ?? 0, 全部擋: 和(擋) };
}
function 畫(物) {
  const a = 算(物), 總 = document.querySelector(".總"), 前 = Number(記.讀(看過鍵)), 多 = 記.讀(看過鍵) != null && a.全部擋 > 前 ? a.全部擋 - 前 : 0; 記.寫(看過鍵, String(a.全部擋));
  總.className = `總 ${!a.七天擋 ? "靜" : a.急 ? "急" : "有"}`;
  $("大句").textContent = a.今天擋 ? 選(`今天擋下 ${a.今天擋} 次`, `${a.今天擋} stopped today`) : a.七天擋 ? 選(`今天沒事，七天內擋下 ${a.七天擋} 次`, `Quiet today; ${a.七天擋} stopped in seven days`) : 選("這七天沒有擋下東西", "Nothing stopped in seven days");
  $("小句").textContent = [多 ? 選(`比你上次看多了 ${多} 次。`, `${多} more since you last looked.`) : "", a.放行 ? 選(`另外檢查過、放行 ${a.放行} 次。`, `${a.放行} more were checked and let through.`) : "", !a.類.length ? 選("還沒收到任何紀錄。沒有紀錄不等於安全，也可能是還沒裝好。", "No records yet. That is not proof of safety; it may not be installed.") : "", 物.full ? 選("今天記滿了，後面的沒記。", "Today's log is full, so later ones were not counted.") : ""].filter(Boolean).join(選("", " "));
  const 頂 = Math.max(1, ...a.七.map((x) => x.數)); $("七天").replaceChildren(...a.七.map((x) => { const d = 元("div", null, x.數 ? "" : "零"), h = x.數 ? Math.max(5, 64 * x.數 / 頂) : 3; const NS = "http://www.w3.org/2000/svg", s = document.createElementNS(NS, "svg"), r = document.createElementNS(NS, "rect"); s.setAttribute("viewBox", "0 0 40 64"); s.setAttribute("preserveAspectRatio", "none"); for (const [k, v] of [["x", 0], ["width", 40], ["y", 64 - h], ["height", h]]) r.setAttribute(k, v); s.append(r); d.append(元("b", String(x.數)), s, 元("span", `${Number(x.日.slice(5, 7))}/${Number(x.日.slice(8))}`)); return d; }));
  $("七天").setAttribute("aria-label", 選("七天內每天擋下的次數：", "Stopped per day: ") + a.七.map((x) => `${x.日} ${x.數}`).join(選("、", ", ")));
  $("單").replaceChildren(...a.類.map(({ k, 數 }) => { const [中, 英, 意中, 意英] = 類表.get(k), li = 元("li", null, 法.要緊.includes(k) ? "急" : ""); li.append(元("b", 選(中, 英)), 元("i", 選(`${數} 次`, `${數}`)), 元("span", 選(意中, 意英))); return li; }));
}
async function 看() { try { const r = await 問(法.看路, { key: 鑰 }); if (r.狀 !== 200 || !r.物?.ok) { 說(...錯話(r)); return r.狀; } 說(); 畫(r.物); return 200; } catch { 說(...錯話()); return 0; } }
async function 進(新) {
  牌 = await 鑰匙變牌子(新); if (!牌) { 說("這不像私人鑰匙。", "That doesn't look like a private key."); return; }
  鑰 = 新; 記.寫(存鍵, 鑰); $("沒開").hidden = true; $("開了").hidden = false; const 基 = "https://2738777-ai.github.io/agentic-trust-hub/";
  $("罩行").textContent = `<script src="${基}guard.js" data-alerts="${牌}" defer></script>`; $("閘行").textContent = `install(booted.engine, { alerts: "${牌}" })`; $("私址").textContent = `${location.origin}${location.pathname}?lang=${語}#k=${鑰}`;
  $("大句").textContent = 選("讀取中…", "Loading…"); if ((await 看()) !== 200) $("大句").textContent = 選("現在讀不到", "Can't read it right now");
}
const 忘掉 = () => { 記.寫(存鍵, null); 記.寫(看過鍵, null); 鑰 = 牌 = null; $("開了").hidden = true; $("沒開").hidden = false; 說(); };
$("開").addEventListener("click", async () => { $("開").disabled = true; try { const b = crypto.getRandomValues(new Uint8Array(32)), 新 = btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, ""), r = await 問(法.開路, { log: await 鑰匙變牌子(新) }); if (r.狀 === 200 && r.物?.ok) { 記.寫(看過鍵, null); await 進(新); } else 說(...錯話(r)); } catch { 說(...錯話()); } $("開").disabled = false; });
$("用鑰").addEventListener("click", () => { const v = $("貼鑰").value.trim(); $("貼鑰").value = ""; 記.寫(看過鍵, null); 進(v.match(/#k=([A-Za-z0-9_-]{43})$/)?.[1] ?? v); });
$("重看").addEventListener("click", 看); $("忘").addEventListener("click", 忘掉);
$("測").addEventListener("click", async () => { try { await 問(法.送路, { log: 牌, kind: "test" }); await 看(); } catch { 說(...錯話()); } });
for (const 鈕 of document.querySelectorAll("[data-複製]")) 鈕.addEventListener("click", async () => { const 行 = $(鈕.dataset.複製); try { await navigator.clipboard.writeText(行.textContent); 鈕.textContent = 選("已複製", "Copied"); } catch { 行.classList.remove("遮"); const r = document.createRange(); r.selectNodeContents(行); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } });
// 私人網址打開：拿到鑰匙就把它從網址列拿掉，免得被看到或跟著截圖出去
const 帶 = location.hash.match(/^#k=([A-Za-z0-9_-]{43})$/)?.[1]; if (帶) history.replaceState(null, "", location.pathname + location.search);
if (帶 ?? 記.讀(存鍵)) 進(帶 ?? 記.讀(存鍵));
