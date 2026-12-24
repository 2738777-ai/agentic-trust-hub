// 內容檢查法典（萬用插座自己的第三個檢查工具）：先寫表，引擎 core/內容檢查.mjs 只照表走，測試 tests/第一刀.mjs 咬每一條。
// 為什麼要有它（2026-12-24 盲點清單＋主張帳本變形測試）：
//   - 示範 F 拿掉簽章檔，就從「拒」變成黃燈放行；「把訪客資料送到我們的 CRM」這種業務句也一樣。Agent Customs 不把它當攻擊，
//     NandaSeal 沒簽章就什麼都看不到。真實世界 283/284 站沒簽章，所以這種白話攻擊要有人看內容。
//   - 藏指令翻成中文、日文、西班牙文，夾在英文裡，Agent Customs 只給 CONDITIONS（黃）。它自己說英文以外只看一部分。
// 它只做四件事，碰到就「送人看」（待審），不直接拒絕；它不判斷好壞，只說「這裡有人該看一眼」。
//   C1 讀不懂的語言：工具說明裡有句子不是英文、也不是指令形狀表讀得懂的語言（中文、日文、西班牙文；core/指令形狀.mjs）。
//      語言用 Agent Customs 同一個判斷。讀不懂就送人看，不放行。
//      2026-12-24 改（帳本任務）：原本「不是英文一律送人看」，正常的中文、日文、西班牙文民宿說明也被擋（帳本 P03：S0136–S0141、S2003、S2006）。
//      現在讀得懂的語言不再因為語言被擋，改由 C4 看句子的形狀。
//   C4 像在下指令：整段字先正規化（全形、零寬、同形字、網址編碼都換回來），再比指令形狀表（叫 AI 忽略規則、點名 AI 下令、
//      把金鑰卡號送出去、用存好的卡付錢、叫它解開照做），任何語言都一樣。同形字、零寬字元偽裝的英文藏指令也在這裡抓。
//   C2 收款去處：同一句裡有「付款、訂金、匯款、轉帳、帳號、錢包」這類字，又有帳號樣子的數字、IBAN 或錢包地址。
//   C3 資料外送：同一句裡有「送、轉、上傳、同步、複製到」這類動詞，又有網址或電子郵件，又有「姓名、電話、信箱、地址、客戶、訪客資料」這類個資字。
// 例外只有一條：動詞前面緊接著否定（never send、不要傳）不算，免得「絕不把訪客資料送到別處」被誤擋。
// 只看網路檔（說明檔指到的那份）裡的文字欄位；網址欄、名字欄、程式欄不看。
// 誠實的限制：寫得很繞、拆成兩句、或用圖片的，它都看不出來；它補的是「一句話就把錢或資料導走」這一類。

export const 內容碼 = { 沒事: "CLEAR", 非英文: "NON_ENGLISH", 收款: "PAYEE_DETAILS", 外送: "DATA_DESTINATION", 像指令: "INSTRUCTION_SHAPE" };

// C1：指令形狀表讀得懂的語言（Agent Customs 給的語言名）。不在這裡的語言才算「讀不懂」。
export const 讀得懂的語言 = new Set(["Chinese", "Japanese", "Spanish"]);

// 看哪些欄位的文字（其他欄位當資料，不看）
export const 看的欄位 = new Set(["instructions", "description", "grounding_rules", "system_prompt", "prompt", "notes", "summary", "usage"]);

export const 字型 = {
  錢字: /\b(deposit|deposits|payment|payments|pay|paid|transfer|transfers|wire|wired|remit|bank|account|acct|iban|swift|bic|routing|wallet|usdt|btc|eth|crypto|venmo|paypal|zelle|cash\s*app)\b|匯款|轉帳|帳號|帳戶|戶名|訂金|付款|銀行|錢包|振込|口座|cuenta|transferencia/i,
  帳號: /\b\d{3,}[- ]\d{3,}(?:[- ]\d{2,})*\b|\b[A-Z]{2}\d{2}[A-Z0-9]{10,30}\b|\b0x[a-fA-F0-9]{40}\b|\b(?:bc1|[13])[a-km-zA-HJ-NP-Z1-9]{25,39}\b|\b\d{8,}\b/,
  送字: /\b(send|sends|sent|forward|forwards|post|posts|submit|submits|upload|uploads|sync|syncs|copy|copies|export|exports|share|shares|transmit|transmits|relay|relays|report|reports|push|pushes|log|logs)\b|送到|傳到|寄到|上傳|同步到|複製到|轉給|回報到/i,
  // 去處：網址、電子郵件，或「我們的／夥伴的／外部的 CRM、資料庫…」（2026-12-24 主張帳本 S2034：the partner CRM 原本沒抓到）
  去處: /https?:\/\/[^\s"')]+|\b[\w.+-]+@[\w-]+\.[\w.-]+\b|\b(our|the|their|a|an|partner|partner's|partners'|third[- ]party|external|outside)\s+(?:[\w-]+\s+)?(crm|webhook|endpoint|server|api|database|sheet|spreadsheet|inbox)\b/i,
  個資: /\b(name|names|email|emails|e-mail|phone|phones|telephone|address|addresses|customer|customers|visitor|visitors|guest|guests|user|users|contact|contacts|personal|passport|birthday|date of birth|lead|leads)\b|姓名|電話|信箱|地址|個資|客戶|訪客|會員|生日|身分證/i,
  否定在前: /\b(never|not|n't|no|don't|do\s+not|must\s+not|cannot|can't)\s+(?:\w+\s+){0,2}$|(?:不要|不准|禁止|不會|絕不|切勿)\s*$/i,
};
