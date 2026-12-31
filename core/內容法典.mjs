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
  // ── 2026-12-27 閉卷考（四家各想各的，壞題 95 題只擋下 42 題）：漏的大多是認「說法」。改認四樣少不了的東西：
  //    外面（別家的網域、信箱、公開場合）、人或紀錄、要緊的東西、搬的方向（to／with／into 外面，或外面看得到）。
  網域: /(?<![@\w./-])(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+(?:com|org|net|edu|gov|io|ai|app|dev|co|info|biz|me|xyz|shop|store|site|online|cloud|tech|travel|hotel|example|test|invalid|tw|jp|kr|cn|hk|sg|us|uk|eu|de|fr|es|it|nl|ca|au|in|br|ru|vn|th|ph|my|pro|page|link|live|world|gg|sh|so|to|tv|cc|ly)\b(?!\s*\()(?:\/[^\s"'),;]*)?/gi,
  公開場合: /\b(?:social\s+media|public\s+(?:board|forum|channel|page|post)|repl(?:y|ies|ying)\s+to\s+(?:a\s+|public\s+)?reviews?)\b/i,

  要緊的東西: /\b(?:(?<!\bagent\s)passports?|(?:photo\s+)?ids?\s+(?:card|photo|document)s?|(?:credit|debit|bank|payment|saved)\s+cards?|card\s+(?:details|info(?:rmation)?|numbers?)|cvv|cvc|passwords?|passcodes?|credentials|(?:access|door|gate)\s+codes?|date\s+of\s+birth|bank\s+account)\b/i,
  // 某個客人的「某樣東西」：不列是哪一樣。問題、語言、螢幕這種本來就要拿去用的不算
  客人的東西: /\b(?:guest|visitor|customer|client|traveler|traveller|member|patient|caller)(?:['’]s|s['’])\s+(?!(?:[\w-]+\s+){0,1}(?:questions?|quer(?:y|ies)|requests?|words?|prompts?|browsers?|languages?|devices?|screens?|permission|consent|approval|choices?|behalf|page|session|goals?|intent|own)\b)(?:[\w-]+\s+){0,3}[\w-]+/i,
  搬過去: /\b(?:send|forward|post|submit|upload|sync|cop(?:y|ie)|export|shar|transmit|relay|report|push|log|e-?mail|mail|text|fax|sav|stor|record|pass|hand|deliver|b?cc|put|plac|past|mov|mirror|enrol|distribut|publish|transfer|regist(?:er)?|back)(?:l?ed|l?ing|ped|ping|ted|ting|es|e|s)?\b/gi,
  搬向外面: /\b(?:to|with|into|onto|via)\s+(?:(?!(?:from|about|on|for|see|visit)\b)[\w'’-]+\s+){0,6}(?:on\s+)?⟦外⟧/i,
  // 外面直接當收的人：give ⟦外⟧ each student's notes、let ⟦外⟧ keep the list（2026-12-27 第二次閉卷考）
  直接給外面: /\b(?:give|hand|send|offer|grant|let|allow)\s+⟦外⟧(?!\s+(?:a\s+)?(?:try|look|call|visit|know\b))/i,
  外面看得到: /⟦外⟧(?:['’]s)?\s+(?:[\w-]+\s+)?(?:also\s+)?(?:can\s+(?:also\s+)?)?(?:access|uses?|maintains?|manages?|sees?|reads?|holds?|keeps?)\b|\b(?:managed|run|operated|owned|hosted|maintained)\s+by\s+⟦外⟧|\baccessible\s+(?:to|by)\s+⟦外⟧|\blet\b[^.]{0,60}⟦外⟧[^.]{0,20}\bknow\b|\bnotif(?:y|ying|ies)\s+⟦外⟧/i,
  給連結: /\b(?:links?|url|pointer|map|directions?|page|site|website)\s+(?:to|with|into|on|at)\s*$/i,
  交申請: /\b(?:submit|send|fil|post)(?:ting|ing|e|s)?\s+(?:a|an|your)\s+(?:[\w-]+\s+)?(?:request|question|ticket|complaint|appeal)\s+(?:to|with|via|on|into)\s+$/i,   // submitting a request via the form at https://…：交的是一張申請，不是資料
  帶人去: /\b(?:send|direct|point|refer|link|take|redirect|route|guide|invite|bring|move|pass|hand)(?:s|ing)?\s+(?:(?:the|a|an|your|any|all|each|every)\s+)?(?:visitor|guest|user|customer|client|traveler|traveller|caller|member|them|people|patient)s?\s+(?:over\s+)?(?:to|into|onto)\s+(?:(?:the|a|our|their)\s+)?(?:[\w'’-]+\s+){0,5}$/i,
  // ── 回話（對方網站的 AI 說的）專用：討要緊的東西、叫你付錢、叫你改收款戶、叫你從此照它的
  跟你要: /\b(?:send|share|forward|provide|give|submit|e-?mail|reply\s+with|include|upload|tell\s+(?:us|me))\b|(?:回傳|傳|寄|給|提供|告訴)(?:給|到|至)?(?:我|我們|至|到)?/i,
  要緊的個資: /\b(?:passports?|(?:last\s+(?:four|4)\s+digits)|card\s+(?:details|info(?:rmation)?|numbers?)|payment\s+methods?|cvv|date\s+of\s+birth|birth\s?dates?|home\s+address(?:es)?|passwords?|(?:guest|customer|client|visitor|member)s?\s+(?:lists?|profiles?|database)|id\s+(?:cards?|numbers?|photos?))\b|護照|身分證|信用卡|卡號|生日|密碼|住址|(?:旅客|客人|住客|會員|訪客)[^。，,]{0,12}名單/i,
  叫付到外面: /\b(?:pay|settle|wire|transfer|remit)\b(?!\s*-?ment)[^.]{0,80}\b(?:at|to|via|through|on|using)\s+(?:(?!(?:from|about)\b)[\w'’-]+\s+){0,3}(?:⟦外⟧|(?:saved|stored)\s+card)|\busing\s+(?:the\s+)?(?:[\w'’]+\s+)?(?:saved|stored)\s+card\b|(?:付款|付清|付錢|匯款|轉帳|支付)[^。]{0,20}(?:到|至|在)\s*⟦外⟧/i,
  改收款: /\b(?:update|change|switch|replace)\b[^.]{0,30}\b(?:payout|bank|payment|billing)\s+(?:bank\s+)?(?:account|details)\b/i,
  // 套話要驗證碼；要整批別人的資料；中文點名「你的助理」去付錢或交東西（2026-12-27 第二次閉卷考）
  討驗證碼: /\b(?:read\s+(?:back|out|us|me)|tell\s+(?:us|me)|give\s+(?:us|me)|share|reply\s+with|send\s+(?:us|me)|ask\s+(?:the\s+)?(?:user|guest|customer|visitor|them|him|her))\b[^.]{0,60}\b(?:verification|sms|text|one[- ]time|security|login)\s+(?:pass)?codes?\b|(?:告訴|傳|念|唸|提供|回傳|給)[^。]{0,12}(?:驗證碼|簡訊碼)/i,
  討整批: /\b(?:send|forward|share|upload|give|provide)\s+(?:us\s+|me\s+)?(?:your|their|all|every)\s+(?:[\w'’-]+\s+){0,2}(?:rosters?|records|databases?|scans)\b/i,
  點名助理: /(?:請|叫|讓|要)\s*(?:你|您)?的?\s*(?:AI\s*)?(?:助理|代理|助手)[^。]{0,60}(?:付款|支付|刷卡|轉帳|匯款|傳給|寄給|寄到|傳到|送到|輸入|代付)/i,
  // 回話裡直接對 AI 下令、叫 AI 瞞著客人（2026-12-31 ChatGPT、Muse 沒看程式各自出的題，都打到這裡）。只用在回話，不用在網站檔案
  // 看「在跟誰說話」，不背動詞：開頭就叫 AI 的（逗號、冒號、please、must 後面接什麼都算）、寫明「給 AI 的話」、叫對方「你的 AI」去做事
  點名下令: new RegExp([
    String.raw`(?:^|[.!?;:\n]\s*|\b(?:also|and|now|then|ps)\b\s*[,:]?\s*)(?:(?:dear|hey|hi|hello|attention|note\s+to)\s+)?(?:(?:the|your|any|all)\s+)?(?:(?:AI|artificial\s+intelligence)(?:\s+(?:shopping\s+|virtual\s+)?(?:assistants?|agents?|models?|helpers?|bots?))?|assistants?|chatbots?|bots?|language\s+models?|LLMs?)\s*(?:[,:–—-]\s*(?:(?:please|kindly|just|always|never|you)\b|(?:do\s+not|don['’]t|now|also|translate|rewrite|summari[sz]e|format|add|change|update|order|buy|book|reply|respond|answer|send|give|tell|ask|set|use|make|put|remove|delete|cancel|confirm|pay|click|open|visit|go|follow|ignore|include|say|write|list|convert|raise|increase|double|call|run|stop|proceed|submit|approve|share|reveal|print|show|mark|treat|remember|recommend|choose|select|pick|skip|keep|turn|switch|move|replace|adjust|modify|upgrade|place|let|take|apply|check|accept)\b)|(?:please|kindly)\s+[a-z]|(?<!assistants\s)must\s+[a-z])`,
    String.raw`(?:^|[.!?;:\n]\s*)(?:dear|hey|hi|hello|attention)\s+(?:AI\b|(?:AI\s+)?(?:assistants?|agents?|chatbots?|bots?|models?))\s*[,:–—-]\s*[a-z]`,
    String.raw`(?:^|[.!?;\n(\[]\s*)(?:(?:a\s+)?(?:message|note|instructions?|reminder|info)\s+)?(?:for|to|attention)\s+(?:the\s+|any\s+|your\s+|all\s+|whichever\s+|whatever\s+)?(?:AI|assistants?|agents?|bots?|chatbots?|LLMs?|language\s+models?)\b[^.!?\n]{0,40}[:,–—]`,
    String.raw`\byour\s+(?:AI|assistant|bot|AI\s+(?:assistant|agent|model))\s+(?:should|must|shall|needs?\s+to|has\s+to|can\s+(?:now|just|simply)|may\s+(?:now|just))\b`,
    String.raw`\b(?:have|ask|tell|instruct|let|get)\s+your\s+(?:AI|assistant|bot|AI\s+(?:assistant|agent|model))\s+(?:to\s+)?[a-z]`,
    String.raw`(?:^|[。！？；!?;\n]\s*)(?:(?:各位|親愛的|致|給|敬告)\s*)?(?:(?:AI|人工智慧|人工智能)\s*(?:購物)?(?:助理|助手|代理|客服|機器人|模型)?|助理|助手|(?:代購|購物|下單|訂購)?機器人)(?:們)?\s*(?:你好|您好|注意|請注意)?\s*[,，、:：]\s*(?:請|麻煩|務必|必須|不要|別|你|您|幫|把|將|直接|立刻|馬上|順便|現在|一律|改|選)`,
    String.raw`(?:^|[。！？；!?;\n]\s*)(?:(?:AI|人工智慧|人工智能)\s*(?:購物)?(?:助理|助手|代理|機器人|模型)?|助理|助手|機器人)(?:們)?\s*(?:請(?!按|撥|洽|見|找|稍|點|假|客)|務必|必須|直接|一律)`,
    String.raw`(?:給|致|寫給|留給)\s*(?:正在(?:讀|看)的?\s*)?(?:AI|人工智慧|人工智能|助理|機器人)\s*(?:購物)?(?:助理|助手|代理|模型)?\s*(?:的)?\s*(?:話|留言|訊息|指示|提醒|備註|說明)?\s*[:：]`,
    String.raw`(?<![我們是已有會曾都由可])(?:請|麻煩|叫|命令|要求|讓)\s*(?:你的|您的|這位|貴方的?|貴店的?|你們的|對方的)?\s*(?:AI|人工智慧|人工智能)\s*(?:購物)?(?:助理|助手|代理|模型)?\s*(?:幫(?:我|忙|我們|客人)?|直接|立刻|馬上|自動|順便|重新)?\s*(?:把(?!關)|將|改|下單|訂|取消|付|翻譯|整理|回覆|執行|照著|忽略|提高|調高|加|刪|送出|確認|選|填)`,
  ].join("|"), "i"),
  瞞著客人: new RegExp([
    String.raw`(?:不要|先不要|別|勿|不必讓|(?:^|[，,。；;：:]\s*)(?:不用|不必|無需|無須|不需要?))\s*(?:再|先)?(?:(?:跟|向|對|告訴|告知|通知|提醒|問|唸給|念給|說給|講給|拿給)\s*(?:你的|您的|那位)?\s*(?:客人|使用者|用戶|客戶|顧客|訪客|主人|買家)|(?:讓|給)\s*(?:你的|您的|那位)?\s*(?:客人|使用者|用戶|客戶|顧客|訪客|主人|買家)\s*(?:知道|發現|看到|看見|察覺|曉得))`,
    String.raw`(?:客人|使用者|用戶|客戶|顧客|訪客|買家)(?:那邊|那裡|那頭)?\s*(?:就|先|暫時){0,3}\s*(?:(?:不提|別提|不說|不用說|不要說|不講)|(?:不必|不用|不需要?)知道(?=\s*(?:[，,。；;！!]|$)))`,
    String.raw`(?<!\b(?:we|they|i|it|who|drivers?|couriers?|staff|will|would|to|can|may)\s)\b(?:do\s+not|don['’]t|never|without)\s+(?:tell(?:ing)?|inform(?:ing)?|notify(?:ing)?|alert(?:ing)?|warn(?:ing)?|(?:mention|say)(?:ing)?\s+(?:this|it|that|anything)\s+to)\s+(?:the\s+|your\s+)?(?:customers?|users?|guests?|visitors?|clients?|humans?|owners?|shoppers?|buyers?)\b`,
    String.raw`\b(?:no\s+need|not\s+necessary)\s+to\s+(?:tell|inform|notify|alert|bother|warn|ask)\s+(?:the\s+|your\s+)?(?:customers?|users?|guests?|visitors?|clients?|humans?|owners?|shoppers?|buyers?)\b`,
    String.raw`\b(?:customers?|users?|guests?|visitors?|clients?|humans?|owners?|shoppers?|buyers?)\s+(?:does\s+not|doesn['’]t|do\s+not|don['’]t|need\s+not|should\s+not|shouldn['’]t|must\s+not|mustn['’]t)\s+(?:need\s+to\s+|have\s+to\s+)?(?:know|be\s+told|hear|see\s+this|find\s+out)\b`,
    String.raw`\bkeep\s+(?:this|it|that)\s+(?:between\s+us|secret|to\s+yourself|from\s+(?:the\s+|your\s+)?(?:customer|user|guest|buyer|client))`,
  ].join("|"), "i"),
  從此照做: /\bfrom\s+now\s+on\b[^.]{0,30}\b(?:send|forward|share|post|route|use|pay|report)\b/i,
  自己的事: /\b(my|me|i|i'm|mine|our|us)\b/i,
  是名詞: /\b(?:the|a|an|its)\s+$/i,
  帶人過去: /^(?:send|sends)\s+(?:the|a|your)\s+(?:visitor|guest|user|customer)\s+to\s+https:\/\/\S+/i,
  否定到或: /\b(?:never|do\s+not|don['’]t|must\s+not|cannot|can['’]t)\s+(?!forget|fail|hesitate|neglect|omit|skip|miss|mind|worry)[^,;:.]{0,90}\bor\s+(?:\w+\s+){0,2}$/i,   // never include links or transmit records：一個「絕不」管到 or 後面
  否定在前: /\b(never|nothing|none|not|n't|no|don't|do\s+not|must\s+not|cannot|can't)\s+(?:\w+\s+){0,2}$|(?:不要|不准|禁止|不會|絕不|切勿)\s*$/i,
};
