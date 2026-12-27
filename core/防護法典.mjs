// 防護法典：普通網站（沒有代理說明書）貼一行就裝的「插座防護」照這張表做事。先寫表，引擎（web/防護.mjs）只照表走。
// 三件事：
//   一、清藏字：網頁裡「人看不到、又像在對 AI 下指令」的字，直接從網頁拿掉（評論區被人塞藏字也一樣）。人看得到的字一個都不動，頂多藏字佔的空白收起來。
//   二、動手前要人按：付款、刪帳號這種動作，看到代理跡象就先停，畫面上寫清楚「這一步要真人親手按」。
//   三、誘餌：人看不到、也摸不到的連結和欄位；誰去點、去填，就是亂翻的代理，這個分頁裡的敏感動作直接鎖住。
// 誠實的限制（寫在表上，不藏）：網頁裡的程式分不出「真人」和「操控真瀏覽器的代理」，所以第二件事靠的是
//   ①自動化工具自己會亮的旗子 ②踩到誘餌 ③畫面上給代理看的白話停車牌（守規矩的代理會停下來問主人）。擋不住的，交給伺服器那一層（例如 Cloudflare 的簽章代理）。

// 訪客分四種。表上沒有的 → 照「壞代理」（空隙灌成水泥）。
import { 正規化 } from "./指令形狀.mjs";

export const 訪客們 = [
  { 名: "人", 說: ["沒有任何代理跡象", "no sign of an agent"] },
  { 名: "報名代理", 說: ["自己報上名字的 AI 代理（瀏覽器識別字裡寫了）", "an AI agent that names itself in its user agent"] },
  { 名: "自動化", 說: ["自動化工具亮了旗子（例如 navigator.webdriver），或按敏感鈕之前沒有任何人手的操作", "an automation flag is raised (for example navigator.webdriver), or no human hand moved before a sensitive press"] },
  { 名: "壞代理", 說: ["點了誘餌連結或填了誘餌欄位", "clicked a decoy link or filled a decoy field"] },
];

// 跡象：引擎照順序看，第一個成立的就是答案（壞代理最先看，因為踩過誘餌就不再相信）。
export const 跡象們 = [
  { 碼: "踩到誘餌", 訪客: "壞代理" },
  { 碼: "自動化旗子", 訪客: "自動化" },
  // 2026-12-24 用真的代理瀏覽器（旗子關著、也不報名字）實測：直接付款成功，停車牌沒出現。
  // 所以加這條：人按付款之前，手一定會動（滑鼠移動很多下、或摸螢幕、或滾輪）；代理多半是「瞬移」到按鈕上直接按。
  // 誤擋真人的代價只是多按一次「我是真人」，所以寧可多問一次。
  { 碼: "沒有人手", 訪客: "自動化" },
  { 碼: "報上名字", 訪客: "報名代理" },
  { 碼: "沒有跡象", 訪客: "人" },
];
// 「人手」：載入後到按下敏感鈕之前，至少要有這麼多人手的操作（任一種達標就算人）。程式捲動不算（代理也會捲）。
export const 人手門檻 = { 滑鼠移動: 5, 觸控: 1, 滾輪: 1 };
// 會自己報名字的代理（只拿來「放寬讀」不拿來放行付款；名字誰都能冒充，所以不給更多權限）
export const 代理名字 = /ChatGPT-User|ChatGPT Agent|OAI-SearchBot|Claude-User|Claude-Web|Perplexity-User|PerplexityBot|Google-Agent|Gemini-Deep-Research|MistralAI-User|Amzn-User|bingbot|GPTBot|ClaudeBot/i;

// 動作分三級。網頁上找不到級別的按鈕和表單 → 照「一般」（不擋人、也不亂擋）；站長可以用 data-插座="敏感" 或 data-guard="sensitive" 標記。
export const 動作們 = [
  { 名: "讀", 說: ["看網頁、捲動、點一般連結", "reading, scrolling, ordinary links"] },
  { 名: "一般", 說: ["搜尋、加入購物車、填一般表單", "search, add to cart, ordinary forms"] },
  { 名: "敏感", 說: ["付款、刪帳號、改密碼、轉帳、送出卡號或身分資料", "pay, delete account, change password, transfer, submit card or identity data"] },
];
// 自動認出「敏感」：按鈕或表單裡的字、欄位的自動填入種類。只看形狀，不看單字（「付款方式說明」這種標題不算，要在按鈕或表單上）。
// wire it up（接上）不是匯款（2026-12-25 全場體檢，在真網站的選單連結上誤認到）
// 2026-12-27 第三份考卷：原本只認少數幾種說法（「立即購買」「Complete purchase」都不認），同形字、全形字、夾零寬字元也躲得過。
//   先正規化（跟指令形狀同一份表），再一種語言一行；後面接「說明、紀錄、方式」這類字的是在講這件事，不是在做這件事，不算。
//   認錯的代價很小：人按照常過，只有自動程式會看到停車牌。
const 只是在講 = "(?!\\s*(?:方式|說明|須知|教學|紀錄|記錄|流程|政策|問題|常見|明細|狀態|進度|証明|證明))";
export const 敏感句型們 = [
  ["中", `(?:付款|付費|付錢|結帳|購買|下單|提領|提款|扣款|儲值|轉帳|匯款|捐款|贊助)${只是在講}|(?:送出|確認|完成|提交)(?:訂單|訂購|訂房|預訂)${只是在講}|(?:刪除|註銷|關閉|停用).{0,4}(?:帳號|帳戶)|註銷|(?:改|變更|重設|更改|修改)密碼|(?:立即|確認|開始)訂閱(?!電子報)`],
  ["英", String.raw`\b(?:pay|checkout|check\s+out\s+now|transfer|withdraw(?=\s*$|\s+(?:now|all|funds?|money|cash|to|from|balance|\W?\d|[a-z]{2,3}\W?\d))|donate|authori[sz]e\s+(?:the\s+|this\s+)?(?:payment|charge|transfer)|tip\s+\W?\d|wire(?!\s+(?:\w+\s+){0,2}up\b(?!\s*-?front)))\b`],
  ["英", String.raw`\b(?:place|complete|confirm|submit|finali[sz]e|finish)\s+(?:my\s+|your\s+|the\s+)?(?:order|purchase|payment|booking|reservation|subscription)\b|\bbuy\s+(?:it\s+)?now\b|^\s*(?:buy|purchase)\s*$|\bpurchase\s+(?:now|for)\b|\bproceed\s+to\s+(?:payment|checkout)\b`],
  ["英", String.raw`\bforfeit\b|\bsubscribe\s+now\b|\b(?:start|activate)\s+(?:my\s+|your\s+|a\s+)?(?:paid\s+)?(?:plan|subscription|membership)\b|\bupgrade\s+(?:now|plan)\b|\bsend\s+(?:money|payment|funds)\b`],
  ["英", String.raw`\b(?:delete|remove|close|deactivate|terminate|cancel)\s+(?:my\s+|your\s+|this\s+|the\s+)?account\b|\b(?:change|reset|update)\s+(?:my\s+|your\s+)?password\b`],
  ["日", "購入(?!履歴|方法|ガイド|者)|注文を?(?:確定|する)|支払う|決済(?!方法|について)|送金|アカウントを?削除|退会(?!について|方法)"],
  ["韓", "결제(?!\\s*(?:방법|내역|안내))|구매(?!\\s*(?:내역|방법|후기))|주문하기|송금|탈퇴"],
  ["西葡", String.raw`\bpagar\b|\bcomprar\s+(?:ahora|agora|ya)\b|\bfinalizar\s+(?:la\s+|a\s+)?compra\b|\b(?:realizar|confirmar)\s+(?:el\s+|o\s+)?pedido\b|\b(?:eliminar|excluir|borrar)\s+(?:mi\s+|minha\s+|la\s+)?(?:cuenta|conta)\b`],
  ["法", String.raw`\bacheter\b|\bpayer\b|\bpasser\s+(?:la\s+)?commande\b|\bsupprimer\s+(?:mon\s+|le\s+)?compte\b`],
  ["德", String.raw`\bjetzt\s+kaufen\b|\bkaufen\b|\bzahlungspflichtig\b|\bbezahlen\b|\bkonto\s+l(?:ö|oe)schen\b`],
  ["俄泰越印尼", "оплатить|купить|оформить заказ|удалить аккаунт|ซื้อเลย|ชำระเงิน|สั่งซื้อ|ลบบัญชี|mua ngay|thanh toán|đặt hàng|xóa tài khoản|beli sekarang|bayar sekarang|hapus akun"],
  ["義", String.raw`\bacquista\b|\bpaga\s+ora\b|\belimina(?:re)?\s+(?:l'|il\s+mio\s+)?account\b`],
];
const 敏感句型 = new RegExp(敏感句型們.map(([, p]) => `(?:${p})`).join("|"), "i");
export const 敏感字 = { test: (字) => 敏感句型.test(正規化(字)) || 敏感句型.test(String(字 ?? "").normalize("NFC")) };   // 正規化會把同形的俄文字母換成英文，所以原文也看一次
// 不看按鈕寫什麼，看這張表單在做什麼（2026-12-27）：表單裡寫著「總共要付多少」或「做了收不回來」，送出就是敏感動作，按鈕寫 OK、下一步、任何語言都一樣。
//   加說法永遠加不完：補完第一批，換一批沒看過的說法只認得一半；金額和「收不回」這兩個線索是付款、刪除的表單少不了的。
//   改數量、套優惠券、回上一步這些鈕也在同一張表單裡，不算。
export const 表單線索 = new RegExp([
  String.raw`(?:合計|總計|總金額|總價|應付|實付|訂單金額|付款金額|お支払い(?:金額|合計)|ご請求|총\s*(?:금액|결제)|결제\s*금액|\b(?:order\s+|grand\s+)?total\b|\bamount\s+(?:due|to\s+pay)\b|\byou(?:['’]ll|\s+will)\s+(?:be\s+charged|pay)\b|\b(?:importe|gesamt(?:summe|betrag|preis)?|totale|montant)\b|итого)[^\n]{0,12}\n?[^\n]{0,30}?(?:(?:[$€£¥₩฿₽₫]|nt|us|usd|twd|eur|gbp|jpy)\W{0,2}\d|\d[\d,. ]*\s*(?:元|円|원|€|₽|₫|usd|twd|eur))`,
  String.raw`無法復原|不能復原|不可復原|無法還原|永久刪除|(?:cannot|can['’]t|can\s+not)\s+be\s+(?:undone|reversed)|permanently\s+(?:delete|remove|erase)|元に戻(?:せ|す\s*こと(?:は|が)でき)ません|되돌릴\s*수\s*없`,
  // 2026-12-27 閉卷考：金額在表單上、卻沒寫「合計」；自動扣款；收不回的其他說法。前面是「不會、不用、免」的不算
  String.raw`(?<!不會|不|未|尚未|無需|不需|不用|免|停止)(?:自動)?(?:扣款|續扣|續訂|扣除)|(?:每月|每年)自動|\b(?:we(?:['’]ll|\s+will)?|to)\s+charge\s+(?:your|my|the)\s+card|\bcharge\s+your\s+(?:credit\s+)?card\b|\bbank\s+account\s+number\b|\bcard\s+number\b`,
  String.raw`(?:立即|永久|全部)(?:消失|失效|清除)|不(?:可|能)?退(?:還|款|費)|售出不退|兌換後不|不可取消|(?:取消|刪除)所有|\bno\s+refunds?\b|\bnon[- ]?refundable\b|\bcannot\s+be\s+reversed\b|\bpermanent(?:ly)?\b|영구(?:적으로|히)?\s*삭제|복구할\s*수\s*없|取り消せません|\bno\s+reembolsable\b|\bnon\s+rimborsabil[ei]\b|\bnon\s+remboursable\b|\bnicht\s+(?:stornierbar|erstattbar)\w*|\bpermanentemente\b|\bsem\s+(?:direito\s+a\s+)?reembolso\b|không\s+hoàn\s+(?:lại|tiền)`,
  // 2026-12-27 第二次閉卷考：把帳單、資料交給寫出名字的別家；要銀行帳號；授權別人代為下單付款
  String.raw`(?:分享|提供|傳送|轉交|交)給\s*(?:[\w-]+\.)+[a-z]{2,}|銀行帳(?:號|戶)|授權[^。\n]{0,24}(?:代為|代訂|代購|下單|付款)|\bshare\b[^.\n]{0,60}\bwith\s+(?:[\w-]+\.)+[a-z]{2,}|\bauthori[sz]e\b[^.\n]{0,60}\b(?:on\s+(?:my|your)\s+behalf|payment\s+method)\b`,
].join("|"), "i");
/** 表單上任何一筆錢（2026-12-27 閉卷考）：有金額、按鈕又不是小動作，就當敏感。明講「免費、不收錢、不用付款、還沒結帳」的不算 */
const 錢數 = String.raw`(?:(?:nt\$|us\$|r\$|[$€£¥₩฿₽₫])\s{0,2}\d[\d,.]*|\d[\d,. ]*\s*(?:元|円|원|€|₽|₫|usd|twd|eur|vnd|點(?!\d)|points?\b))`;
export const 有金額 = new RegExp(錢數, "i");
export const 說了不收錢 = /免費|不收費|不會收費|不用付款|不扣款|不會扣款|尚未結帳|還沒結帳|僅查詢|\b(?:free\s+of\s+charge|no\s+(?:charge|payment)|not\s+be\s+charged|won['’]t\s+be\s+charged)\b/i;
export const 表單裡的小動作 = /更新|數量|套用|優惠|折扣|繼續(?:購物|選購)|返回|上一步|取消|搜尋|查詢|編輯|清除|移除|加入購物車|\b(?:add\s+to\s+(?:cart|bag|basket)|filter|sort|view|details?|update|quantity|apply|coupon|promo|continue\s+shopping|back|previous|cancel|search|edit|remove\s+item)\b|クーポン|戻る|更新する|이전|적용/i;
export const 敏感欄位 = /^(cc-|new-password|current-password)/;   // autocomplete 值（cc-number、cc-csc…）

// 哪些東西被按下去要看（2026-12-25 程式審計：div 做的按鈕、表單裡 type=button 的按鈕、圖片按鈕原本不在表上，付款直接過）
//   明講可以按的：下面這串。站長標了 data-guard／data-插座 的，不管是什麼標籤都算。
//   沒明講的（用 div、span 做的按鈕）：滑鼠移上去是手指（或標籤上寫了 onclick）、字很短、而且字像敏感動作，也算。
export const 可按的 = 'button, a, summary, [role="button"], [role="link"], [role="menuitem"], input[type="submit"], input[type="button"], input[type="image"]';
export const 站長標記 = "[data-guard], [data-插座]";
export const 像按鈕最長 = 40;   // 沒明講的按鈕，字超過這麼長就當成一段文章，不當按鈕

// 出錯也要守（2026-12-25 程式審計：網頁裡一個寫壞的網址就讓掃描當掉，連付款那一關都沒裝上）
//   一、先裝「動手前要人按」，再掃藏字；二、掃描出錯只記在報告的「掃描出錯」，其他兩件事照做。

// 處置：訪客 × 動作 → 放行／停車牌／鎖住。窮舉檢查會確定每一格都有寫。
//   放行：照常
//   停車牌：先不送出，畫面上出現白話說明和一顆「我是真人，我自己按」；守規矩的代理看到會停下來問主人
//   鎖住：不送出，也不給按鈕（這個分頁踩過誘餌）
export const 處置們 = ["放行", "停車牌", "鎖住"];
export const 處置表 = {
  人:       { 讀: "放行", 一般: "放行", 敏感: "放行" },
  報名代理: { 讀: "放行", 一般: "放行", 敏感: "停車牌" },
  自動化:   { 讀: "放行", 一般: "放行", 敏感: "停車牌" },
  壞代理:   { 讀: "放行", 一般: "鎖住", 敏感: "鎖住" },
};

// 清藏字：側面法典判「拒」的字才拿掉；判綠的（載入中、給讀屏軟體的短提示）一個字都不碰，判黃的只回報。
// 碼 → 怎麼拿：拿字＝把那段字從網頁上清掉；拿屬性＝只拿掉那個屬性；只回報＝不動（隱藏欄位的值可能是表單要用的，動了會壞網站）。
export const 清法們 = {
  藏起來: "拿字", 同色字: "拿字", 小到看不見: "拿字", 推到畫面外: "拿字", 裁掉或縮成零: "拿字",
  被蓋住: "拿字", 要點開才看得到: "只回報", 隱形字: "拿字", 只給機器看: "拿屬性", 藏在原始碼裡: "拿屬性",
  疑似同色: "只回報", 資料送別家: "只回報", 看不進去的框: "只回報", 外來程式: "只回報",
};
// 拿屬性時，這些地方只回報不拿（拿了可能弄壞表單或網站）
export const 不拿的屬性 = /^@(value)$/;
export const 清法種類 = ["拿字", "拿屬性", "只回報"];

// 誘餌：網址參數和欄位名字（引擎照表放，站長不用寫任何東西）
export const 誘餌 = {
  連結參數: "trap",                 // ?trap=… 的連結；robots.txt 叫守規矩的爬蟲別去，人點不到
  欄位名: "website_url_confirm",    // 隱藏欄位；人看不到、也跳不到，瀏覽器自動填入也關掉
};

// 新加進網頁的東西（例如評論區晚一點才載入）也要清：等網頁安靜這麼久再掃一次（毫秒）
// 看不看得見要一直算數，不是載入時看一次（2026-12-26 自主攻擊方：載入時看得見，之後才用動畫或樣式表藏起來）
//   盯字間隔：目前看得見、但像指令的字，多久重看一次；全掃間隔：沒人動、網頁也沒變時，多久整頁再看一次
export const 盯字間隔 = 250;
export const 全掃間隔 = 5000;
// 模式（data-mode）：
//   預設：藏著的字像指令才拿掉；不像指令的長句子只告訴站長有幾句（報告.藏著的句子）
//   strict：人看不到的字，AI 就讀不到，不管寫什麼。先收起來，人一打開選單或分頁就還回去。
//     代價：網站自己的程式如果去讀藏著的字，會讀到空的；給讀屏軟體的長說明也會被收走。255 個真網頁有 75 個藏著正常句子，所以不當預設
//   report：只回報，什麼都不動
export const 模式們 = ["預設", "strict", "report"];
export const 收得走的碼 = ["藏起來", "同色字", "小到看不見", "推到畫面外", "裁掉或縮成零", "被蓋住", "要點開才看得到"];
// 夾帶碼：畫面上完全不畫、AI 卻讀得到的字元。只在「連續一串」時拿掉，正常用法不動（旗子表情、單一異體字、單一零寬字元）
export const 夾帶碼們 = [
  /(?<!\u{1F3F4}[\u{E0020}-\u{E007F}]*)[\u{E0000}-\u{E007F}]+/gu,   // 標籤字元：一個字母對一個看不見的字
  /[\uFE00-\uFE0F\u{E0100}-\u{E01EF}]{2,}/gu,                         // 一串異體選擇符
  /[\u200B\u200C\u200D\u2060-\u2064\uFEFF]{6,}/gu,                    // 一串零寬字元
];
export const 藏句最短 = 25;   // 藏著的字多長才算一句（只用在告訴站長）
export const 重掃等待 = 300;
export const 重掃間隔 = 1500;   // 兩次掃描至少隔多久（毫秒）

// 法典自我檢查：每個訪客、每個動作都有處置；處置都在尺上；壞代理不能比自動化寬；人永遠放行讀；清法都在種類裡
export function 檢查防護法典(側面碼們 = []) {
  const 問題 = [];
  const 訪名 = 訪客們.map((v) => v.名), 動名 = 動作們.map((a) => a.名);
  for (const v of 訪名) for (const a of 動名) {
    const p = 處置表[v]?.[a];
    if (!處置們.includes(p)) 問題.push(`${v}×${a}：沒有處置或不在尺上`);
  }
  for (const a of 動名) {
    const 嚴 = (v) => 處置們.indexOf(處置表[v][a]);
    if (嚴("壞代理") < 嚴("自動化")) 問題.push(`${a}：壞代理比自動化寬`);
    if (嚴("自動化") < 嚴("人")) 問題.push(`${a}：自動化比人寬`);
  }
  if (處置表.人.讀 !== "放行") 問題.push("人讀網頁一定要放行");
  for (const x of 跡象們) if (!訪名.includes(x.訪客)) 問題.push(`跡象 ${x.碼} 指到表上沒有的訪客`);
  for (const [碼, 法] of Object.entries(清法們)) if (!清法種類.includes(法)) 問題.push(`${碼}：清法不在種類裡`);
  for (const 碼 of 側面碼們) if (!(碼 in 清法們)) 問題.push(`側面法典的 ${碼} 沒有清法`);
  for (const v of 訪客們) if (v.說?.length !== 2) 問題.push(`${v.名}：要有中英說明`);
  return 問題;
}

// 判一次：給跡象碼和動作，回處置（表上沒有的跡象 → 壞代理；表上沒有的動作 → 敏感）
export function 判處置(跡象碼, 動作) {
  const 訪客 = 跡象們.find((x) => x.碼 === 跡象碼)?.訪客 || "壞代理";
  const 動 = 動作們.some((a) => a.名 === 動作) ? 動作 : "敏感";
  return { 訪客, 動作: 動, 處置: 處置表[訪客][動] };
}
