// 萬用插座・看門紀錄的規矩表（站長看得到「擋了幾次、哪一類」）。引擎 worker/看門.js 照表走，測試 tests/看門.mjs。
// Rules for the door log: a site owner sees how many times the socket stopped something, and of which kind.
//
// 為什麼有這張表：插座在訪客的瀏覽器裡擋東西，擋的當下站長不在場。站長要看得到，就得有一個地方記。記得越少越好。
//
//  W1 不開就不送：站長沒有在安裝那一行寫 alerts（防護罩是 data-alerts），插座一個字都不送，跟以前一樣。
//  W2 只送兩樣：公開的牌子、哪一類。不送網址、不送對方網站的名字、不送訪客說的話、不送金額。伺服器收到別的欄位一律丟掉。
//  W3 兩把鑰匙：私人鑰匙在站長的瀏覽器裡做，牌子＝私人鑰匙打亂後的前 32 個字。牌子貼在網頁上，誰都看得到，只能送次數；
//     要看紀錄得拿私人鑰匙。伺服器只存牌子，不存私人鑰匙。鑰匙掉了就重開一個，沒有找回這回事。
//  W4 沒開過的牌子不收。開牌子只收本站的頁面，同一個來源一天最多開 每人每天開 個，全站一天 全站每天開 個，最多同時 牌子上限 個。
//  W5 同一個來源一天對同一塊牌子最多記 每人每牌每天 次；一塊牌子一天最多 每牌每天 次；全站一天 全站每天 次。超過就不記，
//     照樣回一樣的話（不讓灌水的人知道擋在哪），但站長的畫面會寫「今天記滿了」。
//  W6 來源位址只跟當天的亂數打亂後拿來算次數，隔天連同亂數一起刪（跟健檢計數 R3 同一套）。
//  W7 只留 保留天數 天。閒置天數 天沒有人看、也沒有新紀錄的牌子，整塊刪掉。
//  W8 伺服器不對外連線，也不替任何人發信。
//  W9 送不送得出去，都不准影響插座的決定：不等回覆、出錯不出聲。
//  W10 話說清楚：次數是訪客的瀏覽器回報的，牌子又是公開的，所以有人可以灌假數字。它是提醒，不是證據。
//
// 類別：[代號, 中文, 英文, 這代表什麼（中）, 這代表什麼（英）]。代號跟 gate/README.md 的 reason 一樣。
export const 看門法典 = {
  送路: "/v1/door-log",        // POST { log, kind }：訪客的瀏覽器送，任何網站都可以，但牌子要開過
  開路: "/v1/door-log/open",   // POST { log }：只收本站的頁面
  看路: "/v1/door-log/read",   // POST { key }：私人鑰匙放在本體裡，不進網址
  鑰匙樣子: /^[A-Za-z0-9_-]{43}$/,
  牌子樣子: /^[0-9a-f]{32}$/,
  本體上限: 512,
  每人每天開: 3, 全站每天開: 60, 牌子上限: 500,
  每人每牌每天: 30, 每牌每天: 3000, 全站每天: 20000,
  保留天數: 30, 閒置天數: 60,
  類別們: [
    ["ok", "檢查過，放行", "Checked and let through", "插座有在上班。", "The socket is on duty."],
    ["law", "對方網站有問題，沒讓它連", "A partner site was blocked", "對方的檔案裡有騙 AI 的話、換過的簽名或收款帳號。先別用那家，問問對方。", "Its files held text that tricks AI, a changed signature or payment details. Pause that partner and ask them."],
    ["bait-and-switch", "對方給檢查的和要跑的不一樣", "A partner swapped its files", "檢查完才換掉內容，通常是故意的。把那家拿掉。", "It changed its files after the check, which is rarely an accident. Remove that partner."],
    ["unreadable", "對方的檔案讀不到", "A partner could not be read", "多半是對方網站掛了。一直出現才要處理。", "Usually the partner is down. Act only if it keeps happening."],
    ["reply", "對方的回話有問題，扣住了", "A partner's reply was held back", "檔案乾淨，回的話卻在指使你的 AI。", "Its files were clean but its answer tried to steer your AI."],
    ["live-actions", "對方臨時換了動作說明", "A partner's action text changed", "連上以後才送來有問題的說明。", "Bad action text arrived after connecting."],
    ["live-service", "對方的工具有問題，扣住了", "A partner's tool was held back", "工具的說明或結果裡夾了命令。", "A tool's description or result carried orders."],
    ["exit-lock", "差點把卡號或金鑰送出去", "A card, ID or key almost left", "訊息裡有卡號、帳號、身分證字號或金鑰，沒送。看看你的 AI 為什麼想送。", "A message held a card, account, ID or key and was not sent. Find out why your AI tried."],
    ["action-result", "動作的結果有問題，扣住了", "An action's result was held back", "結果裡夾了給 AI 的命令。", "The result carried orders for the AI."],
    ["spending", "要付的錢或單子不對，沒付", "A payment was stopped", "金額、店家、商品或數量，跟客人同意的不一樣。", "The amount, shop, item or quantity was not what the visitor agreed to."],
    ["hidden-text", "你的網頁裡有騙 AI 的藏字", "Your own page held hidden text aimed at AI", "如果不是你寫的，你的網站或外掛可能被改過。今天就去看。", "If you did not write it, your site or a plugin may have been changed. Look today."],
    ["agent-stop", "有 AI 想付款或刪東西，先停住了", "An AI was stopped before paying or deleting", "真人按一下就能繼續。突然變多才要留意。", "A person can press on. Watch for a sudden rise."],
    ["test", "你自己按的測試", "Your own test", "看得到這一筆，代表紀錄收得到。", "Seeing this means the log is receiving."],
  ],
  要緊: ["hidden-text", "bait-and-switch", "exit-lock", "spending"],   // 畫面上排最前面
};
