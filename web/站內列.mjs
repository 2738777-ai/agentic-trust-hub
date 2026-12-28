// 站內列：每一頁最上面同一排路標，讓每個功能都看得到、走得到。
// 由來：2026-12-24 吉士在自己的網站上找不到健檢（藏在「還能做什麼」裡，攻防台和防護頁也沒有回去的路）。
import { 是英文 } from "./語言.mjs";
export const 路標們 = [
  ["index.html", "首頁", "Home"], ["arena.html", "打打看", "Attack"], ["health.html", "健檢", "Check"],
  ["index.html", "法典", "Law", "#law"], ["guard.html", "防護", "Guard"], ["doorlog.html", "看門", "Log"], ["fleet.html", "全場", "Contest"],
];
const 在 = location.pathname.split("/").pop() || "index.html";
const 列 = document.createElement("nav");
列.className = "站內列"; 列.setAttribute("aria-label", 是英文 ? "Site" : "站內");
for (const [頁, 中, 英, 段 = ""] of 路標們) {
  const a = document.createElement("a");
  a.href = `${頁 === "index.html" ? "./" : 頁}?lang=${是英文 ? "en" : "zh"}${段}`; a.textContent = 是英文 ? 英 : 中;
  if (頁 === 在 && !段) a.setAttribute("aria-current", "page");
  列.append(a);
}
// 動畫頁要在一個畫面裡看完，路標放頁尾；其他頁放最上面，並貼齊視窗邊（有的頁 body 有留白）
const 坐 = document.getElementById("坐進去");   // 首頁第一屏留給轉盤，路標接在它下面（轉盤裡另有「全部頁面」）
if (坐) { 列.classList.add("在中"); 坐.after(列); }
else if (在 === "show.html") { 列.classList.add("在底"); document.body.append(列); }
else {
  const 邊 = getComputedStyle(document.body);
  列.style.margin = `-${邊.paddingTop} -${邊.paddingRight} 12px -${邊.paddingLeft}`;
  if (parseFloat(邊.paddingTop) === 0) 列.style.marginBottom = "0";
  document.body.prepend(列);
}
