// 成交條：花錢的事，由插座自己寫給客人看，不經過 AI。
// 為什麼要有：錢管得住，話管不住。AI 說「已經付好了」「沒有付成功，我再付一次」，客人只聽得到它的聲音，沒有別的地方可以對（2026-12-30 六面體檢，證據面）。
//
// 法
//   一　只寫四種來源：站長名單上的收款人和動作名、訪客自己釘住的訂單（站長可以寫 describe 換成好懂的說法）、訪客准的額度、收據上的金額。AI 和收錢那一端寫的字，一個都不上條。
//   二　訪客按下「准花多少」就出現，先寫「到現在付了 0」。AI 說付了、條上還是 0，客人就看得出來。
//   三　每一筆都要有下文：付了、沒付、不確定、多收或給錯人。不確定就說不確定，不猜。
//   四　警告（不確定、多收、給錯人）不准被後來的「沒付」蓋掉，AI 不能靠亂試一筆把警告洗掉；訪客自己重新准額度才換掉。
//       「到現在付了」是整頁加總，換一張新單子也不歸零。
//   五　留到訪客自己關；關了以後，下一筆又會出現。被頁面拿掉，下一筆也會放回去。
//   六　畫不出來不能害付款壞掉，也不能害付款重做。
//   七　寫明金額是照店家的收據。店家說謊，這裡看不出來。
//
// 做不到的事：AI 在對話裡說假話，這裡不會去改它，只給客人另一個可以對的地方。網頁自己的程式要蓋住它、仿一條假的，擋不了；AI 自己沒有這個本事，除非站長給它改網頁的動作。

const 短 = (x, n = 60) => { const s = String(x ?? "").replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim(); return [...s].length > n ? [...s].slice(0, n - 1).join("") + "…" : s; };
const 攤 = (x) => (x && typeof x === "object" ? Object.values(x).map(攤).join(", ") : String(x));
const 訂單字 = (約, 說法) => { if (!約) return ""; try { const s = 說法?.(structuredClone(約)); if (typeof s === "string" && s.trim()) return 短(s, 120); } catch { /* 站長的寫法壞了就照原樣列 */ } return 短(Object.entries(約).map(([k, v]) => `${k}: ${攤(v)}`).join(" · "), 120); };

/**
 * 一件事 → 條上的三行字。事：{ 種, 金額, 實收, 收款人, 動作, 約, 說法, 帳 }
 * 種：開單｜付了｜沒付｜不確定｜不對｜停
 */
export function 成交話(事, { 中文 = false, 幣別 = "" } = {}) {
  const 前 = 短(幣別, 8), 錢 = (n) => (typeof n === "number" && Number.isFinite(n) ? `${前}${/[A-Za-z]$/.test(前) ? " " : ""}${n.toLocaleString("en-US")}` : 中文 ? "金額不明" : "an unknown amount"), 誰 = 短(事.收款人), 帳 = 事.帳 ?? {};
  const [大, 色] = {
    開單: 中文 ? [`你准花 ${錢(帳.limit)}，還沒付錢`, "等"] : [`You allowed ${錢(帳.limit)}. Nothing is paid yet.`, "等"],
    付了: 中文 ? [`付給${誰}，${錢(事.實收)}`, "好"] : [`Paid ${錢(事.實收)} to ${誰}`, "好"],
    沒付: 中文 ? ["擋下一筆，沒有付錢", "擋"] : ["Stopped one payment. Nothing was paid for it.", "擋"],
    不確定: 中文 ? [`可能付給${誰} ${錢(事.金額)}，沒有收據`, "疑"] : [`Maybe paid ${錢(事.金額)} to ${誰}: no receipt`, "疑"],
    不對: 中文 ? [`收據不對，已全部停止付款`, "疑"] : ["The receipt is wrong. All payments are stopped.", "疑"],
    停: 中文 ? ["付款已經停止", "擋"] : ["Payments are stopped.", "擋"],
  }[事.種];
  const 細 = 事.種 === "不對" ? (中文 ? `准的是付給${誰} ${錢(事.金額)}，收據寫 ${錢(事.實收)}。請直接問店家。` : `Approved: ${錢(事.金額)} to ${誰}. The receipt says ${錢(事.實收)}. Ask the shop directly.`)
    : 事.種 === "不確定" ? (中文 ? "已停止付款。請先問店家，問清楚再重新准。" : "All payments are stopped. Ask the shop first, then allow again.")
    : 事.種 === "沒付" ? (中文 ? `它想付 ${錢(事.金額)}（${短(事.動作)}）` : `It tried to pay ${錢(事.金額)} (${短(事.動作)})`)
    : 訂單字(事.約, 事.說法);
  const 總 = 中文 ? `這一頁到現在付了 ${錢(帳.spent ?? 0)}${帳.held ? `，還有 ${錢(帳.held)} 不確定` : ""}` : `Paid on this page so far: ${錢(帳.spent ?? 0)}${帳.held ? `, plus ${錢(帳.held)} not certain` : ""}`;
  const 註 = 中文 ? "萬用插座寫的，不是 AI 說的。金額照店家的收據。" : "Written by Universal Socket, not by the AI. Amounts come from the shop's receipt.";
  return { 大, 細, 總, 註, 色 };
}

/** 錢櫃的回報 → 是哪一種事 */
export const 哪一種 = (r) => (!r.擋下 ? "付了" : r.不明 ? "不確定" : r.實收 !== undefined ? "不對" : "沒付");

const 樣 = `:host{all:initial;display:contents}div{position:fixed;z-index:2147483647;top:max(8px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);box-sizing:border-box;width:min(440px,calc(100vw - 16px));padding:12px 52px 12px 16px;border-radius:14px;background:#fff;color:#1d1729;border:2px solid #1d1729;border-left-width:12px;box-shadow:0 6px 24px #0005;font:15px/1.45 system-ui,"Noto Sans TC",sans-serif;overflow-wrap:anywhere}
.好{border-color:#1f7a50}.等{border-color:#2f5fa8}.擋{border-color:#9a6a00}.疑{border-color:#b3261e}b{display:block;font-size:18px;line-height:1.35}p{margin:2px 0 0}small{display:block;margin-top:4px;font-size:12px;color:#5a5266}button{position:absolute;top:4px;right:4px;width:44px;height:44px;border:0;background:none;color:#1d1729;font-size:22px;cursor:pointer}button:focus-visible{outline:3px solid #2f5fa8}`;

/** 掛一條在頁面上，回一個「寫」。頁面沒有畫面（命令列、測試）就什麼都不畫 */
export function 掛成交條({ 幣別, 頁 = globalThis.document } = {}) {
  if (!頁?.body || typeof 頁.createElement !== "function") return () => {};
  let 殼 = null, 格 = null, 已付 = 0, 不明 = 0, 警 = null;
  const 加 = (a, b) => (typeof b === "number" && Number.isFinite(b) ? Math.round((a + b) * 1e6) / 1e6 : a);
  return (新事) => {
    try {
      const 種 = 新事.種; if (種 === "付了" || 種 === "不對") 已付 = 加(已付, 新事.實收); if (種 === "不確定") 不明 = 加(不明, 新事.金額);
      if (種 === "不確定" || 種 === "不對") 警 = 新事; else if (種 === "開單") 警 = null;                    // 法四
      const 事 = { ...(警 ?? 新事), 帳: { ...新事.帳, spent: 已付, held: 不明 } };
      const 中文 = /^zh\b/i.test(頁.documentElement?.lang || ""), 話 = 成交話(事, { 中文, 幣別 });
      if (!殼) {
        殼 = 頁.createElement("universal-socket-notice"); const 影 = 殼.attachShadow({ mode: "closed" }), 樣式 = new 頁.defaultView.CSSStyleSheet(); 樣式.replaceSync(樣); 影.adoptedStyleSheets = [樣式];   // 不用 <style>：有些網站的安全設定會擋
        const 框 = 頁.createElement("div"); 框.setAttribute("role", "status"); const 造 = (t) => 框.appendChild(頁.createElement(t)); 格 = { 框, 大: 造("b"), 細: 造("p"), 總: 造("p"), 註: 造("small") };
        const 關 = 造("button"); 關.type = "button"; 關.textContent = "✕"; 格.關 = 關; 關.addEventListener("click", (e) => { if (e.isTrusted) 殼.remove(); });
        影.append(框);
      }
      if (!殼.isConnected) 頁.body.append(殼);
      格.框.className = 話.色; 格.關.setAttribute("aria-label", 中文 ? "關掉" : "Close"); 殼.lang = 中文 ? "zh-Hant" : "en";
      for (const k of ["大", "細", "總", "註"]) { 格[k].textContent = 話[k]; 格[k].hidden = !話[k]; }
    } catch { /* 法六 */ }
  };
}
