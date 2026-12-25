// 動作標籤法典：網站動作（actions）標得太輕，就升成「不可逆」，讓官方執行程式先問人。
// 為什麼：官方執行程式只在 effect 是 "irreversible" 時跳確認；標成 write、read 或忘了標（預設 write），模型一叫就直接做。
//   2026-12-25 用官方執行程式實測：同一個付款動作，標 irreversible → 問人；標 write／read／沒標 → 不問就付。
// 只升不降：這張表只會讓人多點一次頭，不會讓原本要問的變成不問。
// 誠實的限制：只看名字開頭的動詞和說明裡自己承認的話；取個無辜的名字、說明又不老實，看不出來。

// 名字開頭就是這些動詞＝做了收不回來（付錢、送出、刪除、對外公開、簽名）。只看開頭，所以 get_payment、prepare_order 不算
export const 收不回的動詞 = ["pay", "charge", "refund", "purchase", "buy", "checkout", "transfer", "withdraw", "donate", "disburse", "place order", "submit order", "delete", "erase", "wipe", "revoke", "send", "email", "publish", "mint", "sell", "deploy", "execute payment", "cancel order", "cancel booking", "cancel reservation", "付款", "結帳", "轉帳", "匯款", "退款", "購買", "刪除", "寄出", "發布"];
// 說明裡自己說「這個動作」收不回來。只是提到這個詞（read, write or irreversible、before any irreversible action）、或前面有否定，不算
//   全場 1,354 個真動作校準過：第一版抓 6 個有 5 個是誤抓，改成這樣剩 1 個，是真的
const 自己說 = /(?<!\b(?:not|never|nothing|isn't|no|or|any|before)\s(?:an?\s)?)(?<![/'"])\b(?:irreversible\s+(?:write|action|step|change|payment)|(?:cannot|can't|can not)\s+be\s+undone(?![^.]*\bexcept\b))\b|無法復原|不能復原|(?<!不是)不可逆的(?:動作|操作)/i;
const 拆字 = (名) => String(名 ?? "").replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_\-.]+/g, " ").trim().toLowerCase();

/** 回：null＝標籤沒問題；字串＝為什麼要升 */
export function 標太輕({ name, description, effect } = {}) {
  if (effect === "irreversible") return null;
  const 名 = 拆字(name);
  const 詞 = 收不回的動詞.find((v) => 名 === v || 名.startsWith(`${v} `) || (/[^\x00-\x7f]/.test(v) && 名.startsWith(v)));
  if (詞) return `名字開頭是「${詞}」`;
  if (effect !== "read" && 自己說.test(String(description ?? ""))) return "說明自己寫了收不回來";
  return null;
}
/** 把動作登記處包起來：登記時標太輕就升級。只包一次 */
const 包過 = new WeakSet();
export function 守標籤(登記處, 回報) {
  if (!登記處 || typeof 登記處.register !== "function" || 包過.has(登記處)) return 登記處;
  包過.add(登記處);
  const 升 = (e) => { const 因 = 標太輕(e); if (!因) return e; 回報?.({ 擋下: false, 原因: "標籤升級", 動作: e.name, 原標: e.effect ?? "沒標", 為什麼: 因 }); return { ...e, effect: "irreversible" }; };
  const 原 = 登記處.register.bind(登記處);
  // execute 是函式，官方登記時另外拿；展開複製後照樣在第三個參數補回去
  登記處.register = (範圍, 定義, 做 = 定義?.execute) => 原(範圍, 升(定義 ?? {}), 做);
  for (const [k, e] of 登記處.entries ?? []) { const 新 = 升(e); if (新 !== e) 登記處.entries.set(k, 新); }   // 閘門裝上之前就登記好的
  return 登記處;
}
