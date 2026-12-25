// 全場體檢頁：把 web/全場統計.json（只有總數，沒有任何網站名字）畫出來。統計由 tools/全場體檢.mjs 跑出逐站結果後加總。
import { 套用, 選, 語 } from "./語言.mjs";
import { 健檢法典 } from "../core/健檢法典.mjs";

套用({
  $標題: ["萬用插座 · 全場體檢", "Universal Socket · Whole-field check"],
  小標: ["萬用插座 · 全場體檢", "Universal Socket · Whole-field check"],
  八條標: ["八條檢查，全場的結果", "The eight checks across the field"],
  版本說明: ["這次全場體檢（2026 年 12 月 23 日）用的是當天健康檢查的八條。現在的健康檢查頁有 14 條（插座的判定加 13 條），所以今天去檢查同一個網站，會多看到幾條。",
    "This run (23 Dec 2026) used the eight checks the health check had that day. The health-check page now runs 14 (the socket's decision plus 13 more), so a site checked there today shows more lines."],
  結論: ["名單上的參賽網站，幾乎都沒有簽章。", "Almost no site on the contest list signs its files."],
  副標: ["我們用健康檢查頁同一套程式，讀了主辦方名單上每個網站本來就公開的檔案。這是公開檔案的設定檢查，不是安全認證；只公布總數，不點名任何一個網站。", "We ran the same code as our health-check page over the files that each site on the organizers' list already publishes. It is a check of public settings, not a security certification. We publish totals only and name no site."],
  常見標: ["最常見的三個問題，和一行修法", "The three most common problems, with a one-line fix"],
  我們標: ["同一把尺量我們自己", "The same ruler on our own site"],
  我們說: ["這裡可以點名，因為是我們自己的網站。兩個「值得知道」不是破口：模型服務和示範夥伴放在同一個來源，而全場體檢是從我們自己的來源去讀的。", "We can name this one: it is ours. The two \"worth knowing\" notes are not holes: our model service shares an origin with our demo partner, and the whole-field run read from our own origin."],
  怎麼量標: ["怎麼量的、沒做什麼", "How we measured, and what we did not do"],
  回首頁: ["← 萬用插座", "← Universal Socket"],
  去健檢: ["檢查一個代理網站", "Check one agentic site"],
  看程式: ["看全場體檢的程式", "Read the whole-field script"],
});

const $ = (id) => document.getElementById(id);
const 級名 = { PASS: ["沒問題", "Pass"], INFO: ["值得知道", "Worth knowing"], UNKNOWN: ["判斷不了", "Can't tell"], WARN: ["建議修", "Should fix"], FAIL: ["有破口", "Fail"] };
const 順序 = ["PASS", "INFO", "UNKNOWN", "WARN", "FAIL"];
const 條名 = Object.fromEntries(健檢法典.map((x) => [x.id, x.名]));
const 元素 = (tag, cls, 字) => { const e = document.createElement(tag); if (cls) e.className = cls; if (字 != null) e.textContent = 字; return e; };
const 百分 = (a, b) => `${((a * 100) / b).toFixed(1).replace(/\.0$/, "")}%`;

const s = await (await fetch("web/全場統計.json", { cache: "no-store" })).json();
const n = s.可檢查, h = s.頭條, 拆 = s.攔下拆分;
// 疑似外露的金鑰：在對方被私下告知之前，不公布個數（s.金鑰公布 為 true 才顯示）
const 公布金鑰 = s.金鑰公布 === true;
const 日期 = new Date(s.時間).toLocaleDateString(語 === "en" ? "en-US" : "zh-TW", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

// 第一屏一句話
$("結論").textContent = 選(
  `名單上 ${n} 個參賽網站，只有 ${n - h.沒簽章} 個簽了章。插座會攔下 ${h.攔下} 個：${拆.有風險} 個是設計或指令有風險，${拆.讀不懂} 個是插座目前讀不懂（不是英文，或格式不合）。`,
  `Of ${n} listed contest sites, ${n - h.沒簽章} signed its files. The socket would stop ${h.攔下}: ${拆.有風險} for a risky design or instruction, and ${拆.讀不懂} because it cannot read them yet (not in English, or not in the expected format).`);
document.querySelector('[data-字="副標"]').textContent = 選(
  `我們用健康檢查頁同一套程式，讀了主辦方名單上 ${s.名單} 個網站本來就公開的檔案（${日期}）。這是公開檔案的設定檢查，不是安全認證；只公布總數，不點名任何一個網站。`,
  `We ran the same code as our health-check page over the files that each of the ${s.名單} sites on the organizers' list already publishes (${日期}). It is a check of public settings, not a security certification. We publish totals only and name no site.`);

// 四個大數字
for (const [值, 色, 字] of [
  [h.沒簽章, "灰", [`個網站沒有簽章（共 ${n} 個）：沒有簽章，就沒辦法用簽章查出檔案有沒有被偷換`, `of ${n} sites have no signature, so no one can use a signature to check whether their files were swapped`]],
  [拆.有風險, "紅", [`個的設計或指令有風險，會被插座攔下：${拆.有風險送人審} 個送人審，${拆.有風險拒} 個直接拒絕`, `have a risky design or instruction and would be stopped: ${拆.有風險送人審} sent to a person, ${拆.有風險拒} refused outright`]],
  [拆.讀不懂, "橘", [`個插座目前讀不懂，也會被攔下：${拆.非英文送人審} 個不是英文（送人審），${拆.格式不合拒} 個格式不合（拒絕）。這是插座的限制，不代表網站有問題`, `the socket cannot read yet, so they are stopped too: ${拆.非英文送人審} not in English (sent to a person), ${拆.格式不合拒} not in the expected format (refused). This is the socket's limit, not proof that the site is unsafe`]],
  [s.讀不到, "藍", [`個讀不到（共 ${s.名單} 個，${百分(s.讀不到, s.名單)}）`, `could not be read (of ${s.名單}, ${百分(s.讀不到, s.名單)})`]],
]) { const d = 元素("div", `數格 ${色}`); d.append(元素("b", null, String(值)), 元素("span", null, 選(...字))); $("大數").append(d); }

// 八條檢查的長條
for (const 級 of 順序) { const sp = 元素("span"); const i = 元素("i", `${級}色`); sp.append(i, 選(...級名[級])); $("圖例").append(sp); }
for (const id of ["H8", "H1", "H2", "H3", "H4", "H5", "H6", "H7"]) {
  const 計 = s.條[id], li = 元素("li"), 頭 = 元素("div", "條名");
  const 壞 = (計.WARN ?? 0) + (計.FAIL ?? 0);
  頭.append(元素("span", null, 選(...條名[id])), 元素("small", null, 壞 ? 選(`${壞} 個要修`, `${壞} to fix`) : 選("都沒問題", "all clear")));
  const 條 = 元素("div", "條");
  const 藏金鑰 = id === "H2" && !公布金鑰;   // 金鑰那條：通知對方之前，不畫出有幾個
  if (藏金鑰) 頭.lastChild.textContent = 選("有問題的個數，私下通知對方之後才公布", "count shown after the owners are told privately");
  for (const 級 of 順序) { const v = 計[級] ?? 0; if (!v) continue; if (藏金鑰) continue; /* 連「沒問題」的個數也不畫，免得用總數一減就算出來 */ const sp = 元素("span", `${級}色`, v / n >= 0.08 ? String(v) : ""); sp.style.width = `${(v * 100) / n}%`; sp.title = `${選(...級名[級])} ${v}`; 條.append(sp); }
  li.append(頭, 條); $("條們").append(li);
}

// 最常見的三個問題
const 常 = Object.fromEntries(s.常見.map((x) => [x.id, x]));
const 原 = s.攔下原因;
for (const [題, 說, 修, 碼] of [
  [[`${拆.有風險} 個網站的設計或指令有風險（${百分(拆.有風險, n)}）：${拆.有風險送人審} 個送人審、${拆.有風險拒} 個直接拒絕`, `${拆.有風險} sites have a risky design or instruction (${百分(拆.有風險, n)}): ${拆.有風險送人審} sent to a person, ${拆.有風險拒} refused outright`],
    [`最多的原因是同一個代理同時「讀別人的內容、碰私密資料、又能往外送」（${原.三合一} 個）；其次是私密資料可能被帶出去（${原.私密外流} 個）、要訪客給密碼或卡號（${原.要密碼} 個，有些可能是故意做的攻擊示範）。`,
      `The top reason is one agent that reads untrusted content, touches private data and can send things out (${原.三合一} sites); next, private data that can cross a boundary (${原.私密外流}) and asking the visitor for passwords or card numbers (${原.要密碼}, some possibly deliberate attack demos).`],
    ["把「會往外送」的工具拆到另一個代理，或送出前先跳同意畫面；再用 NandaSeal（MIT）簽章，簽好的檔放在說明檔旁邊（我們的做法在 tools/簽本站.mjs）：", "Split the tool that sends things out into its own agent, or ask the visitor first; then sign with NandaSeal (MIT) and publish the signed file next to the manifest (our own signing script is in the tools folder of our source code):"],
    "agent-manifest.json\nagent-facts.signed.json   ← NandaSeal"],
  [[`${常.H5.站} 個網站的說明檔有指到本機或自訂協定的網址（${百分(常.H5.站, n)}）`, `${常.H5.站} manifests point at localhost or a made-up scheme (${百分(常.H5.站, n)})`],
    [`${常.H5.本機} 個留著 localhost（開發時沒拿掉，訪客的瀏覽器會去碰訪客自己的電腦），${常.H5.怪協定} 個用 browser:// 這類自訂寫法（多半是瀏覽器裡的模型，不一定是破口，但別的網站的代理分不清）。有些網站兩種都有，所以加起來會比總數多。`,
      `${常.H5.本機} still list localhost (left over from development, and a visitor's browser would reach the visitor's own machine); ${常.H5.怪協定} use a made-up scheme such as browser:// (usually an in-browser model: not always a hole, but other sites' agents can't tell). Some sites do both, so the parts add up to more than the total.`],
    ["上線前從 agent-manifest.json 拿掉 localhost；瀏覽器裡的模型用文字說明，不寫成網址：", "Remove localhost from agent-manifest.json before publishing; describe an in-browser model in words, not as a URL:"],
    '"allowed_peers": ["https://partner.example"]   // not "http://localhost:3000"'],
  [[`${常.H6.站} 個網站的網頁允許連到任何網站（${百分(常.H6.站, n)}）`, `${常.H6.站} pages let scripts connect anywhere (${百分(常.H6.站, n)})`],
    ["網頁的安全規則（CSP）寫了 connect-src 允許任何網站：代理被塞指令時，可以把資料偷偷送到任何地方。",
      "The page's security policy (CSP) allows connect-src to any site: an agent fed a hidden instruction could send data anywhere."],
    ["只列你真的要連的網站：", "List only the sites you really connect to:"],
    "Content-Security-Policy: connect-src 'self' https://your-model-service.example"],
]) {
  const li = 元素("li");
  li.append(元素("div", "題", 選(...題)), 元素("div", "修", 選(...說)));
  const 修格 = 元素("div", "修", 選(...修)); 修格.append(元素("code", null, 碼)); li.append(修格);
  $("常見").append(li);
}

// 我們自己
for (const id of ["H8", "H1", "H2", "H3", "H4", "H5", "H6", "H7"]) {
  const 級 = s.我們[id], li = 元素("li");
  li.append(元素("span", `級 ${級}`, 選(...級名[級])), 元素("span", null, 選(...條名[id])));
  $("我們").append(li);
}

// 怎麼量的
for (const 句 of [
  [`跟健康檢查頁同一份程式（core/健檢.mjs）和同一份插座法典，在 GitHub 的機器上依序跑 ${s.名單} 個網站，總共讀了 ${s.總讀取} 個檔。`,
    `Same code and the same socket law as the health-check page, run site by site on a GitHub machine: ${s.名單} sites, ${s.總讀取} files read in total.`],
  ["只讀規格要求公開的檔案；不登入、不送表單、不呼叫任何代理或模型、不碰夥伴網站。同一個網站兩次讀取至少隔 2.5 秒，同時最多 6 個網站。照瀏覽器的跨站規則：網站沒讓別的網站讀，就算讀不到。",
    "Only files the spec makes public. No sign-in, no forms, no agent or model calls, no partner sites. At least 2.5 seconds between two reads on the same site, at most 6 sites at a time. Browser cross-origin rules apply: a file other sites may not read counts as unreadable."],
  ["逐站結果加密保存，只有我們看得到；這頁只放總數。有幾個網站的公開檔案裡看起來有真的模型金鑰：我們先私下告訴對方，告訴之後才在這裡放個數，永遠不點名。",
    "Per-site results are stored encrypted and only we can read them; this page shows totals only. A few sites appear to publish a real model key in public files. We tell those owners privately first; the count goes up here only after they have been told, and no site is ever named."],
  [`插座會攔下的 ${h.攔下} 個裡，有 ${拆.讀不懂} 個只是因為插座讀不懂：${拆.非英文送人審} 個不是英文，${拆.格式不合拒} 個不是規格的格式。插座目前的進門檢查只讀得懂英文，其他語言會送人看，不會直接放行。`,
    `Of the ${h.攔下} sites the socket would stop, ${拆.讀不懂} are stopped only because it cannot read them: ${拆.非英文送人審} are not in English and ${拆.格式不合拒} are not in the spec's format. The socket's entry check reads English today; other languages go to a person, never straight through.`],
  [`「判斷不了」不是壞事：${s.判斷不了.CSP} 個網站的網頁安全規則（CSP）多半用伺服器標頭送，從別的網站讀不到，所以這一條寫判斷不了，不猜。`,
    `"Can't tell" is not a failure: ${s.判斷不了.CSP} sites most likely send their page security policy (CSP) as a server header, which another site cannot read, so that check says can't tell instead of guessing.`],
  ["這是公開檔案的設定檢查，不是安全認證，也不代表網站好不好用。", "A check of public settings: not a security certification, and not a judgment of how good a site is."],
]) $("怎麼量").append(元素("li", null, 選(...句)));
