// 健檢頁的三件事：匿名總數、自願留名名單、大家最常踩的破口（規矩在 worker/名冊法典.js）。
// 只有兩種時候會送東西到我們的伺服器：每次檢查完一個匿名 +1（不帶網址；檢查頁開在本機時不送），和使用者自己按「加進名單」（只帶那一個網址）。
// 伺服器回來的字一律用 textContent 放。
import { 選, 語 } from "./語言.mjs";
import { 名冊法典 as 法 } from "../worker/名冊法典.js";
import { 整理網址 } from "../worker/名冊.js";
import { 健檢法典 } from "../core/健檢法典.mjs";

const 服務 = "https://trust-hub-llm.2738777.workers.dev";
const $ = (id) => document.getElementById(id);
const 元素 = (標籤, 類, 字) => { const e = document.createElement(標籤); if (類) e.className = 類; if (字 != null) e.textContent = 字; return e; };
const 檢查名 = (id) => { const 條 = 健檢法典.find((x) => x.id === id); return 條 ? `${id} ${選(...條.名)}` : id; };

/** 每次檢查完：送一個匿名 +1（判語＋沒過的檢查編號；H8 就是判語本身，不重複算），然後重讀統計。送不出去就算了，不影響檢查。 */
export function 送計數(r) {
  // 檢查頁自己開在本機（開發、自動測試）時不送，免得測試灌進公開的總數
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) { 讀統計(); return; }
  const 判 = r.不適用 ? "NA" : (r.結果.find((x) => x.id === "H8")?.級 ?? "UNKNOWN");
  const 本體 = r.不適用 ? { 判 } : {
    判,
    破: r.結果.filter((x) => x.級 === "FAIL" && x.id !== "H8").map((x) => x.id),
    修: r.結果.filter((x) => x.級 === "WARN" && x.id !== "H8").map((x) => x.id),
  };
  fetch(服務 + 法.計數路, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(本體), keepalive: true, credentials: "omit", referrerPolicy: "no-referrer" })
    .then(() => 讀統計()).catch(() => {});
}

/** 頁首一行：已經跑過幾次、幾個網站自願公開；底下的「最常踩的破口」 */
export async function 讀統計() {
  try {
    const r = await fetch(服務 + 法.計數路, { cache: "no-store", credentials: "omit" });
    if (!r.ok) throw new Error(String(r.status));
    const s = await r.json();
    if (!s.開著 || !Number.isInteger(s.總)) throw new Error("off");
    const 行 = $("統計行");
    行.textContent = 選(`已經跑過 ${s.總.toLocaleString()} 次檢查（今天 ${s.今天} 次）· ${s.名冊數} 個網站自願公開`,
      `${s.總.toLocaleString()} checks so far (${s.今天} today) · ${s.名冊數} ${s.名冊數 === 1 ? "site" : "sites"} listed by their owners`);
    行.hidden = false;
    const 常 = $("常見清單"); 常.textContent = "";
    for (const x of s.常見破口 ?? []) {
      if (!法.檢查編號樣式.test(String(x.檢查)) || !Number.isInteger(x.次)) continue;
      常.append(元素("li", null, 選(`${檢查名(x.檢查)}：${x.次} 次`, `${檢查名(x.檢查)}: ${x.次} times`)));
    }
    $("常見").hidden = !常.children.length;
    $("名冊數").textContent = String(s.名冊數);
  } catch { $("統計行").hidden = true; }
}

/** 名單：網址＋日期＋「重新檢查」（在看的人自己的瀏覽器重跑）。網址只當字，不做成外連。 */
export async function 讀名單() {
  try {
    const r = await fetch(服務 + 法.名冊路, { cache: "no-store", credentials: "omit" });
    if (!r.ok) throw new Error(String(r.status));
    const { 網站們 } = await r.json();
    const 單 = $("名冊清單"); 單.textContent = "";
    for (const x of 網站們 ?? []) {
      const 整 = 整理網址(x?.網址);          // 伺服器給的也再檢查一次，不合規矩就不畫
      if (整.錯 || 整.網址 !== x.網址 || !/^\d{4}-\d{2}-\d{2}$/.test(x.日)) continue;
      const li = 元素("li");
      li.append(元素("span", "名址", 整.網址), 元素("span", "名日", x.日));
      const a = 元素("a", "名重", 選("重新檢查", "Re-check"));
      a.href = `health.html?url=${encodeURIComponent(整.網址)}&run=1&lang=${語}`;
      li.append(a);
      單.append(li);
    }
    $("名冊空").hidden = 單.children.length > 0;
    $("名冊").hidden = false;
  } catch { $("名冊").hidden = true; }
}

/** 檢查完：準備「加進名單」那一塊（還沒送，按了才送） */
export function 準備留名(網址) {
  const 區 = $("留名區"), 說 = $("留名狀態");
  const 整 = 整理網址(網址);
  說.textContent = ""; 說.className = "小";
  if (整.錯) { 區.hidden = true; return; }
  $("留名址").textContent = 整.網址;
  $("留名").disabled = false;
  $("留名").dataset.網址 = 整.網址;
  區.hidden = false;
}

async function 留名() {
  const 鈕 = $("留名"), 說 = $("留名狀態");
  const 網址 = 鈕.dataset.網址;
  if (!網址) return;
  鈕.disabled = true;
  說.className = "小"; 說.textContent = 選("送出中…", "Sending…");
  try {
    const r = await fetch(服務 + 法.名冊路, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ 網址 }), credentials: "omit", referrerPolicy: "no-referrer" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const 錯 = Array.isArray(j.錯) && j.錯.length === 2 ? 選(...j.錯.map(String)) : 選(`沒加進去（${r.status}）`, `Not added (${r.status})`);
      說.className = "小 錯字"; 說.textContent = 錯; 鈕.disabled = false; return;
    }
    說.className = "小 好字";
    說.textContent = 選(j.更新 ? "已經在名單上了，日期更新成今天。" : "加進去了，名單在這頁最下面。",
      j.更新 ? "It was already listed; the date is now today." : "Added. The list is at the bottom of this page.");
    讀名單(); 讀統計();
  } catch {
    說.className = "小 錯字"; 說.textContent = 選("送不出去，等一下再試。", "Could not send. Try again later."); 鈕.disabled = false;
  }
}

export function 開始() {
  $("留名").addEventListener("click", 留名);
  讀統計(); 讀名單();
}
