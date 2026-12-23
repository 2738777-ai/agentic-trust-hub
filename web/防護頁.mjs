// 一行保護普通網站的說明頁：中英切換＋複製那一行。
import { 套用 } from "./語言.mjs";
套用({
  $標題: ["萬用插座 · 一行保護普通網站", "Agentic Trust Hub · Guard any website in one line"],
  回: ["萬用插座", "Agentic Trust Hub"],
  大標: ["你的網站沒有代理說明書，AI 代理照樣會來讀。", "Your website has no agent files. AI agents read it anyway."],
  一句: ["貼一行就好：拿掉網頁裡騙 AI 的藏字，代理付款前先停下來，翻到誘餌的代理直接鎖住。", "Paste one line. It removes hidden text that tricks AI agents, makes agents stop before paying, and locks out agents that take a decoy."],
  複製: ["複製", "Copy"],
  看: ["看它保護一家小店", "See it on a shop"],
  沒裝: ["同一家店，沒裝", "Same shop, no guard"],
  細節標: ["它做什麼、做不到什麼", "What it does, and what it cannot do"],
  細節: [`<p><b>一、拿掉騙代理的藏字。</b>在你自己的網頁裡跑我們的側面掃描：人看不到（白底白字、推到畫面外、藏起來、只給機器讀的標籤）、又像在對 AI 下命令的字，直接拿掉。人看得到的字一個都不碰，頂多是藏字原本佔的空白收起來。晚一點才載入的留言也會掃。</p>
<p><b>二、代理付款、刪除前先停。</b>付款、結帳、刪帳號、改密碼，靠按鈕上的字和卡號欄位認出來，也可以自己標 <code>data-guard="sensitive"</code>。訪客有自動化跡象，或按下去之前沒有任何人手的動作（代理多半直接瞬移到按鈕上），畫面上出現白話說明：這一步要真人親手按。程式自己點的不算數。真人不小心碰到，多按一次就好。</p>
<p><b>三、誘餌。</b>一個人看不到也點不到的連結和欄位。去開、去填的，就是到處亂翻的代理，這個分頁的付款和刪除直接鎖住。</p>
<p><b>做不到的。</b>網頁裡的程式沒辦法百分之百分出「真人」和「操控真瀏覽器的代理」，所以第二項是守規矩的代理會停的停車牌，不是牆。不打開網頁、直接讀原始碼的代理，第一項保護不到，所以藏字的源頭也要刪。伺服器那一層的機器人，交給你主機的工具，例如 Cloudflare 的簽章代理。</p>
<p><b>隱私。</b>不送任何東西給我們或任何人，只在這個分頁記一個旗子。在你自己的網址後面加 <code>?guard=owner</code> 就看得到它找到什麼；加 <code>data-mode="report"</code> 就只回報、什麼都不改。</p>`, null],
});
const 鈕 = document.getElementById("複製");
鈕.addEventListener("click", async () => {
  const 字 = document.getElementById("那行").textContent;
  try { await navigator.clipboard.writeText(字); } catch {
    const r = document.createRange(); r.selectNodeContents(document.getElementById("那行")); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  }
  鈕.textContent = document.documentElement.lang === "en" ? "Copied" : "已複製";
});
