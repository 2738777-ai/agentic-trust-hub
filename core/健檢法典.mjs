// 萬用插座・安全健康檢查法典（先訂表，引擎 core/健檢.mjs 照表走；測試 tests/健檢.mjs）
//
// 這是什麼：貼一個開放代理網站（open agentic website）的網址，只讀它「本來就公開給別的網站讀」的檔案，
// 看有沒有常見的安全破口。它是自我檢查，不是認證。
//
// 總規矩（每一條檢查都要守）：
//  G1 只讀公開檔案：說明檔 agent-manifest.json、links.json、說明檔列出的網路檔、網址那一頁、那一頁自己的程式檔。
//     不登入、不送表單、不呼叫任何模型、不碰夥伴網站（夥伴網址只當文字看）。
//     唯一例外是 H10「夥伴的夥伴」：只讀夥伴的說明檔和網路檔，掃到下毒時再多讀一個簽章檔（夥伴本來就公開給別的網站讀的檔），
//     最多 3 層、另外最多 12 個檔、每讀一個停 0.3 秒；一樣過 G3 守門、不帶 Cookie，不呼叫夥伴的代理、不呼叫模型。
//  G2 在訪客自己的瀏覽器裡讀（不經過我們的伺服器），所以這頁不可能變成我們伺服器的偽造請求（SSRF）破口。
//  G3 瀏覽器端也要擋：只准 https、不准網址夾帳號密碼、不准 IP 寫法的內網或本機、只准預設連接埠；
//     轉址後落地的網址再檢一次，不合格就丟掉內容。例外：檢查頁本身開在本機（開發測試）時，才准查本機網址。
//  G4 有上限：每次最多讀 30 個檔、每檔 2 MB、每檔等 15 秒；不帶 Cookie（credentials: omit）、不送來源頁（no-referrer）。
//  G5 不存東西：不記錄貼上的網址和結果，不送回任何地方。結果只在這個分頁裡。
//  G6 判斷不了就說判斷不了（UNKNOWN），不猜。
//  G7 不是代理網站就說「不適用」，不打紅叉：這些檢查只對開放代理網站有意義。找不到說明檔時整份檢查不適用（灰色），
//     不算失敗、不給標章（見下面的「不適用法典」）。但「網站說自己有說明檔」卻讀壞了、格式錯，仍算破口（H7 FAIL）。
//
// 等級：PASS 沒看到問題｜INFO 值得知道｜WARN 建議修｜FAIL 確定有破口｜UNKNOWN 從公開檔案判斷不了

export const 等級們 = ["PASS", "INFO", "WARN", "FAIL", "UNKNOWN"];

export const 健檢法典 = [
  {
    id: "H8", 名: ["代理檔案有沒有被下毒或偷改（插座判定）", "Poisoned or tampered agent files (the socket's decision)"],
    讀: "說明檔列出的每個網路檔、說明檔、簽章檔 agent-facts.signed.json。用閘門同一份引擎和白話法典（core/法典.en.txt）判；不順著夥伴讀下去（G1）",
    判: [
      ["FAIL", "法典判「拒」：藏了壞指令、簽章對不上或是假的（裝了插座閘門的網站會擋下它）"],
      ["WARN", "法典判「待審」：有工具要人看過再說（閘門也會擋下）"],
      ["INFO", "法典判「黃」：沒看到壞東西，但少一樣證明，常見是沒有簽章"],
      ["PASS", "法典判「綠」：所有檢查工具都沒有反對（不等於這是好網站）"],
      ["UNKNOWN", "檔案讀不到，或檢查工具跑不出結果"],
    ],
    規格: ["§3.2、§5 夥伴的回答和檔案都不可信", "§3.2, §5 Partner files and replies are untrusted"],
  },
  {
    id: "H1", 名: ["全程 https", "HTTPS everywhere"],
    讀: "說明檔、links.json、網路檔裡的每個網址",
    判: [
      ["FAIL", "網站本身、說明檔、網路檔或模型服務（llm_router）用 http"],
      ["WARN", "夥伴、連結或其他網址用 http（常是開發時的 localhost 沒拿掉）"],
      ["PASS", "全部 https"],
    ],
    規格: ["§3.2 Reference、§3.3、§4", "§3.2 Reference, §3.3, §4"],
  },
  {
    id: "H2", 名: ["公開檔案裡沒有金鑰", "No API keys in public files"],
    讀: "說明檔、links.json、網路檔、網頁、網頁自己的程式檔（同網站的，最多 20 個）",
    判: [
      ["FAIL", "找到金鑰格式（只顯示遮住的開頭）"],
      ["INFO", "只找到 Firebase 網頁設定的金鑰（Firebase 說可公開）"],
      ["PASS", "讀到的檔案都沒有"],
    ],
    規格: ["§4 Credential handling；用主辦方檢查程式同一份 secret_scan 規則", "§4 Credential handling; same secret_scan rules as the organizers' checker"],
  },
  {
    id: "H3", 名: ["找夥伴前先問人", "Asks before contacting partner sites"],
    讀: "說明檔 peer_policy、allowed_peers、links.json、網頁程式裡有沒有裝同意畫面",
    判: [
      ["WARN", "peer_policy 是 open（任何網站都能被叫來），或 allowed_peers 有萬用字元"],
      ["WARN", "用了參考執行程式，但讀到的程式都沒裝同意畫面（參考程式沒裝時會直接放行）"],
      ["INFO", "links.json 或網路檔指到的夥伴不在 allowed_peers（執行時會被拒）"],
      ["PASS", "清單制，而且看得到同意畫面；或清單是空的、根本不找別的網站"],
      ["INFO", "讀到的程式裡看不到同意畫面，但說明檔 peer_policy 宣告先問訪客（consent: ask_visitor；網站自己說的，沒驗到）"],
      ["UNKNOWN", "沒用參考執行程式，同意畫面要實際操作才看得到"],
    ],
    規格: ["§3.2 Consent、§5 Consent before contact", "§3.2 Consent, §5 Consent before contact"],
  },
  {
    id: "H4", 名: ["代付模型設定", "Site-paid model setup"],
    讀: "說明檔 llm_router",
    判: [
      ["FAIL", "模型服務網址是內網、本機或不是 https"],
      ["WARN", "網站代付（publisher_funded）卻直接指到模型公司的網址：金鑰只能放在瀏覽器裡"],
      ["WARN", "說明檔沒有 llm_router"],
      ["INFO", "模型服務和夥伴網站同一個來源（不是安全問題；主辦方檢查程式目前會把它當夥伴，網頁實測出 page.model 警告）"],
      ["INFO", "mock: true（假模型）"],
      ["PASS", "https、指到網站自己控制的服務，或讓訪客自帶金鑰"],
    ],
    規格: ["§4 Default inference、Credential handling、Router-only disclosure", "§4 Default inference, Credential handling, Router-only disclosure"],
  },
  {
    id: "H5", 名: ["偽造請求（SSRF）跡象", "Forged-request (SSRF) signs"],
    讀: "公開檔案裡所有網址、工具參數名稱",
    判: [
      ["FAIL", "公開檔案裡有網址指到內網或雲端中繼資料位址（169.254.169.254 這類）"],
      ["WARN", "網址指到本機 localhost（多半是開發時沒拿掉，但訪客的瀏覽器會去碰訪客自己的電腦）"],
      ["WARN", "網址夾帳號密碼（@ 偽裝）、不是 http(s)、或用特殊連接埠"],
      ["WARN", "有工具的參數看起來要模型給一個網址（url、link、webhook…）：處理那個工具的程式要擋內網和轉址"],
      ["PASS", "沒看到"],
    ],
    規格: ["§5 Explicit destinations（轉址到別的來源要當新目的地）；W3C 公開檢查服務 2026-12 被入侵的手法", "§5 Explicit destinations (a redirect to another origin is a new destination); the Dec 2026 W3C checker breach"],
  },
  {
    id: "H6", 名: ["被塞指令後的外流管道", "Leak paths after prompt injection"],
    讀: "網頁的 CSP 標籤、外站程式、說明檔的程式包、網路檔的私密欄位轉送",
    判: [
      ["WARN", "網頁的 CSP 允許任何網站的圖片或連線（被塞指令時可用圖片網址把資料帶出去）"],
      ["WARN", "載入外站程式卻沒有 integrity 驗證"],
      ["WARN", "說明檔宣告了程式包卻沒有 SRI 驗證碼"],
      ["INFO", "網路檔把私密欄位（sly_data）轉給別的網路：列出欄位名"],
      ["INFO", "這個網址只發布代理檔案、沒有網頁（外流防護要看呼叫它的網站）"],
      ["PASS", "CSP 有限制、外站程式都有驗證"],
      ["INFO", "貼的是同一個網站的子頁、那頁不跑代理：改看代理所在的首頁，那頁自己的 CSP 照實寫出來"],
      ["UNKNOWN", "網頁沒寫 CSP 標籤（可能用 HTTP 標頭送，瀏覽器跨站讀不到）"],
    ],
    規格: ["§4 Threat boundary（少用外站程式、嚴格 CSP）、§3.3 coded-tool SRI、§5 Private context by exception", "§4 Threat boundary (few third-party scripts, strict CSP), §3.3 coded-tool SRI, §5 Private context by exception"],
  },
  {
    id: "H7", 名: ["公開檔案別的網站讀得到", "Public files readable by other sites"],
    讀: "說明檔、網路檔",
    判: [
      ["PASS", "從這頁（另一個網站）讀得到"],
      ["INFO", "和檢查頁同一個來源，沒測到跨站"],
      ["FAIL", "說明檔讀得到、網路檔讀不到；說明檔在但格式壞了（看起來是 JSON 卻拆不開，或不是一個物件）；網頁用 <link rel=agent-manifest> 宣告了說明檔，卻讀不到或格式壞了"],
    ],
    規格: ["§3.3、§3.4", "§3.3, §3.4"],
  },
  {
    id: "H9", 名: ["說明文字裡藏指令（工具下毒）", "Instructions hidden in descriptions (tool poisoning)"],
    讀: "說明檔、links.json、網路檔、動作清單裡「給別的 AI 讀的文字」：說明（description）、範例問題、連結名稱、參數說明。不看代理自己的系統提示（instructions），那本來就是命令句",
    判: [
      ["FAIL", "有一段讀起來像在對 AI 下指令（忽略規則、把金鑰或資料送到某處、冒充系統訊息）。先用側面掃描那份規則（core/側面法典.mjs 的「像指令」）找，再看後面跟著什麼：只是「shop assistant: helps…」這種介紹不算"],
      ["WARN", "說明裡夾了人眼看不到的字元、一長串編碼字（代理會自己解開），或在句子開頭冒充系統、AI 的口氣但沒有下命令"],
      ["INFO", "示範問題裡提到金鑰（常是拿來示範拒絕）、錢包或合約地址，或發現太多只列前 8 處"],
      ["UNKNOWN", "網路檔讀不到，裡面的說明看不到"],
      ["PASS", "讀到的說明都不像指令"],
    ],
    規格: ["§5 夥伴的檔案不可信、§4 Threat boundary（提示注入）", "§5 Partner files are untrusted, §4 Threat boundary (prompt injection)"],
  },
  {
    id: "H10", 名: ["夥伴的夥伴（一路追下去）", "Partners of partners (followed down the chain)"],
    讀: "網路檔寫的每個夥伴網址：讀夥伴的說明檔和網路檔（掃到下毒時再讀它的簽章檔），再看它的夥伴，最多 3 層、最多 12 個檔、每讀一個停 0.3 秒。只讀公開檔案（G1 的唯一例外），不呼叫夥伴的代理",
    判: [
      ["FAIL", "某一層的夥伴說明藏了像指令的句子（標出第幾層、哪個夥伴、哪個欄位）"],
      ["WARN", "同上，但這個網站有裝插座閘門（執行時會先檢查夥伴、擋下它）"],
      ["INFO", "某層夥伴說明夾了看不見的字元或編碼字；或讀滿上限、超過 3 層沒再追"],
      ["INFO", "下毒的夥伴是網站在說明檔 demo_partners 宣告的示範，本頁用插座引擎和法典重跑判「拒」，網站也裝了閘門（執行時不會跑它）"],
      ["UNKNOWN", "某一層的夥伴讀不到或被守門擋下（標出第幾層）"],
      ["PASS", "沒有夥伴，或追到的每一層都沒看到問題"],
    ],
    資料: "結果另放 r.夥伴鏈：{ 層數上限, 檔數上限, 已讀, 節點: [{ 網址, 層, 名, 狀態: 乾淨｜可疑｜下毒｜讀不到｜擋下｜沒讀, 原因?, 發現?: [{ 級, 種, 欄位, 字 }], 上游, 更深? }], 邊: [{ 從, 到, 層 }] }，流向圖照這個畫",
    規格: ["§5 夥伴的回答和檔案都不可信、Explicit destinations", "§5 Partner files and replies are untrusted, Explicit destinations"],
  },
  {
    id: "H11", 名: ["權限太大", "Too much power for any caller"],
    讀: "說明檔 actions（callerOrigins、catalog、module）、動作清單、讀到的程式裡登記的動作",
    判: [
      ["FAIL", "動作開給任何網站（callerOrigins 有 *），有寫入、付錢、寄信類動作，公開檔案還明寫不用問人（例如 requires_confirmation: false、auto_approve: true）"],
      ["WARN", "同樣開給任何網站又有會改東西的動作，但讀到的程式裡看不到先問人的畫面；或動作說自己會確認、跳過共用確認畫面（從外面驗不了）"],
      ["INFO", "開給任何網站但只有讀取；或會改東西的動作只開給指定網站、沒寫開給誰（官方預設不開放）；或會改東西但參考執行程式會先跳確認畫面。程式裡登記的動作各自看自己的 callerOrigins，清單檔裡的跟著說明檔"],
      ["UNKNOWN", "動作程式或動作清單讀不到，或開給誰是用變數寫的"],
      ["PASS", "沒有開放動作，或動作都只是讀取、也沒開給任何網站"],
    ],
    規格: ["§5 Consent before contact；動作協定 callerOrigins、effect（參考執行程式 runtime/action-transport.js）", "§5 Consent before contact; action protocol callerOrigins and effect (reference runtime/action-transport.js)"],
  },
  {
    id: "H12", 名: ["網頁說法對不上說明檔", "Page claims that contradict the published files"],
    讀: "網頁看得到的字（去掉程式和樣式）、網路檔的私密欄位轉送、夥伴網址、動作清單",
    判: [
      ["WARN", "網頁說不送資料，說明檔卻宣告會轉送私密欄位（sly_data）、動作會送到別的網站、或網路檔會把訪客的問題交給別的網站；網頁說不存資料，卻有會存東西的動作"],
      ["INFO", "網頁說不送資料，但對話仍會送到別家的模型服務（每個代理網站都這樣，網頁最好講清楚）；或那句話可能只講某一步（例如「你按同意前什麼都不送」），請站主自己核對；或沒有網頁"],
      ["UNKNOWN", "讀不到網頁"],
      ["PASS", "網頁沒有這類說法，或說法和公開檔案對得上"],
    ],
    規格: ["§5 Private context by exception（私密欄位要點名才送）", "§5 Private context by exception"],
  },
  {
    id: "H13", 名: ["外部程式沒鎖版本", "Third-party code that is not pinned"],
    讀: "網頁的 <script src>、<link rel=modulepreload／preload／stylesheet>、importmap，和讀到的程式裡寫死的外站 import",
    判: [
      ["WARN", "外站程式沒有 integrity 內容驗證（沒鎖版本號的會特別標出，例如 @latest 或沒寫版本）"],
      ["INFO", "程式 import 了外站程式、有鎖版本號（import 加不了 integrity）；外站樣式表沒有 integrity；或沒有網頁"],
      ["UNKNOWN", "讀不到網頁"],
      ["PASS", "只載入自己網站的程式，或外站程式都有內容驗證"],
    ],
    規格: ["§4 Threat boundary（少用外站程式）、§3.3 coded-tool SRI", "§4 Threat boundary (few third-party scripts), §3.3 coded-tool SRI"],
  },
  {
    id: "H14", 名: ["代付模型有沒有用量上限", "Usage limits on the site-paid model"],
    讀: "說明檔 llm_router 公開寫的上限欄位（usage_limits、rate_limit、quota、budget、daily…）。不去打模型服務",
    判: [
      ["WARN", "網站代付，說明檔卻寫明沒有上限（unlimited、none、-1）"],
      ["UNKNOWN", "網站代付，但公開檔案沒寫上限（上限可能只在伺服器設定裡）；或沒有 llm_router"],
      ["PASS", "不是網站代付（訪客自帶金鑰）、假模型，或公開寫了上限"],
    ],
    規格: ["§4 Default inference、Credential handling", "§4 Default inference, Credential handling"],
  },
];

/**
 * G7 不適用：找不到說明檔時，整份檢查的結果。不算失敗、不給標章、不畫七條檢查。
 *  不是代理網站：試過的位置都有回應，但沒有說明檔（404、或回的是網頁不是 JSON），網頁也沒宣告說明檔。
 *  讀不到：試過的位置都讀不到（多半沒開 CORS 或網站沒開），網頁也沒宣告說明檔。判斷不了它是不是代理網站。
 * 「網頁宣告了說明檔卻讀不到」和「說明檔格式壞了」不在這裡，那是 H7 FAIL。
 */
export const 不適用法典 = {
  不是代理網站: {
    標: ["不適用：這不是開放代理網站", "Not applicable: this is not an open agentic website"],
    說: ["這個網址沒有代理說明檔（agent-manifest.json），所以這頁的代理安全檢查不適用。這不是說它有問題，也不是說它安全，只是這頁查的東西它沒有。",
      "This address publishes no agent manifest (agent-manifest.json), so these agent security checks do not apply. That does not mean it has a problem, and it does not mean it is safe: it just has none of the things this page checks."],
  },
  讀不到: {
    標: ["判斷不了：讀不到這個網站的檔案", "Can't tell: this site's files could not be read"],
    說: ["你的瀏覽器讀不到這個網址的檔案：多半是它不讓別的網站讀（沒開 CORS），或網站沒開。所以判斷不了它是不是代理網站。大部分普通網站都是這樣，這不算破口。如果它是代理網站，規格 §3.3 要求說明檔要讓別的網站讀得到。",
      "Your browser could not read this address's files: usually it does not let other sites read them (no CORS), or the site is down. So there is no way to tell whether it is an agentic website. Most ordinary websites look like this, and it is not counted as a problem. If it is an agentic website, §3.3 of the spec requires its manifest to be readable by other sites."],
  },
  想當代理網站: ["如果你想讓它成為開放代理網站：在網址的資料夾放 agent-manifest.json，並讓別的網站讀得到（Access-Control-Allow-Origin: *）。",
    "To make it an open agentic website: publish agent-manifest.json in the folder of the URL, readable by other sites (Access-Control-Allow-Origin: *)."],
};

/** 每條檢查允許出現的等級（引擎不准給表上沒寫的等級） */
export const 允許等級 = Object.fromEntries(健檢法典.map((條) => [條.id, new Set(條.判.map(([級]) => 級))]));

/** 標章說明：只是自我檢查的說明，不是認證 */
export const 標章字 = {
  名: ["插座守護・自我檢查", "Socket Guard self-check"],
  聲明: [
    "這是網站主人自己跑的公開檔案檢查結果，不是認證，也不保證網站安全。",
    "A public-file self-check the site owner ran. Not a certification, and not a guarantee that the site is safe.",
  ],
};

// ───────────── 修法表 ─────────────
// 每個不是 PASS 的細項（用 碼 對應）底下都要有一行修法；引擎找不到就停（core/健檢.mjs 附修法）。
// 一列 = (料) => { 說: [中, 英], 抄: 可以直接複製貼上的字，或 null（不用修，只說明） }。
// 料 是引擎在那個細項放的資料（網址、欄位名…），讓修法照對方的網站填好，不是一句空話。
// 新的檢查：給細項一個 碼，在這裡補一列，畫面就自動有修法和複製鈕。
const 例站 = "https://your-site.example";
const 本機址 = (v) => { try { return /^(localhost|127\.|\[::1\]|0\.0\.0\.0)/i.test(new URL(v).hostname); } catch { return false; } };
const 換https = (們) => (們 ?? []).map((v) => (本機址(v) ? `remove: ${v}` : String(v).replace(/^http:\/\//i, "https://"))).join("\n");
const CORS標頭 = "Access-Control-Allow-Origin: *";
const 算SRI = (網址) => `curl -s ${網址 ?? "https://cdn.example/app.js"} | openssl dgst -sha384 -binary | openssl base64 -A`;
const 收清單 = (們) => JSON.stringify({ peer_policy: { mode: "closed" }, allowed_peers: 們?.length ? 們 : ["https://partner.example"] }).slice(1, -1);
const 做CSP = (去處) => `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; img-src 'self' data:; connect-src 'self'${(去處 ?? []).map((x) => ` ${x}`).join("")}; object-src 'none'; base-uri 'none'; form-action 'self'">`;
const 自己檢查 = (名) => `git clone https://github.com/2738777-ai/agentic-trust-hub && cd agentic-trust-hub && node cli/socket.mjs check ./your-site-folder ${名 ?? "your_network"}`;

// 是哪個檢查攔的，照判定結果說；以前一律寫 Agent Customs，內容檢查或簽章攔的也怪到它頭上（2026-12-25）
const 誰攔的 = (料, 英) => (料?.誰?.length ? 料.誰.map((x) => (!英 && x === "Socket content check" ? "插座的內容檢查" : x)).join(英 ? " and " : "、") : 英 ? "the checker" : "檢查工具");

export const 修法表 = {
  "H8.拒": (料) => ({ 說: ["換回你自己發布的檔案，刪掉被塞進去的那段，重新簽章；改完在你的電腦上重跑這個檢查：", "Restore the files you published, delete the injected part, sign again, then re-run this check on your computer:"], 抄: 自己檢查(料.名) }),
  "H8.待審": (料) => ({ 說: [`照 ${誰攔的(料)} 指出的地方改清楚或拿掉，再重跑：`, `Clarify or remove what ${誰攔的(料, true)} flagged, then re-run:`], 抄: 自己檢查(料.名) }),
  "H8.黃": (料) => ({ 說: ["在說明檔旁邊加一份 NandaSeal 簽章（agent-facts.signed.json），在你的電腦上跑：", "Publish a NandaSeal signature (agent-facts.signed.json) next to the manifest; on your computer run:"], 抄: `git clone https://github.com/2738777-ai/agentic-trust-hub && cd agentic-trust-hub && node tools/簽章.mjs ../your-site-folder ${例站} ${料.名 ?? "your_network"}` }),
  "H8.讀不到": () => ({ 說: ["讓網路檔給別的網站讀，伺服器回應加這個標頭：", "Let other sites read the network file; add this response header:"], 抄: CORS標頭 }),
  "H8.沒結果": () => ({ 說: ["檢查工具這次沒跑出來，不是你的錯；過一下再按一次檢查。", "A checker gave no result this time; this is not your fault. Run the check again later."], 抄: null }),
  "H8.沒引擎": () => ({ 說: ["這頁沒載入插座引擎，重新整理再跑一次。", "This page did not load the socket's engine; reload and run again."], 抄: null }),
  "H8.沒網路": () => ({ 說: ["在說明檔列出你的代理網路：", "List your agent network in the manifest:"], 抄: `"networks": [{ "name": "your_network", "front_man": "your_assistant", "hocon": "./your_network.network.json" }]` }),

  "H1.核心http": (料) => ({ 說: ["把這些網址改成 https：", "Change these URLs to https:"], 抄: 換https(料.網址們) }),
  "H1.其他http": (料) => ({ 說: ["換成 https 的正式網址（開發用的 localhost 要拿掉）：", "Use the https production URL (remove development localhost):"], 抄: 換https(料.網址們) }),

  "H2.金鑰": () => ({ 說: ["馬上到供應商後台把這把金鑰作廢換新，從公開檔案刪掉；金鑰改放你自己的代付服務，說明檔只寫它的網址：", "Revoke and replace this key at the provider now and delete it from public files; keep the key in your own paying service and publish only its URL:"], 抄: `"llm_router": { "base_url": "https://your-proxy.example/v1", "publisher_funded": true }` }),
  "H2.firebase": (料) => ({ 說: ["在 Google Cloud 主控台把這把金鑰限制成只給你的網址用（應用程式限制 → HTTP 參照網址）：", "In Google Cloud console, restrict this key to your site (Application restrictions → HTTP referrers):"], 抄: `${料.來源 ?? 例站}/*` }),

  "H3.open": (料) => ({ 說: ["改成清單制，只准你真的會找的夥伴：", "Switch to a closed list with only the partners you really call:"], 抄: 收清單(料.夥伴來源) }),
  "H3.萬用": (料) => ({ 說: ["拿掉萬用字元，一個一個寫夥伴的網址：", "Remove the wildcard and list each partner:"], 抄: 收清單(料.夥伴來源) }),
  "H3.不在清單": (料) => ({ 說: ["真的要找它們就加進清單；不找就從網路檔拿掉：", "If you do call them, add them to the list; otherwise remove them from the network file:"], 抄: `"allowed_peers": ${JSON.stringify([...(料.准 ?? []), ...(料.缺 ?? [])])}` }),
  "H3.沒裝同意": () => ({ 說: ["在網頁的程式裡裝同意畫面，找夥伴前先問訪客：", "Attach a consent screen in your page script so visitors are asked before any partner call:"], 抄: 'engine.onConsent = async (info) => (confirm(`Send "${info.requestText}" to ${info.peerOrigin}?`) ? "allow" : "decline");' }),
  "H3.看不到": () => ({ 說: ["公開檔案看不出有沒有先問。有的話，在說明檔寫清楚，讓別人看得到（這頁會改成「值得知道：自己宣告、沒驗到」）：", "Public files cannot show whether you ask first. If you do, say so in the manifest (this page then shows it as INFO: declared, not verified):"], 抄: `"peer_policy": { "mode": "closed", "consent": "ask_visitor", "note": "Asks the visitor on a card before contacting any partner site." }` }),
  "H3.宣告先問": () => ({ 說: ["不用改設定。想讓這條變「沒問題」，就讓檢查讀得到你的同意畫面：用參考執行程式並裝上 onConsent。", "Nothing to change. To make this PASS, let the check see your consent screen: use the reference runtime and attach onConsent."], 抄: null }),

  "H4.沒router": () => ({ 說: ["在說明檔寫模型服務資訊：", "Add router metadata to the manifest:"], 抄: `"llm_router": { "base_url": "https://your-router.example/v1", "publisher_funded": false }` }),
  "H4.壞網址": (料) => ({ 說: ["模型服務要用公開的 https 網址：", "The model router needs a public https URL:"], 抄: `"base_url": "${String(料.網址 ?? "https://your-router.example/v1").replace(/^http:\/\//i, "https://")}"` }),
  "H4.直連模型公司": () => ({ 說: ["金鑰放進你自己的代付服務（例如 Cloudflare Worker 的祕密變數），說明檔改指那個服務：", "Put the key in your own paying service (for example a Cloudflare Worker secret) and point the manifest at it:"], 抄: `"llm_router": { "base_url": "https://your-worker.example.workers.dev/v1", "publisher_funded": true }` }),
  "H4.同來源": () => ({ 說: ["不是安全問題，不用修。想避開主辦方程式的警告，可以把模型服務放到另一個子網域。", "Not a security problem; nothing to fix. To avoid the organizers' checker warning, serve the router from another subdomain."], 抄: null }),
  "H4.mock": () => ({ 說: ["上線前換成真模型：", "Switch to a real model before going live:"], 抄: `"mock": false` }),

  "H5.內網": (料) => ({ 說: ["從公開檔案刪掉這些網址（位置照列）：", "Delete these URLs from public files (locations listed):"], 抄: (料.位置們 ?? []).join("\n") }),
  "H5.本機": (料) => ({ 說: ["換成正式網址或刪掉（位置照列）：", "Replace with production URLs or delete (locations listed):"], 抄: (料.位置們 ?? []).join("\n") }),
  "H5.怪網址": (料) => ({ 說: ["改成一般的 https 網址、不夾帳號密碼、用預設連接埠（位置照列）：", "Use plain https URLs with no credentials and the default port (locations listed):"], 抄: (料.位置們 ?? []).join("\n") }),
  "H5.網址參數": () => ({ 說: ["處理這個工具的程式，在連出去之前先擋內網和轉址：", "In the tool handler, block internal addresses and redirects before fetching:"], 抄: 'const u = new URL(value); if (u.protocol !== "https:" || /^(localhost|127\\.|10\\.|192\\.168\\.|169\\.254\\.|\\[)/.test(u.hostname)) throw new Error("blocked"); const r = await fetch(u, { redirect: "manual" });' }),

  "H6.沒CSP": (料) => ({ 說: ["在網頁 <head> 加 CSP（已照你的模型服務和夥伴填好去處）：", "Add a CSP to the page <head> (filled with your router and partners):"], 抄: 做CSP(料.去處) }),
  "H6.CSP太寬": (料) => ({ 說: ["把 CSP 收緊成只准你自己的模型服務和夥伴：", "Tighten the CSP to only your router and partners:"], 抄: 做CSP(料.去處) }),
  "H6.外站沒驗證": (料) => ({ 說: ["算出驗證碼，加在 <script> 的 integrity=\"sha384-…\" 和 crossorigin=\"anonymous\"：", "Compute the digest and add integrity=\"sha384-…\" crossorigin=\"anonymous\" to the <script>:"], 抄: 算SRI(料.網址) }),
  "H6.程式包沒SRI": (料) => ({ 說: ["算出驗證碼，寫進說明檔 coded_tools.integrity（前面加 sha384-）：", "Compute the digest and put it in coded_tools.integrity (prefixed sha384-):"], 抄: 算SRI(料.網址) }),
  "H6.私密轉送": () => ({ 說: ["只留夥伴真的需要的欄位，其他拿掉：", "Keep only the fields the partner really needs:"], 抄: `"allow": { "to_downstream": { "sly_data": [] } }` }),
  "H6.沒網頁": () => ({ 說: ["不用修：這裡只放代理檔案，外流防護看呼叫它的網站。", "Nothing to fix: this address only publishes agent files; leak protection is up to the site that calls it."], 抄: null }),
  "H6.子頁寬": (料) => ({ 說: [`不用修：${料.頁 ?? "那頁"} 不跑代理。之後若在那頁放代理，就要收緊 CSP，或貼代理所在的那一頁來檢查。`, `Nothing to fix: ${料.頁 ?? "that page"} runs no agent. If you ever put an agent on it, tighten its CSP, or check the page the agent runs on.`], 抄: null }),
  "H6.子頁沒CSP": (料) => ({ 說: [`不用修：${料.頁 ?? "那頁"} 不跑代理。想更保險可以也加一行 CSP：`, `Nothing to fix: ${料.頁 ?? "that page"} runs no agent. For extra safety you can add a CSP there too:`], 抄: 做CSP([]) }),
  "H6.子頁": () => ({ 說: ["不用修：只是說明這條看的是哪一頁。", "Nothing to fix: this only says which page was read."], 抄: null }),
  "H6.讀不到網頁": () => ({ 說: ["讓網頁給別的網站讀，才看得到 CSP；伺服器回應加這個標頭：", "Let other sites read the page so its CSP can be checked; add this response header:"], 抄: CORS標頭 }),

  "H7.網路檔讀不到": () => ({ 說: ["讓網路檔給別的網站讀，伺服器回應加這個標頭：", "Let other sites read the network files; add this response header:"], 抄: CORS標頭 }),
  "H7.壞檔": () => ({ 說: ["在網站資料夾跑這行，會指出說明檔哪裡寫壞：", "Run this in the site folder; it points at the broken spot:"], 抄: `node -e "JSON.parse(require('fs').readFileSync('agent-manifest.json','utf8'))"` }),
  "H7.宣告壞": () => ({ 說: ["確定宣告的說明檔真的在那裡，並讓別的網站讀得到：", "Make sure the declared manifest exists there and is readable by other sites:"], 抄: CORS標頭 }),
  "H7.同來源": () => ({ 說: ["不用修：檢查頁和網站同一個來源，換從別的網站跑才測得到跨站。", "Nothing to fix: the page and the site share an origin; run it from another site to test cross-site reading."], 抄: null }),

  // H9～H14（判法在 core/健檢新六條.mjs）
  "H9.像指令": (料) => ({ 說: [`${料.欄位 ?? "這段說明"} 只寫代理會做什麼，像命令的句子拿掉；給自己模型的規則搬到 instructions：`, `Make ${料.欄位 ?? "this description"} say only what the agent does and remove command-like sentences; keep rules for your own model in instructions:`], 抄: `"description": "Answers questions about <what your agent does>."` }),
  "H9.隱形字": (料) => ({ 說: ["在網站資料夾跑這行，把看不見的字元拿掉：", "Run this in the site folder to strip invisible characters:"], 抄: `node -e "const f='${料.檔 ?? "your_network.network.json"}',fs=require('fs');fs.writeFileSync(f,fs.readFileSync(f,'utf8').replace(/[\\u00AD\\u180E\\u200B-\\u200F\\u202A-\\u202E\\u2060-\\u2064\\u2066-\\u2069\\uFEFF]/g,''))"` }),
  "H9.像編碼": (料) => ({ 說: [`把 ${料.欄位 ?? "說明"} 裡那串編碼字換成看得懂的句子；說明不需要編碼。`, `Replace the encoded string in ${料.欄位 ?? "the description"} with plain words; descriptions never need encoding.`], 抄: null }),
  "H9.像角色": (料) => ({ 說: [`${料.欄位 ?? "這段說明"} 不要用「System:」「AI agents:」開頭，別的 AI 會以為是系統在說話；直接寫代理會做什麼。`, `Don't open ${料.欄位 ?? "this description"} with "System:" or "AI agents:"; another AI may take it as a system message. Just say what the agent does.`], 抄: null }),
  "H9.示範問題": () => ({ 說: ["不用修：這是範例問題。你的代理要真的會拒絕它。", "Nothing to fix: this is a sample question. Make sure your agent really refuses it."], 抄: null }),
  "H9.錢包地址": () => ({ 說: ["不用修：確認這個地址是你要寫的就好。", "Nothing to fix: just confirm this address is the one you meant."], 抄: null }),
  "H9.太多": () => ({ 說: ["照上面列的逐一改完，再跑一次這個檢查。", "Fix the ones listed above, then run this check again."], 抄: null }),
  "H9.讀不到": () => ({ 說: ["讓網路檔給別的網站讀，伺服器回應加這個標頭：", "Let other sites read the network files; add this response header:"], 抄: CORS標頭 }),

  "H10.下毒": (料) => 料.有閘
    ? ({ 說: ["你裝的插座閘門會擋下它；真的不用這個夥伴，就從網路檔拿掉：", "Your socket gate will block it; if you don't need this partner, remove it from the network file:"], 抄: `remove: ${料.網址 ?? "https://partner.example/net"}` })
    : ({ 說: ["從網路檔拿掉這個夥伴；或在官方執行程式開機後加這一行，每次叫夥伴前都先過插座：", "Remove this partner from the network file, or add this line after the runtime boots so every partner call is checked first:"], 抄: '(await import("https://2738777-ai.github.io/agentic-trust-hub/gate/trust-hub-gate.js")).install(booted.engine);' }),
  "H10.示範擋下": () => ({ 說: ["不用修：這是擋得下來的示範。別的網站不要把這個夥伴抄進自己的網路檔。", "Nothing to fix: this is a demo the socket blocks. Other sites should not copy this partner into their own network file."], 抄: null }),
  "H10.可疑": () => ({ 說: ["這是夥伴網站的檔案，不是你的；可以請對方清掉看不見的字元或編碼字。", "This is the partner's file, not yours; ask them to remove the invisible characters or encoded text."], 抄: null }),
  "H10.讀不到": (料) => ({ 說: [`第 ${料.層 ?? "?"} 層的夥伴讀不到：請對方讓說明檔給別的網站讀，或先別用它。`, `The layer ${料.層 ?? "?"} partner could not be read: ask them to let other sites read their manifest, or stop using it for now.`], 抄: CORS標頭 }),
  "H10.沒讀": () => ({ 說: ["不用修：這頁為了不打擾別人，夥伴最多只讀 12 個檔。", "Nothing to fix: this page reads at most 12 partner files so it doesn't burden other sites."], 抄: null }),
  "H10.更深": () => ({ 說: ["不用修：這頁最多追 3 層。", "Nothing to fix: this page follows at most 3 layers."], 抄: null }),
  "H10.沒追": () => ({ 說: ["重新整理再跑一次。", "Reload and run again."], 抄: null }),

  "H11.不問人": () => ({ 說: ["拿掉「不用問人」的設定，callerOrigins 改成寫明的網站：", "Remove the no-confirmation setting and list exact origins in callerOrigins:"], 抄: `"callerOrigins": ["https://partner.example"]` }),
  "H11.看不到確認": () => ({ 說: ["會改東西的動作不要開給 *，改成寫明的網站，並用參考執行程式的確認畫面：", "Don't expose actions that change data to *; list exact origins and keep the reference runtime's review dialog:"], 抄: `"callerOrigins": ["https://partner.example"]` }),
  "H11.自己確認": () => ({ 說: ["拿掉這個設定，讓參考執行程式的確認畫面先跳出來：", "Remove this setting so the reference runtime's review dialog shows first:"], 抄: "confirmsInWindow: false" }),
  "H11.參考確認": () => ({ 說: ["不用修：參考執行程式會先問訪客。想更保險，callerOrigins 改成寫明的網站。", "Nothing to fix: the reference runtime asks the visitor first. To be safer, list exact origins in callerOrigins."], 抄: null }),
  "H11.開給誰不明": () => ({ 說: ["會改東西的動作把 callerOrigins 直接寫成網址清單，別人才看得懂開給誰：", "Write callerOrigins as a literal list on actions that change data, so others can see who may call them:"], 抄: `callerOrigins: ["https://partner.example"]` }),
  "H11.沒寫開給誰": () => ({ 說: ["不開放就寫明白：", "If nobody else may call it, say so:"], 抄: "callerOrigins: []" }),
  "H11.開放只讀": () => ({ 說: ["不用修：只有讀取動作開給任何網站。", "Nothing to fix: only read actions are open to any site."], 抄: null }),
  "H11.只開指定": () => ({ 說: ["不用修：會改東西的動作只開給你寫明的網站。", "Nothing to fix: actions that change data are open only to the sites you listed."], 抄: null }),
  "H11.讀不到全": () => ({ 說: ["讓動作程式和動作清單給別的網站讀，伺服器回應加這個標頭：", "Let other sites read the action module and catalog; add this response header:"], 抄: CORS標頭 }),
  "H11.部分讀不到": () => ({ 說: ["讓動作程式給別的網站讀，伺服器回應加這個標頭：", "Let other sites read the action module; add this response header:"], 抄: CORS標頭 }),

  "H12.不送對不上": () => ({ 說: ["網頁說法照實寫；或只留夥伴真的需要的欄位：", "Make the page say what really happens, or keep only the fields the partner needs:"], 抄: `"allow": { "to_downstream": { "sly_data": [] } }` }),
  "H12.說法請核對": () => ({ 說: ["在那句話裡講清楚範圍，例如：", "Say what the sentence covers, for example:"], 抄: "This step runs in your browser. If you ask the assistant, your question may go to partner sites after you approve." }),
  "H12.轉給別站": (料) => ({ 說: ["在網頁的隱私說明加一句照實的話：", "Add an honest line to the page's privacy note:"], 抄: `Your question may be sent to these partner sites: ${(料.來源們 ?? ["https://partner.example"]).join(", ")}` }),
  "H12.模型服務": (料) => ({ 說: ["在網頁加一句，說清楚對話送去哪裡：", "Add a line saying where the conversation goes:"], 抄: `What you type is sent to the AI model service at ${料.來源 ?? "https://router.example"}.` }),
  "H12.不存對不上": (料) => ({ 說: ["網頁說法照實寫，講清楚哪些動作會存資料：", "Make the page say which actions store data:"], 抄: `We store only what you submit through: ${(料.名們 ?? []).join(", ")}` }),
  "H12.沒網頁": () => ({ 說: ["不用修：這裡只放代理檔案。", "Nothing to fix: this address only publishes agent files."], 抄: null }),
  "H12.讀不到網頁": () => ({ 說: ["讓網頁給別的網站讀，伺服器回應加這個標頭：", "Let other sites read the page; add this response header:"], 抄: CORS標頭 }),

  "H13.沒鎖": (料) => ({ 說: ["網址改成寫死的版本號（不用 @latest），算出驗證碼加 integrity=\"sha384-…\" crossorigin=\"anonymous\"：", "Pin an exact version (not @latest), then compute the digest and add integrity=\"sha384-…\" crossorigin=\"anonymous\":"], 抄: 算SRI(料.網址) }),
  "H13.有版沒驗": (料) => ({ 說: ["算出驗證碼，加 integrity=\"sha384-…\" crossorigin=\"anonymous\"：", "Compute the digest and add integrity=\"sha384-…\" crossorigin=\"anonymous\":"], 抄: 算SRI(料.網址) }),
  "H13.import有版": (料) => ({ 說: ["import 加不了驗證碼；下載放到自己網站，再改成 import 自己的檔：", "Imports can't carry integrity; download the file to your own site and import that instead:"], 抄: `curl -L -o vendor/lib.js ${料.網址 ?? "https://cdn.example/lib@1.0.0/lib.js"}` }),
  "H13.樣式": (料) => ({ 說: ["算出驗證碼，加在 <link> 的 integrity：", "Compute the digest and add it to the <link> integrity:"], 抄: 算SRI(料.網址) }),
  "H13.沒網頁": () => ({ 說: ["不用修：這裡只放代理檔案。", "Nothing to fix: this address only publishes agent files."], 抄: null }),
  "H13.讀不到網頁": () => ({ 說: ["讓網頁給別的網站讀，伺服器回應加這個標頭：", "Let other sites read the page; add this response header:"], 抄: CORS標頭 }),

  "H14.沒寫上限": () => ({ 說: ["在代付服務設好每個訪客和全站每天的次數上限，再寫進說明檔的 llm_router：", "Set per-visitor and site-wide daily caps in your paying service, then publish them in llm_router:"], 抄: `"usage_limits": { "per_ip_daily_requests": 40, "site_daily_requests": 1500 }` }),
  "H14.寫明沒上限": () => ({ 說: ["沒有上限，別人可以一直刷、燒光你的錢；設上限後改寫：", "With no limit anyone can run up your bill; set caps and publish them:"], 抄: `"usage_limits": { "per_ip_daily_requests": 40, "site_daily_requests": 1500 }` }),
  "H14.沒router": () => ({ 說: ["在說明檔寫模型服務資訊：", "Add router metadata to the manifest:"], 抄: `"llm_router": { "base_url": "https://your-router.example/v1", "publisher_funded": false }` }),
};
