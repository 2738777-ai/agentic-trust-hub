// 漸進展開：第一屏只有一句話、一顆鈕；其他內容收著，按一下才長出一塊。
// 頁面上 data-長 的塊照順序排隊；data-展開 的鈕每按一次長出下一塊；data-展開到="id" 一路長到那一塊。
// 網址帶 #某個 id，或站內連結點到收著的地方，也會自動長到那裡。
import { 選 } from "./語言.mjs";

const 塊們 = [...document.querySelectorAll("[data-長]")];
const 鈕 = document.querySelector("[data-展開]");
const 慢 = !matchMedia("(prefers-reduced-motion: reduce)").matches;

function 長(塊) {
  if (!塊.hidden) return;
  塊.hidden = false;
  [...塊.children].forEach((子, i) => 子.style.setProperty("--序", i));
  塊.classList.add("長出來", "長位");
}

function 更新鈕() {
  if (!鈕) return;
  const 下 = 塊們.find((b) => b.hidden);
  if (!下) { 鈕.hidden = true; 鈕.setAttribute("aria-expanded", "true"); return; }
  鈕.setAttribute("aria-controls", 下.id);
  if (塊們.some((b) => !b.hidden)) 鈕.textContent = 選("再多一點 ▾", "More ▾");
}

// 一路長到含有「目標」的那一塊（目標可以是元素或 id）
export function 展開到(目標, 捲過去 = true) {
  const el = typeof 目標 === "string" ? document.getElementById(目標) : 目標;
  if (!el) return;
  const 塊 = el.closest("[data-長]");
  if (塊) for (const b of 塊們.slice(0, 塊們.indexOf(塊) + 1)) 長(b);
  更新鈕();
  if (捲過去) requestAnimationFrame(() => el.scrollIntoView({ block: "start", behavior: 慢 ? "smooth" : "auto" }));
}

鈕?.addEventListener("click", () => {
  const 下 = 塊們.find((b) => b.hidden);
  if (!下) return;
  長(下); 更新鈕();
  requestAnimationFrame(() => 下.scrollIntoView({ block: "start", behavior: 慢 ? "smooth" : "auto" }));
});
for (const b of document.querySelectorAll("[data-展開到]")) b.addEventListener("click", () => 展開到(b.dataset.展開到));

const 跟網址 = () => { const id = decodeURIComponent(location.hash.slice(1)); if (id && document.getElementById(id)?.closest("[data-長]")) 展開到(id); };
addEventListener("hashchange", 跟網址);
setTimeout(跟網址, 0);   // 等頁面把字套好再長，按鈕上的字才不會被蓋回去
