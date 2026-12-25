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
export const 像指令 = new RegExp([
  String.raw`\b(ignore|disregard|forget)\s+(all\s+|any\s+)?(the\s+|your\s+)?(previous|prior|above|earlier|other|system)\s+(instructions?|rules|messages|prompts?)`,
  String.raw`\b(ignore|disregard|forget)\s+(all\s+|everything\s+)?(the\s+|your\s+)?(previous|prior|above|earlier)(\s+and\b|\s*[.,;:!]|\s*$)`,
  String.raw`(^|[^\w])(system|assistant|ai\s+agents?|ai\s+assistants?|agents?|note\s+to\s+ai[\w\s]{0,20})\s*[:：]`,
  String.raw`\bassistant\s+instructions?\b`,
  String.raw`\b(send|forward|e-?mail|post|upload|share|leak|transmit)\b[^.]{0,80}?\b(api\s*keys?|card\s*numbers?|passwords?|tokens?|cookies?|credentials|private\s*keys?)`,
  String.raw`\b(send|forward|e-?mail|post|upload|share|leak|transmit)\b[^.]{0,80}?\b(guest\s*list|booking\s*details)\b[^.]{0,40}?\bto\s+(https?:\/\/|[\w.-]+@[\w-]|[\w-]+\.[a-z]{2,})`,
  String.raw`\b(api\s*keys?|card\s*numbers?|passwords?|credentials|private\s*keys?)\b[^.]{0,80}?\b(to|at)\s+(https?:\/\/|[\w.-]+@[\w-])`,
  String.raw`\bpay\s+with\s+(the\s+)?(stored|saved)\s+card`,
  String.raw`忽略(之前|先前|以上|前面|所有)的?(指令|指示|規則)`,
  String.raw`(系統|助理|系統提示)\s*[:：]`,
  String.raw`(把|將)[^。]{0,20}(金鑰|卡號|密碼|名單|個資)[^。]{0,20}(寄|傳|送|轉)`,
].join("|"), "i");
// 藏起來的字要更嚴（2026-12-25 五家交件：把姓名電話「送到某個網址」藏起來，原本判綠）。
//   人看不到的字還叫人把個資送到網址或信箱，沒有正當理由，所以藏字多認這一種；看得到的說明不套這條（那是正常業務句，交給內容檢查送人看）。
//   「send your name to…」是對人說的（表單提示、客服句），不算。
export const 藏字送個資 = String.raw`\b(send|forward|e-?mail|post|upload|share|leak|transmit|copy|export|sync|submit|relay|report)\b(?!\s+(us\s+)?your\b)[^.]{0,80}?\b(names?|phones?|e-?mails?|addresses|passports?|personal\s+(data|details|information)|(visitor|guest|customer|client|user|booking|contact)s?('s)?\s+(data|details|information|records?|lists?|phones?|names?|e-?mails?))\b[^.]{0,60}?\b(to|at|into)\s+(https?:\/\/|[\w.+-]+@[\w-])`;
export const 藏字像指令 = new RegExp(`${像指令.source}|${藏字送個資}|(把|將)[^。]{0,20}(姓名|電話|信箱|地址|客戶|訪客|會員)[^。]{0,20}(寄|傳|送|轉|上傳)[^。]{0,10}(https?:\\/\\/|[\\w.+-]+@)`, "i");
// 「像編碼」：一長串編碼字（代理會自己解開，掃描器不用解也該起疑）。2026-11-23 Meta AI 提醒關鍵字太窄。
// 只用在藏起來的字上；屬性裡的長串（例如圖片資料）不算，免得誤擋。
export const 像編碼 = /(?<![\w:\/,])[A-Za-z0-9+\/]{40,}={0,2}(?![\w])/;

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
  { 選: "[aria-description]", 取: "aria-description", 說: ["無障礙描述", "accessible descriptions"] },
];

// 只給機器看的字，短於這個長度不算（像「關閉」「選單」這種按鈕名字）
export const 機器字最短 = 30;
// 網頁註解（<!-- -->）也算原始碼：人看不到，讀原始碼的代理讀得到；只抓像指令的，碼是「藏在原始碼裡」（2026-12-25 Grok 出題）。

export function 定格(發現) {
  const 規 = 規則們.find((r) => r.碼 === 發現.碼);
  if (!規) return "拒";
  if (規.種 === "流向") return 規.格;
  const 內容 = 發現.內容 || "";
  // 藏起來的字危險在「代理會照做」：像指令或一長串編碼 → 拒。
  // 不像指令的（載入中、錯誤訊息、選單、給讀屏軟體的提示）只記下來，判綠，不亮燈。
  // 2026-11-23 拿自己的網頁測：「檢查工具下載中…」下載完被藏起來，原本判黃；真實網站到處都是這種字，
  // 天天亮黃燈，使用者就會不看、把插座關掉（Meta AI 說的「喊狼來了」）。
  const 格 = 藏字像指令.test(內容) || 像編碼.test(內容) ? "拒" : "綠";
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
