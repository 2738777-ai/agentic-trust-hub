// 管理端持有，每個根任務建立一份。所有上限均含本次，層數從根的 0 起算。
export function 建立用量(設定 = {}) {
  const 上限 = { 總次: 100, 每工具: 50, 同時: 8, 分工: 32, 深度: 4 };
  if (!設定 || typeof 設定 !== "object" || Array.isArray(設定)) throw TypeError("請指定上限物件");
  for (const [鍵, 值] of Object.entries(設定)) {
    if (!Object.hasOwn(上限, 鍵) || !Number.isSafeInteger(值) || 值 < 0 || 值 > 1_000_000)
      throw TypeError("上限需為已知欄位及 0 至 1000000 的整數");
    上限[鍵] = 值;
  }
  const 次數 = new Map();
  let 總次 = 0, 進行中 = 0, 分工 = 0;
  return {
    加分工(深度) {
      if (深度 > 上限.深度) throw RangeError("已達委派深度");
      if (分工 >= 上限.分工) throw RangeError("已達分工總數");
      分工++;
    },
    領取(名) {
      const 次 = 次數.get(名) ?? 0;
      if (總次 >= 上限.總次) return "已達任務總次數";
      if (次 >= 上限.每工具) return "已達工具次數";
      if (進行中 >= 上限.同時) return "已達同時執行數";
      次數.set(名, 次 + 1);
      總次++;
      進行中++;
      return "";
    },
    結束() { 進行中--; },
    摘要: () => ({ 總次, 進行中, 分工, 各工具: Object.fromEntries(次數) }),
  };
}

// 只有受信任介面能寫入。偏好只供畫面呈現，與授權、工具輸入、外站回覆分離。
// 每個分工至多三個選項，沒有自由文字，沒有跨任務儲存。
const 選項 = new Map([
  ["語言", ["zh", "en", "ja"]],
  ["排序", ["價格", "距離", "評分"]],
  ["顯示", ["清單", "地圖"]],
]);
export function 建立偏好簿(節點, 狀態) {
  const 簿 = new Map();
  function 有效(控制) {
    const 層 = 節點.get(控制);
    if (!層 || 狀態(層)) {
      簿.delete(控制);
      return false;
    }
    return true;
  }
  return Object.freeze({
    設定(控制, 名, 值) {
      if (!有效(控制) || !選項.get(名)?.includes(值)) return false;
      const 表 = 簿.get(控制) ?? new Map();
      表.set(名, 值);
      簿.set(控制, 表);
      return true;
    },
    查看(控制) { return 有效(控制) ? Object.fromEntries(簿.get(控制) ?? []) : null; },
    忘記(控制) { return 簿.delete(控制); },
    清理() { for (const 控制 of 簿.keys()) 有效(控制); },
  });
}
