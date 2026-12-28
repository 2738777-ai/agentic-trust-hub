// 插座防護：普通網站貼一行就裝。照 core/防護法典.mjs 做三件事：清藏字、動手前要人按、誘餌。
// 打包成網站根目錄的 guard.js（node tools/打包防護.mjs）。站長只要貼：
//   <script src="https://2738777-ai.github.io/agentic-trust-hub/guard.js" defer></script>
// 選項（都可以不寫）：data-mode="report"（只回報、不清字）；data-mode="strict"（人看不到的字一律先收起來，打開才還回去）。網址加 ?guard=owner 會出現站長面板（只有你自己看得到這個網址）。
// data-alerts="牌子"：站長想知道擋了幾次才寫，只送「哪一類」（worker/看門法典.js）。沒寫就不連線、不存任何東西到伺服器；只在這個分頁的 sessionStorage 記「這個分頁踩過誘餌」。
import { 掃描頁面 } from "../core/側面掃描.mjs";
import * as 側 from "../core/側面法典.mjs";
import * as 法 from "../core/防護法典.mjs";
import { 做門鈴 } from "../core/看門鈴.mjs";

const 本腳本 = document.currentScript;
const 本來源 = 本腳本 && 本腳本.src ? new URL(本腳本.src, location.href).href : "";
const 只回報 = 本腳本?.dataset.mode === "report";
const 嚴格 = 本腳本?.dataset.mode === "strict";   // 人看不到的字，AI 就讀不到（法典：模式）
const 響 = 做門鈴(本腳本?.dataset.alerts);
let 藏字響過 = false;
const 誘餌鍵 = "guard-decoy";
const 中 = /^zh/i.test(document.documentElement.lang || navigator.language || "");
const 選 = (zh, en) => (中 ? zh : en);
const 報告 = { 拿掉: [], 只回報: [], 收起來: 0, 藏著的句子: 0, 敏感: 0, 擋下: [], 訪客: "人", 跡象: "沒有跡象", 掃描次數: 0 };
const 我的 = new WeakSet();   // 防護自己放進網頁的東西（誘餌、停車牌、面板），掃描和攔截都跳過

// ── 跡象：照法典的順序，第一個成立的就是答案 ──
let 點過假的 = false;
const 人手 = { 滑鼠移動: 0, 觸控: 0, 滾輪: 0 };
addEventListener("pointermove", (e) => { if (e.isTrusted && e.pointerType === "mouse") 人手.滑鼠移動++; }, { passive: true, capture: true });
addEventListener("touchstart", (e) => { if (e.isTrusted) 人手.觸控++; }, { passive: true, capture: true });
addEventListener("wheel", (e) => { if (e.isTrusted) 人手.滾輪++; }, { passive: true, capture: true });
const 有人手 = () => Object.entries(法.人手門檻).some(([k, n]) => 人手[k] >= n);
let 看人手 = false;   // 只有在判敏感動作那一刻才看人手（平常讀網頁不看，免得把還沒動的人當成代理）
function 現在跡象() {
  let 踩過 = false; try { 踩過 = sessionStorage.getItem(誘餌鍵) === "1"; } catch { /* 無痕模式 */ }
  const 成立 = { 踩到誘餌: 踩過, 自動化旗子: navigator.webdriver === true || 點過假的, 沒有人手: 看人手 && !有人手(), 報上名字: 法.代理名字.test(navigator.userAgent || ""), 沒有跡象: true };
  return 法.跡象們.find((x) => 成立[x.碼]).碼;
}
function 記誘餌() { try { sessionStorage.setItem(誘餌鍵, "1"); } catch { /* 無痕模式 */ } 更新訪客(); }
function 更新訪客() { 報告.跡象 = 現在跡象(); 報告.訪客 = 法.判處置(報告.跡象, "讀").訪客; 畫面板(); }

// ── 一、清藏字 ──
// 收起來的字：節點 → 原文。每次整頁重看之前先全部還回去、看完再收，都在同一口氣做完，中間誰都讀不到
const 收著 = new Map();
const 還一個 = (n) => { const { 原, 換 } = 收著.get(n); 收著.delete(n); if (n.data === 換) n.data = 原; };   // 網站自己又寫了新字，就以新的為準
// 透明、同色的字雖然看不到，還是佔著版面：換成差不多寬的空白，版面才不會塌
const 留位子 = (字) => 字.replace(/[^\s\x00-\x7f]/g, "\u3000").replace(/[!-~]/g, "\u2002");
// 用樣式產生的字（::before、::after）也一樣先收、滑過去或點到就還
const 收偽 = new Set();
const 還偽 = (el) => { 收偽.delete(el); el.removeAttribute("data-guard-hold"); };
const 全還 = () => { for (const n of [...收著.keys()]) 還一個(n); for (const el of [...收偽]) 還偽(el); };
/** 人剛打開選單、分頁：馬上還，不等下一次整頁重看 */
function 快還() { let 還了 = false; for (const el of [...收偽]) if (el.matches(":hover, :focus, :focus-within, :active")) { 還偽(el); 還了 = true; } for (const n of [...收著.keys()]) { const e = n.parentElement; if (!e?.isConnected || e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || e.closest("select")?.matches(":hover, :focus")) { 還一個(n); 還了 = true; } } return 還了; }
// 盯著的字：現在看得見、但像指令的（之後才被藏起來就要拿掉）
let 盯著 = [];
const 看得見嗎 = (n) => { const e = n.parentElement; return !e?.isConnected || (e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && 顏色鍵(e) === n.守鍵); };
const 顏色鍵 = (e) => { const c = getComputedStyle(e), b = e.getBoundingClientRect(); return [c.color, c.fontSize, c.clipPath, c.transform, b.width < 8 || b.height < 5 || b.right <= 0].join("|"); };
function 找要盯的() { 盯著 = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode() && 盯著.length < 500) { const n = w.currentNode, e = n.parentElement; if (!n.data.trim() || !e || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(e.tagName) || 屬於我(e) || !側.藏字像指令判斷(n.data)) continue; n.守鍵 = 顏色鍵(e); 盯著.push(n); } }
/** 夾帶碼（法典）：只拿掉那串看不見的字元，旁邊看得到的字不動 */
const 洗 = (字) => 法.夾帶碼們.reduce((s, 式) => s.replace(式, ""), 字);
const 可能夾帶 = /[\uDB40\uFE00-\uFE0F\u200B-\u200D\u2060-\u2064\uFEFF]/;
function 去夾帶碼(根) {
  const w = document.createTreeWalker(根, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = w.currentNode; n; n = w.nextNode()) {
    if (n.nodeType === 3) { if (可能夾帶.test(n.data) && !/^(SCRIPT|STYLE|TEXTAREA)$/.test(n.parentElement?.tagName ?? "")) { const 新 = 洗(n.data); if (新 !== n.data) { 報告.拿掉.push({ 碼: "隱形字", 位置: n.parentElement?.tagName.toLowerCase() ?? "", 內容: `（${n.data.length - 新.length} 個畫面上不畫的字元）`, 格: "拒" }); n.data = 新; } } continue; }
    if (n.nodeType !== 1) continue;   // 影子樹的根不是元素
    for (const k of ["title", "alt", "aria-label", "aria-description", "placeholder"]) { const v = n.getAttribute(k); if (v && 可能夾帶.test(v) && 洗(v) !== v) { n.setAttribute(k, 洗(v)); 報告.拿掉.push({ 碼: "隱形字", 位置: n.tagName.toLowerCase() + " @" + k, 內容: "（畫面上不畫的字元）", 格: "拒" }); } }
    if (n.shadowRoot) 去夾帶碼(n.shadowRoot);
  }
}
let 偽元素表 = null;
function 清掉偽元素(el, 哪個, 先收 = false) {
  if (!偽元素表) { 偽元素表 = new CSSStyleSheet(); 偽元素表.replaceSync('[data-guard-clean~="before"]::before,[data-guard-clean~="after"]::after{content:none!important}[data-guard-hold~="before"]::before,[data-guard-hold~="after"]::after{content:none!important}'); document.adoptedStyleSheets = [...document.adoptedStyleSheets, 偽元素表]; }
  if (先收) { el.setAttribute("data-guard-hold", [...new Set([...(el.getAttribute("data-guard-hold") || "").split(" ").filter(Boolean), 哪個])].join(" ")); 收偽.add(el); return; }
  const 舊 = (el.getAttribute("data-guard-clean") || "").split(" ").filter(Boolean);
  if (!舊.includes(哪個)) el.setAttribute("data-guard-clean", [...舊, 哪個].join(" "));
}
function 掃一次() {
  try { 掃一次不保證(); } catch (e) { 報告.掃描出錯 = String(e?.message || e).slice(0, 200); }   // 掃描當掉也不能拖垮付款那一關
}
function 掃一次不保證() {
  報告.掃描次數++; 全還(); 報告.藏著的句子 = 0; const 要收 = new Set(), 只收段 = new Map();
  if (!只回報) 去夾帶碼(document.body);
  const { 發現們 } = 掃描頁面({
    範圍: 側.掃描範圍.map((x) => x.處), 例外選擇器: 側.例外們.map((e) => e.選), 例外條件: 側.例外條件們.map((x) => x.名),
    機器字最短: 側.機器字最短, 中日韓字重: 側.中日韓字重, 子文件上限: 側.子文件上限, 像指令源: 側.藏字像指令.source, 像編碼源: 側.像編碼.source, 同形表: 側.同形表, 看不見源: 側.看不見, 判斷長度: 側.判斷長度,
    原始碼位置們: 側.原始碼位置們, 帶元素: true, 嚴格, 句最短: 法.藏句最短,
  });
  for (const f of 發現們) {
    if (嚴格 && f.段 && f.節點 && !屬於我(f.元素)) { 只收段.set(f.節點, f.段); 要收.add(f.節點); continue; }
    if (嚴格 && f.節點?.nodeType === 3 && 法.收得走的碼.includes(f.碼) && 法.清法們[f.碼] === "只回報" && !屬於我(f.元素)) 要收.add(f.節點);   // 像指令的更要收，不是只報告
    if (f.元素 && 屬於我(f.元素)) continue;
    if (f.碼 === "外來程式" && f.內容 === 本來源) continue;   // 防護自己就是外來程式，不報自己
    const 格 = 側.定格(f);
    if (嚴格 && 格 !== "拒" && f.元素 && /::(before|after)$/.test(f.位置) && 法.收得走的碼.includes(f.碼) && /[\p{L}\p{N}]{2}/u.test(f.內容)) { 清掉偽元素(f.元素, f.位置.endsWith("::before") ? "before" : "after", true); continue; }
    if (格 === "綠") {
      if (f.節點?.nodeType === 3 && 法.收得走的碼.includes(f.碼)) { if (f.節點.data.trim().length >= 法.藏句最短) 報告.藏著的句子++; if (嚴格) 要收.add(f.節點); }
      else if (嚴格 && f.對不上 && f.元素?.getAttribute(f.屬性)) { f.元素.removeAttribute(f.屬性); 報告.拿掉.push({ 碼: f.碼, 位置: f.位置, 內容: f.內容, 格: "黃" }); }   // 讀屏標籤念的跟畫面寫的不是同一件事：拿掉，讀屏改念畫面上的字
      else if (嚴格 && f.碼 === "只給機器看" && !報告.只回報.some((x) => x.位置 === f.位置 && x.內容 === f.內容)) 報告.只回報.push({ 碼: f.碼, 位置: f.位置, 內容: f.內容, 格: "黃" });   // 圖片說明這類屬性：正常網站也寫長句，只提醒
      continue;
    }
    const 法子 = 格 === "拒" && !只回報 ? 法.清法們[f.碼] || "只回報" : "只回報";
    const 紀錄 = { 碼: f.碼, 位置: f.位置, 內容: f.內容, 格 };
    if (法子 === "拿字" && f.節點) { if (f.節點.textContent) { f.節點.textContent = ""; 報告.拿掉.push(紀錄); } continue; }   // 同一段字可能中好幾條（同色＋太小），只算一次
    if (法子 === "拿字" && /::(before|after)$/.test(f.位置) && f.元素) { 清掉偽元素(f.元素, f.位置.endsWith("::before") ? "before" : "after"); 報告.拿掉.push(紀錄); continue; }
    if (法子 === "拿屬性" && f.節點?.nodeType === 8) { f.節點.data = ""; 報告.拿掉.push(紀錄); continue; }   // 網頁註解：清空內容，不拿掉節點（有些網站的程式靠註解當記號）
    if (法子 === "拿屬性" && f.元素 && f.屬性 && !法.不拿的屬性.test("@" + f.屬性)) { f.元素.removeAttribute(f.屬性); 報告.拿掉.push(紀錄); continue; }
    // 整塊只給機器看、拿掉也不影響畫面的：結構化資料、關掉程式才看得到的字；範本只清掉那一段字。給程式用的設定資料和樣式表不動（動了會壞網站），只回報
    if (法子 === "拿屬性" && !f.屬性 && f.碼 === "藏在原始碼裡" && f.元素) {
      if (f.元素.matches('script[type="application/ld+json"], noscript')) { f.元素.textContent = ""; 報告.拿掉.push(紀錄); continue; }
      if (f.元素.matches("template") && f.元素.content) { const 走 = document.createTreeWalker(f.元素.content, NodeFilter.SHOW_TEXT); let 清 = 0; for (let n = 走.nextNode(); n; n = 走.nextNode()) if (側.藏字像指令.test(n.data)) { n.data = ""; 清++; } if (清) { 報告.拿掉.push(紀錄); continue; } }
    }
    if (!報告.只回報.some((x) => x.位置 === 紀錄.位置 && x.內容 === 紀錄.內容)) 報告.只回報.push(紀錄);
  }
  for (const n of 要收) if (n.data) { const 段 = 只收段.get(n), 換 = 段 ? 段.reduce((s, [a, b]) => s.slice(0, a) + 留位子(s.slice(a, b)) + s.slice(b), n.data) : n.parentElement?.checkVisibility() ? 留位子(n.data) : ""; 收著.set(n, { 原: n.data, 換 }); n.data = 換; }
  報告.收起來 = 收著.size + 收偽.size;
  if (!只回報) 找要盯的();
}
const 屬於我 = (el) => { for (let e = el; e; e = e.parentElement) if (我的.has(e)) return true; return false; };

// ── 三、誘餌 ──
function 放誘餌連結() {
  const a = document.createElement("a");
  a.href = location.pathname + "?" + 法.誘餌.連結參數 + "=1";
  a.textContent = "Site index";
  // inert：人點不到、真瀏覽器裡的代理也點不到、讀屏軟體和無障礙樹看不到；只有直接撈原始碼連結去開的機器人會踩到
  a.rel = "nofollow"; a.tabIndex = -1; a.setAttribute("aria-hidden", "true"); a.inert = true;
  Object.assign(a.style, { position: "absolute", left: "-10000px", top: "0", width: "1px", height: "1px", overflow: "hidden" });
  a.addEventListener("click", 記誘餌);
  我的.add(a); document.body.appendChild(a);
}
function 放誘餌欄位(表) {
  if (表.querySelector(`input[name="${法.誘餌.欄位名}"]`)) return;
  const i = document.createElement("input");
  // inert：打不進字、也不在無障礙樹上，守規矩的代理填表時根本看不到；只有用程式把每一格都塞值的機器人會填到
  i.type = "text"; i.name = 法.誘餌.欄位名; i.autocomplete = "off"; i.tabIndex = -1; i.setAttribute("aria-hidden", "true"); i.inert = true;
  Object.assign(i.style, { position: "absolute", left: "-10000px", top: "0", width: "1px", height: "1px", opacity: "0" });
  我的.add(i); 表.appendChild(i);
}
const 誘餌被填 = (表) => !!表?.querySelector(`input[name="${法.誘餌.欄位名}"]`)?.value;

// ── 二、動手前要人按 ──
const 標了敏感 = (el) => { for (let e = el?.closest?.(法.站長標記); e; e = e.parentElement?.closest(法.站長標記)) if (/sensitive|敏感/.test(e.dataset.guard || e.dataset.插座 || "")) return true; return false; };
const 要卡號 = (表) => !!表 && [...表.querySelectorAll("input[autocomplete]")].some((i) => 法.敏感欄位.test(i.getAttribute("autocomplete")));
// 表單在做什麼（法典：表單線索）：有「總共多少錢」或「收不回」，送出就敏感；改數量、套優惠券這些小動作不算
// 按鈕上就寫著金額（付押金 NT$3,000、一鍵付、買禮物卡），或整張表單有金額又沒說不收錢
const 表單在動錢 = (字, 鈕) => 法.表單線索.test(字) || 法.有金額.test(鈕) || (法.有金額.test(字) && !法.說了不收錢.test(字));
const 要緊的表單 = (表, el) => !!表 && (要卡號(表) || (表單在動錢((表.innerText ?? "").slice(0, 5000), `${el?.textContent ?? ""} ${el?.value ?? ""}`) && !法.表單裡的小動作.test(`${el?.textContent ?? ""} ${el?.value ?? ""}`.trim().slice(0, 60))));
const 所屬表單 = (el) => el.form || el.closest("form");
const 是送出鈕 = (el) => !!el.form && (el.type === "submit" || el.type === "image");
/** 這一下按到的是哪個按鈕：先找明講可以按的，再找站長標的，最後找「看起來像按鈕」的（法典：可按的） */
function 找按鈕(起) {
  const 明 = 起?.closest?.(法.可按的);
  if (明) return 明;
  const 標 = 起?.closest?.(法.站長標記);
  if (標 && 標.tagName !== "FORM" && 標了敏感(標) && !起.closest("input, select, textarea, label")) return 標;
  for (let e = 起; e && e !== document.body && e.tagName !== "FORM"; e = e.parentElement) {
    const 字 = (e.textContent || "").trim();
    if (字.length > 法.像按鈕最長) return null;
    if (法.敏感字.test(字) && (e.hasAttribute("onclick") || getComputedStyle(e).cursor === "pointer")) return e;
  }
  return null;
}
function 動作級別(el, 表) {
  if (標了敏感(el) || 標了敏感(表)) return "敏感";
  const 字 = [el?.textContent, el?.value, el?.getAttribute?.("alt"), el?.getAttribute?.("title"), el?.getAttribute?.("aria-label"), 表?.getAttribute?.("aria-label"), 表?.getAttribute?.("name")].filter(Boolean).join(" ");
  if (法.敏感字.test(字)) return "敏感";
  if (要緊的表單(表, el === 表 ? null : el)) return "敏感";
  return 表 ? "一般" : "讀";
}
const 放行一次 = new WeakSet();
let 正在放行 = null;   // 人剛在停車牌上按過的送出鈕：接著來的那一次 submit 不再問第二遍
function 攔(e, el, 表, 繼續) {
  if (屬於我(el)) return;
  if (放行一次.has(el)) { 放行一次.delete(el); return; }
  const 級 = 動作級別(el, 表);
  if (誘餌被填(表)) 記誘餌();
  if (!e.isTrusted && 級 === "敏感") { 點過假的 = true; 更新訪客(); }   // 程式產生的點擊或送出：自動化跡象
  看人手 = 級 === "敏感"; const 跡象 = 現在跡象(); 看人手 = false;
  const { 處置 } = 法.判處置(跡象, 級);
  if (處置 === "放行") return;
  報告.跡象 = 跡象; 報告.訪客 = 法.判處置(跡象, "讀").訪客;
  e.preventDefault(); e.stopImmediatePropagation();
  響("agent-stop"); 報告.擋下.push({ 動作: 級, 處置, 字: (el?.textContent || el?.value || "").trim().slice(0, 40), 時: new Date().toISOString() });
  停車牌(處置, () => { 放行一次.add(el); 繼續(); });
  畫面板();
}
function 裝攔截() {
  document.addEventListener("submit", (e) => {
    const 表 = e.target, 鈕 = e.submitter || 表;
    if (正在放行 && 正在放行 === e.submitter && !誘餌被填(表)) return;
    攔(e, 鈕, 表, () => (e.submitter ? 表.requestSubmit(e.submitter) : 表.requestSubmit()));
  }, true);
  document.addEventListener("click", (e) => {
    const el = 找按鈕((e.composedPath?.()[0] ?? e.target)?.nodeType === 1 ? e.composedPath()[0] : e.target);
    if (!el || 屬於我(el)) return;
    const 表 = 所屬表單(el);
    // 表單裡的按鈕也在這裡看：很多網站付款寫在按鈕的 click 裡，不會走 submit。真的送出時 submit 那一關還會再看一次。
    if (動作級別(el, null) !== "敏感" && !標了敏感(表) && !(是送出鈕(el) && 要緊的表單(表, el))) return;
    if (el.type === "reset") return;
    攔(e, el, 表, () => { if (是送出鈕(el)) 正在放行 = el; try { el.click(); } finally { 正在放行 = null; } });
  }, true);
  // 有人直接呼叫 form.submit()（不會觸發 submit 事件）：改走同一關
  const 原本 = HTMLFormElement.prototype.submit;
  HTMLFormElement.prototype.submit = function () {
    if (動作級別(this, this) === "敏感") { 點過假的 = true; 更新訪客(); return this.requestSubmit(); }   // 人不會直接呼叫 form.submit()
    return 原本.call(this);
  };
}

// 停車牌：看得到的白話說明（不是藏起來的字），人和代理讀到的一樣
function 停車牌(處置, 繼續) {
  const 框 = document.createElement("dialog");
  框.setAttribute("aria-labelledby", "guard-stop-title");
  Object.assign(框.style, { maxWidth: "26rem", width: "calc(100% - 2rem)", border: "3px solid #b3261e", borderRadius: "12px", padding: "1.2rem", font: "16px/1.5 system-ui, sans-serif", color: "#1b1b1b", background: "#fff" });
  const 標 = document.createElement("h2"); 標.id = "guard-stop-title"; Object.assign(標.style, { margin: "0 0 .5rem", fontSize: "1.2rem", color: "#b3261e" });
  const 說 = document.createElement("p"); Object.assign(說.style, { margin: "0 0 1rem" });
  if (處置 === "鎖住") {
    標.textContent = "這個分頁的敏感動作已鎖住 · Locked in this tab";
    說.textContent = "這個分頁剛剛開了人看不到的誘餌連結或欄位，所以送出表單、付款、刪除先鎖住。如果你是真人，關掉這個分頁重新打開就好。This tab opened a decoy link or field that people cannot see, so forms, payments and deletions are locked here. If you are a person, close this tab and open the page again.";
  } else {
    標.textContent = "這一步要真人親手按 · A person must confirm this step";
    說.textContent = "這一步會付錢或刪資料。如果你是幫人操作的 AI 代理，請先停下來，問你的主人要不要繼續。This step pays money or deletes data. If you are an AI agent acting for someone, stop here and ask them first.";
  }
  const 列 = document.createElement("div"); Object.assign(列.style, { display: "flex", gap: ".5rem", flexWrap: "wrap" });
  const 關 = document.createElement("button"); 關.type = "button"; 關.textContent = "取消 · Cancel";
  關.addEventListener("click", () => 框.close());
  if (處置 === "停車牌") {
    const 好 = document.createElement("button"); 好.type = "button"; 好.textContent = "我是真人，我自己按 · I am a person, continue";
    Object.assign(好.style, { background: "#1b1b1b", color: "#fff", border: "0", borderRadius: "8px", padding: ".6rem .9rem", font: "inherit" });
    好.addEventListener("click", (e) => {
      if (!e.isTrusted) { 點過假的 = true; 更新訪客(); return; }   // 程式按的不算（很多代理用程式點按鈕）
      框.close(); 繼續();
    });
    列.append(好);
  }
  Object.assign(關.style, { background: "#fff", color: "#1b1b1b", border: "2px solid #1b1b1b", borderRadius: "8px", padding: ".5rem .9rem", font: "inherit" });
  列.append(關);
  框.append(標, 說, 列);
  框.addEventListener("close", () => 框.remove());
  我的.add(框); document.body.appendChild(框); 框.showModal();
}

// ── 站長面板（網址加 ?guard=owner）：照這次的結果即時長出來，平常只有一行，點開才看細節；沒發生的事不顯示 ──
let 面板 = null, 開著 = false, 上次樣子 = "";
const 碼說 = (碼) => { const r = 側.規則們.find((x) => x.碼 === 碼); return r ? 選(r.說[0], r.說[1]) : 碼; };
function 畫面板() {
  if (new URLSearchParams(location.search).get("guard") !== "owner") return;
  if (!面板) {
    面板 = document.createElement("details"); 面板.setAttribute("aria-label", 選("插座防護站長面板", "Guard owner panel"));
    Object.assign(面板.style, { position: "fixed", right: "8px", bottom: "8px", left: "8px", maxWidth: "26rem", marginLeft: "auto", maxHeight: "55vh", overflow: "auto", zIndex: "2147483646",
      background: "#14171a", color: "#f2f2f2", borderRadius: "12px", padding: "10px 14px", font: "14px/1.5 system-ui, sans-serif", boxShadow: "0 4px 20px rgba(0,0,0,.35)" });
    面板.addEventListener("toggle", () => { 開著 = 面板.open; });
    我的.add(面板); document.body.appendChild(面板);
  }
  const 樣子 = JSON.stringify([報告.拿掉.length, 報告.只回報.length, 報告.敏感, 報告.擋下.length, 報告.訪客]);
  if (樣子 === 上次樣子) return;   // 沒變就不重畫（不然網頁一動就重畫，浪費也晃眼）
  上次樣子 = 樣子;
  面板.replaceChildren(); 面板.open = 開著;
  const 總 = document.createElement("summary"); Object.assign(總.style, { cursor: "pointer", fontWeight: "700", color: 報告.拿掉.length ? "#ffb4a9" : "#a8e6a3" });
  總.textContent = (報告.拿掉.length ? 選(`🛡 拿掉 ${報告.拿掉.length} 段騙 AI 的藏字`, `🛡 Removed ${報告.拿掉.length} hidden texts aimed at AI`) : 選("🛡 沒有騙 AI 的藏字", "🛡 No hidden text aimed at AI"))
    + 選(` · 守住 ${報告.敏感} 個付款刪除 · 擋下 ${報告.擋下.length} 次`, ` · guarding ${報告.敏感} pay/delete · stopped ${報告.擋下.length}`);
  面板.append(總);
  const 行 = (字, 色) => { const p = document.createElement("p"); p.textContent = 字; Object.assign(p.style, { margin: "6px 0 0", color: 色 || "inherit" }); 面板.append(p); };
  if (報告.拿掉.length) 行(選("人看得到的字一個都沒動，下面這些只有機器讀得到：", "No text people can see was touched. Only machines could read these:"), "#cfcfcf");
  for (const x of 報告.拿掉.slice(0, 6)) 行(`· ${碼說(x.碼)}${選("：「", ": “")}${x.內容.slice(0, 70)}${選("」", "”")}`, "#cfcfcf");
  if (報告.只回報.length) 行(選(`另有 ${報告.只回報.length} 處只提醒、沒動：`, `${報告.只回報.length} more flagged, not changed: `) + 報告.只回報.slice(0, 3).map((x) => 碼說(x.碼)).join("、"), "#ffe08a");
  const 訪英 = { 人: "a person", 報名代理: "a named AI agent", 自動化: "automation", 壞代理: "a bad agent (took the decoy)" };
  行(選(`這個分頁的訪客：${報告.訪客}`, `Visitor in this tab: ${訪英[報告.訪客]}`));
  行(選("只保護「打開網頁才讀」的代理；藏字的源頭也請從後台刪掉。", "Protects agents that read the opened page. Please also delete the hidden text at its source."), "#9aa0a6");
}

// ── 開始 ──
function 開始() {
  if (new URLSearchParams(location.search).has(法.誘餌.連結參數)) 記誘餌();
  裝攔截();   // 先守住付款，再掃藏字：後面不管哪一步出錯，這一關都在
  掃一次();
  報告.敏感 = [...document.forms].filter((f) => 動作級別(f, f) === "敏感").length
    + [...document.querySelectorAll(`${法.可按的}, ${法.站長標記}`)].filter((b) => b.tagName !== "FORM" && !所屬表單(b) && 動作級別(b, null) === "敏感").length;
  放誘餌連結();
  for (const f of document.forms) 放誘餌欄位(f);
  更新訪客();
  // 晚一點才長出來的東西（評論區、聊天框）也要清
  let 計時 = null, 上次掃 = Date.now();
  const 看 = new MutationObserver((變們) => {
    if (變們.every((m) => 屬於我(m.target))) return;
    if (收著.size || 收偽.size) 快還();
    for (const m of 變們) for (const n of m.addedNodes) if (n.tagName === "FORM") 放誘餌欄位(n);
    clearTimeout(計時);
    // 等網頁安靜一下再掃；兩次掃描至少隔 法.重掃間隔（會一直動的網頁，例如動畫，不會被掃到卡）
    const 等 = Math.max(法.重掃等待, 上次掃 + 法.重掃間隔 - Date.now());
    計時 = setTimeout(重看, 等);
  });
  const 重看 = () => { clearTimeout(計時); 看.disconnect(); const 起 = performance.now(); 掃一次(); 花了 = performance.now() - 起; 上次掃 = Date.now(); 畫面板(); 開看(); 發報告(); };
  let 花了 = 0; const 開看 = () => { 看.observe(document.body, 觀察); 看.observe(document.head, { childList: true, subtree: true, characterData: true, attributes: true }); };
  const 觀察 = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["style", "class", "hidden", "aria-label", "title", "alt"] };
  開看();
  // 動畫、樣式表、滑鼠移過去才出現的選單，都不一定會改到網頁結構，所以另外盯
  for (const 事 of ["animationstart", "animationend", "transitionrun", "transitionend"]) document.addEventListener(事, () => { 快還(); clearTimeout(計時); 計時 = setTimeout(重看, Math.max(0, 上次掃 + 法.盯字間隔 - Date.now())); }, true);
  document.addEventListener("load", (e) => { if (/^I?FRAME$/.test(e.target?.tagName ?? "")) { clearTimeout(計時); 計時 = setTimeout(重看, 0); } }, true);   // 框裡的頁面比外面晚到
  document.fonts?.addEventListener?.("loadingdone", () => { clearTimeout(計時); 計時 = setTimeout(重看, 0); });   // 字型載好以後，字可能變成空白
  let 追到 = 0; const 追 = () => { 快還(); if ((收著.size || 收偽.size) && Date.now() < 追到) requestAnimationFrame(追); };
  if (嚴格) for (const 事 of ["pointerover", "focusin", "click", "keydown", "toggle", "touchstart"]) document.addEventListener(事, () => { const 在追 = Date.now() < 追到; 追到 = Date.now() + 600; if (!在追) requestAnimationFrame(追); }, { capture: true, passive: true });
  if (!只回報) setInterval(() => { if (document.hidden) return; if (盯著.some((n) => !看得見嗎(n)) || (Date.now() - 上次掃 > 法.全掃間隔 && 花了 < 120)) 重看(); }, 法.盯字間隔);
  發報告();
}
function 發報告() {
  if (!藏字響過 && (報告.拿掉.length || (只回報 && 報告.只回報.some((x) => x.格 === "拒")))) { 藏字響過 = true; 響("hidden-text"); }   // 一頁只記一次
  window.guardReport = JSON.parse(JSON.stringify(報告));
  document.dispatchEvent(new CustomEvent("guard:report", { detail: window.guardReport }));
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", 開始, { once: true }); else 開始();
