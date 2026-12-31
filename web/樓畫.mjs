// 七層樓的畫面：三種人在上面，答案在中間，樓在下面。點人或點樓都是走到那一層。燈怎麼亮看 web/七層樓.mjs。
import { 選 } from "./語言.mjs";
import { 點燈, 先看, 問的人 } from "./七層樓.mjs";
const 造 = (t, c, 字) => { const e = document.createElement(t); if (c) e.className = c; if (字 != null) e.textContent = 字; return e; }, 圖命 = "http://www.w3.org/2000/svg";
const 板 = () => { const s = document.createElementNS(圖命, "svg"); s.setAttribute("viewBox", "0 0 132 60"); s.setAttribute("aria-hidden", "true"); for (const [c, d] of [["牆", "M30 34V4H126V34"], ["面", "M30 34H126L104 50H6Z"], ["前", "M6 50H104V57H6Z"], ["側", "M104 50L126 34V41L104 57Z"]]) { const p = document.createElementNS(圖命, "path"); p.setAttribute("class", c); p.setAttribute("d", d); s.append(p); } return s; };
export function 蓋樓(區) {
  const 標 = 造("h3", null, 選("這次買賣：你想問哪一層？", "Which floor answers you?")), 人列 = 造("div", "樓人"), 答 = 造("div", "樓答"), 答名 = 造("b"), 答句 = 造("p"), 樓列 = 造("ol", "樓層"); let 選了 = null, 上次准 = null, 現在 = null;
  答.setAttribute("role", "status"); 答.append(答名, 答句); 樓列.setAttribute("reversed", "");
  const 人鈕 = 問的人.map(({ 樓, 誰, 問 }) => { const b = 造("button", "樓人鈕"); b.type = "button"; b.append(造("b", null, 選(...誰)), 造("span", null, 選(...問))); b.addEventListener("click", () => { 選了 = 樓; 擺(); }); 人列.append(b); return [樓, b]; });
  const 層鈕 = [7, 6, 5, 4, 3, 2, 1].map((n) => { const li = 造("li"), b = 造("button", "樓鈕"), 名 = 造("span", "樓名"), 燈 = 造("span", "樓燈"); b.type = "button"; b.append(名, 板(), 燈); b.addEventListener("click", () => { 選了 = n; 擺(); }); li.append(b); 樓列.append(li); return [n, b, 名, 燈]; });
  區.append(標, 人列, 答, 樓列);
  const 擺 = () => {
    const 看 = 選了 ?? 先看(現在), x = 現在[看 - 1];
    for (const [n, b] of 人鈕) b.setAttribute("aria-pressed", String(n === 看));
    for (const [n, b, 名, 燈] of 層鈕) { const y = 現在[n - 1]; b.dataset.燈 = y.燈; b.setAttribute("aria-pressed", String(n === 看)); 名.replaceChildren(造("small", null, 選(`${n} 樓`, `Floor ${n}`)), 造("b", null, 選(...y.名))); 燈.textContent = 選(...y.詞); }
    const 名文 = 選(`${看} 樓・${x.名[0]}：${x.詞[0]}`, `Floor ${看}, ${x.名[1]}: ${x.詞[1]}`), 句文 = 選(...x.句); if (答名.textContent !== 名文) 答名.textContent = 名文; if (答句.textContent !== 句文) 答句.textContent = 句文; 答.dataset.燈 = x.燈;
  };
  /** 准了新的一次，就忘掉上次選的那層 */
  return (對, 單) => { const 樓 = 點燈(對, 單); 區.hidden = !樓; if (!樓) return; 現在 = 樓; const 准號 = 對.列.findLast((x) => (x.客 ?? x.店)?.kind === "allow")?.n; if (准號 !== 上次准) { 上次准 = 准號; 選了 = null; } 擺(); };
}
