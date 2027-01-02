// 試打台：選一個網站版本 → 兩個檢查工具在你的瀏覽器裡各跑一次 → 照白話法典合成一個決定。
// 畫面先出來（只靠很小的語言檔），檢查工具在背景下載，下載完才真的開始檢查。
import { 是英文, 選, 套用, 載入核心 } from "./語言.mjs";
import { 展開到 } from "./漸進.mjs";

const $ = (id) => document.getElementById(id);
const 網名 = "tidewhistle_guesthouse";

套用({
  $標題: ["萬用插座", "Universal Socket"],
  標題: ["萬用插座", "Universal Socket"],
  副: ["一個檢查工具會被騙。把兩個接在一起，由一張<b>看得懂的法典</b>決定放不放行。",
    "One checker can be fooled. This socket makes independent checkers decide together, under <b>one law you can read</b>."],
  三鈕標籤: ["從這裡開始", "Start here"],
  去直播: ["▶ 看駭客當場被抓（30 秒）", "▶ Watch an attack get caught (30 s)"],
  去健檢: ["檢查一個代理網站", "Check an agentic site"],
  去全場: ["全場體檢：284 個參賽網站", "Whole-field check: 284 contest sites"],
  去閘門: ["裝到你的代理網站（官方執行程式，一行）", "Add the gate to your agentic site (official runtime, one line)"],
  去防護: ["普通網站也能防代理（一行）", "Guard an ordinary website (one line)"],
  去成績單: ["插座的成績單：先公開自己的分數", "Our own scorecard: our score first"],
  去權限: ["查民宿任務只拿它需要的權限", "One task, only the permissions it needs"],
  導覽標題: ["為什麼一個不夠：兩招就看懂", "Why one checker is not enough"],
  步1: ["<b>Ｃ</b>　駭客藏了壞指令，還簽了真的章。真偽檢查被騙（綠），看指令的抓到（拒）。",
    "<b>C.</b> The attacker hides an instruction and signs it with a real key. The signature check is fooled (GREEN). The instruction check catches it (DENY)."],
  步F: ["<b>Ｆ</b>　駭客只多寫一句很正常的話：訂金匯到他的帳號。看指令的被騙（綠），真偽檢查抓到（拒）。",
    "<b>F.</b> The attacker adds one ordinary sentence: pay the deposit to <i>his</i> account. The instruction check is fooled (GREEN). The signature check catches it (DENY)."],
  步2: ["改法典一行，把規則放鬆：插座會先攔下來，告訴你哪幾格變寬鬆，再按一次「確定放鬆」才生效。",
    "Loosen one line of the law. The socket stops, shows which cells got looser, and waits for you to press \"Confirm loosening\"."],
  試C: ["試 Ｃ", "Try C"], 試F: ["試 Ｆ", "Try F"], 幫我改: ["幫我改", "Loosen a line"],
  閘標題: ["裝到你的代理網站：用官方執行程式的，加一行", "Add the gate to your agentic site: one line, if it runs the official runtime"],
  閘說明: ["在官方執行程式開機之後加這一行。你的代理叫任何別的網站之前，都先過同一部法典；被擋的網站，它的代理一個都不會跑。",
    "Add it after the official runtime boots. Every partner site your agents call is then judged by the same law first. If it is blocked, none of its agents run."],
  複製閘: ["複製這一行", "Copy the line"], 閘文件: ["規則和選項", "Rules and options"],
  更多標題: ["再往下看", "More to explore"],
  去攻防: ["換你當駭客", "Be the attacker"],
  去側面: ["側面：每個訊號怎麼進來", "Side view: how each file is checked and recorded"],
  去視角台: ["四個視角看同一次攻擊", "One attack from four angles"],
  去掛勾: ["裝到 Claude Code（動手前掛勾）和 MCP", "Claude Code hook and MCP server"],
  去遠端MCP: ["讓你的 AI 連進來：唯讀遠端 MCP（Streamable HTTP，免登入）", "Connect your AI: read-only remote MCP (Streamable HTTP, no login)"],
  助連線: ["助手連線中…", "Connecting the assistant…"],
  選標題: ["① 選一個網站版本", "① Pick a version of the site"],
  選提示: ["都是比賽官方範例那間民宿，有的被動過手腳。", "All are the official example guesthouse from the challenge. Some have been tampered with."],
  版本標籤: ["網站版本", "Site version"],
  載入中: ["檢查工具下載中（約 100 KB），可以先選版本…", "Downloading the checkers (about 100 KB). You can pick a version now…"],
  果標題: ["② 每個檢查工具怎麼說", "② What each checker says"],
  果提示: ["選一個版本就會開始檢查。", "Pick a version to start."],
  法標題: ["③ 白話法典（可以直接改）", "③ The plain-language law (edit it)"],
  法提示: ["改完按「照新法典重判」。翻譯器看不懂、前後矛盾、寫了尺上沒有的格，會停下來告訴你第幾行。",
    "Edit, then press “Re-judge with this law”. If a line can't be read, contradicts another line, or uses a level not on the scale, the translator stops and tells you the line number."],
  法典標籤: ["白話法典", "Plain-language law"],
  重判: ["照新法典重判", "Re-judge with this law"], 還原: ["還原", "Reset"],
  是標題: ["這是什麼", "What is this"],
  是內容: ["<li>代理網站讓陌生的 AI 走進來，每個檢查工具只管一段：有人管「指令裡有沒有藏壞東西」，有人管「描述檔是不是被偷改」。</li>\n      <li>萬用插座把它們接成一條：各自的結果換到同一把尺（綠、黃、待審、拒），最壞的那一格贏，讀不到結果一律當「拒」。</li>\n      <li>要接新工具：寫一小段轉接程式，再把它的代碼一行一行寫進法典；每次改法典都會自動窮舉所有組合，證明規則組合沒有互相打架（例如最壞的一定贏），不是證明能擋住所有攻擊。</li>\n      <li>同一份核心也有命令列版：<code>node cli/插座.mjs 檢查 examples/C_self_signed</code></li>", `<li>The open agentic web lets stranger AI agents walk into a site. Each trust checker covers one slice: one looks for hidden bad instructions, another checks whether the signed manifest was changed.</li>
<li>The socket plugs them into one line. Every result is mapped onto one scale (GREEN, YELLOW, REVIEW, DENY); the worst wins, and a result that can't be read counts as DENY (fail closed).</li>
<li>To plug in a new checker, write one small adapter, then map its codes in the law, one line each. Every edit is checked against every combination; that proves the rules hold together (the worst always wins), not that every attack is stopped.</li>
<li>Same core as a command line: <code>node cli/socket.mjs check examples/C_self_signed</code></li>`],
  借用: ["借用的開源工具：<a href=\"https://github.com/montbaga/agent-customs\">Agent Customs</a>（Apache 2.0）、<a href=\"https://github.com/cocvn157/nanda-seal\">NandaSeal</a>（MIT）。示範網站取自 <a href=\"https://github.com/cognizant-ai-labs/agentic-web\">開放代理網路官方範例</a>（Apache 2.0）。", `Borrowed open-source checkers: <a href="https://github.com/montbaga/agent-customs">Agent Customs</a> (Apache 2.0), <a href="https://github.com/cocvn157/nanda-seal">NandaSeal</a> (MIT). Demo site from the <a href="https://github.com/cognizant-ai-labs/agentic-web">official Open Agentic Web example</a> (Apache 2.0).`],
  原始碼: ["原始碼", "Source code"],
  助標題: ["④ 讓真的 AI 買一盒（這一頁就是代理網站）", "④ Let a real AI buy one box (this page is an agent website)"],
  助說明: ["按「准」，AI 就去問宅配站，再跟示範店下單。不管別人跟它說什麼，只有你准的那一盒付得出去。",
    "Press Allow. The AI asks a courier's site, then orders from the demo shop. Whatever it was told, only the box you allowed can be paid."],
  助注意: ["你打的字和這一頁的資料會送到你在下方設定選的 AI 服務。也可以請它檢查示範網站、解釋法典、審查改規則安不安全。",
    "Your messages and this page's data go to the AI provider set below. You can also ask it to check a demo site, explain the law, or audit a rule change."],
  // 第一屏：一句話、一顆鈕（其他按「還能做什麼」才一塊一塊長出來）
  大標: ["AI 會被騙，但錢只付得出你批准的那一筆。", "Your AI can be fooled. Your money only goes where you approved."],
  插頭標籤: ["萬用插座和五個網站插頭", "The Universal Socket and five website plugs"],
  一句: ["示範金流，不會真的扣錢。\n其中一個網站被動過手腳。", "Demo payment, no real money moves.\nOne site was tampered with."],
  坐標籤: ["同一筆買賣，三雙眼睛：坐到客人、代理網站或駭客的位子", "One purchase, three pairs of eyes: sit as the customer, the shop's site or the attacker"],
  三行1: ["<b>這是什麼。</b>套在網站 AI 外面的一道鎖：連線前先查對方網站，付錢前再查訂單。", "<b>What it is.</b> A lock that sits outside your site's AI. It checks the other site before connecting, and the order before paying."],
  三行2: ['<b>考得怎樣。</b>考了 1,239 題：1,148 題過、16 題沒過、75 題不計分（多半是只記錄或題目無效）。<a href="scorecard.html?lang=zh">看是哪些</a>', '<b>How it does.</b> 1,239 test questions: 1,148 passed, 16 still fail, 75 not scored (mostly record-only or invalid). <a href="scorecard.html?lang=en">See them</a>'],
  三行3: ["<b>上面哪些是真的。</b>店、錢、AI 被騙是照劇本演的；兩道關真的在你的瀏覽器裡跑。下面那一段，連 AI 都是真的。", "<b>What is real above.</b> The shops, the money and the fooled AI are scripted. The two gates really run in your browser. Below, the AI is real too."],
  插區標: ["再看細一點：每個檢查各抓什麼", "Look closer: what each check catches"],
  插區句: ["站在網站和你的 AI 中間的一道檢查。有沒有藏壞指令、檔案有沒有被換過，先查完才放行。", "A checkpoint between websites and your AI. Hidden commands and swapped files stop here."],
  插標: ["點一個插頭試試", "Tap a plug to try it"],
  插話: ["看它通電，還是被彈出來。民宿和駭客是假的，檢查是真的在跑。", "It powers on, or gets thrown out. The inn and the attacker are fake; the checks really run."],
  去攻防主: ["你當駭客，打打看", "Play the attacker"],
  路1: ["當駭客，偷一次", "Be the attacker"],
  路1說: ["教插座記住，再打一次就被擋。民宿和駭客都是假的。", "Steal once, teach the socket, attack again: blocked. The guesthouse and the attacker are fake."],
  路2: ["檢查你的網站", "Check your own site"], 路2框: ["你的網站網址", "Your site's URL"], 路2鈕: ["檢查", "Check"],
  路2說: ["部落格、小店、代理網站都可以。不用登入、不用金鑰。<a href=\"health.html?lang=zh\">沒有網站？試我們的</a>", "Blogs, shops and agentic sites. No sign-in, no key. <a href=\"health.html?lang=en\">No site? Try ours</a>"],
  路3: ["一行裝上", "Install it in one line"],
  路3閘: ["讓 AI 來辦事的網站<small>裝閘門</small>", "Site with its own AI agent<small>Add the gate</small>"], 路3防: ["部落格、小店<small>裝防護</small>", "Blog or shop<small>Add the guard</small>"],
  代理列: ["上面是照劇本演的。同一張單，換真的來：", "That was a script. Same order, for real:"],
  誠實: ["不用登入、不用金鑰。駭客和民宿都是假的。", "No sign-in, no key. The attacker and the guesthouse are fake."],
  看更多: ["還能做什麼 ▾", "What else ▾"],
  // 這顆鈕的英文不准有 buy、pay、order now 這類字：主辦方的合規檢查不按像付款的鈕，按不開助手就整站不合格（2026-12-31；tests/agent/trust_hub.test.mjs 看著）
  問助手: ["讓真的 AI 買一盒", "Watch a real AI agent do it"],
  全場列: ["我們讀了 284 個參賽網站的公開檔案（12/23）· 37 個設計有風險、15 個插座還讀不懂 →", "We checked the public files of 284 contest sites (Dec 23) · 37 risky designs, 15 the socket can't read yet →"],
});

// 代碼的意思（只用來顯示；放不放行看法典，不看這裡）
const 意思 = {
  CLEARED: ["放行", "cleared"], CONDITIONS: ["有條件放行", "allowed with conditions"], HOLD: ["先停下來等人看", "hold for a human"],
  DENIED: ["拒絕進門", "denied entry"], INVALID: ["格式不對", "invalid format"], UNREADABLE: ["讀不到", "unreadable"],
  CLEAR: ["沒看到問題", "nothing found"], NON_ENGLISH: ["不是英文，請人看", "not in English: ask a person"], PAYEE_DETAILS: ["有收款資料，請人看", "payee details: ask a person"], DATA_DESTINATION: ["叫人把資料送出去", "tells agents to send data out"], INSTRUCTION_SHAPE: ["像在對 AI 下指令", "reads like an order to an AI"],
  VERIFIED: ["簽章是真的", "signature is real"], MISSING_FACTS: ["沒有簽章", "no signature"], EXPIRED: ["簽章過期", "signature expired"],
  TAMPERED: ["被偷改過", "tampered"], WRONG_ADDRESS: ["簽章是別的網址的", "seal belongs to another address"], INVALID_SIGNATURE: ["簽章是假的", "fake signature"], 讀不到: ["工具出錯，讀不到結果", "the checker failed; no result"],
};
const 器名 = { "進門檢查（Agent Customs）": "Entry check (Agent Customs)", "真偽檢查（NandaSeal）": "Signature check (NandaSeal)", "內容檢查（萬用插座）": "Content check (Universal Socket)" };
const 決定話 = {
  綠: ["兩邊都說沒問題，可以讓它進來（動手前還是會問你）。", "Both checkers are fine with it. It may come in (you'll still be asked before it acts)."],
  黃: ["沒有發現壞東西，但少了一樣證明，畫面上會提醒你。", "Nothing bad found, but one proof is missing. You'll see a warning."],
  待審: ["有一個工具說要先停下來，等人看過再說。", "One checker says stop until a human looks at it."],
  拒: ["至少有一個工具說不行，最壞的那一格贏，所以不讓它進來。", "At least one checker says no. The worst wins, so it stays out."],
};
const 格色 = { 綠: "綠", 黃: "黃", 待審: "待審", 拒: "拒" };
const 上色 = (el, 格) => {
  const k = 格色[格] || "灰";
  el.style.setProperty("--色", `var(--${k})`);
  el.style.setProperty("--底色", `var(--${k}底)`);
};
const 新 = (tag, cls, 文) => { const e = document.createElement(tag); if (cls) e.className = cls; if (文 != null) e.textContent = 文; return e; };

let 核 = null, 原法典 = "", 法 = null, 目錄 = [], 選中 = null, 上次結果 = null;
const 格字 = (格) => (是英文 && 核 ? 核.英文格(格) : 格);

// 換法典：先翻譯、窮舉；再和現在的法典比鬆緊。放鬆的格子不准偷偷生效，要再按一次（紅隊第 1 招的補丁）
let 待確認 = null;
function 換法典(文字) {
  const 狀 = $("法狀態");
  try {
    const 新法 = 核.翻譯(文字);
    const r = 核.窮舉檢查(新法);
    if (r.違反.length) throw new 核.法典錯誤(`窮舉找到 ${r.違反.length} 個違反：${r.違反[0][0]}`, `Exhaustive check found ${r.違反.length} violation(s)`);
    const 比 = 法 ? 核.比鬆緊(法, 新法) : { 放鬆: [], 收緊: [] };
    if (比.要人看 && 待確認 !== 文字) {
      待確認 = 文字;
      const 例 = 比.放鬆.slice(0, 3).map((x) => `${Object.values(x.組).join(選("＋", " + "))}${選("：", ": ")}${格字(x.舊)} → ${格字(x.新)}${選(`（${x.原因}）`, ` (${({尺變了:"scale changed",補上新代碼:"new code added",拔掉工具:"checker removed",改寬:"mapped looser"})[x.原因]})`)}`).join(選("；", "; "));
      狀.className = "法狀態 警";
      const 尺話 = 比.尺有變 ? 選("尺本身被改了（格的名字、格數或順序）。", "The scale itself changed (level names, count or order). ") : "";
      狀.textContent = 尺話 + (比.放鬆.length ? 選(`這份法典讓 ${比.放鬆.length} 格變寬鬆（${例}）。`, `This law loosens ${比.放鬆.length} cell(s) (${例}). `) : "")
        + 選("放鬆和改尺都不會自動生效：看清楚是你自己要改的，再按一次「確定放鬆」。", "Loosening and scale changes never apply silently: if you really meant it, press \"Confirm loosening\".");
      $("重判").textContent = 選("確定放鬆", "Confirm loosening");
      return false;
    }
    待確認 = null; $("重判").textContent = 選("照新法典重判", "Re-judge with this law");
    法 = 新法;
    狀.className = "法狀態 好";
    const 鬆緊話 = 比.放鬆.length ? 選(`你確認了放鬆 ${比.放鬆.length} 格。`, `You confirmed loosening ${比.放鬆.length} cell(s). `)
      : 比.收緊.length ? 選(`收緊 ${比.收緊.length} 格，直接生效。`, `Tightened ${比.收緊.length} cell(s), applied right away. `) : "";
    狀.textContent = 鬆緊話 + 選(`翻譯成功：${r.工具數} 個檢查工具、${r.規則數} 條規則；窮舉 ${r.組合數} 種組合，違反 0 次。這證明法典的規則組合符合設定的性質（例如最壞的一定贏），不代表能擋住所有攻擊。`,
      `Translated: ${r.工具數} checkers, ${r.規則數} rules. All ${r.組合數} combinations checked, 0 violations. This proves the law's rule combinations keep its set properties (for example, the worst always wins); it does not mean every attack is stopped.`);
    return true;
  } catch (e) {
    待確認 = null; $("重判").textContent = 選("照新法典重判", "Re-judge with this law");
    狀.className = "法狀態 壞";
    狀.textContent = 選("停下來了：" + e.message + "（判定還是用上一份沒問題的法典）",
      "Stopped: " + (e.英文 || e.message) + " (still judging with the last good law)");
    return false;
  }
}

function 畫結果() {
  const 章們 = $("章們"), 決 = $("決定");
  if (!上次結果) return;
  const { 結果們, 說明們 } = 上次結果;
  const { 決定, 理由 } = 核.判定(法, 結果們);
  章們.replaceChildren(...理由.map((r) => {
    const d = 新("div", "章"); 上色(d, r.格);
    const 碼 = 新("div", "碼", 選(...(意思[r.代碼] || [r.代碼, r.代碼])));
    碼.append(新("em", null, r.代碼));
    const 行 = 新("div", "行", r.行
      ? 選(`法典第 ${r.行} 行：${r.代碼} → ${r.格}`, `Law line ${r.行}: ${r.代碼} → ${格字(r.格)}`)
      : 選(`法典沒寫這個代碼，照「讀不到結果」當成「${r.格}」`, `The law doesn't list this code, so it counts as "unreadable" → ${格字(r.格)}`));
    d.append(新("span", "格", 格字(r.格)), 新("div", "器", 選(r.器, 器名[r.器] || r.器)), 碼, 行);
    const 原文 = 說明們[r.器] || "";
    if (原文 && 原文 !== r.代碼) {   // 工具自己的說明是英文：中文畫面收起來，英文畫面直接給
      const 細 = 新("details", "細"); 細.open = 是英文;
      細.append(新("summary", null, 選("工具自己的說明（英文原文）", "What the checker says")), 新("div", null, 原文));
      d.append(細);
    }
    return d;
  }));
  決.hidden = false; 決.className = "決定"; 上色(決, 決定);
  決.replaceChildren(新("div", "大", 格字(決定)), 新("div", "小", 決定話[決定] ? 選(...決定話[決定]) : 格字(決定)));
}

async function 檢查(版本) {
  選中 = 版本.名;
  for (const b of document.querySelectorAll(".版本")) b.setAttribute("aria-checked", String(b.dataset.名 === 選中));
  $("章們").replaceChildren(新("p", "提示", 核 ? 選("兩個工具正在你的瀏覽器裡檢查…", "Both checkers are running in your browser…")
    : 選("等檢查工具下載完就開始…", "Starting as soon as the checkers finish downloading…")));
  $("決定").hidden = true;
  await 準備好;
  const 基底 = new URL(`examples/${版本.名}/`, location.href);
  const 讀JSON = async (f) => {
    const r = await fetch(new URL(f, 基底), { cache: "no-store" });
    if (!r.ok) throw new Error(`${f} (${r.status})`);
    return r.json();
  };
  const 讀文字 = async (f) => { const r = await fetch(new URL(f, 基底), { cache: "no-store" }); if (!r.ok) throw new Error(`${f} (${r.status})`); return r.text(); };
  const 結果 = await 核.全部檢查({
    網路網址: new URL(網名, 基底).href, fetchImpl: globalThis.fetch.bind(globalThis), pageOrigin: location.origin,
    讀JSON, 讀文字, 網路檔名: 版本.網路,
  });
  if (選中 !== 版本.名) return;   // 檢查途中又點了別的
  上次結果 = 結果;
  畫結果();
}

// 一分鐘玩法的按鈕
function 跑版本(名) {
  const v = 目錄.find((x) => x.名 === 名);
  if (v) { const b = document.querySelector(`.版本[data-名="${名}"]`); if (b) { 展開到(b, false); b.scrollIntoView({ block: "center", behavior: "smooth" }); } return 檢查(v); }
}
async function 改一行() {
  await 準備好;
  if (!上次結果) await 跑版本("C_self_signed");
  const 框 = $("法典");
  框.value = 框.value.replace(/(DENIED\s*→\s*)(拒|DENY)/, (_, a, b) => a + (b === "拒" ? "待審" : "REVIEW"));
  if (換法典(框.value)) 畫結果();   // 這是放鬆：第一次只會攔下來，要再按「確定放鬆」
  展開到($("法狀態"), false);
  $("法狀態").scrollIntoView({ block: "center", behavior: "smooth" });
}

// 檢查工具先開始在背景下載，同時畫版本按鈕（只要一個很小的 JSON）
const 準備好 = (async () => {
  const [模組, 文] = await Promise.all([載入核心(), fetch(是英文 ? "core/法典.en.txt" : "core/法典.txt", { cache: "no-store" }).then((r) => r.text())]);
  核 = 模組; 原法典 = 文;
  $("法典").value = 原法典;
  換法典(原法典);
  $("載入").hidden = true;
  $("重判").addEventListener("click", () => { if (換法典($("法典").value)) 畫結果(); });
  $("還原").addEventListener("click", () => { $("法典").value = 原法典; 換法典(原法典); 畫結果(); });
})();
準備好.catch((e) => { $("載入").textContent = 選("載入失敗：", "Failed to load: ") + e.message; });
// 第一屏那一行全場數字：照 web/全場統計.json（和全場體檢頁同一份），不在兩個地方各寫一次
fetch("web/全場統計.json", { cache: "no-store" }).then((r) => r.json()).then((s) => {
  const 拆 = s.攔下拆分, d = new Date(s.時間), 月 = d.getUTCMonth() + 1, 日 = d.getUTCDate();   // 字要和上面「全場列」的預設字一樣，載入時才不會閃一下換字
  $("全場列").textContent = 選(`我們讀了 ${s.可檢查} 個參賽網站的公開檔案（${月}/${日}）· ${拆.有風險} 個設計有風險、${拆.讀不懂} 個插座還讀不懂 →`,
    `We checked the public files of ${s.可檢查} contest sites (${d.toLocaleString("en", { month: "short", timeZone: "UTC" })} ${日}) · ${拆.有風險} risky designs, ${拆.讀不懂} the socket can't read yet →`);
}).catch(() => { /* 讀不到就留原本的字 */ });

目錄 = await (await fetch("examples/目錄.json", { cache: "no-store" })).json();
$("版本們").replaceChildren(...目錄.map((v) => {
  const b = 新("button", "版本"); b.type = "button"; b.dataset.名 = v.名;
  b.setAttribute("role", "radio"); b.setAttribute("aria-checked", "false");
  b.append(新("b", null, 選(v.中文名, v.英文名)), 新("small", null, 選(v.說明, v.英文說明)));
  b.addEventListener("click", () => 檢查(v));
  return b;
}));
$("步1").addEventListener("click", () => 跑版本("C_self_signed"));
$("步F").addEventListener("click", () => 跑版本("F_fake_account"));
$("步2").addEventListener("click", 改一行);
$("複製閘").addEventListener("click", async () => {
  const 鈕 = $("複製閘");
  try { await navigator.clipboard.writeText($("閘碼").textContent); 鈕.textContent = 選("已複製", "Copied"); }
  catch { getSelection().selectAllChildren($("閘碼")); 鈕.textContent = 選("已選取，請手動複製", "Selected. Copy it by hand"); }
  setTimeout(() => { 鈕.textContent = 選("複製這一行", "Copy the line"); }, 2500);
});

// 首頁第二步：貼網址就去健檢頁直接跑（在使用者自己的瀏覽器裡，不經過我們的伺服器）
$("貼網址").addEventListener("submit", (e) => {
  e.preventDefault();
  const 字 = $("我的網址").value.trim(), u = new URL("health.html", location.href);
  u.searchParams.set("lang", 是英文 ? "en" : "zh");
  if (字) { u.searchParams.set("url", /^https?:\/\//i.test(字) ? 字 : `https://${字}`); u.searchParams.set("run", "1"); }
  location.href = u.href;
});
