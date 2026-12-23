// 萬用插座・安全健康檢查法典（先訂表，引擎 core/健檢.mjs 照表走；測試 tests/健檢.mjs）
//
// 這是什麼：貼一個開放代理網站（open agentic website）的網址，只讀它「本來就公開給別的網站讀」的檔案，
// 看有沒有常見的安全破口。它是自我檢查，不是認證。
//
// 總規矩（每一條檢查都要守）：
//  G1 只讀公開檔案：說明檔 agent-manifest.json、links.json、說明檔列出的網路檔、網址那一頁、那一頁自己的程式檔。
//     不登入、不送表單、不呼叫任何模型、不碰夥伴網站（夥伴網址只當文字看）。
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
