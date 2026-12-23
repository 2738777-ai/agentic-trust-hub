// 萬用插座・安全健康檢查法典（先訂表，引擎 core/健檢.mjs 照表走；測試 tests/健檢.mjs）
//
// 這是什麼：貼一個開放代理網站（open agentic website）的網址，只讀它「本來就公開給別的網站讀」的檔案，
// 看有沒有常見的安全破口。它是自我檢查，不是認證。
//
// 總規矩（每一條檢查都要守）：
//  G1 只讀公開檔案：說明檔 agent-manifest.json、links.json、說明檔列出的網路檔、網址那一頁、那一頁自己的程式檔。
//     不登入、不送表單、不呼叫任何模型、不碰夥伴網站（夥伴網址只當文字看）。
//     唯一例外是 H10「夥伴的夥伴」：只讀夥伴的說明檔和網路檔（夥伴本來就公開給別的網站讀的檔），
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
    id: "H8", 名: ["代理檔案有沒有被下毒或偷改（插座判定）", "Poisoned or tampered agent files (the hub's decision)"],
    讀: "說明檔列出的每個網路檔、說明檔、簽章檔 agent-facts.signed.json。用閘門同一份引擎和白話法典（core/法典.en.txt）判；不順著夥伴讀下去（G1）",
    判: [
      ["FAIL", "法典判「拒」：藏了壞指令、簽章對不上或是假的（裝了插座閘門的網站會擋下它）"],
      ["WARN", "法典判「待審」：有工具要人看過再說（閘門也會擋下）"],
      ["INFO", "法典判「黃」：沒看到壞東西，但少一樣證明，常見是沒有簽章"],
      ["PASS", "法典判「綠」：兩個檢查工具都沒有反對（不等於這是好網站）"],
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
      ["FAIL", "有一段讀起來像在對 AI 下指令（忽略規則、把金鑰或資料送到某處、冒充系統訊息）。規則和側面掃描同一份（core/側面法典.mjs 的「像指令」）"],
      ["WARN", "說明裡夾了人眼看不到的字元，或一長串編碼字（代理會自己解開）"],
      ["INFO", "發現太多，只列前 8 處"],
      ["UNKNOWN", "網路檔讀不到，裡面的說明看不到"],
      ["PASS", "讀到的說明都不像指令"],
    ],
    規格: ["§5 夥伴的檔案不可信、§4 Threat boundary（提示注入）", "§5 Partner files are untrusted, §4 Threat boundary (prompt injection)"],
    修: ["說明只寫這個代理會做什麼；拿掉像命令的句子和看不見的字元，給自己的模型的規則放 instructions。", "Describe only what the agent does; remove command-like sentences and invisible characters, and keep rules for your own model in instructions."],
  },
  {
    id: "H10", 名: ["夥伴的夥伴（一路追下去）", "Partners of partners (followed down the chain)"],
    讀: "網路檔寫的每個夥伴網址：讀夥伴的說明檔和網路檔，再看它的夥伴，最多 3 層、最多 12 個檔、每讀一個停 0.3 秒。只讀公開檔案（G1 的唯一例外），不呼叫夥伴的代理",
    判: [
      ["FAIL", "某一層的夥伴說明藏了像指令的句子（標出第幾層、哪個夥伴、哪個欄位）"],
      ["WARN", "同上，但這個網站有裝插座閘門（執行時會先檢查夥伴、擋下它）"],
      ["INFO", "某層夥伴說明夾了看不見的字元或編碼字；或讀滿上限、超過 3 層沒再追"],
      ["UNKNOWN", "某一層的夥伴讀不到或被守門擋下（標出第幾層）"],
      ["PASS", "沒有夥伴，或追到的每一層都沒看到問題"],
    ],
    資料: "結果另放 r.夥伴鏈：{ 層數上限, 檔數上限, 已讀, 節點: [{ 網址, 層, 名, 狀態: 乾淨｜可疑｜下毒｜讀不到｜擋下｜沒讀, 原因?, 發現?: [{ 級, 種, 欄位, 字 }], 上游, 更深? }], 邊: [{ 從, 到, 層 }] }，流向圖照這個畫",
    規格: ["§5 夥伴的回答和檔案都不可信、Explicit destinations", "§5 Partner files and replies are untrusted, Explicit destinations"],
    修: ["拿掉出問題的夥伴；或在呼叫夥伴前裝插座閘門，每次執行都先檢查那一層。", "Remove the flagged partner, or install the hub's gate so each partner is checked before it runs."],
  },
  {
    id: "H11", 名: ["權限太大", "Too much power for any caller"],
    讀: "說明檔 actions（callerOrigins、catalog、module）、動作清單、讀到的程式裡登記的動作",
    判: [
      ["FAIL", "動作開給任何網站（callerOrigins 有 *），有寫入、付錢、寄信類動作，公開檔案還明寫不用問人（例如 requires_confirmation: false、auto_approve: true）"],
      ["WARN", "同樣開給任何網站又有會改東西的動作，但讀到的程式裡看不到先問人的畫面；或動作說自己會確認、跳過共用確認畫面（從外面驗不了）"],
      ["INFO", "開給任何網站但只有讀取；或會改東西的動作只開給指定網站；或會改東西但參考執行程式會先跳確認畫面"],
      ["UNKNOWN", "動作程式或動作清單讀不到"],
      ["PASS", "沒有開放動作，或動作都只是讀取、也沒開給任何網站"],
    ],
    規格: ["§5 Consent before contact；動作協定 callerOrigins、effect（參考執行程式 runtime/action-transport.js）", "§5 Consent before contact; action protocol callerOrigins and effect (reference runtime/action-transport.js)"],
    修: ["callerOrigins 改成寫明的網站；會寫入、付錢、寄信的動作不要開給 *，並保留執行前的確認畫面。", "List exact origins in callerOrigins; never expose write, payment or sending actions to *, and keep the review dialog before they run."],
  },
  {
    id: "H12", 名: ["網頁說法對不上說明檔", "Page claims that contradict the published files"],
    讀: "網頁看得到的字（去掉程式和樣式）、網路檔的私密欄位轉送、夥伴網址、動作清單",
    判: [
      ["WARN", "網頁說不送資料，說明檔卻宣告會轉送私密欄位（sly_data）、動作會送到別的網站、或網路檔會把訪客的問題交給別的網站；網頁說不存資料，卻有會存東西的動作"],
      ["INFO", "網頁說不送資料，但對話仍會送到別家的模型服務（每個代理網站都這樣，網頁最好講清楚）；或沒有網頁"],
      ["UNKNOWN", "讀不到網頁"],
      ["PASS", "網頁沒有這類說法，或說法和公開檔案對得上"],
    ],
    規格: ["§5 Private context by exception（私密欄位要點名才送）", "§5 Private context by exception"],
    修: ["讓網頁的隱私說法和說明檔一致：寫清楚哪些欄位會送給誰，或拿掉多餘的轉送。", "Make the page's privacy claim match the published files: say which fields go to whom, or drop the extra forwarding."],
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
    修: ["外站程式下載放到自己網站；一定要外連就鎖定版本號並加 integrity。", "Self-host third-party code; if you must link it, pin the exact version and add integrity."],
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
    修: ["在伺服器設每個訪客和全站每天的次數上限，再寫進 llm_router.usage_limits 讓別人看得到。", "Set per-visitor and site-wide daily caps on the server, then publish them in llm_router.usage_limits."],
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
