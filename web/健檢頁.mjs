// 安全健康檢查頁：把 core/健檢.mjs 的結果畫出來。
// 網站來的字一律用 textContent 放（網站內容是別人寫的，不能當 HTML）。
import { 套用, 選, 載入核心 } from "./語言.mjs";
import { 健檢法典, 標章字, 不適用法典 } from "../core/健檢法典.mjs";
import { 健檢, 做標章, 計數 } from "../core/健檢.mjs";
import { 是本機 } from "../core/內網位址.mjs";
import { 畫流向, 加修法 } from "./健檢流向.mjs";

套用({
  $標題: ["萬用插座 · 安全健康檢查", "Agentic Trust Hub · Security health check"],
  小標: ["萬用插座 · 安全健康檢查", "Agentic Trust Hub · Security health check"],
  大標: ["這個代理網站安全嗎？有沒有常見的破口？", "Is this agentic website poisoned, tampered with, or leaking?"],
  副標: ["貼上一個開放代理網站的網址。只讀它本來就公開的檔案，在你自己的瀏覽器裡跑，不存任何東西、不呼叫模型。",
    "Paste the URL of an open agentic website. It reads only the files the site already publishes, runs in your own browser, stores nothing and calls no model."],
  網址標: ["網站網址", "Site URL"],
  跑: ["檢查", "Check"],
  試我們的: ["試試我們自己的網站：", "Try it on our own sites:"],
  試正式: ["正式站", "Live site"],
  試示範: ["正常的示範民宿", "Normal demo guesthouse"],
  試夥伴: ["被下毒的示範夥伴", "Poisoned demo partner"],
  讀過標: ["這次讀了哪些檔", "Files read this time"],
  標章標: ["插座守護標章（自我檢查）", "Socket Guard badge (self-check)"],
  標章說明: [`${標章字.聲明[0]}標章不連回任何紀錄，因為我們什麼都不存。`, `${標章字.聲明[1]} The badge links to no record, because nothing is stored.`],
  複製標章: ["複製標章（SVG）", "Copy badge (SVG)"],
  下載標章: ["下載標章", "Download badge"],
  怎麼查標: ["怎麼查、不查什麼", "How it checks, and what it doesn't do"],
  說1: ["只讀規格要求公開的檔案：agent-manifest.json、links.json、說明檔列出的網路檔、動作清單、那一頁和那一頁自己的程式檔（最多 30 個檔、每檔 2 MB）。",
    "Reads only files the spec makes public: agent-manifest.json, links.json, the network files the manifest lists, the action catalog, the page and the page's own scripts (at most 30 files, 2 MB each)."],
  說2: ["在你的瀏覽器裡讀，不經過我們的伺服器；只讀 https、不讀內網或本機位址、轉址到那些地方就丟掉。不帶 Cookie。",
    "Reads from your browser, never through our server; https only, no internal or loopback addresses, and anything that redirects there is dropped. No cookies are sent."],
  說3: ["不登入、不送表單、不呼叫模型。H10 會順著夥伴往下追，只讀夥伴的說明檔和網路檔（最多 3 層、另外最多 12 個檔、每讀一個停 0.3 秒），不呼叫夥伴的代理。不記錄你貼的網址或結果。",
    "No sign-in, no forms, no model calls. H10 follows partners down the chain by reading only their manifest and network files (at most 3 layers, 12 extra files, 0.3 s apart) and never calls their agents. The URL you paste and the results are not recorded."],
  說4: ["判斷不了的寫「判斷不了」，不猜。完整的規格合格檢查請用主辦方的 conformance/check_site.mjs；這頁只看安全。",
    "What public files can't show is marked UNKNOWN, not guessed. For full spec conformance use the organizers' conformance/check_site.mjs; this page looks at security only."],
  說5: ["金鑰規則和主辦方檢查程式用同一份（secret_scan）。每條檢查的判法寫在 core/健檢法典.mjs。",
    "Key detection uses the same rules as the organizers' checker (secret_scan). How each check decides is written in core/健檢法典.mjs."],
  回首頁: ["← 萬用插座", "← Agentic Trust Hub"],
  看法典: ["看檢查法典", "Read the check law"],
  去全場: ["全場體檢：284 個參賽網站", "Whole-field check: 284 contest sites"],
});

const $ = (id) => document.getElementById(id);
const 級字 = { PASS: ["沒問題", "PASS"], INFO: ["值得知道", "INFO"], WARN: ["建議修", "WARN"], FAIL: ["有破口", "FAIL"], UNKNOWN: ["判斷不了", "UNKNOWN"] };
const 元素 = (標籤, 類, 字) => { const e = document.createElement(標籤); if (類) e.className = 類; if (字 != null) e.textContent = 字; return e; };
const 准本機 = 是本機(location.hostname);
let 標章SVG = "", 標章站 = "";
const 引擎法典 = async () => { const r = await fetch("core/法典.en.txt", { cache: "no-store" }); if (!r.ok) throw new Error(`core/法典.en.txt (${r.status})`); return r.text(); };
// 最上面一句話：先講插座會不會讓它進來，再看細項
const 判語 = {
  FAIL: ["插座會擋下這個網站的代理。原因看第一條。", "The hub would block this site's agents. See the first check for why."],
  WARN: ["插座會先擋下來，等人看過。原因看第一條。", "The hub would hold this site's agents for a human. See the first check for why."],
  INFO: ["插座會放行，但少一樣證明（看第一條）。", "The hub would let its agents run, with one proof missing (see the first check)."],
  PASS: ["插座會放行：兩個檢查工具都沒有反對。這不等於保證安全。", "The hub would let its agents run: neither checker objected. That is not a guarantee."],
  UNKNOWN: ["插座判不了這個網站的代理檔案。", "The hub could not decide on this site's agent files."],
};

function 狀態(字, 錯 = false) { const s = $("狀態"); s.hidden = !字; s.className = 錯 ? "狀態 錯" : "狀態"; s.textContent = 字 || ""; }

async function 跑(網址) {
  $("跑").disabled = true; $("結果").hidden = true;
  狀態(選("讀公開檔案中…", "Reading public files…"));
  try {
    const [核, 法典文字] = await Promise.all([載入核心(), 引擎法典()]);
    const r = await 健檢(網址, { fetch: (u, o) => fetch(u, o), 准本機, 頁來源: location.origin, 核, 法典文字 });
    畫(r);
  } catch (e) {
    狀態(選(`檢查中斷：${e.message}`, `The check stopped: ${e.message}`), true);
  } finally { $("跑").disabled = false; }
}

// G7 不適用：灰色一張卡，不畫七條檢查、不給標章
function 畫不適用(r) {
  狀態("");
  const 法 = 不適用法典[r.不適用.種類];
  const 總 = $("總結"); 總.textContent = "";
  總.append(元素("div", "判語 不適用", 選(...法.標)));
  總.append(元素("div", "項名", r.網址));
  總.append(元素("p", "不適用說", 選(...法.說)));
  總.append(元素("p", "小", 選(...不適用法典.想當代理網站)));
  $("清單").textContent = "";
  畫流向($("流向"), null);
  const 讀 = $("讀過"); 讀.textContent = "";
  for (const x of r.讀過) 讀.append(元素("li", null, `${x.結果} · ${x.網址}`));
  標章SVG = ""; $("標章").textContent = "";
  $("標章區").hidden = true;
  $("結果").hidden = false;
}

function 畫(r) {
  if (r.不適用) { 畫不適用(r); return; }
  $("標章區").hidden = false;
  if (!r.結果.length && r.錯誤) { 狀態(選(r.錯誤[0], r.錯誤[1]), true); return; }
  狀態(r.錯誤 ? 選(r.錯誤[0], r.錯誤[1]) : "", Boolean(r.錯誤));
  畫流向($("流向"), r.流向, r.網站 || r.網址);
  const n = 計數(r.結果);
  const 總 = $("總結"); 總.textContent = "";
  總.append(元素("div", "項名", r.網站 || r.網址));
  總.append(元素("div", null, 選(
    `${n.PASS} 沒問題、${n.INFO} 值得知道、${n.WARN} 建議修、${n.FAIL} 有破口、${n.UNKNOWN} 判斷不了（${new Date().toISOString().slice(0, 10)}）`,
    `${n.PASS} pass, ${n.INFO} info, ${n.WARN} warn, ${n.FAIL} fail, ${n.UNKNOWN} unknown (${new Date().toISOString().slice(0, 10)})`)));
  const 插 = r.結果.find((x) => x.id === "H8");
  if (插) 總.prepend(元素("div", `判語 ${插.級}`, 選(...判語[插.級])));
  const 單 = $("清單"); 單.textContent = "";
  for (const 項 of r.結果) {
    const 條 = 健檢法典.find((x) => x.id === 項.id);
    const li = 元素("li");
    const 頭 = 元素("div", "項頭");
    頭.append(元素("span", `級 ${項.級}`, 選(...級字[項.級])), 元素("span", "項名", `${項.id} ${選(...條.名)}`));
    li.append(頭);
    const 細 = 元素("ul", "細");
    for (const x of 項.細) { const l = 元素("li"); l.append(元素("span", `小級 ${x.級}`, 選(...級字[x.級])), document.createTextNode(選(...x.字))); 加修法(l, x.修, (字) => 狀態(字, true)); 細.append(l); }
    li.append(細, 元素("div", "規格", `${選("規格", "Spec")}: ${選(...條.規格)}`));
    單.append(li);
  }
  const 讀 = $("讀過"); 讀.textContent = "";
  for (const x of r.讀過) 讀.append(元素("li", null, `${x.結果} · ${x.網址}`));
  標章站 = r.網站 || r.網址;
  標章SVG = 做標章(r.結果, { 日期: new Date().toISOString().slice(0, 10), 網站: 標章站 });
  const img = new Image(); img.alt = 選(...標章字.名); img.src = URL.createObjectURL(new Blob([標章SVG], { type: "image/svg+xml" }));
  $("標章").textContent = ""; $("標章").append(img);
  $("結果").hidden = false;
}

$("表").addEventListener("submit", (e) => { e.preventDefault(); const v = $("網址").value.trim(); if (v) 跑(v); });
for (const b of document.querySelectorAll("[data-試]")) b.addEventListener("click", () => { $("網址").value = b.dataset.試; 跑(b.dataset.試); });
$("複製標章").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(標章SVG); 狀態(選("標章 SVG 已複製", "Badge SVG copied")); } catch { 狀態(選("瀏覽器不讓複製，請用下載", "The browser blocked copying; use Download"), true); }
});
$("下載標章").addEventListener("click", () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([標章SVG], { type: "image/svg+xml" }));
  a.download = "socket-guard-self-check.svg"; a.click();
});

// ?url= 只預填；加 &run=1 才自動跑（方便分享和自動化截圖）。守門規則一樣，內網和本機照擋。
const 參 = new URLSearchParams(location.search);
if (參.get("url")) { $("網址").value = 參.get("url"); if (參.get("run") === "1") 跑(參.get("url")); }
