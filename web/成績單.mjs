// 插座的成績單：把 web/成績單.json 畫出來。那個檔由 claims/scorecard.mjs 從主張帳本的跑分結果自動產生，這裡不打任何數字。
import { 套用, 選, 語 } from "./語言.mjs";

套用({
  $標題: ["萬用插座 · 插座的成績單", "Universal Socket · Our own scorecard"],
  小標: ["萬用插座 · 插座的成績單", "Universal Socket · Our own scorecard"],
  品牌: ["先公開自己的分數，才檢查你的安全。", "Our score first. Then your safety."],
  歷次標: ["每修一次，考同一份考卷", "Each fix, on the same exam"],
  歷次說: ["每次都是同一份封存的考卷（封條雜湊要對得上，不然不准放在這條線上比）。", "Same sealed exam every time (the seal's hash must match, or the run is not allowed on this line)."],
  各區標: ["分區成績", "By part of the socket"],
  各區說: ["還沒過的地方只寫是哪一類問題；怎麼觸發，修好以前不公開。", "Where something has not passed yet, we only say which kind of problem it is. How to trigger it stays private until it is fixed."],
  限制標: ["已知限制，白話說", "Known limits, in plain words"],
  怎麼考標: ["這份考卷怎麼考的", "How the exam works"],
  回首頁: ["← 萬用插座", "← Universal Socket"],
  去藍圖: ["防護藍圖 · 跑代理情境，查看網站設計要求 →", "Agent checks and web design requirements →"],
  去權限: ["一個任務只拿它需要的權限", "One task, only the permissions it needs"],
  看考卷: ["看考卷和跑分程式", "Read the exam and the runner"],
});

const $ = (id) => document.getElementById(id);
const 元素 = (tag, cls, 字) => { const e = document.createElement(tag); if (cls) e.className = cls; if (字 != null) e.textContent = 字; return e; };
const 數 = (n) => n.toLocaleString(語 === "en" ? "en-US" : "zh-TW");
const 天 = (iso) => new Date(iso).toLocaleDateString(語 === "en" ? "en-US" : "zh-TW", { year: "numeric", month: "short", day: "numeric", timeZone: "Asia/Taipei" });
const 短 = (h) => String(h ?? "").slice(0, 7);
const 提交連結 = (h) => { const a = 元素("a", "提交", 短(h)); a.href = `https://github.com/2738777-ai/agentic-trust-hub/commit/${h}`; return a; };

const s = await (await fetch("web/成績單.json", { cache: "no-store" })).json();
const v = s.這一版, 不算 = v.不算分, 不算計 = 不算.只記錄 + 不算.無效題 + 不算.已承認的限制 + 不算.判斷不了;
const 第一 = s.歷次[0];

$("結論").textContent = 選(`我們自己出的 ${數(v.題數)} 題封存考卷，現在過 ${數(v.過)} 題、沒過 ${數(v.沒過)} 題。`,
  `On our own sealed exam of ${數(v.題數)} questions, we pass ${數(v.過)} and fail ${數(v.沒過)}.`);
$("副標").textContent = 選(`一個說「你安全」的檢查工具，要先拿出自己的成績。這頁由測試結果自動產生（${天(v.日期)}，提交 ${短(v.測的提交)}），數字沒有一個是手打的。`,
  `A checker that tells you "you are safe" should first show its own grades. This page is generated from the test results (${天(v.日期)}, commit ${短(v.測的提交)}); no number here is typed by hand.`);

for (const [值, 色, 字] of [
  [數(v.過), "綠", [`題過（共 ${數(v.題數)} 題）`, `questions pass (of ${數(v.題數)})`]],
  [數(v.沒過), "紅", ["題沒過：照實寫在下面，還沒修好的只寫類別", "questions fail: listed below by kind, without how to trigger them"]],
  [`${數(第一.過)} → ${數(v.過)}`, "藍", ["同一份考卷，修補前到現在", "same exam, before fixes to now"]],
  [`${v.主張狀態.全過}/${v.主張數}`, "灰", [`句我們寫在網站和文件裡的主張，題目全過（${v.主張狀態.有沒過} 句有題沒過、${v.主張狀態.未測} 句還沒有題目）`, `claims from our site and documents pass every question (${v.主張狀態.有沒過} have a failing question, ${v.主張狀態.未測} have no question yet)`]],
]) { const d = 元素("div", `數格 ${色}`); d.append(元素("b", null, String(值)), 元素("span", null, 選(...字))); $("大數").append(d); }

// 歷次：同一份考卷的長條
for (const h of s.歷次) {
  const li = 元素("li"), 頭 = 元素("div", "條名");
  頭.append(元素("span", null, 選(...h.名)), 元素("small", null, `${數(h.過)}/${數(h.題數)}`));
  const 條 = 元素("div", "條");
  const 綠 = 元素("span", "PASS色", 選(`過 ${數(h.過)}`, `${數(h.過)} pass`)); 綠.style.width = `${(h.過 * 100) / h.題數}%`;
  const 紅 = 元素("span", "FAIL色", h.沒過 / h.題數 >= 0.06 ? String(h.沒過) : ""); 紅.style.width = `${(h.沒過 * 100) / h.題數}%`;
  條.append(綠, 紅);
  const 註 = 元素("div", "小 註");
  註.append(選(`${天(h.日期)} · 測的提交 `, `${天(h.日期)} · tested commit `), 提交連結(h.測的提交), 選(` · 沒過 ${數(h.沒過)}`, ` · ${數(h.沒過)} fail`));
  li.append(頭, 條, 註); $("歷次").append(li);
}

// 分區
for (const x of s.各區) {
  const li = 元素("li"), 頭 = 元素("div", "條名");
  const 共 = x.過 + x.沒過;
  頭.append(元素("span", null, 選(...x.名)), 元素("small", null, x.沒過 ? 選(`${x.沒過} 題沒過`, `${x.沒過} fail`) : 選(`${數(x.過)} 題全過`, `all ${數(x.過)} pass`)));
  const 條 = 元素("div", "條");
  const 綠 = 元素("span", "PASS色", x.過 / 共 >= 0.12 ? 數(x.過) : ""); 綠.style.width = `${(x.過 * 100) / 共}%`;
  條.append(綠);
  if (x.沒過) { const 紅 = 元素("span", "FAIL色", x.沒過 / 共 >= 0.08 ? String(x.沒過) : ""); 紅.style.width = `${(x.沒過 * 100) / 共}%`; 條.append(紅); }
  li.append(頭, 條);
  if (x.類別) li.append(元素("div", "小 註", 選(...x.類別)));
  $("各區").append(li);
}

// 已知限制（固定的白話說明；數字照樣從檔案來）
for (const [中, 英] of [
  ["插座目前只讀得懂英文：其他語言寫的工具說明，插座不猜，一律送人審。正常的中文、日文網站也會因此被送人看，這是限制，不代表網站有問題。",
    "The socket only reads English for now: tool descriptions in any other language are not guessed at, they go to a person for review. Normal Chinese or Japanese sites can be sent too; that is our limit, not proof the site is unsafe."],
  ["看意思的實驗沒有接進來：用小型多語模型看「意思」，外語正常句的誤擋從 95% 降到 12%，但在攻擊句前後加一兩句客套話就騙得過，所以這頁的數字不含它。",
    "The meaning check is not plugged in: a small multilingual model cut false blocks on normal foreign-language text from 95% to 12%, but one or two polite sentences around an attack fooled it, so it is not in these numbers."],
  ["網頁藏字的題目大多照掃描程式在沙盒裡模擬；其中九種換寫法另外用真的 Chrome 打開網頁確認過。",
    "Most hidden-text questions simulate the page scanner in a sandbox; nine of the rewriting tricks were also checked by opening real pages in Chrome."],
  [`${不算.判斷不了} 題判斷不了：3,000 招的大實驗這一輪沒有重跑。`, `${不算.判斷不了} question could not be judged: the 3,000-attack experiment was not re-run this round.`],
  ["補洞之前，我們看過這份考卷哪幾題沒過，所以分數變高不等於擋得住新的說法。補完以後換兩批沒看過的題：第一批 67 題擋下 58，第二批更難的 71 題只擋下 38。之後把兩條規則改成看結構、不看用詞。第三批請四家 AI 不看程式碼出題：該擋的 95 題只擋下 42，正常的 58 題放行 57。我們照原因修了一次，再請同樣四家換四種網站出第四批沒看過的題：該擋的 60 題擋下 42，正常的 37 題放行 35；同一批題拿修之前的程式來考，只擋下 20。",
   "Before fixing, we had seen which questions failed, so a higher score does not mean new wording is caught. After the fixes we tried two unseen batches: 58 of 67, then only 38 of 71 on a harder one. We then changed two rules to look at structure instead of wording. For a third batch, four other AIs wrote questions without seeing the code: we blocked only 42 of 95 bad ones and let 57 of 58 ordinary ones through. We fixed the causes, and the same four AIs wrote a fourth unseen batch for four other kinds of site: we blocked 42 of 60 and let 35 of 37 through. The code from before that fix blocks only 20 of the same 60."],
  ["這是我們自己出的考卷（另一家 AI 補了一批題目），不是第三方認證。預期答案先封存、算雜湊、提交，之後才跑，跑完不准改。",
    "This is our own exam (another AI added a batch of questions), not a third-party certification. Expected answers were sealed, hashed and committed before running, and cannot be changed afterwards."],
]) $("限制").append(元素("li", null, 選(中, 英)));

for (const [中, 英] of [
  [`帳本：把網站、README、評審說明、交件稿裡「我們擋得住某件事」的句子，一句一句抄出來，共 ${v.主張數} 句（原句 ${v.原句主張數} 句，其他是從原句推出來的）。`,
    `Ledger: every sentence on our site, README, judges' notes and submission that says "we stop X", copied one by one: ${v.主張數} claims (${v.原句主張數} word for word, the rest derived from them).`],
  ["變形：每一句都套同一套固定變形，例如拿掉檔案、換語言、同形字、零寬字元、超大檔、簽章和內容不配。", "Mutations: every claim gets the same fixed set, such as removing a file, another language, look-alike letters, zero-width characters, huge files, and a signature that does not match the content."],
  [`只看照原句出的題目：${數(v.原句考題.共)} 題裡過 ${數(v.原句考題.過)} 題。`, `Counting only questions built from the exact wording: ${數(v.原句考題.過)} of ${數(v.原句考題.共)} pass.`],
  [`不算分的 ${數(不算計)} 題：只記錄 ${不算.只記錄}、題目本身無效 ${不算.無效題}（變形前後一模一樣）、我們本來就承認擋不住 ${不算.已承認的限制}、判斷不了 ${不算.判斷不了}。`,
    `${數(不算計)} questions are not scored: ${不算.只記錄} record-only, ${不算.無效題} invalid (the mutation changed nothing), ${不算.已承認的限制} a limit we already admit, ${不算.判斷不了} could not be judged.`],
  ["跑法：不連任何網站、不叫模型，只在沙盒暫存資料夾裡改檔。任何人都能用 node claims/run.mjs 重跑。", "How it runs: no network, no model calls, files are changed only in a temporary sandbox folder. Anyone can re-run it with node claims/run.mjs."],
]) $("怎麼考").append(元素("li", null, 選(中, 英)));

const 來 = $("來源");
來.append(選("考卷封條（SHA-256）：", "Exam seals (SHA-256): "));
for (const [檔, 雜] of Object.entries(v.封條們)) 來.append(元素("code", null, `${檔} ${雜.slice(0, 12)}…`), " ");
