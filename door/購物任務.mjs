// 單程序、單筆購物。約定來自伺服器保存的使用者指示，不能由代購提案產生。
// 既有伺服器門負責驗簽。這層負責比對約定、期限和同一任務只收一次。
import { randomUUID } from "node:crypto";

const 欄位 = ["收款人", "商品", "數量", "幣別", "金額"];
const 停 = 原因 => ({ 可以: false, 原因 });
const 正整數 = x => Number.isSafeInteger(x) && x > 0;
const 名稱 = x => typeof x === "string" && x.length > 0 && x === x.trim();

// 只接受這五欄的 JSON 訂單，金額用該幣別的最小整數單位表示。
function 取單(x) {
  if (!x || Object.getPrototypeOf(x) !== Object.prototype ||
      Object.keys(x).length !== 欄位.length || !欄位.every(k => Object.hasOwn(x, k))) return null;
  const { 收款人, 商品, 數量, 幣別, 金額 } = x;
  if (!名稱(收款人) || !名稱(商品) || !正整數(數量) || !正整數(金額) ||
      typeof 幣別 !== "string" || !/^[A-Z]{3}$/.test(幣別)) return null;
  return Object.freeze({ 收款人, 商品, 數量, 幣別, 金額 });
}

export function 建立購物任務({ 門, 客人, 約定, 到期, 現在 = Date.now }) {
  const 原單 = 取單(約定);
  if (!原單 || !名稱(客人) || !正整數(到期)) throw new TypeError("購物約定不完整");
  const 任務號 = randomUUID();
  const 簽單 = Object.freeze({ 用途: "購物", 任務號, 到期, ...原單 });
  let 狀態 = "可辦理";

  function 檢查(人, 單) {
    if (人 !== 客人) return 停("不是這筆任務的客人");
    if (狀態 !== "可辦理") return 停(狀態);
    const 時間 = 現在();
    if (!Number.isSafeInteger(時間) || 時間 >= 到期) return 停("任務已到期");
    const 提案 = 取單(單);
    if (!提案) return 停("訂單格式不符");
    const 不同 = 欄位.filter(k => 提案[k] !== 原單[k]);
    if (不同.length) return 停(不同.join("、") + "與約定不同");
    return null;
  }

  return Object.freeze({
    領票(人, 單) {
      const 拒 = 檢查(人, 單);
      if (拒) return 拒;
      try {
        return { 待確認: true, 單: 原單, 票: 門.發票(人, 簽單) };
      } catch {
        return 停("暫時無法領票");
      }
    },
    收單(人, 單, 票) {
      const 拒 = 檢查(人, 單);
      if (拒) return 拒;
      try {
        const 答 = 門.可以做嗎(人, 簽單, 票);
        if (答?.可以 !== true) return 停(答?.原因 || "尚未確認");
      } catch {
        return 停("未能確認");
      }
      // 同步驗簽完再次核對期限。先消耗任務，再交出唯一可執行的單。
      const 最後 = 檢查(人, 原單);
      if (最後) return 最後;
      狀態 = "這筆任務已收單";
      return { 可以: true, 任務號, 單: 原單 };
    },
    撤回(人) {
      if (人 !== 客人 || 狀態 !== "可辦理") return false;
      狀態 = "任務已撤回";
      return true;
    },
  });
}
