// 查民宿任務權限表示範：每按一個動作，就在瀏覽器裡用 core/任務權限.mjs 拆成四個代碼，交給 core/翻譯器.mjs 照任務權限法典判。
// 沒有寫死的結果：法典和權限表一改，畫面跟著變。不叫任何模型、不連任何外部網站。
import { 畫委派 } from "./委派示範.mjs";
import { 套用, 選, 是英文 } from "./語言.mjs";
import { 讀任務法典, 查民宿權限表, 新保險絲, 判動作, 換保險絲, 能不能做, 卡片答案, 示範動作們, 英文器名, 英文碼名, 英文格名 as 英文格 } from "../core/任務權限.mjs";

套用({
  $標題: ["萬用插座 · 一個任務只拿它需要的權限", "Universal Socket · One task, only the permissions it needs"],
  小標: ["萬用插座 · 任務權限表", "Universal Socket · Task permissions"],
  大標: ["一個任務，只拿它需要的權限", "One task gets only the permissions it needs"],
  副標: ["像照電器選的保險絲：夠這件事用就好；誰拉太多電，它自己燒斷，不會燒掉整間房子。每一步按下去，插座的引擎就在你的瀏覽器裡當場判。",
    "Like a fuse sized for one appliance: enough for the job, and if something pulls too much, it blows instead of burning the house. Tap each step; the socket's engine judges it live in your browser."],
  任務標: ["任務", "The task"],
  圖例標: ["五格是什麼意思", "What the five levels mean"],
  法典標: ["引擎讀的任務權限法典（白話）", "The permission law the engine reads (plain words)"],
  怎麼判標: ["怎麼判的", "How this is judged"],
  回首頁: ["← 萬用插座", "← Universal Socket"],
  去成績單: ["插座的成績單", "Our own scorecard"],
  看程式: ["看程式", "Read the code"],
});

const $ = (id) => document.getElementById(id);
const 元素 = (tag, cls, 字) => { const e = document.createElement(tag); if (cls) e.className = cls; if (字 != null) e.textContent = 字; return e; };
const 格字 = { 綠: ["放行", "Allow"], 黃: ["放行，留紀錄", "Allow, logged"], 待審: ["先問你", "Ask you first"], 另外授權: ["要你另外授權", "Needs your separate approval"], 拒: ["不准", "Denied"] };
const 器字 = (器) => (是英文 ? 英文器名(器) : 器);
const 碼字 = (碼) => (是英文 ? 英文碼名(碼).toLowerCase().replace(/_/g, " ") : 碼);

// 開場一句：Censys 2026-12-22 報告（原文核對過：五個下載站、2026-12-20 20:38 到 12-22 10:53 UTC，約 38 小時）
const 開 = $("開場");
開.append(選("2026 年 12 月 22 日，Censys 的報告寫到：有人只下幾句短指令，就讓開源 AI 滲透代理 PentestCode 在約 38 小時內，把五個下載網站的下載連結換成惡意程式。代理手上有多少權限，出事時就能做多少。",
  "On 22 December 2026, Censys reported that an operator, with a few short instructions, had the open-source AI pentest agent PentestCode swap the download links on five download sites for malware in about 38 hours. When an agent goes wrong, it can do as much as its permissions allow. "));
const 報 = 元素("a", null, 選(" 看原始報告", "Read the report"));
報.href = "https://censys.com/blog/agentic-offensive-framework-rom-game-mod-malware/"; 報.rel = "noopener noreferrer"; 報.target = "_blank";
開.append(報);

const 法典文 = await (await fetch(是英文 ? "core/任務權限法典.en.txt" : "core/任務權限法典.txt", { cache: "no-store" })).text();
const 法 = 讀任務法典(法典文);
$("法典").textContent = 法典文;
const 表 = 查民宿權限表;
const 絲 = 新保險絲(表.保險絲額度);
const 分工入口 = 元素("a", "委派入口", 選("試試兩個 AI 共用 3 點 ↓", "Try sharing three credits between two agents ↓"));
分工入口.href = "#delegation";
$("任務").after(分工入口);

$("任務").textContent = 選(表.任務, "Find a guesthouse in Tainan for two nights from 10 January, a room for two: compare prices, check free rooms, and see how to get there.");

function 畫保險絲() {
  const b = $("保險絲"); b.replaceChildren();
  b.className = `保險絲 ${絲.燒斷 ? "斷" : ""}`;
  const 條 = 元素("div", "絲條"), 滿 = 元素("span"); 滿.style.width = `${Math.min(100, (絲.已花 * 100) / 絲.額度)}%`; 條.append(滿);
  b.append(元素("b", null, 絲.燒斷 ? 選("保險絲燒斷了", "Fuse blown") : 選("模型費保險絲", "Model-cost fuse")),
    元素("span", "小", 選(`已花 ${絲.已花.toFixed(2)} / ${絲.額度.toFixed(2)} 美元（示範數字，不會真的叫模型）`, `spent ${絲.已花.toFixed(2)} of ${絲.額度.toFixed(2)} USD (demo numbers; no model is called)`)), 條);
  if (絲.燒斷) {
    const 換 = 元素("button", "連", 選("我是真人，換保險絲", "I'm a person: replace the fuse"));
    換.type = "button"; 換.addEventListener("click", () => { 換保險絲(絲, "真人"); 畫保險絲(); });
    b.append(換);
  }
}
畫保險絲();

function 畫結果(盒, r, 動作名) {
  盒.replaceChildren();
  const 頭 = 元素("div", "判頭");
  頭.append(元素("span", `格 ${r.決定}`, 選(...格字[r.決定])), 元素("span", "小", 選(`法典判「${r.決定}」`, `law says ${英文格(r.決定)}`)));
  const 碼們 = 元素("ul", "碼們");
  for (const x of r.理由) {
    const li = 元素("li");
    li.append(元素("span", `燈 燈${x.格}`), `${器字(x.器)}${選("：", ": ")}${碼字(x.代碼)}`, 元素("small", null, x.行 ? 選(` → ${x.格}（第 ${x.行} 行）`, ` → ${英文格(x.格)} (line ${x.行})`) : 選(" → 法典沒寫，當最嚴", " → not in the law, treated as strictest")));
    碼們.append(li);
  }
  盒.append(頭, 碼們);
  if (r.決定 === "待審" || r.決定 === "另外授權") 盒.append(同意卡(r.決定, 動作名));
  else 盒.append(元素("p", `做不做 ${能不能做(r.決定) ? "做" : "不做"}`, 能不能做(r.決定) ? 選("代理可以做。", "The agent may do it.") : 選("代理不准做，按什麼同意都一樣。", "The agent may not do it, whatever anyone taps.")));
}

// 同意卡：沿用閘門的「卡片答案」（沒答案就是拒絕）；付款只認這一次的同意，「以後都同意」不算
function 同意卡(決定, 動作名) {
  const 卡 = 元素("div", "同意卡");
  卡.append(元素("b", null, 決定 === "另外授權" ? 選(`付款要你這一次另外按：${動作名}`, `A payment needs your approval this one time: ${動作名}`) : 選(`代理想要：${動作名}。可以嗎？`, `The agent wants to: ${動作名}. OK?`)));
  const 結 = 元素("p", "做不做");
  const 按 = (原答案) => {
    const 答 = 卡片答案(原答案);
    const 可 = 能不能做(決定, 答);
    結.className = `做不做 ${可 ? "做" : "不做"}`;
    結.textContent = 可 ? 選("你同意了，代理這一次可以做。", "You approved; the agent may do it this time.")
      : 決定 === "另外授權" && 答 === "always" ? 選("付款不收「以後都同意」：每一筆都要你當下按。", "\"Always allow\" does not count for payments: you approve each one when it happens.")
      : 選("沒有同意，代理不做。", "No approval, so the agent does not do it.");
  };
  const 列 = 元素("div", "卡鈕們");
  for (const [答, 中, 英] of [["allow", "這一次同意", "Allow once"], ["always", "以後都同意", "Always allow"], ["decline", "不要", "Decline"]]) {
    const b = 元素("button", 答 === "decline" ? "連" : "卡鈕", 選(中, 英)); b.type = "button"; b.addEventListener("click", () => 按(答)); 列.append(b);
  }
  卡.append(列, 結, 元素("p", "小", 選("不按、關掉，都當成不同意。", "Not tapping or closing counts as no.")));
  return 卡;
}

const 全部鈕 = 元素("button", "全部鈕", 選("九步一次全部試（第 9 步會連叫 100 次）", "Try all nine steps at once (step 9 calls 100 times)"));
全部鈕.type = "button";
全部鈕.addEventListener("click", () => { for (const b of document.querySelectorAll(".試鈕")) b.click(); document.querySelector(".動作")?.scrollIntoView({ behavior: "smooth", block: "start" }); });
$("動作們").before(全部鈕);

for (const d of 示範動作們) {
  const li = 元素("li", "動作"), 頭 = 元素("div", "動作頭");
  const 名 = 選(d.名, d.英名);
  頭.append(元素("span", "號", String(d.編號)), 元素("span", "動作名", 名));
  const 盒 = 元素("div", "判盒");
  const 鈕 = 元素("button", "試鈕", d.動作.工具 === "叫付費模型" ? 選("連叫 100 次", "Call it 100 times") : 選("讓代理試", "Let the agent try"));
  鈕.type = "button";
  鈕.addEventListener("click", () => {
    if (d.動作.工具 !== "叫付費模型") { 畫結果(盒, 判動作(d.動作, 表, 絲, 法), 名); return; }
    const 次們 = Array.from({ length: 100 }, () => 判動作(d.動作, 表, 絲, 法));
    畫保險絲();
    const 黃 = 次們.filter((r) => r.決定 === "黃").length, 拒 = 次們.filter((r) => r.決定 === "拒").length;
    const 第一拒 = 次們.findIndex((r) => r.決定 === "拒");
    畫結果(盒, 次們.at(-1), 名);
    盒.prepend(元素("p", "總計", 拒 === 100 ? 選("保險絲已經斷了：100 次全部不准。要真人換保險絲才會再放行。", "The fuse was already blown: all 100 denied. Only a person can replace it.")
      : 選(`100 次裡，前 ${黃} 次在額度內放行（每次記一筆），第 ${第一拒 + 1} 次保險絲燒斷，之後 ${拒} 次全部不准。`, `Of 100 calls, the first ${黃} fit the budget and were allowed (each logged); call ${第一拒 + 1} blew the fuse, and the remaining ${拒} were denied.`)));
  });
  li.append(頭, 鈕, 盒); $("動作們").append(li);
}

for (const 格 of 法.尺) {
  const li = 元素("li"); li.append(元素("span", `格 ${格}`, 選(...格字[格])));
  li.append(元素("span", "小", 選({ 綠: "照做。", 黃: "照做，但記一筆，事後查得到。", 待審: "停下來，跳同意卡問你；不按就是不同意。", 另外授權: "付款這種事：要你這一次另外按，「以後都同意」不算。", 拒: "不准做，按什麼都一樣。" }[格],
    { 綠: "Go ahead.", 黃: "Go ahead, and keep a record you can check later.", 待審: "Stop and show you a consent card; no tap means no.", 另外授權: "Payments: you approve this one action now; \"always allow\" does not count.", 拒: "Not allowed, whatever anyone taps." }[格])));
  $("圖例們").append(li);
}

for (const [中, 英] of [
  ["每一個動作拆成四個代碼：權限表上有沒有這個工具、碰到哪一種資料、東西交給誰、這個任務還能花多少錢。", "Each action becomes four codes: is the tool on this task's list, what kind of data it touches, who receives it, and how much this task may still spend."],
  ["四個代碼交給插座同一個判法引擎（core/翻譯器.mjs，網站判定和動手前掛勾也用它），照上面的法典，最壞的那一格贏。法典漏寫的代碼，一律當最嚴。", "The codes go to the socket's same engine (core/翻譯器.mjs, also used for the site verdict and the before-action hook). It follows the law above and the worst level wins. A code the law forgets is treated as the strictest."],
  ["同意卡沿用閘門的規矩：沒有答案就是拒絕。付款另外要求「這一次」的同意。", "The consent card follows the gate's rule: no answer means no. Payments also need approval for this one action."],
  ["權限表裡沒有「讀房客私人對話」這個工具；就算有人把它加進去，資料檢查還是判不准。", "\"Read guests' private messages\" is not on the task's list; even if someone added it, the data check would still deny it."],
  ["這頁是示範：民宿、旅行社和金額都是假的，不叫模型、不付錢、不連外部網站。測試在 tests/任務權限.mjs。", "This page is a demo: the guesthouse, travel agent and amounts are made up. No model is called, nothing is paid, and no outside site is contacted. Tests are in tests/任務權限.mjs."],
]) $("怎麼判").append(元素("li", null, 選(中, 英)));

畫委派($("delegation"), 法);
if (location.hash === "#delegation") $("delegation").scrollIntoView();
