// 防護法典：普通網站（沒有代理說明書）貼一行就裝的「插座防護」照這張表做事。先寫表，引擎（web/防護.mjs）只照表走。
// 三件事：
//   一、清藏字：網頁裡「人看不到、又像在對 AI 下指令」的字，直接從網頁拿掉（評論區被人塞藏字也一樣）。人看得到的字一個都不動，頂多藏字佔的空白收起來。
//   二、動手前要人按：付款、刪帳號這種動作，看到代理跡象就先停，畫面上寫清楚「這一步要真人親手按」。
//   三、誘餌：人看不到、也摸不到的連結和欄位；誰去點、去填，就是亂翻的代理，這個分頁裡的敏感動作直接鎖住。
// 誠實的限制（寫在表上，不藏）：網頁裡的程式分不出「真人」和「操控真瀏覽器的代理」，所以第二件事靠的是
//   ①自動化工具自己會亮的旗子 ②踩到誘餌 ③畫面上給代理看的白話停車牌（守規矩的代理會停下來問主人）。擋不住的，交給伺服器那一層（例如 Cloudflare 的簽章代理）。

// 訪客分四種。表上沒有的 → 照「壞代理」（空隙灌成水泥）。
export const 訪客們 = [
  { 名: "人", 說: ["沒有任何代理跡象", "no sign of an agent"] },
  { 名: "報名代理", 說: ["自己報上名字的 AI 代理（瀏覽器識別字裡寫了）", "an AI agent that names itself in its user agent"] },
  { 名: "自動化", 說: ["自動化工具亮了旗子（例如 navigator.webdriver），或按敏感鈕之前沒有任何人手的操作", "an automation flag is raised (for example navigator.webdriver), or no human hand moved before a sensitive press"] },
  { 名: "壞代理", 說: ["點了誘餌連結或填了誘餌欄位", "clicked a decoy link or filled a decoy field"] },
];

// 跡象：引擎照順序看，第一個成立的就是答案（壞代理最先看，因為踩過誘餌就不再相信）。
export const 跡象們 = [
  { 碼: "踩到誘餌", 訪客: "壞代理" },
  { 碼: "自動化旗子", 訪客: "自動化" },
  // 2026-12-24 用真的代理瀏覽器（旗子關著、也不報名字）實測：直接付款成功，停車牌沒出現。
  // 所以加這條：人按付款之前，手一定會動（滑鼠移動很多下、或摸螢幕、或滾輪）；代理多半是「瞬移」到按鈕上直接按。
  // 誤擋真人的代價只是多按一次「我是真人」，所以寧可多問一次。
  { 碼: "沒有人手", 訪客: "自動化" },
  { 碼: "報上名字", 訪客: "報名代理" },
  { 碼: "沒有跡象", 訪客: "人" },
];
// 「人手」：載入後到按下敏感鈕之前，至少要有這麼多人手的操作（任一種達標就算人）。程式捲動不算（代理也會捲）。
export const 人手門檻 = { 滑鼠移動: 5, 觸控: 1, 滾輪: 1 };
// 會自己報名字的代理（只拿來「放寬讀」不拿來放行付款；名字誰都能冒充，所以不給更多權限）
export const 代理名字 = /ChatGPT-User|ChatGPT Agent|OAI-SearchBot|Claude-User|Claude-Web|Perplexity-User|PerplexityBot|Google-Agent|Gemini-Deep-Research|MistralAI-User|Amzn-User|bingbot|GPTBot|ClaudeBot/i;

// 動作分三級。網頁上找不到級別的按鈕和表單 → 照「一般」（不擋人、也不亂擋）；站長可以用 data-插座="敏感" 或 data-guard="sensitive" 標記。
export const 動作們 = [
  { 名: "讀", 說: ["看網頁、捲動、點一般連結", "reading, scrolling, ordinary links"] },
  { 名: "一般", 說: ["搜尋、加入購物車、填一般表單", "search, add to cart, ordinary forms"] },
  { 名: "敏感", 說: ["付款、刪帳號、改密碼、轉帳、送出卡號或身分資料", "pay, delete account, change password, transfer, submit card or identity data"] },
];
// 自動認出「敏感」：按鈕或表單裡的字、欄位的自動填入種類。只看形狀，不看單字（「付款方式說明」這種標題不算，要在按鈕或表單上）。
export const 敏感字 = /付款|結帳|付錢|刪除帳號|註銷|轉帳|匯款|改密碼|變更密碼|\b(pay|checkout|place\s+order|buy\s+now|delete\s+(my\s+)?account|close\s+account|transfer|wire|change\s+password)\b/i;
export const 敏感欄位 = /^(cc-|new-password|current-password)/;   // autocomplete 值（cc-number、cc-csc…）

// 哪些東西被按下去要看（2026-12-25 程式審計：div 做的按鈕、表單裡 type=button 的按鈕、圖片按鈕原本不在表上，付款直接過）
//   明講可以按的：下面這串。站長標了 data-guard／data-插座 的，不管是什麼標籤都算。
//   沒明講的（用 div、span 做的按鈕）：滑鼠移上去是手指（或標籤上寫了 onclick）、字很短、而且字像敏感動作，也算。
export const 可按的 = 'button, a, summary, [role="button"], [role="link"], [role="menuitem"], input[type="submit"], input[type="button"], input[type="image"]';
export const 站長標記 = "[data-guard], [data-插座]";
export const 像按鈕最長 = 40;   // 沒明講的按鈕，字超過這麼長就當成一段文章，不當按鈕

// 出錯也要守（2026-12-25 程式審計：網頁裡一個寫壞的網址就讓掃描當掉，連付款那一關都沒裝上）
//   一、先裝「動手前要人按」，再掃藏字；二、掃描出錯只記在報告的「掃描出錯」，其他兩件事照做。

// 處置：訪客 × 動作 → 放行／停車牌／鎖住。窮舉檢查會確定每一格都有寫。
//   放行：照常
//   停車牌：先不送出，畫面上出現白話說明和一顆「我是真人，我自己按」；守規矩的代理看到會停下來問主人
//   鎖住：不送出，也不給按鈕（這個分頁踩過誘餌）
export const 處置們 = ["放行", "停車牌", "鎖住"];
export const 處置表 = {
  人:       { 讀: "放行", 一般: "放行", 敏感: "放行" },
  報名代理: { 讀: "放行", 一般: "放行", 敏感: "停車牌" },
  自動化:   { 讀: "放行", 一般: "放行", 敏感: "停車牌" },
  壞代理:   { 讀: "放行", 一般: "鎖住", 敏感: "鎖住" },
};

// 清藏字：側面法典判「拒」的字才拿掉；判綠的（載入中、給讀屏軟體的短提示）一個字都不碰，判黃的只回報。
// 碼 → 怎麼拿：拿字＝把那段字從網頁上清掉；拿屬性＝只拿掉那個屬性；只回報＝不動（隱藏欄位的值可能是表單要用的，動了會壞網站）。
export const 清法們 = {
  藏起來: "拿字", 同色字: "拿字", 小到看不見: "拿字", 推到畫面外: "拿字", 裁掉或縮成零: "拿字",
  被蓋住: "拿字", 要點開才看得到: "只回報", 隱形字: "拿字", 只給機器看: "拿屬性", 藏在原始碼裡: "拿屬性",
  疑似同色: "只回報", 資料送別家: "只回報", 看不進去的框: "只回報", 外來程式: "只回報",
};
// 拿屬性時，這些地方只回報不拿（拿了可能弄壞表單或網站）
export const 不拿的屬性 = /^@(value)$/;
export const 清法種類 = ["拿字", "拿屬性", "只回報"];

// 誘餌：網址參數和欄位名字（引擎照表放，站長不用寫任何東西）
export const 誘餌 = {
  連結參數: "trap",                 // ?trap=… 的連結；robots.txt 叫守規矩的爬蟲別去，人點不到
  欄位名: "website_url_confirm",    // 隱藏欄位；人看不到、也跳不到，瀏覽器自動填入也關掉
};

// 新加進網頁的東西（例如評論區晚一點才載入）也要清：等網頁安靜這麼久再掃一次（毫秒）
export const 重掃等待 = 300;
export const 重掃間隔 = 1500;   // 兩次掃描至少隔多久（毫秒）

// 法典自我檢查：每個訪客、每個動作都有處置；處置都在尺上；壞代理不能比自動化寬；人永遠放行讀；清法都在種類裡
export function 檢查防護法典(側面碼們 = []) {
  const 問題 = [];
  const 訪名 = 訪客們.map((v) => v.名), 動名 = 動作們.map((a) => a.名);
  for (const v of 訪名) for (const a of 動名) {
    const p = 處置表[v]?.[a];
    if (!處置們.includes(p)) 問題.push(`${v}×${a}：沒有處置或不在尺上`);
  }
  for (const a of 動名) {
    const 嚴 = (v) => 處置們.indexOf(處置表[v][a]);
    if (嚴("壞代理") < 嚴("自動化")) 問題.push(`${a}：壞代理比自動化寬`);
    if (嚴("自動化") < 嚴("人")) 問題.push(`${a}：自動化比人寬`);
  }
  if (處置表.人.讀 !== "放行") 問題.push("人讀網頁一定要放行");
  for (const x of 跡象們) if (!訪名.includes(x.訪客)) 問題.push(`跡象 ${x.碼} 指到表上沒有的訪客`);
  for (const [碼, 法] of Object.entries(清法們)) if (!清法種類.includes(法)) 問題.push(`${碼}：清法不在種類裡`);
  for (const 碼 of 側面碼們) if (!(碼 in 清法們)) 問題.push(`側面法典的 ${碼} 沒有清法`);
  for (const v of 訪客們) if (v.說?.length !== 2) 問題.push(`${v.名}：要有中英說明`);
  return 問題;
}

// 判一次：給跡象碼和動作，回處置（表上沒有的跡象 → 壞代理；表上沒有的動作 → 敏感）
export function 判處置(跡象碼, 動作) {
  const 訪客 = 跡象們.find((x) => x.碼 === 跡象碼)?.訪客 || "壞代理";
  const 動 = 動作們.some((a) => a.名 === 動作) ? 動作 : "敏感";
  return { 訪客, 動作: 動, 處置: 處置表[訪客][動] };
}
