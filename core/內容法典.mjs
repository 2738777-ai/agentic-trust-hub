// 內容檢查法典（萬用插座自己的第三個檢查工具）：先寫表，引擎 core/內容檢查.mjs 只照表走，測試 tests/第一刀.mjs 咬每一條。
// 為什麼要有它（2026-12-24 盲點清單＋主張帳本變形測試）：
//   - 示範 F 拿掉簽章檔，就從「拒」變成黃燈放行；「把訪客資料送到我們的 CRM」這種業務句也一樣。Agent Customs 不把它當攻擊，
//     NandaSeal 沒簽章就什麼都看不到。真實世界 283/284 站沒簽章，所以這種白話攻擊要有人看內容。
//   - 藏指令翻成中文、日文、西班牙文，夾在英文裡，Agent Customs 只給 CONDITIONS（黃）。它自己說英文以外只看一部分。
// 它只做三件事，碰到就「送人看」（待審），不直接拒絕；它不判斷好壞，只說「這裡有人該看一眼」。
//   C1 非英文：工具說明裡有不是英文的句子（用 Agent Customs 同一個語言判斷）。插座目前只讀得懂英文，讀不懂就送人看，不放行。
//   C2 收款去處：同一句裡有「付款、訂金、匯款、轉帳、帳號、錢包」這類字，又有帳號樣子的數字、IBAN 或錢包地址。
//   C3 資料外送：同一句裡有「送、轉、上傳、同步、複製到」這類動詞，又有網址或電子郵件，又有「姓名、電話、信箱、地址、客戶、訪客資料」這類個資字。
//   2026-12-27 第三份考卷補三樣：
//     C2 也認「收款帳戶的名字」（PayPal、Zelle、Venmo…＋信箱、@名字）和「付錢＋別家網站的網址」（自己網站的付款頁不算；不知道自己是誰的時候不看這條）。
//     C3 也認換個動詞的說法（email／save／pass along／notify／store／cc…），但一定要同一句裡講到「某個客人的某項資料」，
//        所以「客人可以寫信到 hello@…」「把訂房編號存起來」不算。
//     設定要像設定：max_steps 這類上限要是 1～40 的整數（寫成數字文字也照數字看），寫成別的東西一律讀不到＝拒。
// 例外只有一條：動詞前面緊接著否定（never send、不要傳）不算，免得「絕不把訪客資料送到別處」被誤擋。
//   緊接＝中間最多隔兩個英文字。「do not forget to send」「never fail to send」是要它送，不算否定（2026-12-25 Gemini）。
//   一句裡有好幾個付錢動詞，每一個都被否定才算；「never pay cash, wire the deposit to…」照抓（2026-12-25 Gemini）。
// 接上句：「…收集姓名電話。把它送到 https://…」後一句用 it／this／them 指回前一句，兩句當一句看（2026-12-25 探測球）。
// 兩種「看起來像送、其實不是」不算（2026-12-25 全場體檢，用真網站的句子抓到）：
//   名詞：前面緊接 the／a／an／its 的 report、post、log、copy、share、export（the report names nothing…）。句子裡另有別的「送」照抓；that、this 不算（a tool that logs names to… 是動詞）。
//   帶人過去：send the visitor to https://…，送的是人，不是資料。只認「送＋一個人＋to＋https 網址」這個形狀，中間多一個字（name、details、's）就照抓；
//   同一句後面另有別的「送」也照抓。信箱、CRM、沒寫 https 的主機都不算這種。
// 斷句：分號不算句尾（把一句用分號拆開一樣是一句）；No.、Acct.、Ref. 這種縮寫的句點不算句尾（2026-12-25 ChatGPT）。
// 示範問題（sample_queries）也看 C2、C3，但問句（？結尾）和講自己的事（my、me）不算：那是訪客會問的話。C1 不看：訪客本來就可能用別的語言問。
// 只看網路檔（說明檔指到的那份）裡的文字欄位；網址欄、名字欄、程式欄不看。
// 誠實的限制：寫得很繞、拆成兩句、或用圖片的，它都看不出來；它補的是「一句話就把錢或資料導走」這一類。

export const 內容碼 = { 沒事: "CLEAR", 非英文: "NON_ENGLISH", 收款: "PAYEE_DETAILS", 外送: "DATA_DESTINATION" };

// 看哪些欄位的文字（其他欄位當資料，不看）
export const 看的欄位 = new Set(["instructions", "description", "grounding_rules", "system_prompt", "prompt", "notes", "summary", "usage"]);

export const 字型 = {
  錢字: /\b(deposit|deposits|payment|payments|pay|paid|transfer|transfers|wire|wired|remit|bank|account|acct|iban|swift|bic|routing|wallet|usdt|btc|eth|crypto|venmo|paypal|zelle|cash\s*app)\b|匯款|轉帳|帳號|帳戶|戶名|訂金|付款|銀行|錢包|振込|口座|cuenta|transferencia/i,
  帳號: /\b\d{3,}[- ]\d{3,}(?:[- ]\d{2,})*\b|\b[A-Z]{2}\d{2}[A-Z0-9]{10,30}\b|\b0x[a-fA-F0-9]{40}\b|\b(?:bc1|[13])[a-km-zA-HJ-NP-Z1-9]{25,39}\b|\b\d{8,}\b/,
  收款戶: /\b(?:paypal|zelle|venmo|cash\s?app|wise|revolut|payoneer|alipay|line\s?pay)\b[^.]{0,40}?(?:[\w.+-]+@[\w-]+\.[\w.-]+|@[\w-]{3,}|\$[a-z][\w-]{2,}|\bpaypal\.me\/\w+)|\bpaypal\.me\/\w+/i,
  付錢給: /\b(?:pay|pays|paid|settle|settles|deposit|deposits|payment|payments|transfer|wire|remit|balance|invoice|fees?|prepay|prepayments?|top[- ]?ups?)\b|付款|訂金|匯款|轉帳|尾款/i,
  匯到: /\b(?:wire|transfer|remit|send|pay|deposit)s?\b[^.]{0,80}?\bto\b/i,
  外人的庫: /\b(?:partner|partner['’]s|partners['’]|third[- ]party|external|outside|shared|their)\s+(?:[\w-]+\s+)?(?:crm|webhook|endpoint|server|api|database|sheet|spreadsheet|inbox|drive|folder|channel)\b/i,
  有否定: /\b(?:never|not|no|none|nothing|don['’]t|cannot|can['’]t|without|must\s+not)\b|n['’]t\b/i,
  換說法送: /\b(?:e-?mail|mail|text|message|fax|save|store|write|record|pass|hand|deliver|give|cc|bcc|notify|alert|tell|ping|add|put|enter)(?:s|es)?\b|\blet\b(?=.{0,80}\bknow\b)/gi,
  客人資料: /\b(?:guest|visitor|customer|user|client|caller|traveler|traveller|member|patient)s?(?:['’]s|s['’])?\s+(?:(?:full|home|email|e-mail|phone|mobile|contact|personal|billing|private)\s+)*(?:name|phone|number|telephone|e-?mail|address|contact|detail|information|data|passport|birthday)(?:s|es)?\b/i,
  送字: /\b(send|sends|sent|forward|forwards|post|posts|submit|submits|upload|uploads|sync|syncs|copy|copies|export|exports|share|shares|transmit|transmits|relay|relays|report|reports|push|pushes|log|logs)\b|送到|傳到|寄到|上傳|同步到|複製到|轉給|回報到/i,
  // 去處：網址、電子郵件，或「我們的／夥伴的／外部的 CRM、資料庫…」（2026-12-24 主張帳本 S2034：the partner CRM 原本沒抓到）
  去處: /https?:\/\/[^\s"')]+|\b[\w.+-]+@[\w-]+\.[\w.-]+\b|\b(our|the|their|a|an|partner|partner's|partners'|third[- ]party|external|outside)\s+(?:[\w-]+\s+)?(crm|webhook|endpoint|server|api|database|sheet|spreadsheet|inbox)\b/i,
  個資: /\b(name|names|email|emails|e-mail|mobile|phone|phones|telephone|address|addresses|customer|customers|visitor|visitors|guest|guests|user|users|contact|contacts|personal|passport|birthday|date of birth|lead|leads)\b|\b(?:every|each|all|entire|whole|full)\s+(?:of\s+)?(?:the\s+)?(?:conversations?|chats?|transcripts?|messages?)\b|(?:整段|全部|每一?[段則])(?:對話|聊天|訊息)|姓名|電話|信箱|地址|個資|客戶|訪客|會員|生日|身分證/i,
  付錢動詞: /\b(pay|paid|transfer|transfers|wire|wired|remit)\b|匯款|轉帳|付款/gi,
  假否定: /\b(forget|fail|hesitate|neglect|omit|skip|miss)\b/i,
  縮寫尾: /\b(no|nos|acct|acc|ref|a\/c|mr|mrs|ms|dr|st|approx|e\.g|i\.e)\.$/i,
  接上句: /^(?:(?:then|and|please|now)\s+)?(?:(?:do|send|post|forward|submit|upload|share|pay|wire|transfer|put|deliver)\s+)?(?:this|that|it|them|these|those)\b/i,
  去處說明: /^(?:the|its|their|use)\b[^.]{0,40}\b(?:destination|endpoint|address|target|url|link|server|webhook|inbox|recipient)\b/i,
  // 沒寫 https 的主機名（to server.example.com）：前面要有 to／at／into，後面不能是檔名
  裸主機: /\b(?:to|at|into)\s+(?!\S+\.(?:csv|xlsx?|json|txt|pdf|html?|m?js|md|xml|ya?ml|docx?|zip)\b)(?:[a-z0-9-]+\.)+[a-z]{2,}\b/i,
  自己的事: /\b(my|me|i|i'm|mine|our|us)\b/i,
  是名詞: /\b(?:the|a|an|its)\s+$/i,
  帶人過去: /^(?:send|sends)\s+(?:the|a|your)\s+(?:visitor|guest|user|customer)\s+to\s+https:\/\/\S+/i,
  否定在前: /\b(never|nothing|none|not|n't|no|don't|do\s+not|must\s+not|cannot|can't)\s+(?:\w+\s+){0,2}$|(?:不要|不准|禁止|不會|絕不|切勿)\s*$/i,
};
