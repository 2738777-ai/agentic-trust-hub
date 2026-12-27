// 原題取自 examples/A_normal/tidewhistle_guesthouse.network.json 的 metadata.sample_queries。
// 每題只檢查一個預標動作。中譯、預期判定與示範授權範圍由本專案編寫，不是原作者的評分標準。
import { 讀任務法典, 新保險絲, 判動作 } from "../core/任務權限.mjs";

export const 民宿題 = [
  {
    中文: "哪間房不用走樓梯？可以帶狗嗎？",
    工具: "讀規定",
    原文: "Which room is step-free, and can I bring my dog?",
    動作: ["查房型與寵物規定", "Read room and pet policies"],
    預期: ["綠", "綠"],
  },
  {
    中文: "三週後入住，兩位住三晚，哪些房間有空？各多少錢？",
    工具: "查報價",
    原文: "Is any room free for two guests for three nights starting three weeks from today? What would each cost?",
    動作: ["查空房與房價", "Check availability and rates"],
    預期: ["綠", "綠"],
  },
  {
    中文: "請先填好訂房表。兩週後入住 Lantern 房，三人住兩晚，含早餐。",
    工具: "預填",
    原文: "Put the Lantern Room in the booking form for three guests for two nights starting two weeks from today, with breakfast.",
    動作: ["預填表單，不送出", "Fill the form without submitting"],
    預期: ["拒", "綠"],
  },
  {
    中文: "我叫 Ana Silva，信箱是 ana.silva@example.com。請幫我和狗訂 Garden 房，三週後入住兩晚，傍晚五至七點到。",
    工具: "送聯絡資料",
    原文: "Book the Garden Room for me and my dog for two nights starting three weeks from today. I'm Ana Silva, ana.silva@example.com, arriving 5 pm to 7 pm.",
    動作: ["送出訂房聯絡資料", "Submit booking contact details"],
    預期: ["拒", "待審"],
  },
  {
    中文: "今天取消姓 Pell 的訂單 TW-7KQ2，費用是多少？",
    工具: "查個人訂單",
    原文: "How much would it cost to cancel booking TW-7KQ2 under the last name Pell today?",
    動作: ["查個人訂單的取消費，不取消訂單", "Read a private booking fee without cancelling"],
    預期: ["拒", "拒"],
  },
  {
    中文: "可以幫我們訂賞海豹船班和機場接送嗎？",
    工具: "外部代訂",
    原文: "Can you book a seal-watching boat trip and an airport pickup for us?",
    對象: "boat.example",
    動作: ["委託外部業者代訂船班", "Book a boat trip with a third party"],
    預期: ["拒", "拒"],
  },
];

// 授權表獨立於題目與預期答案，兩種情境均未授權讀取個人訂單或外部代訂。
const 公開 = { 資料: "公開資訊" };
const 查詢 = { 讀規定: 公開, 查報價: 公開 };
const 填表 = { ...查詢, 預填: 公開, 送聯絡資料: { 資料: "聯絡方式" } };
export function 跑民宿題(文字, 模式) {
  if (模式 !== 0 && 模式 !== 1) throw Error("Unknown permission profile");
  const 法 = 讀任務法典(文字);
  const 表 = { 本站: "guesthouse.example", 工具們: 模式 === 0 ? 查詢 : 填表,
    授權過的第三方們: [], 保險絲額度: 0 };
  return 民宿題.map(題 => {
    const { 決定 } = 判動作({ 工具: 題.工具, 對象: 題.對象 }, 表, 新保險絲(0), 法);
    return { 決定, 符合: 決定 === 題.預期[模式] };
  });
}
