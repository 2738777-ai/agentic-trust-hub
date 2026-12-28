// 萬用插座・一般網站健檢法典（部落格、小店、診所這類沒有代理的網站）。引擎 core/一般健檢.mjs 照表走，測試 tests/一般健檢.mjs。
//
// 總規矩：
//  P1 只看一頁公開的網頁原始碼：瀏覽器讀得到就讀，讀不到就由使用者自己把原始碼貼進來。都在使用者的裝置上判，不送回伺服器。
//  P2 不送表單、不登入、不試密碼。看不出來的寫「判斷不了」，不猜，也不因為「沒看到」就說不安全。
//  P3 這份結果不給徽章、不進名單：只看一頁原始碼，不足以替一個網站背書。
//
// 等級同 core/健檢法典.mjs：PASS 沒看到問題｜INFO 值得知道｜WARN 建議修｜FAIL 確定有破口｜UNKNOWN 判斷不了
export const 一般法典 = [
  { id: "G1", 名: ["全程 https", "HTTPS everywhere"], 判: [["WARN", "網址本身是 http，或網頁載入 http 的程式、樣式、內嵌頁"], ["PASS", "沒看到 http 的零件"]] },
  { id: "G2", 名: ["網頁裡沒有金鑰", "No API keys in the page"], 判: [["FAIL", "找到金鑰格式（只顯示遮住的開頭）"], ["INFO", "只有 Firebase 網頁設定的金鑰（Firebase 說可公開），或名字像金鑰、分不出公開還是私密的值"], ["PASS", "這一頁沒看到"]] },
  { id: "G3", 名: ["外面來的程式有沒有鎖版本", "Third-party scripts are pinned"], 判: [["WARN", "公用程式庫的網址沒鎖版本（@latest、@^）"], ["INFO", "有外站程式但沒有驗證碼（統計、金流這類服務通常就是這樣）；或是架站軟體出廠就帶的；或是放在同一個網域底下、看起來是自己架的"], ["PASS", "沒有外站程式，或都有驗證碼"]] },
  { id: "G4", 名: ["瀏覽器防護設定（CSP）", "Browser protection (CSP)"], 判: [["PASS", "網頁裡寫了 CSP，而且沒有放行所有來源"], ["INFO", "網頁裡寫了 CSP，但放行所有來源"], ["UNKNOWN", "網頁裡沒寫；可能寫在伺服器回應裡，這裡看不到"]] },
  { id: "G5", 名: ["這一頁有哪些表單", "Forms on this page"], 判: [["INFO", "列出看到的表單，或說沒看到（有些表單是程式後來才畫的）"]] },
  { id: "G6", 名: ["會寄信的表單有沒有擋機器人", "Bot protection on forms that send mail"], 判: [["PASS", "這一頁沒看到會寄信的表單"], ["INFO", "看得到驗證碼、陷阱欄位或通行票；有效沒效要在伺服器驗"], ["UNKNOWN", "看不到；可能在伺服器那邊擋，附自查清單"]] },
  { id: "G7", 名: ["表單送到哪裡", "Where forms are sent"], 判: [["FAIL", "表單送到 http，或密碼會寫進網址（GET）"], ["WARN", "密碼送到別的網站，或登入表單沒寫 method"], ["INFO", "表單送到別的網站（常見的代收服務也算），或信箱會寫進網址（GET）"], ["PASS", "都送回自己的網站"], ["UNKNOWN", "有表單由程式送出，看不出送到哪"]] },
];
// G3 的兩張名單。原則：認得出來才換說法，分不出來就照外站講。換的只有說法和輕重，不會變成「沒問題」。
// 架站軟體出廠就帶的程式：網址要整段對上。Ghost 的出廠設定就是 /ghost/名稱@~版本（@latest、別的資料夾、別的名稱都不算）
export const 架站內建 = [{ 名: "Ghost", 址: /^https:\/\/cdn\.jsdelivr\.net\/ghost\/(portal|sodo-search|comments-ui|signup-form|announcement-bar)@~\d+(\.\d+){0,2}\/umd\/[a-z-]+(\.min)?\.js$/ }];
// 這些網域底下住的是互不相識的人：a.github.io 和 b.github.io 不是一家。底下的鄰居一律當外站
export const 共用網域 = new Set("github.io gitlab.io workers.dev pages.dev r2.dev vercel.app netlify.app web.app firebaseapp.com herokuapp.com onrender.com fly.dev railway.app surge.sh glitch.me repl.co replit.app blogspot.com wordpress.com tumblr.com ghost.io substack.com medium.com weebly.com wixsite.com wixstudio.com squarespace.com webflow.io framer.app framer.website myshopify.com shoplineapp.com cyberbiz.co 91app.com jimdofree.com strikingly.com notion.site carrd.co azurewebsites.net windows.net cloudfront.net amazonaws.com amplifyapp.com googleusercontent.com appspot.com run.app b-cdn.net jsdelivr.net unpkg.com ngrok.io ngrok.app trycloudflare.com".split(" "));
// 兩碼國碼前面的分類字：candle.com.tw 要看三段，不是 com.tw
export const 國碼分類 = new Set("com net org edu gov mil idv game club ebiz co ac or ne go gr lg ltd plc me sch nom gen web info biz".split(" "));
export const 一般允許 = Object.fromEntries(一般法典.map((條) => [條.id, new Set(條.判.map(([級]) => 級))]));
// 自查清單：公開網頁看不到、只有站主自己知道的三件事
export const 自查清單 = [
  ["同一個信箱，七天內只寄一封確認信。加號後面的字、Gmail 的點，都算同一個人。", "Send one confirmation per mailbox in seven days. Treat plus-tags and Gmail dots as the same person."],
  ["沒開過這一頁就直接送來的，不收。開 A 表拿到的通行票，不能用在 B 表。", "Reject posts that never opened the page. A ticket from form A must not work on form B."],
  ["看一天總共多少筆，不要只看同一個來源幾次。突然爆量就先不寄。", "Watch the daily total, not just repeats per address. On a sudden surge, stop sending first."],
];
export const 一般修法 = {
  "G1.http": ["把這些網址改成 https：", "Change these addresses to https:"], "G1.整頁": ["在主機後台打開 https，並讓 http 自動跳過去。大部分主機都免費。", "Turn on https at your host and send http visitors there. Most hosts do this for free."], "G2.像": ["問這家服務：這把可不可以放在網頁上。不行的話，馬上換新並移到伺服器。", "Ask the service whether this key may be in a page. If not, replace it now and move it to the server."], "G7.信箱寫網址": ["把表單改成 method=\"post\"。", "Use method=\"post\" for the form."], "G2.金鑰": ["馬上到供應商後台作廢換新，再從網頁刪掉。只刪掉不夠，它已經公開過了。", "Revoke it at the provider now, then remove it from the page. Removing alone is not enough; it was public."], "G2.firebase": ["在 Google 後台把它限制成只給你的網址用。", "Restrict it to your own site in the Google console."],
  "G3.沒鎖": ["改成寫死的版本號，例如 @4.1.2，再加上 integrity 驗證碼。", "Use an exact version such as @4.1.2 and add an integrity hash."], "G3.架站": ["這是架站軟體自己帶的，不用你改。平常把它更新到最新版就好。", "Your site software adds this itself; nothing to change by hand. Just keep that software up to date."], "G3.自家": ["確認是你自己架的、還在用。沒在用的子網域要刪掉，不然別人可能撿去用。", "Confirm you run this and still use it. Delete subdomains you no longer use, or someone else may take them over."],
  "G3.沒驗": ["確認這些服務真的還在用，沒在用的拿掉。", "Check you still use each of these services; remove the ones you don't."],
  "G4.太寬": ["把 CSP 裡的 * 換成真的會用到的網址。", "Replace the * in your CSP with the addresses you really use."], "G4.沒看到": ["問你的主機或外掛：回應裡有沒有 Content-Security-Policy。", "Ask your host or plugin whether responses carry a Content-Security-Policy."],
  "G6.看不到": ["對照下面三件事自己查一次。自己管伺服器的話，可以直接用表單門：", "Go through the three points below. If you run your own server, you can use the form door:"], "G6.看得到": ["確定伺服器真的會驗，不是只有畫面上有。", "Make sure the server really verifies it, not just the page."],
  "G7.http": ["把表單的 action 改成 https。", "Change the form's action to https."], "G7.密碼寫網址": ["把登入表單改成 method=\"post\"。", "Use method=\"post\" for the login form."], "G7.沒寫方法": ["在登入表單加上 method=\"post\"。", "Add method=\"post\" to the login form."], "G7.密碼外站": ["確認這是你自己選的登入服務。不是的話，網頁可能被改過。", "Confirm this is a login service you chose. If not, the page may have been tampered with."], "G7.外站": ["確認這些是你自己選的代收服務。", "Confirm these are services you chose."], "G7.程式送": ["按 F12 看它送到哪，或問做網站的人。", "Check with your browser's developer tools, or ask whoever built the site."],
};
