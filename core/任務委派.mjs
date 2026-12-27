// 單一受信任程序內的委派。管理端保存任務與分工，只將分工.呼叫交給對應代理。
// 工具由管理端預先綁好工作、對象與整數點數。每次派工前沿用任務法典。
import { 新保險絲, 判動作, 能不能做 } from "./任務權限.mjs";
import { 建立用量, 建立偏好簿 } from "./任務邊界.mjs";

const 點數 = n => Number.isSafeInteger(n) && n >= 0 && n <= 1_000_000_000;
const 停 = 原因 => ({ 已派出: false, 原因 });

export function 建立委派任務({ 表, 法, 執行器, 到期, 現在 = Date.now, 上限, 等多久 = 30_000 }) {
  if (!點數(表.保險絲額度) || !Number.isSafeInteger(到期) || 到期 <= 0)
    throw new TypeError("請指定整數點數與到期時間");
  if (!Number.isSafeInteger(等多久) || 等多久 <= 0 || 等多久 > 2_147_483_647) throw new TypeError("等多久需為正整數毫秒");
  // 還沒做完的工作。太久沒回、或所屬分工被撤回，就不再等它，名額還回去；次數和點數不退。
  // 已經送出去的工作叫不回來，外面可能還在跑，這裡只是不再讓它卡住整個任務。
  const 在途 = new Set();
  const 計數 = 建立用量(上限);
  const 規則 = structuredClone(法);
  const 清單 = structuredClone(表);
  const 絲 = 新保險絲(清單.保險絲額度);
  const 工具箱 = new Map();
  for (const [名, 做] of Object.entries(執行器)) {
    const 項 = 清單.工具們[名];
    if (!Object.hasOwn(清單.工具們, 名) || !點數(項.每次花費) || typeof 做 !== "function")
      throw new TypeError("需在權限表明列工具及每次花費");
    工具箱.set(名, 做);
  }

  // 管理端持有節點。每個代理只能呼叫自己的分工，不能改表、調整點數或另開任務。
  const 節點 = new WeakMap();
  function 狀態(分工) {
    const 時間 = 現在();
    if (!Number.isSafeInteger(時間)) return "時間不明";
    for (let 層 = 分工; 層; 層 = 層.上層) {
      if (層.撤回) return "已撤回";
      if (時間 >= 層.期限) return "已到期";
    }
    return "";
  }

  const 偏好 = 建立偏好簿(節點, 狀態);
  function 建立(上層, 工具, 期限) {
    const 深度 = 上層 ? 上層.深度 + 1 : 0;
    if (上層) 計數.加分工(深度);
    const 分工 = { 上層, 工具, 期限, 深度, 撤回: false };
    async function 呼叫(名) {
      const 原因 = 狀態(分工);
      if (原因) return 停(原因);
      if (!工具.has(名)) return 停("未授權此工具");
      const 項 = 清單.工具們[名];
      // 只有管理端登記的固定公開查詢可自動執行。聯絡方式與付款保留原審核流程。
      if (項.資料 !== "公開資訊") return 停("需另行審核");
      const 試算 = { ...絲 };
      const { 決定 } = 判動作({ 工具: 名, 對象: 項.對象 ?? 清單.本站 }, 清單, 試算, 規則);
      if (!能不能做(決定)) {
        if (試算.燒斷 && 項.每次花費 > 0) {
          絲.燒斷 = true;
          return 停("共用額度不足");
        }
        return 停("法典未放行");
      }
      // 先同步記帳才交給工具。派出後即使結果不明也不自動退點，避免重複使用。
      const 是助手 = 上層 !== null;
      const 限制 = 計數.領取(名, 是助手);
      if (限制) return 停(限制);
      絲.已花 = 試算.已花;
      let 還了 = false, 別等;
      const 件 = { 分工, 還() { if (!還了) { 還了 = true; 計數.結束(是助手); } }, 放() { this.還(); 別等(new Error("不再等")); } };
      const 等到不等 = new Promise((_, 壞) => { 別等 = 壞; });
      const 鐘 = setTimeout(() => 件.放(), 等多久);
      在途.add(件);
      try {
        const 值 = await Promise.race([工具箱.get(名)(), 等到不等]);
        const 結束 = 狀態(分工);
        return 結束 ? { 已派出: true, 原因: 結束 } : { 已派出: true, 值 };
      } catch {
        return { 已派出: true, 原因: 狀態(分工) || "查詢未完成" };
      } finally {
        clearTimeout(鐘);
        在途.delete(件);
        件.還();
      }
    }
    const 控制 = Object.freeze({ 呼叫 });
    節點.set(控制, 分工);
    return 控制;
  }

  const 根 = 建立(null, new Set(工具箱.keys()), 到期);
  return Object.freeze({
    根,
    委派(來源, 名單, 期限) {
      const 父 = 節點.get(來源);
      if (!父 || 狀態(父)) throw new Error("來源任務已不可用");
      const 截止 = 期限 === undefined ? 父.期限 : 期限;
      const 工具 = new Set(名單);
      if (!Array.isArray(名單) || !工具.size || [...工具].some(名 => !父.工具.has(名)))
        throw new Error("只能分配上層已有的工具");
      if (!Number.isSafeInteger(截止) || 截止 > 父.期限 || 截止 <= 現在())
        throw new Error("分工期限必須在上層期限內");
      return 建立(父, 工具, 截止);
    },
    撤回(來源) {
      const 分工 = 節點.get(來源);
      if (!分工 || 分工.撤回) return false;
      分工.撤回 = true;
      for (const 件 of [...在途]) if (狀態(件.分工)) 件.放();
      偏好.清理();
      return true;
    },
    偏好,
    用量: 計數.摘要,
    帳目: () => ({ ...絲 }),
  });
}
