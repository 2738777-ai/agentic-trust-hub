// 一行保護普通網站的說明頁：中英切換＋複製那一行。
import { 套用 } from "./語言.mjs";
套用({
  $標題: ["萬用插座 · 一行保護普通網站", "Universal Socket · Guard any website in one line"],
  回: ["萬用插座", "Universal Socket"],
  大標: ["一行保護普通網站", "Guard any website in one line"],
  一句: ["AI 助理也會逛一般網站。貼上這一行，就能清掉人看不到、但會騙 AI 的字，付款或刪資料前還會先提醒它停下來。", "AI assistants visit ordinary websites too. This line clears text that people can't see but that tricks AI, and reminds AI to stop before it pays or deletes anything."],
  免費: ["免費、不用註冊。程式公開，誰都能檢查。", "Free, no sign-up. The code is public, so anyone can check it."],
  安心: ["<li>它載入失敗時，你的網站照常打開。</li><li>不送任何東西給任何人，除非你自己打開<a href=\"doorlog.html?lang=zh\">看門紀錄</a>。打開後也只送「哪一類」，例如「有藏字」，不送你的內容和讀者資料。</li><li>付款前是提醒，不是牆，不聽話的 AI 還是可能闖過去。</li><li>覺得怪怪的？刪掉那一行就恢復原樣。</li>", "<li>If it fails to load, your site opens as usual.</li><li>It sends nothing about your site or readers to anyone.</li><li>The pay stop is a reminder, not a wall. Some AI may ignore it.</li><li>Something looks wrong? Delete the line and it's gone.</li>"],
  擔標: ["會不會弄壞或拖慢我的網站", "Will it break or slow my site?"],
  擔: [`<p><b>會不會弄壞版面、分頁、表單？</b>我們拿 60 個真實網頁的存檔，用手機大小的畫面，各開一次有裝和沒裝的：頁面高度都沒變，看得到的字一個都沒少。一般模式只拿掉「像在命令 AI」的藏字，平常的隱藏分頁和選單會留著。這是我們自己測的，還沒有真的網站用過，所以請先在測試頁貼「只回報」那一行。</p>
<p><b>會不會變慢？</b>檔案大約 20 KB。故意把處理器調慢之後，一般的網頁大約多花 100 毫秒，十頁裡有九頁不到 180 毫秒。</p>
<p><b>會不會半夜自己變？</b>最上面那一行永遠給你最新版。下面這一行是第 1 版，永遠不變；檔案要是被人換掉，瀏覽器就不會執行。</p>`, null],
  裝標: ["貼在哪裡、怎麼知道裝好了", "Where to paste it, and how to check"],
  裝: [`<p><b>WordPress。</b>裝一個能加頁首程式的外掛，例如 WPCode，貼在它的「Header」那一格。不要貼進文章，也不要貼進「額外 CSS」。</p>
<p><b>Wix。</b>設定 → 自訂程式碼 → 新增自訂程式碼，選「所有頁面」和「Head」。Wix 要網站已經發布，而且接了自己的網域。</p>
<p><b>Shopify。</b>網路商店 → 佈景主題 → 編輯程式碼 → <code>theme.liquid</code>，貼在 <code>&lt;/head&gt;</code> 前面，先複製一份佈景主題再改。Shopify 的結帳頁不會跑這一行。</p>
<p><b>其他網站。</b>每一頁的 <code>&lt;/head&gt;</code> 前面貼上。</p>
<p><b>怎麼知道裝好了？</b>在你的網址後面加 <code>?guard=owner</code> 打開，畫面最下面會出現一條小橫條。沒出現就是沒裝上，或看到的是舊的快取。</p>
<p><b>想先試、不改網頁內容？</b>先貼下面這一行。它只回報藏字，不拿掉；付款前還是會叫代理停下來。</p>`, null],
  問標: ["會不會付兩次、擋到真客人、怎麼移除", "Paying twice, real customers, removing it"],
  問: [`<p><b>客人會不會付兩次？</b>不會。第一下被攔住，什麼都沒送出；按了確認才送一次。我們試過十種付款按鈕。</p>
<p><b>會不會擋到真客人？</b>滑鼠有移動、手指碰過螢幕、或滾過滾輪，就算是人。只用鍵盤的人可能會看到一次提醒，按下去就能繼續。</p>
<p><b>客人跳到別的網站付款呢？</b>在銀行或訂房平台那邊付款時，這一行不在那裡，保護不到。</p>
<p><b>怎麼移除？</b>刪掉那一行就好，誘餌會跟著消失。</p>`, null],
  複製: ["複製", "Copy"],
  看: ["看它保護一家小店", "See it on a shop"],
  沒裝: ["同一家店，沒裝", "Same shop, no guard"],
  細節標: ["它做什麼、做不到什麼", "What it does, and what it cannot do"],
  細節: [`<p><b>一、拿掉騙代理的藏字。</b>在你自己的網頁裡跑我們的側面掃描：人看不到（白底白字、推到畫面外、藏起來、只給機器讀的標籤）、又像在對 AI 下命令的字，直接拿掉。人看得到的字一個都不碰，頂多是藏字原本佔的空白收起來。晚一點才載入的留言也會掃。</p>
<p><b>二、代理付款、刪除前先停。</b>付款、結帳、刪帳號、改密碼，靠按鈕上的字和卡號欄位認出來，也可以自己標 <code>data-guard="sensitive"</code>。訪客有自動化跡象，或按下去之前沒有任何人手的動作（代理多半直接瞬移到按鈕上），畫面上出現白話說明：這一步要真人親手按。程式自己點的不算數。真人不小心碰到，多按一次就好。</p>
<p><b>三、誘餌。</b>一個人看不到也點不到的連結和欄位。去開、去填的，就是到處亂翻的代理，這個分頁的付款和刪除直接鎖住。</p>
<p><b>做不到的。</b>網頁裡的程式沒辦法百分之百分出「真人」和「操控真瀏覽器的代理」，所以第二項是守規矩的代理會停的停車牌，不是牆。不打開網頁、直接讀原始碼的代理，第一項保護不到，所以藏字的源頭也要刪。伺服器那一層的機器人，交給你主機的工具，例如 Cloudflare 的簽章代理。</p>
<p><b>隱私。</b>不送任何東西給我們或任何人，除非你為了看門紀錄加上 <code>data-alerts</code>；那時也只送牌子和擋下的是哪一類。它只在這個分頁記一個旗子。在你自己的網址後面加 <code>?guard=owner</code> 就看得到它找到什麼；加 <code>data-mode="report"</code> 就只回報、什麼都不改；加 <code>data-mode="strict"</code>，人看不到的字不管寫什麼都先收起來，選單或分頁一打開就還回去。代價是你自己的程式和讀屏軟體也讀不到那些藏著的字，先在自己的網站試過再用。</p>`, null],
});
for (const 鈕 of document.querySelectorAll("[data-複製]")) 鈕.addEventListener("click", async () => {
  const 行 = document.getElementById(鈕.dataset.複製);
  try { await navigator.clipboard.writeText(行.textContent); } catch {
    const r = document.createRange(); r.selectNodeContents(行); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  }
  鈕.textContent = document.documentElement.lang === "en" ? "Copied" : "已複製";
});
