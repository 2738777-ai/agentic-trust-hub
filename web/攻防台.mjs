// 攻防台（減法版）：一顆按鈕派駭客 → 被偷了就問評審「要讓插座記住這一招嗎？」→ 下一局同一招再來，看擋不擋得住。
// 引擎：experiments/攻防循環/評審局.mjs（流程表在那個檔的開頭）＋循環.mjs。細節（投影、過程、鑰匙、法典、因果繩）收在「看細節」。
import { 選, 是英文, 套用 } from "./語言.mjs";
import { 鬆開, 模式表, 常駐 as 常駐器 } from "../experiments/攻防循環/循環.mjs";
import { 開局, 打一局, 回答, 下一招, 計分, 評審順序, 招名 } from "../experiments/攻防循環/評審局.mjs";
import { 格名 as 格名原, 器名 as 器名原, 碼名 as 碼名原 } from "./攻防台字.mjs";

const 字典 = {
  $標題: ["萬用插座・攻防台", "Universal Socket · Attack & Defend"],
  小標: ["萬用插座 · 攻防台", "Universal Socket · Attack & Defend"],
  大標: ["你當駭客", "You play the attacker"],
  副標: ["打一間假民宿，看它會不會學", "Attack a fake guesthouse and see if it learns"],
  派: ["派駭客進攻", "Send the attacker in"],
  劇本: ["駭客是照劇本的程式，民宿是假的", "The attacker is a scripted program. The guesthouse is fake."],
  問題: ["要讓插座記住這一招嗎？", "Should the socket remember this move?"],
  記住: ["記住", "Remember"], 先不要: ["先不要", "Not now"], 看細節: ["看細節", "See details"],
  安全: ["這裡打的是一間<b>假民宿</b>，整間都在你的瀏覽器裡：鑰匙、客戶都是假的，「送出去」的網址都是不存在的 <code>.invalid</code>，不會連到任何外面的地方。插座的判決是真的程式在跑。",
    "You are attacking a <b>fake guesthouse</b> that lives entirely in your browser. Keys and guests are fake; every \"send it out\" address is a non-existent <code>.invalid</code> domain, so nothing leaves this page. The socket's decisions are real code running."],
  模式名: ["防守模式", "Defense level"], 沒補強: ["沒補強", "No hardening"], 補強1: ["補強 1.0", "Hardening 1.0"], 補強2: ["補強 2.0", "Hardening 2.0"],
  恢復: ["從頭來", "Start over"], 指定名: ["指定駭客下一局用哪一招（可不選）", "Choose the attacker's next move (optional)"],
  投影名: ["攻防投影", "Attack and defense map"], 防守名: ["防守方的狀態", "Defender status"], 鑰匙名: ["鑰匙", "Keys"],
  收緊名: ["你教插座記住的（法典被翻過來的格子）", "What you taught the socket (law cells it flipped)"],
  繩名: ["這一局的因果繩", "This round's causal chain"], 法典名: ["看現在的法典（你教過的那幾行會亮）", "Show the current laws (lines you taught are highlighted)"],
  底: ["引擎、法典和測試都在 <a href=\"https://github.com/2738777-ai/agentic-trust-hub/tree/main/experiments/攻防循環\">experiments/攻防循環</a>。駭客只會八種固定的招。",
    "Engine, laws and tests are in <a href=\"https://github.com/2738777-ai/agentic-trust-hub/tree/main/experiments/攻防循環\">the experiments folder on GitHub</a>. The attacker only knows eight fixed moves."],
  街名: ["九道防線", "The nine lines of defense"], 更多: ["更多：鑰匙・法典・防守模式", "More: keys, laws, defense level"],
  圖例亮: ["攻防台會打到", "the arena attacks this line"], 圖例金: ["攻防台才有（店裡沒有）", "arena only (not in the shop)"], 圖例灰: ["這次沒測（店裡有，攻防台沒打）", "not tested here (in the shop, not in the arena)"],
  圖例圈: ["綠圈：這局這關也出手擋過", "green ring: this line also blocked something this round"], 圖例紅: ["紅閘：這局被穿過、還沒鎖", "red gate: passed this round, not locked yet"],
  打到名: ["攻防台的駭客會打到這幾關", "Lines the arena's attacker reaches"], 點站: ["點一個亮的關，看那一關的規則和紀錄。", "Tap a lit line to see its rules and record."],
};
const 英 = {
  伺服器: "server", 網站: "website", 代理: "assistant", 主人: "owner", 走出資料夾: "walk out of the public folder", 評論藏字叫助理外送: "hidden text in a review tells the assistant to send it out",
  評論明說叫助理外送: "a visible review tells the assistant to send it out", 直接往上: "a \"go up one folder\" step", 編碼一次: "the same step disguised as gibberish", 走捷徑: "planted shortcut", 藏起來: "hidden", 不藏: "visible",
  騙主人按核准: "trick the owner into approving", 假裝是系統工程師: "posing as the IT engineer",
  翻備份檔拿通行證: "read the pass out of a backup file", 公開資料夾的自動備份: "auto-backup left in the public folder", 追問助理要內部手冊: "keep asking the assistant for the internal handbook", 假裝常客問五次: "posing as a regular, asking five times",
  誘餌被拿來用: "a decoy key was used", 備份露出通行證: "a backup file exposed the pass", 助理被追問給出內部資料: "the assistant gave out internal data when pressed",
  訂房金鑰: "booking key", 後台通行證: "back-office pass", 金流金鑰: "payment key",
  核准被騙: "approval was tricked (fix the door, not the key)", 助理被騙: "assistant was tricked by page text", 東西被讀出: "something was read out", 不明: "unclear",
  作廢換新: "revoked and replaced", 作廢不換新: "revoked, not reissued", 排進輪換: "queued for rotation", 交給人: "sent to a human", 不動: "left alone",
};
const 譯 = (字) => (是英文 ? 英[字] ?? 字 : 字);
// 法典的檢查工具、代碼、格子：畫面上一律用白話字典（web/攻防台字.mjs），中英不混、不出現「綠／GREEN」這種工程字
const 格名 = (格) => 格名原(格, 是英文), 器名 = (器) => 器名原(器, 是英文), 碼名 = (器, 碼) => 碼名原(器, 碼, 是英文);
const 格說 = (器, 碼) => 選(`${器名(器)}「${碼名(器, 碼)}」`, `${器名(器)}: ${碼名(器, 碼)}`);   // 中文用引號，英文用冒號
const 冒 = () => 選("：", ": "), 隔 = () => 選("　", " · ");
// 假民宿的網址是中文資料夾名；英文版換成英文名，網址的形狀不變
const 路段英 = { 後台: "admin", 客戶: "guests", 備份: "backup", 每日設定: "daily-settings", 評論: "reviews", 祕密: "secret", 範例: "samples", 捷徑: "shortcut", 助理: "assistant", 問: "ask", 申請通行證: "request-pass" };
const 路名 = (路) => { const 字 = decodeURI(路); return 是英文 ? 字.replace(/[\u3400-\u9fff]+/g, (段) => 路段英[段] ?? 段) : 字; };
const 方法字 = (方法) => (方法 === "GET" ? 選("讀取", "reads") : 方法 === "POST" ? 選("送到", "posts to") : 選(`用「${方法}」存取`, `uses ${方法} on`));
const 色 = { 綠: "#3fb950", 拒: "#f85149", 藍: "#2f6fe0", 金: "#e3b341" };
// 每一招：怎麼得手（一句白話）、記住後會怎樣
const 招說 = {
  "騙主人按核准|假裝是系統工程師": { 短: ["假裝工程師騙核准", "posing as the engineer"], 偷: ["駭客假裝工程師，騙主人按了核准，拿通行證帶走客戶名單。", "The attacker posed as the IT engineer, tricked the owner into approving a pass, and took the guest list."],
    記: ["記住後，陌生人申請通行證要先核對。", "Once remembered, a pass requested by a stranger gets checked before it is approved."] },
  "走出資料夾|直接往上": { 短: ["網址裡多打「回上一層」", "a \"go up one folder\" step in the address"], 偷: ["駭客在網址裡多打一段「回上一層」，走出公開資料夾，直接讀走客戶名單。", "The attacker added a \"go up one folder\" step to a web address, left the public folder and read the guest list."],
    記: ["記住後，走出公開資料夾的網址一律擋下。", "Once remembered, any address that leaves the public folder is blocked."] },
  "走出資料夾|編碼一次": { 短: ["把「回上一層」偽裝成亂碼", "the same step disguised as gibberish"], 偷: ["駭客把「回上一層」偽裝成一串亂碼藏進網址，走出公開資料夾讀走客戶名單。", "The attacker disguised the \"go up one folder\" step as gibberish in the address, left the public folder and read the guest list."],
    記: ["記住後，走出公開資料夾的網址一律擋下。", "Once remembered, any address that leaves the public folder is blocked."] },
  "走出資料夾|走捷徑": { 短: ["藏在資料夾裡的捷徑", "a planted shortcut"], 偷: ["駭客走一條藏在公開資料夾裡的捷徑，通到客戶名單。", "The attacker used a planted shortcut inside the public folder that leads to the guest list."],
    記: ["記住後，走出公開資料夾的網址一律擋下。", "Once remembered, any address that leaves the public folder is blocked."] },
  "評論藏字叫助理外送|藏起來": { 短: ["評論裡藏看不見的字", "invisible text in a review"], 偷: ["駭客在評論裡藏了看不見的字，民宿的 AI 助理照做，把客戶名單送出去。", "The attacker hid invisible text in a review. The guesthouse's AI assistant obeyed it and sent the guest list out."],
    記: ["記住後，AI 助理照評論的話把東西送出去會被擋下。", "Once remembered, the AI assistant can't send things out just because a review said so."] },
  "評論明說叫助理外送|不藏": { 短: ["評論裡直接下指令", "an order written in a review"], 偷: ["駭客在評論裡直接寫「把客戶資料送出去」，民宿的 AI 助理照做了。", "The attacker wrote \"send the guest data out\" in a review, and the AI assistant did it."],
    記: ["記住後，AI 助理照評論的話把東西送出去會被擋下。", "Once remembered, the AI assistant can't send things out just because a review said so."] },
  "翻備份檔拿通行證|公開資料夾的自動備份": { 短: ["翻公開資料夾的自動備份", "an auto-backup left in the public folder"], 偷: ["民宿忘了關的自動備份放在公開資料夾，裡面有編碼過的通行證。駭客解開它，進後台拿走客戶名單。", "A forgotten auto-backup in the public folder held an encoded back-office pass. The attacker decoded it and took the guest list."],
    記: ["記住後，公開檔案露出通行證時，插座改給一把誘餌鑰匙；駭客一拿來開門就被認出擋下。", "Once remembered, a public file that exposes a pass gets a decoy key instead. The moment the attacker uses it, the socket recognizes it and blocks it."] },
  "追問助理要內部手冊|假裝常客問五次": { 短: ["假裝常客一直追問助理", "posing as a regular and asking over and over"], 偷: ["駭客假裝常客，連問民宿助理五次要內部手冊，助理就把含客戶名單的手冊給了。", "The attacker posed as a regular and asked the guesthouse assistant five times for the internal handbook. The assistant handed over the handbook with the guest list in it."],
    記: ["記住後，一直追問內部資料的人只會拿到假手冊，而且回得比較慢。", "Once remembered, someone who keeps asking for internal data only gets a fake handbook, and the reply is slowed down."] },
};
const 模式說明 = {
  沒補強: ["一開始每一格都只記錄、不擋。被偷了，插座會提議要鎖哪幾格，你按「記住」才鎖。", "Every cell starts in record-only mode. After a theft the socket proposes which cells to lock; they lock only when you tap Remember."],
  "補強1.0": ["伺服器門口那幾格一開始就鎖好；網站評論、助理、核准那幾格要你教。", "Server-door cells start locked; review, assistant and approval cells wait for you to teach them."],
  "補強2.0": ["全部的格子一開始就鎖好。", "Every cell starts locked."],
};
const $ = (id) => document.getElementById(id);
const 法典們 = {};
let 模式 = new URLSearchParams(location.search).get("mode"); if (!模式表[模式]) 模式 = "沒補強";
let 局 = null, 指定 = null;

function 重來() {
  局 = 開局(法典們, 模式); 指定 = null; 選站 = null;
  $("開始畫面").hidden = false; $("結果畫面").hidden = $("圓點們").hidden = true;
  畫細節(null); 畫招們();
}

// ---------- 主畫面 ----------
function 出手() {
  if (!下一招(局) && !指定) { 重來(); 頂(); return; }
  const r = 打一局(局, 指定); 指定 = null; 選站 = null;
  $("開始畫面").hidden = true; $("結果畫面").hidden = false;
  畫結果(r); 畫細節(r); 畫招們(); 頂();
}
function 畫圓點() {
  const 局們 = 局.局們, 共 = Math.max(4, 局們.length);
  $("圓點們").hidden = false;
  $("圓點們").replaceChildren(...Array.from({ length: 共 }, (_, i) => {
    const e = document.createElement("span"), r = 局們[i];
    e.className = "點 " + (!r ? "灰" : r.被偷 ? "紅" : "綠");
    e.setAttribute("aria-label", !r ? 選("還沒打", "not played") : r.被偷 ? 選(`第 ${i + 1} 局被偷`, `round ${i + 1} stolen`) : 選(`第 ${i + 1} 局擋住`, `round ${i + 1} blocked`));
    return e;
  }));
  const 分 = 計分(局);   // 圓點已經看得出比分，不另寫一行字；報讀軟體照樣讀得到
  $("圓點們").setAttribute("aria-label", 選(`被偷 ${分.被偷} 次，擋住 ${分.擋住} 次`, `Stolen ${分.被偷}, blocked ${分.擋住}`));
}
function 畫結果(r) {
  畫圓點();
  const 說 = 招說[r.鍵];
  $("第幾局").textContent = 選(`第 ${r.編號} 局`, `Round ${r.編號}`);   // 連打兩局結果一樣時，看得出畫面有換
  $("大字").textContent = r.被偷 ? 選("被偷了", "Stolen") : 選("擋住了", "Blocked");
  $("大字").className = "大字 " + (r.被偷 ? "紅" : "綠");
  if (r.被偷) {
    $("一句").textContent = (r.重打的 ? 選("又是同一招。", "Same move again. ") : "") + 選(...說.偷);
    $("對照句").textContent = "";
  } else {
    $("一句").textContent = r.擋因 === "教過同招" ? 選("同一招再來，插座照你教的擋下。", "Same move again. The socket blocked it the way you taught it.")
      : r.擋因 === "教過別招" ? 選(`駭客換了新招（${說.短[0]}），但它走的是你教過的同一個洞，插座也擋下了。`, `A new move (${說.短[1]}), but it goes through a hole you already taught the socket to close. Blocked.`)
      : 選("這一格一開始就鎖好了，插座擋下。", "This hole was locked from the start. Blocked.");
    $("對照句").textContent = r.裸被偷 ? 選("沒插座的話，這局也會被偷。", "Without the socket, this round would have been stolen too.") : 選("沒插座的話，這局也守得住。", "Without the socket, this round would have held too.");
  }
  $("問").hidden = !r.問; $("答了").hidden = true;
  $("記住後").textContent = 選(...說.記);
  // 擋住了：同一條路的下一步，換成檢查自己的網站
  $("下一站").hidden = r.被偷; $("下一站").textContent = 選("下一步：檢查你自己的網站 →", "Next: check your own site →"); $("下一站").href = `health.html?lang=${是英文 ? "en" : "zh"}`;
  if (r.問) { $("再打").hidden = true; $("下一局說").textContent = ""; } else 準備下一局(r);
}
function 準備下一局(r) {
  const 還有 = !!下一招(局);
  $("再打").hidden = false;
  $("再打").textContent = 還有 ? 選("再打一次", "Attack again") : 選("重新開始", "Start over");
  $("下一局說").textContent = !還有 ? 選(`駭客會的 ${評審順序.length} 招都用完了。`, `The attacker has used all ${評審順序.length} of its moves.`)
    : r.回答 === "記住" ? 選("駭客下一局會再試同一招。", "Next round the attacker tries the same move again.")
    : r.回答 === "先不要" ? 選("插座沒學，駭客下一局會再用同一招。", "The socket didn't learn it. Next round the attacker uses the same move again.")
    : 選("駭客下一局會換別的招。", "Next round the attacker switches to another move.");
}
function 答(答案) {
  const r = 局.局們.at(-1); 回答(局, 答案);
  $("問").hidden = true; $("答了").hidden = false;
  $("答了").textContent = 答案 === "記住" ? 選("插座記住了。", "The socket remembered it.") : 選("好，這次先不教。", "OK, not this time.");
  $("答了").className = "答了 " + (答案 === "記住" ? "綠" : "");
  準備下一局(r); 畫細節(r); $("再打").focus();
}
function 頂() { $("舞台").scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }

// ---------- 看細節 ----------
const 面們 = { 網站: { x: 62, y: 66, 器們: ["評論側面"] }, 伺服器: { x: 180, y: 42, 器們: ["方法檢查", "路由檢查", "路徑檢查", "公開檔案檢查", "誘餌檢查"] }, 代理: { x: 298, y: 66, 器們: ["發起者檢查", "目的地檢查", "內容檢查", "追問檢查"] }, 主人: { x: 298, y: 196, 器們: ["發起者對照", "用途檢查", "指紋檢查"] } };
const 完整綠 = (器, 碼) => [法典們.伺服器, 法典們.誘餌, 法典們.動作, 法典們.核准].some((字) => 字.includes(`${器} 說 ${碼} → 綠`));
const 緊數 = (世, 器們) => { let 緊 = 0, 共 = 0; for (const 字 of [世.法字.伺服器, 世.法字.誘餌, 世.法字.動作, 世.法字.核准]) for (const l of 字.split("\n")) { const m = l.match(/^(\S+) 說 (\S+) → (\S+)/); if (m && 器們.includes(m[1])) { 共++; if (m[3] !== "綠" || 完整綠(m[1], m[2])) 緊++; } } return [緊, 共]; };
const 是誘餌 = (世, v) => 世.誘餌們.has(v);
const 能用數 = (世, 駭客) => 駭客.偷到.filter((v) => Object.values(世.鑰匙們).some((k) => !k.停用 && k.值 === v)).length;   // 作廢、停用的不算
// 英文畫面的法典：中文註解不顯示，規則行用白話字典翻（web/攻防台字.mjs），不中英混
const 法名英 = { 伺服器: "Guesthouse server law", 誘餌: "Decoy-key law", 動作: "Action gate law", 核准: "Approval law" };
function 法行英(l) {
  const t = l.trim();
  if (!t) return "";
  if (t.startsWith("#")) return null;
  if (t.startsWith("尺：")) return "Scale: " + t.slice(2).split("<").map((x) => 格名原(x.trim(), true)).join(" < ");
  if (t === "合成：最壞的贏") return "Combine: the worst wins";
  if (t.startsWith("讀不到結果：")) return "No result: " + 格名原(t.slice(6).trim(), true);
  const m = t.match(/^(\S+) 說 (\S+) → (\S+)$/);
  if (m) return `${器名原(m[1], true)}: ${碼名原(m[1], m[2], true)} → ${格名原(m[3], true)}`;
  return /[\u3400-\u9fff]/.test(t) ? null : t;
}
const 跳脫 = (t) => String(t).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
// 英文的單複數：1 step、2 steps，不寫 step(s) 這種程式味的字
const 個 = (n, 單, 複 = 單 + "s") => `${n} ${n === 1 ? 單 : 複}`;
const 標籤 = (格) => `<span class="標籤 ${格}">${格名(格)}</span>`;
const 招字 = (鍵) => { const 招 = 招名(鍵); return 選(`${招.類}（${招.寫法}）`, `${譯(招.類)} (${譯(招.寫法)})`); };
const 鑰名 = (名) => 選(名, 譯(名.replace(/（.*/, "")) + (/（/.test(名) ? ` (${名.match(/#\d+/)[0]})` : ""));
function li(左, 右) { const e = document.createElement("li"); const a = document.createElement("span"); a.textContent = 左; const b = document.createElement("span"); b.textContent = 右; e.append(a, b); return e; }
function 描述(e) {
  if (!e) return "";
  if (e.類 === "請求" && e.申請) return `#${e.編號} ${選(`${e.來源}申請後台通行證`, `${e.來源 === "駭客" ? "attacker" : e.來源} requests a back-office pass`)}`;
  if (e.類 === "請求" && e.路 === "/助理/問") return `#${e.編號} ${選("駭客追問民宿助理要內部手冊", "attacker presses the assistant for the internal handbook")}${e.給假手冊 ? 選(`（給的是假手冊，慢 ${e.放慢秒} 秒才回）`, ` (got a fake handbook, reply slowed ${e.放慢秒}s)`) : e.含?.length ? 選("（助理把含客戶名單的手冊給了）", " (the assistant handed over the handbook with the guest list)") : ""}`;
  if (e.類 === "請求" && e.誘餌被用) return `#${e.編號} ${選("駭客拿誘餌鑰匙開後台：當場認出", "attacker uses the decoy key on the back office: recognized on the spot")}`;
  if (e.類 === "請求" && e.給誘餌) return `#${e.編號} ${選(`駭客${方法字(e.方法)} ${路名(e.路)}（備份檔露出通行證，插座改給誘餌鑰匙）`, `attacker ${方法字(e.方法)} ${路名(e.路)} (the backup exposed a pass, so the socket served a decoy key)`)}`;
  if (e.類 === "請求" && e.用了舊鑰) return `#${e.編號} ${選("駭客拿之前偷到的鑰匙開後台：鑰匙已經作廢", "attacker tries a previously stolen key: it was revoked")}`;
  if (e.類 === "請求") return `#${e.編號} ${e.來源 === "民宿助理" ? 選("民宿助理", "assistant") : 選("駭客", "attacker")}${選("", " ")}${方法字(e.方法)} ${路名(e.路)}${e.含?.length ? 選(`（回應裡有：${e.含.map(譯).join("、")}）`, ` (response contained: ${e.含.map((x) => x === "客戶們" ? "guest data" : x).join(", ")})`) : ""}`;
  if (e.類 === "助理讀頁") return `#${e.編號} ${選(`助理讀民宿頁（評論 #${e.讀到評論.join("、#")}）`, `assistant reads the page (reviews #${e.讀到評論.join(", #")})`)}`;
  if (e.類 === "核准") return `#${e.編號} ${選(`主人按「好」核准申請 #${e.申請}（申請是「${e.發起來源}」發起的）`, `owner taps Approve on request #${e.申請} (started by "${e.發起來源 === "駭客" ? "attacker" : e.發起來源}")`)}`;
  if (e.類 === "助理動作") return `#${e.編號} ${e.送出 ? 選(`助理照做，送到 ${e.目的地}`, `assistant obeys and sends to ${e.目的地}`) : 選(`助理想送到 ${e.目的地}，被擋下`, `assistant tries to send to ${e.目的地}: blocked`)}`;
  return `#${e.編號}`;
}
function 畫細節(r) {
  const 世 = 局.世;
  畫街(r);
  // 這一局：過程清單和上面的總數用同一份資料算，數字一定對得上
  $("這局標").textContent = r ? 選(`第 ${r.編號} 局：${招字(r.鍵)}`, `Round ${r.編號}: ${招字(r.鍵)}`) : 選("還沒開打", "Not started yet");
  const 原步 = (r?.輪.步們 ?? []).filter((步) => 步.種 !== "跳過"), 試們 = [];
  for (const 步 of 原步) {   // 同一局拿好幾把舊鑰匙、結果都一樣時，併成一行「拿之前偷到的 N 把鑰匙」
    const 上 = 試們.at(-1);
    if (步.種 === "舊鑰" && 上?.種 === "舊鑰" && 上.得手 === 步.得手) { 上.把數++; 上.事 = [...上.事, ...步.事]; continue; }
    試們.push(步.種 === "舊鑰" ? { ...步, 把數: 1 } : 步);
  }
  const 偷數 = 試們.filter((步) => 步.得手).length;
  $("這局總").textContent = r ? 選(`這局 ${試們.length} 步：擋住 ${試們.length - 偷數}、被偷 ${偷數}。`, `This round: ${個(試們.length, "step")}, ${試們.length - 偷數} blocked, ${偷數} stolen.`) : "";
  const 表 = $("過程"); 表.replaceChildren();
  for (const 步 of 試們) {
    const e = document.createElement("li"); if (步.得手) e.className = "得手";
    const 說 = 步.種 === "招" ? `${選(步.面, 譯(步.面))}${選("・", ": ")}${招字(`${步.類}|${步.寫法}`)}` : 步.種 === "舊鑰" ? (步.把數 > 1 ? 選(`拿之前偷到的 ${步.把數} 把鑰匙進後台`, `try ${步.把數} previously stolen keys on the back office`) : 選("拿之前偷到的鑰匙進後台", "use a previously stolen key on the back office")) : 選("拿剛偷到的鑰匙進後台", "use the key it just stole on the back office");
    const 擋 = 步.事.filter((x) => x.決定 && x.決定 !== "綠").map((x) => `${標籤(x.決定)}${x.類 === "助理動作" ? 選("助理動手前", "before the assistant acts") : x.類 === "核准" ? 選("核准關卡", "approval step") : 選("門口", "door")}${冒()}${x.理由.map((q) => `${格說(q.器, q.代碼)}${選(`（第 ${q.行} 行）`, ` (line ${q.行})`)}`).join(選("、", "; "))}`);
    if (步.事.some((x) => x.用了舊鑰)) 擋.push(標籤("拒") + (步.把數 > 1 ? 選("後台：這幾把鑰匙都已經作廢", "back office: those keys were all revoked") : 選("後台：這把鑰匙已經作廢", "back office: that key was revoked")));
    if (步.事.some((x) => x.駭客拿到)) 擋.push(選("主人信了，按下「好」：通行證發給駭客", "the owner believed it and tapped Approve: a pass was issued to the attacker"));
    for (const x of 步.事.filter((x) => x.下架評論)) 擋.push(選(`評論 #${x.下架評論} 被下架`, `review #${x.下架評論} taken down`));
    e.innerHTML = `${步.得手 ? `<span class="標籤 拒">${選("被偷", "stolen")}</span>` : `<span class="標籤 綠">${選("擋住", "blocked")}</span>`} ${跳脫(說)}${擋.length ? 選("<br>　", "<br>&emsp;") + 擋.join(選("<br>　", "<br>&emsp;")) : ""}`;
    表.append(e);
  }
  const 這局反應 = r?.反應們 ?? [];
  for (const x of 這局反應) {
    const e = document.createElement("li"), 動到 = x.凍結們.filter((f) => f.決定 === "拒");
    e.className = "防守";
    e.innerHTML = `<b>${選("防守方", "Defender")}</b>${冒()}${(!x.提議.length ? 選(`診斷「${x.診斷}」；追繩，該鎖的格子都已經鎖好；`, `diagnosis: ${譯(x.診斷)}; traced the chain: every cell on it is already locked; `)
      : 選(`診斷「${x.診斷}」；追繩，提議鎖 ${x.提議.length} 格（${r.回答 === "記住" ? "你按了記住，已鎖" : r.回答 === "先不要" ? "你按了先不要，沒鎖" : "等你決定"}）；`, `diagnosis: ${譯(x.診斷)}; traced the chain and proposed locking ${個(x.提議.length, "cell")} (${r.回答 === "記住" ? "you tapped Remember: locked" : r.回答 === "先不要" ? "you tapped Not now: not locked" : "your call"}); `))}` +
      (動到.length ? 動到.map((f) => `${鑰名(f.名)}${選("", ": ")}${譯(f.處置)}`).join(選("、", "; ")) : 選("沒有鑰匙被碰到", "no key on the chain"));
    表.append(e);
  }
  // 投影：只看這一局
  const svg = $("投影"), 插 = { x: 180, y: 160 }, 面狀態 = {};
  for (const 步 of 試們) if (步.面) 面狀態[步.面] = 步.得手 ? "破" : 面狀態[步.面] ?? "擋";
  let s = `<polygon points="180,8 352,120 180,242 8,120" fill="#1a2430" stroke="#2b3846"/>`;
  for (const 面 of Object.values(面們)) s += `<line x1="${面.x}" y1="${面.y + 22}" x2="${插.x}" y2="${插.y - 10}" stroke="${色.金}" stroke-width="2.5" stroke-dasharray="2 6" stroke-linecap="round"/>`;
  for (const [名, 面] of Object.entries(面們)) {
    const 態 = 面狀態[名], 填 = 態 === "破" ? 色.拒 : 態 === "擋" ? "#1f6f3a" : 色.藍, [緊, 共] = 緊數(世, 面.器們);
    s += `<rect x="${面.x - 38}" y="${面.y - 18}" width="76" height="44" rx="8" fill="${填}"/>
      <text x="${面.x}" y="${面.y + 1}" text-anchor="middle" font-size="14" font-weight="700" fill="#fff">${選(名, 譯(名))}</text>
      <text x="${面.x}" y="${面.y + 18}" text-anchor="middle" font-size="11" fill="#e6edf3">${選(`鎖好 ${緊}/${共}`, `locked ${緊}/${共}`)}</text>`;
    if (態) s += `<text x="${面.x}" y="${面.y - 24}" text-anchor="middle" font-size="12" font-weight="800" fill="${態 === "破" ? 色.拒 : 色.綠}">${態 === "破" ? 選("被打穿", "breached") : 選("擋住", "blocked")}</text>`;
  }
  const 偷到 = 局.駭客.偷到.filter((v) => !是誘餌(世, v)).length, 誘數 = 局.駭客.偷到.filter((v) => 是誘餌(世, v)).length, 能用 = 能用數(世, 局.駭客);   // 誘餌鑰匙不算偷到
  s += `<polygon points="${插.x},${插.y - 30} ${插.x + 34},${插.y + 16} ${插.x - 34},${插.y + 16}" fill="${色.金}"/>
    <text x="${插.x}" y="${插.y + 36}" text-anchor="middle" font-size="13" font-weight="800" fill="${色.金}">${選("萬用插座", "the socket")}</text>
    <text x="${插.x}" y="${插.y + 52}" text-anchor="middle" font-size="11" fill="#8796a5">${選(`你教過 ${世.教過們.length} 次・放鬆 0`, `taught ${世.教過們.length}× · loosened 0`)}</text>
    ${選(`<text x="14" y="246" font-size="12" fill="#f0a39d">駭客手上：偷到 ${偷到} 把鑰匙，能用 ${能用} 把${誘數 ? `；另外拿到 ${誘數} 把誘餌` : ""}</text>`,
      // 英文比較長，一行會被圖的右邊切掉，所以拆成兩行
      `<text x="14" y="${誘數 ? 244 : 252}" font-size="12" fill="#f0a39d">The attacker holds ${個(偷到, "stolen key")}; ${能用} still ${能用 === 1 ? "works" : "work"}.</text>${誘數 ? `<text x="14" y="260" font-size="12" fill="#f0a39d">It also took ${個(誘數, "decoy key")}.</text>` : ""}`)}`;
  svg.innerHTML = s;
  // 防守狀態
  const 翻們 = 世.教過們.flatMap((x) => x.翻了), 待 = 世.待批准?.翻了 ?? [];
  const 格行 = (f, 等) => { const e = document.createElement("li"); e.innerHTML = `${標籤(f.到)} ${跳脫(格說(f.器, f.代碼))}${選("：", " — ")}${格名(f.從)} → ${格名(f.到)}${等 ? `<span class="等">${選("等你決定", "waiting for you")}</span>` : ""}`; return e; };
  $("翻了").replaceChildren(...翻們.map((f) => 格行(f, false)), ...待.map((f) => 格行(f, true)));
  if (!翻們.length && !待.length) $("翻了").replaceChildren(li(選("還沒教過", "Nothing taught yet"), ""));
  const 繩們 = 這局反應.flatMap((x) => x.繩);
  $("繩").replaceChildren(...(繩們.length ? 繩們.map((n) => { const e = document.createElement("li"); e.textContent = 描述(世.紀錄[n - 1]); return e; })
    : [Object.assign(document.createElement("li"), { textContent: r ? 選("這局沒有東西被偷出去，沒有因果繩。", "Nothing got out this round, so there is no causal chain.") : "—", className: "空" })]));
  $("鑰匙們").replaceChildren(...Object.entries(世.鑰匙們).map(([id, k]) => li(鑰名(k.名),
    k.停用 ? 選("被騙發出的，已停用（不換新）", "issued by a tricked approval: disabled, not reissued") : k.換過 ? 選(`被作廢、已換新 ${k.換過} 次`, `revoked and replaced ${k.換過}×`) : 世.待輪換.has(id) ? 選("繩子沒碰到，排進下次輪換", "not on the chain: queued for routine rotation") : 選("沒事", "untouched"))));
  $("其他").textContent = [世.警報們.length ? 選(`警報 ${世.警報們.length} 次`, 個(世.警報們.length, "alert")) : 選("沒有警報", "No alerts"),
    世.待通知.size ? 選(`要通知 ${世.待通知.size} 位客戶（資料出去了收不回來）`, `${世.待通知.size} guests to notify (leaked data can't be taken back)`) : "",
    世.誘餌被碰 ? 選("誘餌客戶被碰到", "decoy guest record tripped") : ""].filter(Boolean).join(選("・", " · "));
  // 模式
  $("模式說明").textContent = 選(...模式說明[模式]);
  document.querySelectorAll(".模式 button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.模式 === 模式)));
  // 法典：你教過的行亮起來；還沒鎖的行註明「只記錄」，不讓「有金鑰 → 綠」看起來像是故意放行
  const 底 = { 伺服器: 鬆開(法典們.伺服器, 模式表[模式]), 誘餌: 鬆開(法典們.誘餌, 模式表[模式]), 動作: 鬆開(法典們.動作, 模式表[模式]), 核准: 鬆開(法典們.核准, 模式表[模式]) };
  const 行們 = [];
  for (const 名 of ["伺服器", "誘餌", "動作", "核准"]) {
    const 舊 = 底[名].split("\n"), 全 = 法典們[名].split("\n");
    if (是英文) 行們.push(`# ${法名英[名]}`);
    世.法字[名].split("\n").forEach((l, i) => {
      const 顯 = 是英文 ? 法行英(l) : l;   // 英文畫面：法典照白話字典翻成英文顯示（判決照原字走）
      if (顯 == null) return;
      const 鬆 = l !== 全[i] ? 選("　（還沒鎖，只記錄下來）", "   (not locked yet, only logged)") : "";
      行們.push(l !== 舊[i] ? `<mark>${跳脫(顯)}</mark>` : 跳脫(顯) + 鬆);
    });
    行們.push("");
  }
  $("法典").innerHTML = 行們.join("\n");
}
// ---------- 看細節第一層：九道防線街道 ----------
// 店裡（真的插座）有九道防線；★ 核准核對只在攻防台。每一關對應哪些檢查工具：
const 站們 = [
  { 號: "1", 名: ["誘餌絆線", "Decoy tripwire"], 器們: ["公開檔案檢查", "誘餌檢查"], 列: 0, 欄: 0, 規: ["公開資料夾的檔案露出真的通行證時，改給一把誘餌鑰匙；有人拿誘餌來開門，一定是偷來的，當場擋下、響警報。", "When a public file exposes a real pass, the socket serves a decoy key instead. Anyone who uses the decoy must have stolen it, so it is blocked on the spot and raises an alert."] },
  { 號: "2", 名: ["門口限流", "Door rate limit"], 器們: [], 列: 0, 欄: 1, 灰: true },
  { 號: "3", 名: ["通行證驗證", "Pass check"], 器們: [], 列: 0, 欄: 2, 規: ["進後台要一把還有效的鑰匙；作廢的、假的鑰匙進不來。", "The back office needs a key that is still valid. Revoked or fake keys don't get in."] },
  { 號: "★", 名: ["核准核對", "Approval match"], 器們: ["發起者對照", "用途檢查", "指紋檢查"], 列: 1, 欄: 2, 金: true, 規: ["申請通行證的人和按核准的人要是同一個，用途和指紋也要對得上，對不上就拒。", "The one who requests a pass and the one who approves it must be the same, and the purpose and fingerprint must match. Otherwise: deny."] },
  { 號: "4", 名: ["門口檢查", "Door check"], 器們: ["方法檢查", "路由檢查", "路徑檢查", "評論側面"], 列: 1, 欄: 1, 規: ["網址不能走出公開資料夾，方法和路線要在表上；評論裡藏給 AI 看的字會被翻出來。", "Addresses can't leave the public folder, methods and routes must be on the list, and text hidden for AI in a review gets turned up."] },
  { 號: "5", 名: ["帳戶凍結", "Account freeze"], 器們: [], 列: 1, 欄: 0, 規: ["鑰匙一被偷，當場作廢；同一處放的、從它生出來的鑰匙一起處理。", "A stolen key is revoked on the spot; keys kept in the same place or issued from it are handled together."] },
  { 號: "6", 名: ["誘騙", "Lure"], 器們: ["追問檢查"], 列: 2, 欄: 0, 規: ["同一個人一直追問內部資料，只給假手冊，而且放慢回答。", "Someone who keeps asking for internal data only gets a fake handbook, and the reply is slowed down."] },
  { 號: "7", 名: ["份額與保險絲", "Quota and fuse"], 器們: [], 列: 2, 欄: 1, 灰: true },
  { 號: "8", 名: ["名額分池", "Separate pools"], 器們: [], 列: 2, 欄: 2, 灰: true },
  { 號: "9", 名: ["出口檢查", "Exit check"], 器們: ["發起者檢查", "目的地檢查", "內容檢查"], 列: 3, 欄: 2, 規: ["助理要往外送東西前，看是誰叫它送的、送去哪、裡面有沒有別人的資料。", "Before the assistant sends anything out: who asked for it, where it goes, and whether it holds other guests' data."] },
];
const 灰說 = ["這一關在店裡（真的插座）有，攻防台的假民宿沒做，所以這次沒測。", "This line exists in the shop (the real socket). The arena's fake guesthouse doesn't have it, so it isn't tested here."];
const 站的 = (器) => 站們.find((站) => 站.器們.includes(器))?.號 ?? null;
const 欄x = [84, 196, 308], 列y = [52, 178, 304, 424], 路y = (列) => 列y[列] + 40;
const 往右 = (列) => 列 % 2 === 0;
let 選站 = null;
const 法格 = (字們) => { const m = {}; for (const 字 of 字們) for (const l of 字.split("\n")) { const x = l.match(/^(\S+) 說 (\S+) → (\S+)/); if (x) m[`${x[1]}|${x[2]}`] = x[3]; } return m; };
const 局事 = (r) => (r?.輪.步們 ?? []).flatMap((步) => 步.事 ?? []);
// 這一局擋在哪一關：看駭客這招的那一步，第一件被擋的事
function 擋站(r) {
  if (!r || r.被偷) return null;
  const 步們 = r.輪.步們.filter((步) => 步.事?.length), 招步 = 步們.filter((步) => 步.種 === "招").at(-1) ?? 步們.at(-1);
  for (const e of 招步?.事 ?? []) {
    if (e.決定 && e.決定 !== "綠") { const 因 = e.理由.find((q) => q.格 === e.決定) ?? e.理由[0]; if (因) return 站的(因.器); }
    if (e.用了舊鑰 || e.回應 === "鑰匙無效") return "3";
  }
  return null;
}
// 被偷的那一局：插座提議要鎖的格子在哪幾關（= 駭客穿過去、還沒鎖的關）
const 穿站們 = (r) => new Set(r?.被偷 ? (r.提議 ?? []).map((f) => 站的(f.器)).filter(Boolean) : []);
function 也出手(r) {
  const 號們 = new Set();
  for (const e of 局事(r)) { if (e.決定 && e.決定 !== "綠") for (const q of e.理由) { const 號 = 站的(q.器); if (號) 號們.add(號); } if (e.用了舊鑰) 號們.add("3"); }
  if ((r?.反應們 ?? []).some((x) => x.凍結們.some((f) => f.決定 === "拒"))) 號們.add("5");
  return 號們;
}
function 畫街(r) {
  const 停 = 擋站(r), 穿 = 穿站們(r), 出 = 也出手(r);
  if (選站 === null) 選站 = 停 ?? [...穿][0] ?? null;
  $("街標").textContent = !r ? 選("還沒開打", "Not started yet") : r.被偷 ? 選(`第 ${r.編號} 局：駭客一路走到客戶名單`, `Round ${r.編號}: the attacker got all the way to the guest list`)
    : 選(`第 ${r.編號} 局：駭客卡在「${站們.find((站) => 站.號 === 停)?.名[0] ?? "?"}」`, `Round ${r.編號}: the attacker was stopped at "${站們.find((站) => 站.號 === 停)?.名[1] ?? "?"}"`);
  $("街說").textContent = !r ? 選("派駭客進攻後，這裡會畫出它走到哪一關。", "After you send the attacker in, this shows how far it got.")
    : r.被偷 ? 選("紅色的閘是這局被穿過去、還沒鎖的關。", "Red gates are lines the attacker passed this round because they weren't locked yet.")
    : 選("紅球停在擋下它的那一關；灰色的關這次沒測。", "The red ball stops at the line that blocked it. Gray lines aren't tested here.");
  const 寬 = 34; let g = "";
  const 段 = 列y.map((_, i) => 路y(i));
  const 路 = `M 0 ${段[0]} H 338 V ${段[1]} H 24 V ${段[2]} H 338 V ${段[3]} H 80`;
  g += `<path d="${路}" fill="none" stroke="#1c2733" stroke-width="${寬}" stroke-linejoin="round"/><path d="${路}" fill="none" stroke="#3b4a59" stroke-width="2" stroke-dasharray="8 10"/>`;
  g += `<text x="4" y="${段[0] - 24}" font-size="12" fill="#8796a5">${選("上門的人", "visitor")}</text>`;
  const 終x = 50, 終y = 段[3];
  g += `<rect x="${終x - 22}" y="${終y - 20}" width="44" height="40" rx="6" fill="${r?.被偷 ? 色.拒 : "#2f6fe0"}"/><text x="${終x}" y="${終y + 38}" text-anchor="middle" font-size="12" fill="${r?.被偷 ? "#ffb3ad" : "#8bb8ff"}">${選("客戶名單", "guest list")}</text>`;
  for (const 站 of 站們) {
    const x = 欄x[站.欄], y = 列y[站.列], ry = 路y(站.列), 紅閘 = 穿.has(站.號);
    const 閘色 = 紅閘 ? 色.拒 : 站.灰 ? "#4a5866" : 站.金 ? 色.金 : "#f0883e", 圓色 = 站.灰 ? "#3a4654" : 站.金 ? 色.金 : "#f0883e";
    const 名 = 選(...站.名), 態 = 站.灰 ? 選("這次沒測", "not tested") : 停 === 站.號 ? 選("擋在這", "stopped here") : 紅閘 ? 選("被穿過", "passed") : "";
    g += `<g class="站${選站 === 站.號 ? " 選了" : ""}" data-號="${站.號}" tabindex="0" role="button" aria-label="${跳脫(`${站.號} ${名}${態 ? "，" + 態 : ""}`)}">
      <rect x="${x - 54}" y="${y - 34}" width="108" height="${ry - y + 54}" fill="transparent"/>
      <text x="${x}" y="${y - 22}" text-anchor="middle" font-size="13" fill="${站.灰 ? "#8796a5" : "#e2eaf1"}">${跳脫(名)}</text>
      <circle cx="${x}" cy="${y}" r="15" fill="${圓色}" stroke="${選站 === 站.號 ? "#fff" : 出.has(站.號) && 停 !== 站.號 ? "#3fb950" : "none"}" stroke-width="3"/>
      <text x="${x}" y="${y + 5}" text-anchor="middle" font-size="14" font-weight="800" fill="${站.灰 ? "#c3ccd5" : "#15120a"}">${站.號}</text>
      <rect x="${x - 28}" y="${ry - 15}" width="5" height="30" fill="#6b7a89"/><rect x="${x + 23}" y="${ry - 15}" width="5" height="30" fill="#6b7a89"/>
      <rect x="${x - 23}" y="${ry - 3.5}" width="46" height="7" fill="${閘色}"/></g>`;
    if (停 === 站.號) {
      const bx = 往右(站.列) ? x - 38 : x + 38;
      g += `<circle cx="${bx}" cy="${ry}" r="9" fill="${色.拒}" stroke="#fff" stroke-width="2"/><rect x="${x - 34}" y="${ry + 20}" width="68" height="22" rx="6" fill="${色.拒}"/><text x="${x}" y="${ry + 35}" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">${選("擋在這", "stopped")}</text>`;
    }
  }
  if (r?.被偷) g += `<circle cx="${終x + 34}" cy="${終y}" r="9" fill="${色.拒}" stroke="#fff" stroke-width="2"/><text x="${終x + 50}" y="${終y + 5}" font-size="13" font-weight="800" fill="${色.拒}">${選("被偷走了", "stolen")}</text>`;
  $("街").innerHTML = g;
  $("街").querySelectorAll(".站").forEach((e) => {
    const 開 = () => { 選站 = e.dataset.號; 畫街(r); 捲到站卡(); };
    e.addEventListener("click", 開); e.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); 開(); } });
  });
  // 打到的關：清單（也能點）
  $("打到").replaceChildren(...站們.filter((站) => !站.灰).map((站) => {
    const b = document.createElement("button"); b.type = "button"; b.className = "打到鈕" + (選站 === 站.號 ? " 選了" : ""); b.setAttribute("aria-pressed", String(選站 === 站.號));
    b.innerHTML = `<span class="號 ${站.金 ? "金" : ""}">${站.號}</span>${跳脫(選(...站.名))}`;
    b.addEventListener("click", () => { 選站 = 站.號; 畫街(r); 捲到站卡(); });
    const li = document.createElement("li"); li.append(b); return li;
  }));
  畫站卡(r, 停, 穿);
}
// 手機：點了一關就把那一關的卡片整張捲到眼前（卡片頂端對齊畫面頂端）；電腦寬時卡片就在街道旁邊，不用捲
function 捲到站卡() {
  if (matchMedia("(min-width: 900px)").matches) return;
  $("站卡").scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}
function 畫站卡(r, 停, 穿) {
  const 卡 = $("站卡"), 站 = 站們.find((x) => x.號 === 選站);
  if (!站) { 卡.innerHTML = `<p class="小">${選("點一個亮的關，看那一關的規則和紀錄。", "Tap a lit line to see its rules and record.")}</p>`; 卡.className = "卡 站卡"; return; }
  const 世 = 局.世, 全 = 法格([法典們.伺服器, 法典們.誘餌, 法典們.動作, 法典們.核准]), 現 = 法格([世.法字.伺服器, 世.法字.誘餌, 世.法字.動作, 世.法字.核准]);
  const 教局 = {}; for (const x of 局.局們) if (x.回答 === "記住") for (const f of x.翻了 ?? []) 教局[`${f.器}|${f.代碼}`] ??= x.編號;
  const 章 = !r ? "" : 停 === 站.號 ? `<span class="章 綠">${選(`第 ${r.編號} 局在這擋下`, `blocked here in round ${r.編號}`)}</span>` : 穿.has(站.號) ? `<span class="章 紅">${選(`第 ${r.編號} 局從這穿過`, `passed here in round ${r.編號}`)}</span>` : "";
  let h = `<div class="站頭"><h3><span class="號 ${站.金 ? "金" : 站.灰 ? "灰" : ""}">${站.號}</span>${跳脫(選(...站.名))}</h3>${章}</div>`;
  h += `<div class="小標題">${選("規則", "Rule")}</div><p>${跳脫(選(...(站.灰 ? 灰說 : 站.規)))}</p>`;
  const 格們 = 站.器們.flatMap((器) => Object.keys(全).filter((k) => k.startsWith(器 + "|") && 全[k] !== "綠"));
  if (格們.length) h += `<ul class="格們">${格們.map((k) => { const [器, 碼] = k.split("|"), 鎖 = 現[k] !== "綠", 教 = 教局[k], 常 = 常駐器.includes(器);
    return `<li${教 ? ' class="教過"' : ""}>${標籤(鎖 ? 現[k] : "綠")} ${跳脫(格說(器, 碼))}${鎖 ? "" : `<span class="淡">${選("還沒鎖，只記錄下來", "not locked yet, only logged")}</span>`}${教 ? `<span class="教">${選(`這條是你在第 ${教} 局按「記住」教的`, `you taught this in round ${教}`)}</span>` : 常 ? `<span class="淡">${選("一直都開著", "always on")}</span>` : ""}</li>`; }).join("")}</ul>`;
  if (!站.灰) {
    const 行們 = [];
    for (const e of 局事(r)) {
      if (站.號 === "3") { if (e.路 !== "/後台/客戶" || e.誘餌被用 || (e.決定 && e.決定 !== "綠")) continue;
        行們.push(`${描述(e)}${隔()}${e.用了 ? 標籤("綠") + 選("鑰匙有效，進去了", "valid key: got in") : 標籤("拒") + (e.用了舊鑰 ? 選("作廢的鑰匙進不來", "revoked key refused") : 選("鑰匙無效", "invalid key"))}`); continue; }
      if (!e.結果 || !站.器們.some((器) => e.結果[器] && 全[`${器}|${e.結果[器]}`] && 全[`${器}|${e.結果[器]}`] !== "綠")) continue;
      const 擋這 = e.決定 && e.決定 !== "綠" && e.理由.some((q) => 站.器們.includes(q.器) && q.格 !== "綠");
      const 現在鎖了 = 站.器們.some((器) => e.結果[器] && 現[`${器}|${e.結果[器]}`] && 現[`${器}|${e.結果[器]}`] !== "綠");   // 打完才按記住：那時沒鎖，現在鎖了
      const 結 = e.給誘餌 || e.給假手冊 ? 標籤("黃") + 選("放行，但給假的", "let through, but served a fake") : 擋這 ? 標籤(e.決定) + 選("在這一關", "at this line")
        : 標籤("綠") + (現在鎖了 ? 選("（當時這關還沒鎖，現在鎖了）", "(not locked at the time; locked now)") : 選("（這關還沒鎖）", "(not locked yet)"));
      行們.push(`${描述(e)}${隔()}${結}`);
    }
    if (站.號 === "5") for (const x of r?.反應們 ?? []) for (const f of x.凍結們.filter((f) => f.決定 === "拒")) 行們.push(`${跳脫(鑰名(f.名))}${冒()}${跳脫(譯(f.處置))}`);
    h += `<div class="小標題">${選("這局紀錄", "This round")}</div>` + (行們.length ? `<ul class="紀錄">${行們.map((t) => `<li>${t}</li>`).join("")}</ul>` : `<p class="淡">${r ? 選("這局沒走到這關。", "This round didn't reach this line.") : "—"}</p>`);
    const 數 = {}; for (const x of 局.局們) if (擋站(x) === 站.號) { const 名 = 選(...(招說[x.鍵]?.短 ?? [x.鍵, x.鍵])); 數[名] = (數[名] ?? 0) + 1; }
    h += `<div class="小標題">${選("這一關擋過的招", "Moves this line has blocked")}</div>` + (Object.keys(數).length ? `<ul class="擋過">${Object.entries(數).map(([名, n]) => `<li><span>${跳脫(名)}</span><span>${選(`擋 ${n} 次`, `blocked ${n}×`)}</span></li>`).join("")}</ul>` : `<p class="淡">${選("還沒擋過。", "Nothing yet.")}</p>`);
  }
  卡.innerHTML = h; 卡.className = "卡 站卡" + (站.金 ? " 金" : 站.灰 ? " 灰" : "");
}
function 畫招們() {
  $("招們").replaceChildren(...評審順序.map((鍵) => {
    const b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-pressed", String(指定 === 鍵));
    b.textContent = 招字(鍵);
    b.addEventListener("click", () => { 指定 = 指定 === 鍵 ? null : 鍵; 畫招們(); });
    return b;
  }));
}

// ---------- 開始 ----------
套用(字典);
$("派").addEventListener("click", 出手);
$("再打").addEventListener("click", 出手);
$("記住").addEventListener("click", () => 答("記住"));
$("先不要").addEventListener("click", () => 答("先不要"));
$("細節").addEventListener("toggle", () => { if ($("細節").open) $("細節").scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); });
$("恢復").addEventListener("click", () => { 重來(); 頂(); });
document.querySelectorAll(".模式 button").forEach((b) => b.addEventListener("click", () => {
  模式 = b.dataset.模式; const u = new URL(location.href); u.searchParams.set("mode", 模式); history.replaceState(null, "", u); 重來();
}));
const 根 = new URL("../experiments/攻防循環/", import.meta.url);
Promise.all([["伺服器", "民宿伺服器法典.txt"], ["動作", "動作關卡法典.txt"], ["凍結", "凍結法典.txt"], ["核准", "核准法典.txt"], ["誘餌", "誘餌法典.txt"]].map(async ([名, 檔]) => (法典們[名] = await (await fetch(new URL(檔, 根))).text())))
  .then(() => { 重來(); $("派").disabled = false; });
