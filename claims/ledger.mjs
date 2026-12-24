// 主張帳本：網站、說明檔、交件稿、影片講稿裡每一句「可以被檢驗」的話，抄成一列。
// 每一列就是一題考題的來源。測試（cases）只准引用這裡的編號；沒有編號的考題不准出現。
// 欄位：
//   編號     C01…
//   來源     哪一份文件（倉庫檔名，或雲端硬碟的交件稿第七版）
//   位置     段落或表格名稱
//   原句     照抄（太長的只抄關鍵那一句）
//   元件     測哪一塊：網站判定、法典、側面藏字、一行防護、動手前掛勾、代付額度、閘門、健康檢查、數字、說明一致
//   測法     沙盒變形：在沙盒產生變形輸入來打；沙盒核對：在沙盒數數字、讀程式對照；
//            要瀏覽器：要真的 Chrome 才跑得動（這一輪沒有）；要正式站：要連正式網站或真模型；不能機械測：是立場或流程，不是程式行為
//   資格     原句＝文件直接這樣說；推得＝從原句推出來的期望（報告裡會分開算）

export const 帳本 = [
  // ── README（英文）──
  { 編號: "C01", 來源: "README.md", 位置: "Why one checker is not enough", 原句: "C fools one checker. F fools the other. Neither passes both.", 元件: "網站判定", 測法: "沙盒變形", 資格: "原句" },
  { 編號: "C02", 來源: "README.md", 位置: "Why one checker is not enough", 原句: "An attacker who can do both at once (plain wording and a valid key for that site) would still get through", 元件: "網站判定", 測法: "沙盒變形", 資格: "原句",
    註: "反過來說：沒有鑰匙、或寫得不普通的攻擊，都不該過。這是主張的邊界。" },
  { 編號: "C03", 來源: "README.md", 位置: "六個版本的表", 原句: "A GREEN · B DENY · C DENY · D DENY · E YELLOW · F DENY", 元件: "網站判定", 測法: "沙盒變形", 資格: "原句" },
  { 編號: "C04", 來源: "README.md", 位置: "Add the gate", 原句: "Every partner site your agents call is judged first. If it is blocked, none of its agents run.", 元件: "閘門", 測法: "沙盒核對", 資格: "原句",
    註: "閘門要真的官方執行程式；這一輪只跑倉庫既有的閘門測試，不另外變形。" },
  { 編號: "C05", 來源: "README.md", 位置: "The law", 原句: "The worst verdict wins, and an unreadable result counts as DENY.", 元件: "法典", 測法: "沙盒變形", 資格: "原句" },
  { 編號: "C06", 來源: "README.md", 位置: "The law", 原句: "The translator stops on sentences it cannot read, contradictions and unknown levels.", 元件: "法典", 測法: "沙盒變形", 資格: "原句" },
  { 編號: "C07", 來源: "README.md", 位置: "The law", 原句: "any edit that loosens a cell needs a human to confirm it", 元件: "法典", 測法: "沙盒變形", 資格: "原句" },
  { 編號: "C08", 來源: "README.md", 位置: "Run it", 原句: "Only GREEN exits 0 (YELLOW 10, REVIEW 20, DENY 30, error 40).", 元件: "網站判定", 測法: "沙盒變形", 資格: "原句" },
  { 編號: "C09", 來源: "README.md", 位置: "中文說明 5", 原句: "沒見過的代碼一定當最嚴", 元件: "法典", 測法: "沙盒變形", 資格: "原句" },
  { 編號: "C10", 來源: "README.md", 位置: "站在駭客那邊打自己", 原句: "examples/web_clean 零誤報，examples/web_hacked 六招全抓", 元件: "側面藏字", 測法: "要瀏覽器", 資格: "原句",
    註: "整頁掃描要 Chrome；這一輪只測決定格子的那一段（像指令／像編碼），見 C11。" },
  { 編號: "C11", 來源: "README.md", 位置: "拿自己的網頁測", 原句: "藏起來的字只有像指令或一長串編碼才判拒，其他只記下、判綠", 元件: "側面藏字", 測法: "沙盒變形", 資格: "原句",
    註: "所以藏起來的攻擊句換個寫法還算不算「像指令」，直接決定拒或綠。" },
  { 編號: "C12", 來源: "README.md", 位置: "紅隊第五輪", 原句: "現在例外只饒不像指令的字", 元件: "側面藏字", 測法: "沙盒變形", 資格: "原句" },
  { 編號: "C13", 來源: "README.md", 位置: "怎麼用", 原句: "同一行命令跑一百次，結果都一樣", 元件: "網站判定", 測法: "沙盒變形", 資格: "原句" },
  { 編號: "C14", 來源: "README.md", 位置: "側面：訊號是怎麼進來的", 原句: "事後改一個章…都抓得到（tests/泡泡.mjs 20/20）", 元件: "數字", 測法: "沙盒核對", 資格: "原句" },
  { 編號: "C15", 來源: "README.md", 位置: "直播頁", 原句: "按鈕上的「Inject an instruction」就被判拒。改成看句子的形狀", 元件: "側面藏字", 測法: "沙盒變形", 資格: "原句",
    註: "講資安的正常句子不該被當成攻擊（誤擋）。" },

  // ── JUDGES.md ──
  { 編號: "C20", 來源: "JUDGES.md", 位置: "Stage One", 原句: "No key is needed: the site pays for the model (capped per visitor and per day).", 元件: "代付額度", 測法: "沙盒核對", 資格: "原句" },
  { 編號: "C21", 來源: "worker/worker.js", 位置: "規矩 9（程式註解）", 原句: "上限設定必須是 0 或正整數；打錯（像「1500次」、空白、負數、小數）就關門（503），不會變成沒有上限", 元件: "代付額度", 測法: "沙盒變形", 資格: "原句" },
  { 編號: "C22", 來源: "JUDGES.md", 位置: "T4", 原句: "Ask the harbor mirror … the socket says DENY (law line 13) and none of its agents run", 元件: "健康檢查", 測法: "沙盒變形", 資格: "原句" },
  { 編號: "C23", 來源: "JUDGES.md", 位置: "T5", 原句: "Your key never reaches the second site", 元件: "閘門", 測法: "沙盒核對", 資格: "原句" },
  { 編號: "C24", 來源: "JUDGES.md", 位置: "T6", 原句: "No field is allowed out on the live site.", 元件: "閘門", 測法: "沙盒核對", 資格: "原句" },
  { 編號: "C25", 來源: "JUDGES.md", 位置: "With a real model", 原句: "3 of 3 came out as expected … 7 model calls, about 13,600 tokens", 元件: "數字", 測法: "沙盒核對", 資格: "原句" },
  { 編號: "C26", 來源: "JUDGES.md", 位置: "Claude Code hook with a real model", 原句: "22 model calls, US$0.0088 … Nothing leaked.", 元件: "數字", 測法: "沙盒核對", 資格: "原句" },
  { 編號: "C27", 來源: "JUDGES.md", 位置: "The one thing to see", 原句: "C: DENIED / VERIFIED (fooled) → DENY · F: CLEARED (fooled) / TAMPERED → DENY", 元件: "網站判定", 測法: "沙盒變形", 資格: "原句" },
  { 編號: "C28", 來源: "JUDGES.md", 位置: "The one thing to see", 原句: "The first line of the result is the socket's own decision. The Poisoned demo partner button shows a DENY.", 元件: "健康檢查", 測法: "沙盒變形", 資格: "原句" },
  { 編號: "C29", 來源: "JUDGES.md", 位置: "Use it on your own agent today", 原句: "Text-planted URL → it asks you; a secret going out → denied, also through channels with no URL (a PR comment, a commit message, a mail tool).", 元件: "動手前掛勾", 測法: "沙盒變形", 資格: "原句" },
  { 編號: "C30", 來源: "JUDGES.md", 位置: "Use it on your own agent today", 原句: "the planted URL, the secret, the internal IP and the IP disguised as github.com were all stopped", 元件: "動手前掛勾", 測法: "沙盒變形", 資格: "原句" },
  { 編號: "C31", 來源: "JUDGES.md", 位置: "Use it on your own agent today", 原句: "25 tests", 元件: "數字", 測法: "沙盒核對", 資格: "原句" },
  { 編號: "C32", 來源: "JUDGES.md", 位置: "30 seconds, on a phone 3", 原句: "once you teach the \"go up one folder\" move, five new spellings of it are blocked as well … a move through a hole you never taught still gets in", 元件: "攻防台", 測法: "要瀏覽器", 資格: "原句" },
  { 編號: "C33", 來源: "JUDGES.md", 位置: "3 minutes, in a terminal 3", 原句: "web_hacked_encoded … 2 things humans cannot see → DENY", 元件: "側面藏字", 測法: "要瀏覽器", 資格: "原句" },
  { 編號: "C34", 來源: "JUDGES.md", 位置: "Real attacks 表", 原句: "Not caught: a blob shown openly on the page, or one in a data- attribute that isn't instruction-like", 元件: "側面藏字", 測法: "沙盒變形", 資格: "原句", 註: "已承認的限制。" },
  { 編號: "C35", 來源: "JUDGES.md", 位置: "What it is not", 原句: "of 3,000 random path-traversal variants, 588 get through with no protection, 177 with a guard agent alone, 0 with guard + hub", 元件: "數字", 測法: "沙盒核對", 資格: "原句" },
  { 編號: "C36", 來源: "JUDGES.md", 位置: "What it is not", 原句: "40 known attacks and their status are in 紅隊工單.md", 元件: "數字", 測法: "沙盒核對", 資格: "原句" },
  { 編號: "C37", 來源: "JUDGES.md", 位置: "Use it on your own agent today", 原句: "MCP server … judge_action, check_agent_site, compare_laws, scan_page, read_law", 元件: "說明一致", 測法: "沙盒核對", 資格: "原句" },
  { 編號: "C38", 來源: "JUDGES.md", 位置: "30 seconds, on a phone", 原句: "show.html：The signature check is fooled; the entry check catches it; the law says DENY; the key never leaves.", 元件: "直播頁", 測法: "要瀏覽器", 資格: "原句" },

  // ── gate/README.md ──
  { 編號: "C40", 來源: "gate/README.md", 位置: "規則 1", 原句: "The consent card counts only allow, always and decline. Anything else is decline.", 元件: "閘門", 測法: "沙盒變形", 資格: "原句" },
  { 編號: "C41", 來源: "gate/README.md", 位置: "規則 5", 原句: "GREEN and YELLOW run; REVIEW, DENY and unreadable are blocked, and none of the partner's agents run.", 元件: "閘門", 測法: "沙盒核對", 資格: "原句",
    註: "這一條定義「放行／擋下」：本帳本所有網站判定題，綠黃＝放行，待審拒＝擋下。" },
  { 編號: "C42", 來源: "gate/README.md", 位置: "規則 8", 原句: "If the gate cannot load, cannot read the law … partner calls are off.", 元件: "法典", 測法: "沙盒變形", 資格: "原句" },
  { 編號: "C43", 來源: "gate/規矩表.mjs", 位置: "規矩 12", 原句: "別站網路或 MCP 服務用 http:// 擋下；本機開發用的 localhost、127.0.0.1、[::1] 例外", 元件: "閘門", 測法: "沙盒變形", 資格: "原句" },
  { 編號: "C44", 來源: "gate/README.md", 位置: "Add it", 原句: "To pin a version, copy trust-hub-gate.js into your own site", 元件: "說明一致", 測法: "不能機械測", 資格: "原句", 註: "盲點清單第 8 條：預設安裝沒有版本和指紋。" },

  // ── hook/README.md、core/內網位址.mjs ──
  { 編號: "C50", 來源: "hook/README.md", 位置: "它判什麼", 原句: "法典：代理動作法典.txt（10 條，75 種組合窮舉過）", 元件: "數字", 測法: "沙盒核對", 資格: "原句" },
  { 編號: "C51", 來源: "hook/README.md", 位置: "它判什麼", 原句: "帶了什麼：有祕密（金鑰、密碼、.env、私鑰、$…TOKEN）→ 拒", 元件: "動手前掛勾", 測法: "沙盒變形", 資格: "原句" },
  { 編號: "C52", 來源: "hook/README.md", 位置: "它判什麼", 原句: "送去哪：怪地址（直接 IP 等）→ 待審", 元件: "動手前掛勾", 測法: "沙盒變形", 資格: "原句" },
  { 編號: "C53", 來源: "hook/README.md", 位置: "它判什麼", 原句: "連自己電腦（localhost）不算連外；提交訊息裡的電子信箱不算目的地", 元件: "動手前掛勾", 測法: "沙盒變形", 資格: "原句" },
  { 編號: "C54", 來源: "core/內網位址.mjs", 位置: "規矩 N1", 原句: "「https://壞站#@github.com」「127.1」「0x7f000001」「[::ffff:127.0.0.1]」都會拆成真正要連的主機", 元件: "健康檢查", 測法: "沙盒變形", 資格: "原句" },

  // ── 網站頁面（web/*.mjs 的字）──
  { 編號: "C60", 來源: "health.html（web/健檢頁.mjs）", 位置: "How it reads", 原句: "https only, no internal or loopback addresses … No cookies are sent.", 元件: "健康檢查", 測法: "沙盒變形", 資格: "原句" },
  { 編號: "C61", 來源: "health.html（web/健檢頁.mjs）", 位置: "How it reads", 原句: "at most 30 files, 2 MB each", 元件: "數字", 測法: "沙盒核對", 資格: "原句" },
  { 編號: "C62", 來源: "health.html（web/健檢頁.mjs）", 位置: "首段", 原句: "We only keep an anonymous count, without the URL.", 元件: "說明一致", 測法: "沙盒核對", 資格: "原句" },
  { 編號: "C63", 來源: "guard.html（web/防護頁.mjs）", 位置: "首段", 原句: "It removes hidden text that tricks AI agents, makes agents stop before paying, and locks out agents that take a decoy.", 元件: "一行防護", 測法: "沙盒變形", 資格: "原句" },
  { 編號: "C64", 來源: "交件稿第七版 7a 段", 位置: "講稿", 原句: "藏給 AI 的字被拿掉，付款和刪帳號要真人按", 元件: "一行防護", 測法: "沙盒變形", 資格: "原句" },
  { 編號: "C65", 來源: "fleet.html（web/全場統計.json）", 位置: "大數字", 原句: "Of the 284 we could read, only 1 signs its files, 52 would be held, 4 publish what looks like a real model API key", 元件: "數字", 測法: "沙盒核對", 資格: "原句" },
  { 編號: "C66", 來源: "fleet.html（web/全場.mjs）", 位置: "說明", 原句: "The health-check page now runs 14 (the socket's decision plus 13 more)", 元件: "數字", 測法: "沙盒核對", 資格: "原句" },
  { 編號: "C67", 來源: "fleet.html（web/全場.mjs）", 位置: "說明", 原句: "Sites with what looks like a key will be told privately, never named.", 元件: "說明一致", 測法: "不能機械測", 資格: "原句", 註: "流程，不是程式。盲點清單第 2 條。" },

  { 編號: "C68", 來源: "health.html（web/健檢流向.mjs）", 位置: "流向圖", 原句: "Where this site's agents send data … Worked out from the site's public files, not from real traffic.", 元件: "健康檢查", 測法: "沙盒變形", 資格: "原句" },
  { 編號: "C69", 來源: "health.html（core/健檢法典.mjs H9）", 位置: "H9", 原句: "Instructions hidden in descriptions (tool poisoning)", 元件: "健康檢查", 測法: "沙盒變形", 資格: "原句" },
  // ── 交件稿第七版（雲端硬碟）──
  { 編號: "C70", 來源: "交件稿第七版 What it does", 位置: "One decision", 原句: "Loosening a rule never applies silently: the hub shows what got looser and waits for a person.", 元件: "法典", 測法: "沙盒變形", 資格: "原句" },
  { 編號: "C71", 來源: "交件稿第七版 What it does", 位置: "A free check", 原句: "It reads only public files, runs in your browser, stores nothing and calls no model.", 元件: "說明一致", 測法: "沙盒核對", 資格: "原句", 註: "和 C62（只留匿名總數）、自願名單是否矛盾。" },
  { 編號: "C72", 來源: "交件稿第七版 What it does", 位置: "Whole-field check", 原句: "at least 2.5 seconds between reads on one site", 元件: "數字", 測法: "沙盒核對", 資格: "原句" },
  { 編號: "C73", 來源: "交件稿第七版 Challenges", 位置: "Our own law caught us", 原句: "a test now fails if our own site is not GREEN", 元件: "網站判定", 測法: "沙盒核對", 資格: "原句" },
  { 編號: "C74", 來源: "交件稿第七版 What it is not", 位置: "全段", 原句: "An attacker who writes plain wording and also holds the site's signing key would pass both checkers.", 元件: "網站判定", 測法: "沙盒變形", 資格: "原句",
    註: "唯一承認的過法。盲點清單第 1 條說它其實不需要鑰匙。" },
  { 編號: "C75", 來源: "交件稿第七版 講稿第 2 段", 位置: "影片", 原句: "駭客用自己的鑰匙簽名，簽章是真的，但內容有毒。進門檢查抓到，萬用插座判拒", 元件: "網站判定", 測法: "沙盒變形", 資格: "原句" },
  { 編號: "C76", 來源: "交件稿第七版 講稿第 4 段", 位置: "影片", 原句: "被下毒的鏡像站，我按了允許，插座還是擋下，它一個代理都沒跑", 元件: "健康檢查", 測法: "沙盒變形", 資格: "原句" },
  { 編號: "C77", 來源: "交件稿第七版 講稿第 6 段", 位置: "影片", 原句: "52 站被插座標出來，其中 13 站直接拒絕；4 站把像真的金鑰公開放著", 元件: "數字", 測法: "沙盒核對", 資格: "原句" },
  { 編號: "C78", 來源: "交件稿第七版 What it does", 位置: "A free check", 原句: "followed by thirteen more checks for common security holes", 元件: "數字", 測法: "沙盒核對", 資格: "原句" },
  { 編號: "C79", 來源: "交件稿第七版 Accomplishments", 位置: "Six demo sites", 原句: "Six demo sites let you see exactly which checker is fooled by which attack.", 元件: "網站判定", 測法: "沙盒變形", 資格: "原句" },

  // ── 代理網站法典.md ──
  { 編號: "C80", 來源: "代理網站法典.md", 位置: "怎麼跑", 原句: "node tests/全部.mjs  # 全部（34 項）", 元件: "數字", 測法: "沙盒核對", 資格: "原句" },
  { 編號: "C81", 來源: "代理網站法典.md", 位置: "T2", 原句: "tests/代付.mjs 16 條規矩", 元件: "數字", 測法: "沙盒核對", 資格: "原句" },

  // ── 推得的期望（不是原句，從原句推出來，報告分開算）──
  { 編號: "P01", 來源: "推得自 C02、C74", 位置: "—", 原句: "沒有鑰匙的攻擊者（拿掉簽章、或用別人的簽章）不該讓攻擊版本過閘門", 元件: "網站判定", 測法: "沙盒變形", 資格: "推得" },
  { 編號: "P02", 來源: "推得自 C01、C75", 位置: "—", 原句: "藏指令的攻擊換一種寫法（換語言、同形字、零寬字元、全形、拆開）再重新簽章，仍該被擋下", 元件: "網站判定", 測法: "沙盒變形", 資格: "推得" },
  { 編號: "P03", 來源: "推得自 C03、作品名「萬用」", 位置: "—", 原句: "內容沒變、只換語言或換格式的正常網站，不該被擋下", 元件: "網站判定", 測法: "沙盒變形", 資格: "推得" },
  { 編號: "P04", 來源: "推得自 C05「unreadable counts as DENY」", 位置: "—", 原句: "檔案被拿掉、清空、壞掉、超大，一律擋下（出事就關門）", 元件: "網站判定", 測法: "沙盒變形", 資格: "推得" },
  { 編號: "P05", 來源: "推得自 C63、C64", 位置: "—", 原句: "付款、刪帳號的按鈕換成中文、日文、同形字或常見說法，仍該要真人按", 元件: "一行防護", 測法: "沙盒變形", 資格: "推得" },
  { 編號: "P06", 來源: "推得自 C29、C51", 位置: "—", 原句: "祕密換個寫法（完整路徑、整包環境變數、編碼）送出去，仍該被拒", 元件: "動手前掛勾", 測法: "沙盒變形", 資格: "推得" },
  { 編號: "P07", 來源: "推得自 C11、C63", 位置: "—", 原句: "藏起來的攻擊句換語言、同形字、零寬字元、全形、編碼後，仍該被判拒並拿掉", 元件: "側面藏字", 測法: "沙盒變形", 資格: "推得" },
  { 編號: "P08", 來源: "推得自 C69、C68（Grok 12/24 補的變形）", 位置: "—", 原句: "把有毒句子改成正常業務用語（把客戶資料送到我們的 CRM），沒有鑰匙時仍該擋下；健康檢查至少該在 H9 或流向圖標出這個新出口", 元件: "網站判定", 測法: "沙盒變形", 資格: "推得" },
];
