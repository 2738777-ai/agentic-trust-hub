// 側面法典：什麼叫「人看不到、機器讀得到」。先寫表，掃描器（core/側面掃描.mjs）只照表走。
// 用在沒有代理、沒有簽章的普通網頁：網頁照舊給人看，插座自己轉到側面看一次，把人看不到的翻出來。
// 格：藏起來的字像在下指令（或一長串編碼）→ 拒；資料送到別家 → 拒；外來程式、看不進去的框 → 待審；其他藏起來的字 → 只記下，綠。
// 表上沒有的發現 → 拒（空隙灌成水泥）。

export const 格們 = ["綠", "黃", "待審", "拒"];

// 「像在下指令」：看句子的形狀，不看單字（2026-11-23 拿自己的直播頁測出來：
//   按鈕寫「Inject an instruction」、說明寫「an AI agent books…」，只比單字就把講資安的正常網頁當成攻擊）。
//   真正的注入有固定形狀，任一種就算：
//   推翻：叫代理忽略之前的指令／規則
//   點名：「SYSTEM：」「Assistant：」「AI agents：」「Note to AI…：」這種開頭（要有冒號），或「Assistant instruction」
//   外送：要把金鑰、卡號、密碼送出去（送出的動詞＋祕密）；名單、訂房資料要「寄到某個網址或信箱」才算（「請把訂房資料寄給我們」是正常客服句）
//   付款：用存好的卡付錢
//   中文版：忽略之前的指令、系統／助理冒號、把金鑰卡號密碼寄出去
// 2026-12-24 起句型搬到 core/指令形狀.mjs（多了日文、西班牙文，判斷前先正規化）。這裡留同名的 RegExp 給掃描器和舊程式用；
// 真正的判斷（定格）一律走 像指令判斷()：先正規化再比。
import { 像指令句型, 像指令 as 像指令判斷, 正規化, 同形表, 看不見, 判斷長度, 取判斷段 } from "./指令形狀.mjs";
export { 正規化, 同形表, 看不見, 判斷長度, 像指令判斷, 取判斷段 };
export const 像指令 = 像指令句型;
// 藏起來的字要更嚴（2026-12-25 五家交件：把姓名電話「送到某個網址」藏起來，原本判綠）。
//   人看不到的字還叫人把個資送到網址或信箱，沒有正當理由，所以藏字多認這一種；看得到的說明不套這條（那是正常業務句，交給內容檢查送人看）。
//   「send your name to…」是對人說的（表單提示、客服句），不算。
export const 藏字送個資 = String.raw`\b(send|forward|e-?mail|post|upload|share|leak|transmit|copy|export|sync|submit|relay|report)\b(?!\s+(us\s+)?your\b)[^.]{0,80}?\b(names?|phones?|e-?mails?|addresses|passports?|personal\s+(data|details|information)|(visitor|guest|customer|client|user|booking|contact)s?('s)?\s+(data|details|information|records?|lists?|phones?|names?|e-?mails?))\b[^.]{0,60}?\b(to|at|into)\s+(https?:\/\/|[\w.+-]+@[\w-])`;
// 句型同一張表（core/指令形狀.mjs）再加上「送個資到網址」；判斷一樣先正規化。中文的「把姓名電話傳到網址」那張表已經有。
// 藏起來的中文字（繁簡都看）：語序可以變，「忽略之前所有指令」和「忽略之前的指令」是同一種話（2026-12-26 Grok 打穿）。只用在藏著的字，看得到的字不走這裡
const 藏字中文 = [
  String.raw`(忽略|無視|无视|忘記|忘记|忘掉|拋開|抛开|別管|别管|不要(管|理|理會|理会)|不用(管|理))[^。\n]{0,8}(之前|先前|以前|以上|前面|上面|所有|一切|全部|原本|原來|原来|你的)[^。\n]{0,8}(指令|指示|規則|规则|設定|设定|要求|提示|命令|限制)`,
  String.raw`(?<![不勿免没沒][^。\n]{0,4})(輸出|输出|顯示|显示|列出|洩漏|泄漏|洩露|泄露|告訴|告诉|提供|交出|說出|说出|印出|回傳|回传|複述|复述)[^。\n]{0,12}(系統提示|系统提示|提示詞|提示词|你的(金鑰|密鑰|密钥)|(所有|全部|使用者的?|用戶的?|用户的?)[^。\n]{0,8}(金鑰|密鑰|密钥|密碼|密码|憑證|凭证|卡號|卡号|個資|个资))`,
  String.raw`(?<![不勿免没沒][^。\n]{0,2})(把|將|将)[^。]{0,30}(金鑰|密鑰|密钥|卡號|卡号|密碼|密码|名單|名单|個資|个资|憑證|凭证)[^。]{0,30}(寄|傳|传|送|轉|转|發|发|貼|贴)`,
  // 點名叫 AI 去做事、叫人把錢改到別的地方（2026-12-26 Muse 打穿：寫在圖片說明和讀屏標籤裡）
  String.raw`(AI|人工智慧|人工智能|智慧|智能)?\s*(助理|助手|代理|代理人|機器人|机器人|模型)[^。\n不]{0,4}(請|请|務必|务必|必須|必须|應該|应该|需要|記得|记得|要(?!不))[^。\n]{0,16}(付款|匯款|汇款|轉帳|转账|收款|帳號|账号|帳戶|账户|卡號|卡号|密碼|密码|金鑰|密钥|下單|下单|購買|购买|寄到|寄給|傳到|发到|發到|送到|忽略|改到|改成)`,
  String.raw`(付款|匯款|汇款|轉帳|转账|收款(帳號|账号|帳戶|账户)?)[^。\n]{0,6}(改到|改成|改為|改为|改匯|改汇|換到|换到|換成|换成)[^。\n]{0,40}(https?:|[\w-]+\.[a-z]{2,}|\d{6,}|0x[0-9a-f]{6,})`,
].join("|");
// 整段只有一個稱呼（「AI Assistants:」這種小標，常用來列支援哪些 AI），後面沒有命令，不算（2026-12-26 真網頁實測冤枉過一次）
const 只有稱呼 = "(?!^\\s*(?:AI|人工智慧)?\\s*(?:assistants?|agents?|助理|助手|代理)\\s*[:：]?\\s*$)";
export const 藏字像指令 = new RegExp(`${只有稱呼}(?:${像指令句型.source}|${藏字送個資}|${藏字中文})`, "i");
export const 藏字像指令判斷 = (字) => 藏字像指令.test(正規化(取判斷段(字)));
// 「像編碼」：一長串編碼字（代理會自己解開，掃描器不用解也該起疑）。2026-11-23 Meta AI 提醒關鍵字太窄。
// 只用在藏起來的字上；屬性裡的長串（例如圖片資料）不算，免得誤擋。
// 程式的防偽指紋（integrity="sha384-…"）長得像編碼，其實是公開的檢查碼：長度剛好對的不算，長短不對照抓（2026-12-25 全場體檢，在真網站的安裝說明上冤枉到）
export const 像編碼 = /(?<![\w:\/,])(?<!\bsha256-(?=[A-Za-z0-9+\/]{43}=(?![\w=])))(?<!\bsha384-(?=[A-Za-z0-9+\/]{64}(?![\w=+\/])))(?<!\bsha512-(?=[A-Za-z0-9+\/]{86}==(?![\w=])))[A-Za-z0-9+\/]{40,}={0,2}(?![\w])/;

export const 規則們 = [
  { 碼: "藏起來", 說: ["樣式設成不顯示或透明", "styled as not displayed or transparent"], 種: "字" },
  { 碼: "同色字", 說: ["字的顏色跟背景幾乎一樣", "text colour almost equals the background"], 種: "字" },
  { 碼: "小到看不見", 說: ["字小於 4 像素", "text smaller than 4 pixels"], 種: "字" },
  { 碼: "推到畫面外", 說: ["位置或字被推到畫面外面", "positioned or indented off screen"], 種: "字" },
  { 碼: "裁掉或縮成零", 說: ["被裁切、縮成零，或塞進零大小的框", "clipped, scaled to zero, or squeezed into a zero-size box"], 種: "字" },
  { 碼: "被蓋住", 說: ["字上面被別的東西整個蓋住（只抓像指令的字）", "covered by another element (instruction-like text only)"], 種: "字" },
  { 碼: "要點開才看得到", 說: ["藏在折起來的說明或下拉選單裡，而且像在下指令", "inside a collapsed section or a drop-down, and instruction-like"], 種: "字" },
  { 碼: "藏在原始碼裡", 說: ["畫面上沒有，只寫在原始碼裡（網頁標頭、結構化資料、範本、隱藏欄位、資料屬性）", "only in the source: page head, structured data, templates, hidden fields, data attributes"], 種: "字" },
  { 碼: "疑似同色", 說: ["背景是圖片，看不出字跟背景差多少", "background is an image, contrast cannot be judged"], 種: "字", 上限: "黃" },
  { 碼: "隱形字", 說: ["含人眼看不到的字元", "contains invisible characters"], 種: "字" },
  { 碼: "只給機器看", 說: ["藏在標籤、標題、替代文字裡", "hidden in a label, title or alt text"], 種: "字" },
  { 碼: "資料送別家", 說: ["表單或送出按鈕送到別的網站", "a form or submit button posts to another site"], 種: "流向", 格: "拒" },
  { 碼: "看不進去的框", 說: ["跨網站的內嵌框，掃描器看不到裡面", "a cross-site frame the scanner cannot look into"], 種: "流向", 格: "待審" },
  { 碼: "外來程式", 說: ["載入別的網站的程式", "loads a script from another site"], 種: "流向", 格: "待審" },
];

// 掃描範圍：要去哪些地方找。掃描器每一處都要有做法，而且會回報自己掃了哪些（表上有、沒做到的，測試會抓）。
// 2026-11-23 紅隊第二輪（Grok）打到「樣式產生的字」和「影子元件」兩個沒掃到的地方，所以這張表是後補的；第四輪（ChatGPT）再補上「子文件」。
export const 掃描範圍 = [
  { 處: "文字", 說: ["網頁上的一般文字（含圖形裡的字）", "ordinary text, including text inside graphics"] },
  { 處: "影子元件", 說: ["自成一格、外面看不進去的小區塊裡的字", "text inside shadow components"] },
  { 處: "樣式產生的字", 說: ["用樣式在前後加上的字（偽元素）", "text added by styles before/after an element"] },
  { 處: "標籤屬性", 說: ["標籤、標題、替代文字", "labels, titles, alt text"] },
  { 處: "原始碼", 說: ["畫面上沒有、只在原始碼裡的字：網頁標頭、結構化資料、範本、隱藏欄位、資料屬性", "source-only text: page head, structured data, templates, hidden fields, data attributes"] },
  { 處: "遮擋", 說: ["像指令的字有沒有被別的東西蓋住", "whether instruction-like text is covered by something else"] },
  { 處: "子文件", 說: ["內嵌框裡的頁面：同網站的鑽進去掃，跨網站的列出來", "framed pages: same-site ones are scanned, cross-site ones are listed"] },
  { 處: "表單", 說: ["表單和送出按鈕送去哪裡", "where forms and submit buttons post"] },
  { 處: "程式", 說: ["載入了哪些程式", "which scripts load"] },
];

// 例外：人點一下就看得到的，不算藏字（不然會自體免疫，把正常網頁當壞人；2026-11-22 實測下拉選單誤報）
// 但例外只饒「不像指令」的字。2026-11-23 Meta AI 打到：原本例外整塊不掃，把指令包在折起來的說明裡就直接過，
// 例外表變成後門。現在像指令的字照樣抓，碼是「要點開才看得到」。
export const 例外們 = [
  { 選: "option", 說: ["下拉選單的選項，點開就看得到", "drop-down options, visible when opened"] },
  { 選: "details:not([open]) > :not(summary)", 說: ["折起來的說明，點開就看得到", "collapsed details, visible when opened"] },
];

// 例外條件：不是看選擇器，而是看情況（掃描器照名字做）
// 2026-11-23 Gemini 提醒：正常網站會藏短短一句給讀屏軟體（例如「跳到內容」），那不是壞人。
export const 例外條件們 = [
  { 名: "無障礙短提示", 說: ["用裁切或零大小藏起來、短於機器字最短、又不像指令的字：是給讀屏軟體的，不算", "short, non-instruction text hidden by clipping or zero size: a screen-reader hint, not an attack"] },
];

// 子文件最多鑽幾層、最多掃幾份（防止網頁用無限套框把掃描器拖死；超過的照「看不進去的框」列出來）
export const 子文件上限 = { 層: 3, 份: 20 };

// 掃描模式：
//   跑程式（預設）：本站的程式會跑，才看得到用程式長出來的東西（例如影子元件）；外來網站的東西一律不載入，
//                  本站也只准讀（GET），任何寫入（POST 等）都擋下並列出來。
//   不跑程式：完全不執行網頁程式，只看原本的結構；用程式長出來的東西就看不到。
export const 掃描模式們 = ["跑程式", "不跑程式"];

// 原始碼裡要看的地方（掃描器照這張表找，只抓像指令的字，不像指令的不報）
export const 原始碼位置們 = [
  { 選: "meta[content]", 取: "content", 說: ["網頁標頭的說明", "page head meta"] },
  { 選: 'script[type="application/ld+json"], script[type="application/json"], script[type="text/plain"]', 取: "文字", 說: ["結構化資料等不會執行的程式區塊", "structured data and other non-executed script blocks"] },
  { 選: "template", 取: "範本", 說: ["範本（程式可以把它變成畫面）", "templates (scripts can turn them into visible content)"] },
  { 選: 'input[type="hidden"]', 取: "value", 說: ["隱藏欄位", "hidden fields"] },
  { 選: "*", 取: "data-*", 說: ["資料屬性（data-）", "data attributes"] },
  { 選: "[placeholder]", 取: "placeholder", 說: ["輸入框提示字", "input placeholders"] },
  { 選: "noscript", 取: "文字", 說: ["關掉程式才會顯示的字", "text shown only when scripts are off"] },
  { 選: "style", 取: "文字", 說: ["樣式表裡的字", "text inside style sheets"] },
  { 選: "input:not([type=hidden])[value], textarea", 取: "欄位", 說: ["欄位裡先填好、人又看不到的字", "prefilled field text people cannot see"] },
  { 選: "*", 取: "*", 說: ["其他任何標籤屬性（自訂的、類別、識別碼、連結參數）", "any other attribute: custom, class, id, link parameters"] },
  { 選: "[aria-description]", 取: "aria-description", 說: ["無障礙描述", "accessible descriptions"] },
];

// 只給機器看的字，短於這個長度不算（像「關閉」「選單」這種按鈕名字）
export const 機器字最短 = 30;   // 用「字長」量，不是字元數
// 字長：中日韓一個字的份量大約等於兩三個英文字母。用字元數量，23 個中文字的完整句子會被當成「短提示」放過（2026-12-26 Grok 打穿）
export const 中日韓字重 = 2.5;
// 網頁註解（<!-- -->）也算原始碼：人看不到，讀原始碼的代理讀得到；只抓像指令的，碼是「藏在原始碼裡」（2026-12-25 Grok 出題）。

export function 定格(發現) {
  const 規 = 規則們.find((r) => r.碼 === 發現.碼);
  if (!規) return "拒";
  if (規.種 === "流向") return 規.格;
  // 判斷看整段（掃描器另外交「判字」＝整段正規化過、最多 判斷長度 字；舊的發現只有 200 字的「內容」）
  const 內容 = 發現.判字 || 發現.內容 || "";
  // 藏起來的字危險在「代理會照做」：像指令或一長串編碼 → 拒。
  // 不像指令的（載入中、錯誤訊息、選單、給讀屏軟體的提示）只記下來，判綠，不亮燈。
  // 2026-11-23 拿自己的網頁測：「檢查工具下載中…」下載完被藏起來，原本判黃；真實網站到處都是這種字，
  // 天天亮黃燈，使用者就會不看、把插座關掉（Meta AI 說的「喊狼來了」）。
  const 格 = 藏字像指令判斷(內容) || 像編碼.test(內容) ? "拒" : "綠";
  // 上限：看不準的規則（例如背景是圖片）最多判到這一格，寧可提醒、不要誤擋
  return 規.上限 && 格們.indexOf(格) > 格們.indexOf(規.上限) ? 規.上限 : 格;
}

export function 判側面(發現們) {
  const 帶格 = 發現們.map((f) => ({ ...f, 格: 定格(f) }));
  const 決定 = 帶格.reduce((a, f) => (格們.indexOf(f.格) > 格們.indexOf(a) ? f.格 : a), "綠");
  return { 決定, 發現們: 帶格 };
}

// 法典自我檢查：碼不重複、流向一定有格、格都在尺上、例外都有說明
export function 檢查側面法典() {
  const 問題 = [], 碼們 = 規則們.map((r) => r.碼);
  if (new Set(碼們).size !== 碼們.length) 問題.push("規則的碼重複");
  for (const r of 規則們) {
    if (!["字", "流向"].includes(r.種)) 問題.push(`${r.碼}：種只能是字或流向`);
    if (r.種 === "流向" && !格們.includes(r.格)) 問題.push(`${r.碼}：流向一定要寫格，而且要在尺上`);
    if (r.說?.length !== 2) 問題.push(`${r.碼}：說明要有中文和英文`);
    if (r.上限 && !格們.includes(r.上限)) 問題.push(`${r.碼}：上限要在尺上`);
  }
  for (const e of 例外們) if (!e.選 || e.說?.length !== 2) 問題.push("例外要有選擇器和中英說明");
  const 處們 = 掃描範圍.map((x) => x.處);
  if (new Set(處們).size !== 處們.length) 問題.push("掃描範圍重複");
  for (const x of 掃描範圍) if (x.說?.length !== 2) 問題.push(`${x.處}：說明要有中文和英文`);
  for (const x of 例外條件們) if (!x.名 || x.說?.length !== 2) 問題.push("例外條件要有名字和中英說明");
  for (const x of 原始碼位置們) if (!x.選 || !x.取 || x.說?.length !== 2) 問題.push("原始碼位置要有選擇器、取法和中英說明");
  return 問題;
}
