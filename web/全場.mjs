// 全場體檢頁：把 web/全場統計.json（只有總數，沒有任何網站名字）畫出來。統計由 tools/全場體檢.mjs 跑出逐站結果後加總。
import { 套用, 選, 語 } from "./語言.mjs";
import { 健檢法典 } from "../core/健檢法典.mjs";

套用({
  $標題: ["萬用插座 · 全場體檢", "Universal Socket · Whole-field check"],
  小標: ["萬用插座 · 全場體檢", "Universal Socket · Whole-field check"],
  八條標: ["八條檢查，全場的結果", "The eight checks across the field"],
  版本說明: ["這次全場體檢（2026 年 12 月 23 日）用的是當天健康檢查的八條。現在的健康檢查頁有 14 條（插座的判定加 13 條），所以今天去檢查同一個網站，會多看到幾條。",
    "This run (23 Dec 2026) used the eight checks the health check had that day. The health-check page now runs 14 (the socket's decision plus 13 more), so a site checked there today shows more lines."],
  結論: ["三週後再量一次，全場沒有變安全。", "Three weeks later, the field is no safer."],
  副標: ["同一套 8 條檢查、同一部插座法典，讀主辦方名單上每個網站本來就公開的檔案。這是公開設定的檢查，不是安全認證；只公布總數，不點名任何一個網站。", "The same eight checks and the same socket law, run over the files each site on the organizers' list already publishes. A check of public settings, not a security certification. Totals only; no site is named."],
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

// 第一屏：一句話＋兩輪並列（同一套 8 條檢查、同一部法典）。第二輪只有總數，細項在下面，是第一輪的
const t = s.第二輪, 拆2 = t?.攔下拆分, 日 = (x) => new Date(x).toLocaleDateString(語 === "en" ? "en-US" : "zh-TW", { month: "short", day: "numeric", timeZone: "UTC" });
$("結論").textContent = t ? 選("三週後再量一次，全場沒有變安全。", "Three weeks later, the field is no safer.")
  : 選(`名單上 ${n} 個參賽網站，只有 ${n - h.沒簽章} 個簽了章。`, `Of ${n} listed contest sites, ${n - h.沒簽章} signed its files.`);
document.querySelector('[data-字="副標"]').textContent = 選(
  `同一套 8 條檢查、同一部插座法典，讀主辦方名單上每個網站本來就公開的檔案。這是公開設定的檢查，不是安全認證；只公布總數，不點名任何一個網站。`,
  `The same eight checks and the same socket law, run over the files each site on the organizers' list already publishes. A check of public settings, not a security certification. Totals only; no site is named.`);
{
  const 表 = 元素("table", "兩輪"), 頭 = 元素("tr");
  表.append(元素("caption", null, 選("兩次全場體檢", "Two whole-field runs")));
  頭.append(元素("th"), 元素("th", null, 日(s.時間)), ...(t ? [元素("th", null, 日(t.時間))] : []));
  const 列們 = [
    [選("讀得到的網站", "Sites we could read"), `${n}`, t && `${t.可檢查}`, 選(`名單 ${s.名單}`, `of ${s.名單} listed`), t && 選(`名單 ${t.名單}`, `of ${t.名單} listed`)],
    [選("驗到相符簽章", "With a matching signature"), `${n - h.沒簽章}`, t && `${t.有簽章}`],
    [選("插座會攔下", "The socket would stop"), `${h.攔下}`, t && `${t.攔下}`, 百分(h.攔下, n), t && 百分(t.攔下, t.可檢查), "紅"],
    [選("其中直接拒絕", "of which refused outright"), `${h.拒}`, t && `${t.拒}`, null, null, "子"],
    [選("其中插座自己讀不懂", "of which the socket can't read them"), `${拆.讀不懂}`, t && `${拆2.讀不懂}`, null, null, "子 橘"],
  ];
  const 行 = [頭];
  for (const [名, a, b, 註a, 註b, 色] of 列們) {
    const tr = 元素("tr", 色 || null); tr.append(元素("th", null, 名));
    for (const [v, 註] of [[a, 註a], ...(t ? [[b, 註b]] : [])]) { const td = 元素("td"); td.append(元素("b", null, v)); if (註) td.append(元素("small", null, 註)); tr.append(td); }
    行.push(tr);
  }
  表.append(...行); $("大數").append(表);
  const 註們 = [選("「讀不懂」是插座的限制（不是英文，或不是規格的格式），不代表網站有問題。", "\"Can't read\" is the socket's limit (not in English, or not in the spec's format), not proof that a site is unsafe.")];
  if (t?.同一批) 註們.unshift(選(`兩次都讀得到的同一批 ${t.同一批.站} 站：${t.同一批.新加簽章} 站新加簽章，${t.同一批.攔下變放行} 站從攔下變放行，${t.同一批.放行變攔下} 站從放行變攔下。`,
    `The ${t.同一批.站} sites read both times: ${t.同一批.新加簽章} added a signature, ${t.同一批.攔下變放行} went from stopped to allowed, ${t.同一批.放行變攔下} went from allowed to stopped.`));
  if (t) 註們.push(選(`下面的細項是 ${日(s.時間)} 那一輪。`, `The details below are from the ${日(s.時間)} run.`));
  for (const x of 註們) $("大數").append(元素("p", "小", x));
}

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
  ...(t ? [[`第二輪（${日(t.時間)}）用同一份程式和同一部法典，主辦方的名單長到 ${t.名單} 個網站，總共讀了 ${t.總讀取.toLocaleString("en-US")} 個檔，同時最多 8 個網站；逐站結果一樣加密保存。`,
    `The second run (${日(t.時間)}) used the same code and the same law on the organizers' longer list: ${t.名單} sites, ${t.總讀取.toLocaleString("en-US")} files read, at most 8 sites at a time; per-site results are again stored encrypted.`]] : []),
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
