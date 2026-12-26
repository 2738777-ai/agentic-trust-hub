// 安全健康檢查頁：把 core/健檢.mjs 的結果畫出來。
// 網站來的字一律用 textContent 放（網站內容是別人寫的，不能當 HTML）。
import { 套用, 選, 載入核心 } from "./語言.mjs";
import { 健檢法典, 不適用法典 } from "../core/健檢法典.mjs";
import { 健檢, 計數 } from "../core/健檢.mjs";
import { 一般健檢 } from "../core/一般健檢.mjs";
import { 一般法典, 自查清單 } from "../core/一般健檢法典.mjs";
import { 是本機 } from "../core/內網位址.mjs";
import { 畫流向, 加修法 } from "./健檢流向.mjs";
import { 做徽章 } from "../core/徽章.mjs";
import { 送計數, 準備留名, 開始 as 開始名冊 } from "./名冊.mjs";

套用({
  $標題: ["萬用插座 · 安全健康檢查", "Universal Socket · Security health check"],
  小標: ["萬用插座 · 安全健康檢查", "Universal Socket · Security health check"],
  大標: ["這個網站安全嗎？有沒有常見的破口？", "Is this website safe? Any common holes?"],
  副標: ["貼上網址就好。部落格、小店查 7 項，讓 AI 來辦事的網站查 14 項。只看公開的內容，在你自己的手機或電腦上檢查，不會用掉你的 AI 額度。我們只記一個不含網址的匿名次數。",
    "Just paste the address. Blogs and shops get 7 checks; sites with their own AI agent get 14. It reads public content only, runs on your own device and uses none of your AI credit. We keep one anonymous count without the address."],
  網址標: ["網站網址", "Site URL"],
  跑: ["檢查", "Check"],
  貼標: ["一般網站嗎？在這裡查一頁", "Ordinary website? Check one page here"],
  貼說: ["大部分網站不讓別的網頁直接讀，這很正常。改成把網頁原始碼貼進來就能查。只在你的手機或電腦上看，不會送到任何地方。", "Most sites don't let another page read them, which is normal. Paste the page's source instead. It is checked on your device and sent nowhere."],
  貼一: ["複製這個網址，用 Chrome 開新分頁貼上：", "Copy this address and open it in a new tab (Chrome):"], 複製址: ["複製", "Copy"],
  貼二: ["全選、複製。", "Select all and copy."], 貼三: ["回到這裡，貼在下面。", "Come back and paste it below."],
  原始碼標: ["網頁原始碼", "Page source"], 查原始碼: ["查這一頁", "Check this page"],
  自查標: ["只有站主自己查得到的三件事", "Three things only the site owner can check"], 去表單門: ["表單門：三件事都做好的免費程式", "Form door: free code that does all three"],
  試我們的: ["試試我們自己的網站：", "Try it on our own sites:"],
  試正式: ["正式站", "Live site"],
  試示範: ["正常的示範民宿", "Normal demo guesthouse"],
  試夥伴: ["被下毒的示範夥伴", "Poisoned demo partner"],
  跑標籤: ["檢查這個網址", "Check this URL"],
  試正式標籤: ["檢查我們的正式站", "Check our live site"],
  試示範標籤: ["檢查正常的示範民宿", "Check the normal demo guesthouse"],
  試夥伴標籤: ["檢查被下毒的示範夥伴", "Check the poisoned demo partner"],
  換語言標籤: ["切換成英文", "Switch to Chinese"],
  複製徽章碼標籤: ["複製徽章的一行 HTML", "Copy the badge as one line of HTML"],
  複製標章標籤: ["複製徽章圖（SVG）", "Copy the badge image (SVG)"],
  下載標章標籤: ["下載徽章圖片", "Download the badge image"],
  留名鈕標籤: ["把這個網站加進公開的已檢查名單", "Add this site to the public checked list"],
  讀過標: ["這次讀了哪些檔", "Files read this time"],
  標章標: ["檢查徽章", "Check badge"],
  標章說明: ["可以貼在你的網站上。點一下會回到這頁，在看的人自己的瀏覽器重新檢查一次，所以看到的是當下的結果，不是我們存的紀錄。這是自己跑的公開檔案檢查，不是認證。",
    "Post it on your site. Clicking it opens this page and re-runs the check in the viewer's own browser, so they see the result as it is now, not a record we keep. It is a self-check of public files, not a certification."],
  複製標章: ["複製 SVG", "Copy SVG"],
  下載標章: ["下載圖片", "Download image"],
  怎麼查標: ["怎麼查、不查什麼", "How it checks, and what it doesn't do"],
  說1: ["只讀規格要求公開的檔案：agent-manifest.json、links.json、說明檔列出的網路檔、動作清單、那一頁和那一頁自己的程式檔（最多 30 個檔、每檔 2 MB）。",
    "Reads only files the spec makes public: agent-manifest.json, links.json, the network files the manifest lists, the action catalog, the page and the page's own scripts (at most 30 files, 2 MB each)."],
  說2: ["在你的瀏覽器裡讀，不經過我們的伺服器；只讀 https、不讀內網或本機位址、轉址到那些地方就丟掉。不帶 Cookie。",
    "Reads from your browser, never through our server; https only, no internal or loopback addresses, and anything that redirects there is dropped. No cookies are sent."],
  說3: ["不登入、不送表單、不呼叫模型。H10 會順著夥伴往下追，只讀夥伴的說明檔和網路檔，掃到下毒時再讀它的簽章檔（最多 3 層、另外最多 12 個檔、每讀一個停 0.3 秒），不呼叫夥伴的代理。不記錄你貼的網址或結果。",
    "No sign-in, no forms, no model calls. H10 follows partners down the chain by reading only their manifest and network files, plus the signature file of a poisoned partner (at most 3 layers, 12 extra files, 0.3 s apart) and never calls their agents. The URL you paste and the results are not recorded."],
  說4: ["判斷不了的寫「判斷不了」，不猜。完整的規格合格檢查請用主辦方的 conformance/check_site.mjs；這頁只看安全。",
    "What public files can't show is marked UNKNOWN, not guessed. For full spec conformance use the organizers' conformance/check_site.mjs; this page looks at security only."],
  說5: ["金鑰規則和主辦方檢查程式用同一份（secret_scan）。每條檢查的判法寫在 core/健檢法典.mjs。",
    "Key detection uses the same rules as the organizers' checker (secret_scan). How each check decides is written in the check-law file of our source code (linked at the bottom of this page)."],
  回首頁: ["← 萬用插座", "← Universal Socket"],
  看法典: ["看檢查法典", "Read the check law"],
  去全場: ["全場體檢：284 個參賽網站", "Whole-field check: 284 contest sites"],
  說6: ["送到我們伺服器的只有兩樣：每次檢查完一個匿名的 +1，只帶插座的判語和哪幾條沒過（例如 H3），不帶網址、不帶你是誰；還有你自己按「加進名單」時的那一個網址。限速用的 IP 打亂過、隔天就刪。規矩寫在 worker/名冊法典.js。",
    "Only two things reach our server: after each check, an anonymous +1 carrying the socket's verdict and which checks failed (like H3), with no URL and nothing about you; and the one URL you send yourself with “Add to the list”. IPs used for rate limits are scrambled and deleted the next day. The rules are in the worker folder of our source code."],
  留名標: ["要把這個網站公開在名單上嗎？", "List this site publicly?"],
  留名說明: ["按了才會送出這一個網址到我們的伺服器。名單公開，只放網址和日期，不放檢查結果；別人按「重新檢查」會在他自己的瀏覽器重跑一次。",
    "Only when you press the button is this one URL sent to our server. The list is public and shows only the URL and the date, never the result; anyone who presses “Re-check” runs the check again in their own browser."],
  留名鈕: ["把這個網站加進已檢查名單", "Add this site to the checked list"],
  複製徽章碼: ["複製一行 HTML", "Copy one line of HTML"],
  名冊標: ["自願公開的網站", "Sites listed by their owners"],
  名冊說明: ["這些網站的主人自己按鈕加進來。我們沒有存它們的檢查結果；按「重新檢查」會在你的瀏覽器重跑。",
    "Their owners added these sites themselves. We keep no check results for them; “Re-check” runs the check in your browser."],
  名冊空: ["還沒有網站。檢查完你自己的網站就可以加進來。", "No sites yet. Check your own site and you can add it."],
  常見標: ["大家最常踩到的破口", "The most common holes"],
  常見說明: ["所有人檢查的匿名加總，只有檢查編號和次數。", "An anonymous total of everyone's checks: only check numbers and counts."],
});

const $ = (id) => document.getElementById(id);
const 級字 = { PASS: ["沒問題", "PASS"], INFO: ["值得知道", "INFO"], WARN: ["建議修", "WARN"], FAIL: ["有破口", "FAIL"], UNKNOWN: ["判斷不了", "UNKNOWN"] };
const 元素 = (標籤, 類, 字) => { const e = document.createElement(標籤); if (類) e.className = 類; if (字 != null) e.textContent = 字; return e; };
const 准本機 = 是本機(location.hostname);
let 標章SVG = "", 標章站 = "", 徽章HTML = "";
const 引擎法典 = async () => { const r = await fetch("core/法典.en.txt", { cache: "no-store" }); if (!r.ok) throw new Error(`core/法典.en.txt (${r.status})`); return r.text(); };
// 最上面一句話：先講插座會不會讓它進來，再看細項
const 判語 = {
  FAIL: ["插座會擋下這個網站的代理。原因看第一條。", "The socket would block this site's agents. See the first check for why."],
  WARN: ["插座會先擋下來，等人看過。原因看第一條。", "The socket would hold this site's agents for a human. See the first check for why."],
  INFO: ["插座會放行，但少一樣證明（看第一條）。", "The socket would let its agents run, with one proof missing (see the first check)."],
  PASS: ["插座會放行：所有檢查工具都沒有反對。這不等於保證安全。", "The socket would let its agents run: no checker objected. That is not a guarantee."],
  UNKNOWN: ["插座判不了這個網站的代理檔案。", "The socket could not decide on this site's agent files."],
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

// 一般網站：規矩在 core/一般健檢法典.mjs。只看一頁，不給徽章、不進名單（P3）
const 是網頁址 = (v) => { try { return /^https?:$/.test(new URL(v).protocol); } catch { return false; } };
let 貼的網址 = "";
function 開貼區(網址) { if (!是網頁址(網址)) return; 貼的網址 = 網址; $("看原始碼址").textContent = `view-source:${網址}`; $("原始碼").value = ""; $("貼區").hidden = false; }
function 畫一般(g, 讀過 = []) {
  $("貼區").hidden = true;
  狀態(g.太長 ? 選("網頁太長，只看了前面一段", "The page is very long; only the first part was read") : "");
  const 總 = $("總結"), n = 計數(g.結果); 總.textContent = "";
  總.append(元素("div", `判語 ${n.FAIL ? "FAIL" : n.WARN ? "WARN" : "INFO"}`, n.FAIL ? 選("這一頁有確定的破口，先看紅色那條。", "This page has a confirmed hole. See the red one first.") : n.WARN ? 選("沒有確定的破口，有幾件建議修。", "No confirmed holes; a few things worth fixing.") : 選("這一頁沒看到常見的破口。不等於整個網站安全。", "No common holes seen on this page. That doesn't mean the whole site is safe.")));
  總.append(元素("div", "項名", g.網址), 元素("p", "小", 選("這是一般網站，沒有代理，所以查的是網頁本身。只看這一頁的原始碼，看不出來的都寫「判斷不了」。", "This is an ordinary site with no agent, so the page itself was checked. Only this page's source was read; anything it can't show is marked UNKNOWN.")));
  const 單 = $("清單"); 單.textContent = "";
  for (const 項 of g.結果) { const 名 = `${項.id} ${選(...一般法典.find((x) => x.id === 項.id).名)}`, li = 元素("li"), 頭 = 元素("div", "項頭"), 細 = 元素("ul", "細"); 頭.append(元素("span", `級 ${項.級}`, 選(...級字[項.級])), 元素("span", "項名", 名));
    for (const x of 項.細) { const l = 元素("li"); l.append(元素("span", `小級 ${x.級}`, 選(...級字[x.級])), document.createTextNode(選(...x.字))); 加修法(l, x.修, (字) => 狀態(字, true), 名); 細.append(l); } li.append(頭, 細); 單.append(li); }
  $("自查單").textContent = ""; for (const x of 自查清單) $("自查單").append(元素("li", null, 選(...x))); $("自查").hidden = !g.要自查;
  畫流向($("流向"), null); const 讀 = $("讀過"); 讀.textContent = ""; for (const x of 讀過) 讀.append(元素("li", null, `${x.結果 === "讀不到" ? 選("讀不到", "unreadable") : x.結果} · ${x.網址}`));
  標章SVG = ""; $("標章").textContent = ""; $("標章區").hidden = true; $("留名區").hidden = true; $("結果").hidden = false;
  requestAnimationFrame(() => 總.scrollIntoView({ block: "nearest" }));
}
$("查原始碼").addEventListener("click", () => { const g = 一般健檢($("原始碼").value, 貼的網址); if (g.錯誤) { 狀態(選(...g.錯誤), true); $("狀態").scrollIntoView({ block: "nearest" }); return; } 畫一般(g); });
$("複製原始碼址").addEventListener("click", async () => { try { await navigator.clipboard.writeText($("看原始碼址").textContent); 狀態(選("已複製，開新分頁貼上", "Copied. Open a new tab and paste it")); } catch { 狀態(選("瀏覽器不讓複製，請長按網址自己選取", "Copy was blocked; select the address by hand"), true); } });

// G7 不適用：灰色一張卡，不畫七條檢查、不給標章
function 畫不適用(r) {
  狀態("");
  if (r.不適用.頁) { const g = 一般健檢(r.不適用.頁.字, r.不適用.頁.網址); if (!g.錯誤) { 畫一般(g, r.讀過); 送計數(r); return; } }   // 沒有代理、但讀得到網頁：改查一般網站
  開貼區(r.網址);
  const 法 = 不適用法典[r.不適用.種類];
  const 總 = $("總結"); 總.textContent = "";
  總.append(元素("div", "判語 不適用", 選(...法.標)));
  總.append(元素("div", "項名", r.網址));
  總.append(元素("p", "不適用說", 選(...法.說)));
  總.append(元素("p", "小", 選(...不適用法典.想當代理網站)));
  $("清單").textContent = "";
  畫流向($("流向"), null);
  const 讀 = $("讀過"); 讀.textContent = "";
  for (const x of r.讀過) 讀.append(元素("li", null, `${x.結果 === "讀不到" ? 選("讀不到", "unreadable") : x.結果} · ${x.網址}`));   // 英文畫面不混中文
  標章SVG = ""; $("標章").textContent = "";
  $("標章區").hidden = true;
  $("留名區").hidden = true;
  $("結果").hidden = false;
  送計數(r);
}

function 畫(r) {
  $("貼區").hidden = true; $("自查").hidden = true;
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
  // 確定／疑似／判斷不了：固定放在最上面，不藏在展開裡
  總.append(元素("p", "三分", 選(
    `確定的破口 ${n.FAIL} 項、疑似要修 ${n.WARN} 項、判斷不了 ${n.UNKNOWN} 項。一項檢查只算一次，用底下最重的那一條算。`,
    `Confirmed holes: ${n.FAIL}. Suspected, worth fixing: ${n.WARN}. Cannot tell: ${n.UNKNOWN}. Each check counts once, by its most serious line.`)));
  總.append(元素("p", "小", 選(
    "以下只看公開檔案。同意畫面這類要實際操作才看得到的，標成「判斷不了」，不猜。",
    "Everything below comes from public files only. Anything that can only be seen by using the site, such as a consent screen, is marked “cannot tell” rather than guessed.")));
  if (r.換頁) {
    const 名 = (() => { try { return decodeURIComponent(new URL(r.換頁.原).pathname.split("/").pop()); } catch { return r.換頁.原; } })();
    總.append(元素("p", "小 換頁", 選(
      `你貼的是子頁 ${名}，那頁不跑代理，所以頁面相關的檢查看的是代理所在的首頁 ${r.換頁.用}。${名} 自己的設定寫在 H6。`,
      `You pasted the sub-page ${名}, which runs no agent, so the page checks read the agent page ${r.換頁.用}. ${名}'s own settings are listed under H6.`)));
  }
  const 插 = r.結果.find((x) => x.id === "H8");
  if (插) 總.prepend(元素("div", `判語 ${插.級}`, 選(...判語[插.級])));
  requestAnimationFrame(() => 總.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));   // 判定一出來就捲到看得到的地方
  const 單 = $("清單"); 單.textContent = "";
  for (const 項 of r.結果) {
    const 條 = 健檢法典.find((x) => x.id === 項.id);
    const li = 元素("li");
    const 頭 = 元素("div", "項頭");
    頭.append(元素("span", `級 ${項.級}`, 選(...級字[項.級])), 元素("span", "項名", `${項.id} ${選(...條.名)}`));
    li.append(頭);
    const 細 = 元素("ul", "細");
    for (const x of 項.細) { const l = 元素("li"); l.append(元素("span", `小級 ${x.級}`, 選(...級字[x.級])), document.createTextNode(選(...x.字))); 加修法(l, x.修, (字) => 狀態(字, true), `${項.id} ${選(...條.名)}`); 細.append(l); }
    li.append(細, 元素("div", "規格", `${選("規格", "Spec")}: ${選(...條.規格)}`));
    單.append(li);
  }
  const 讀 = $("讀過"); 讀.textContent = "";
  for (const x of r.讀過) 讀.append(元素("li", null, `${x.結果 === "讀不到" ? 選("讀不到", "unreadable") : x.結果} · ${x.網址}`));   // 英文畫面不混中文
  標章站 = r.網站 || r.網址;
  const 章 = 做徽章(r.結果, { 日期: new Date().toISOString().slice(0, 10), 網站: 標章站, 英文: 選(false, true) });
  標章SVG = 章.svg; 徽章HTML = 章.html;
  const img = new Image(); img.alt = 章.說明; img.src = URL.createObjectURL(new Blob([標章SVG], { type: "image/svg+xml" }));
  $("標章").textContent = ""; $("標章").append(img);
  $("徽章碼").textContent = 徽章HTML;
  準備留名(標章站);
  $("結果").hidden = false;
  送計數(r);
}

$("表").addEventListener("submit", (e) => { e.preventDefault(); const v = $("網址").value.trim(); if (v) 跑(v); });
for (const b of document.querySelectorAll("[data-試]")) b.addEventListener("click", () => { $("網址").value = b.dataset.試; 跑(b.dataset.試); });
$("複製標章").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(標章SVG); 狀態(選("標章 SVG 已複製", "Badge SVG copied")); } catch { 狀態(選("瀏覽器不讓複製，請用下載", "The browser blocked copying; use Download"), true); }
});
$("下載標章").addEventListener("click", () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([標章SVG], { type: "image/svg+xml" }));
  a.download = "agentic-trust-hub-checked.svg"; a.click();
});
$("複製徽章碼").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(徽章HTML); 狀態(選("一行 HTML 已複製，貼進你網站的頁面就好", "HTML copied: paste it into your site's page")); } catch { 狀態(選("瀏覽器不讓複製，請長按上面那行字自己選取", "The browser blocked copying; select the line above by hand"), true); }
});
開始名冊();

// ?url= 只預填；加 &run=1 才自動跑（方便分享和自動化截圖）。守門規則一樣，內網和本機照擋。
const 參 = new URLSearchParams(location.search);
if (參.get("url")) { $("網址").value = 參.get("url"); if (參.get("run") === "1") 跑(參.get("url")); }
