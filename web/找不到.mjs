// 404 頁：說清楚走錯了，給一顆回首頁的鈕。
// 網址最後是 trust_hub（給別的代理網站叫的網路地址）時，說明那是給代理用的，不是網頁。
import { 選, 套用 } from "./語言.mjs";

const 路 = location.pathname.replace(/\/+$/, "");
const 是代理地址 = /\/agentic-trust-hub\/trust_hub$/.test(路);
套用({
  $標題: ["找不到這一頁 · 萬用插座", "Page not found · Universal Socket"],
  眉: ["萬用插座", "Universal Socket"],
  標: 是代理地址 ? ["這是給代理用的地址", "This address is for agents"] : ["這一頁不存在", "This page doesn't exist"],
  說: 是代理地址
    ? ["別的代理網站用這個地址叫萬用插座的助手，所以這裡沒有網頁。想自己問助手，回首頁按「問助手」。",
      "Other agentic sites call the socket's assistant at this address, so there is no web page here. To ask the assistant yourself, go to the home page and press “Ask the assistant”."]
    : ["連結可能是舊的或打錯了。這個網站的東西都從首頁開始。", "The link may be old or mistyped. Everything on this site starts from the home page."],
  回: 是代理地址 ? ["去問助手", "Ask the assistant"] : ["回首頁", "Back to the home page"],
  去防護: ["一行保護普通網站", "Guard any website in one line"],
});
for (const a of [document.getElementById("去防護")]) { const g = new URL(a.getAttribute("href"), location.href); g.searchParams.set("lang", 選("zh", "en")); a.href = g.href; }
const 回 = document.getElementById("回");
const u = new URL("/agentic-trust-hub/", location.href);
u.searchParams.set("lang", 選("zh", "en"));
if (是代理地址) u.hash = "assistant";
回.href = u.href;
// 代理地址：人點不開，但給一個看得到原檔的連結（代理實際讀的是這個網路檔）
if (是代理地址) {
  const a = document.createElement("a");
  a.href = "/agentic-trust-hub/trust_hub.network.json";
  a.textContent = 選("看代理實際讀的網路檔（JSON）", "See the agent network file agents read here (JSON)");
  document.getElementById("址").append(a);
}
