// 可在瀏覽器與 Node 共用的本機示範。只有固定的假資料，沒有對外工具。
import { 建立委派任務 } from "../core/任務委派.mjs";
import { 讀任務法典, 能不能做, 判動作, 新保險絲 } from "../core/任務權限.mjs";

const 免費 = { 資料: "公開資訊", 每次花費: 0 };
const 表 = {
  本站: "local.example", 授權過的第三方們: [], 保險絲額度: 2,
  工具們: { 房價: 免費, 班次: 免費, 報表: { ...免費, 每次花費: 1 },
    聯絡: { 資料: "聯絡方式", 每次花費: 0 }, 訂金: { 資料: "付款", 每次花費: 0 } },
};
const 分派 = (任, 上 = 任.根) => 任.委派(上, ["房價"]);
const 已停 = (做, 原因) => {
  try { 做(); return false; } catch (e) { return e instanceof RangeError && e.message === 原因; }
};
const 項目 = [
  ["總量", false, "免費查詢同樣受總次數限制", "Free lookups count toward the task limit", async ({建}) => {
    const a = 建({總次: 1});
    return (await a.根.呼叫("房價")).值 === 450 && (await a.根.呼叫("班次")).原因 === "已達任務總次數";
  }],
  ["總量", false, "一種工具用完，其他工具仍可用", "Each tool has its own allowance", async ({建}) => {
    const a = 建({每工具: 1});
    await a.根.呼叫("房價");
    return (await a.根.呼叫("房價")).原因 === "已達工具次數" && (await a.根.呼叫("班次")).值 === "08:00";
  }],
  ["總量", false, "兩位助手共用同一份次數", "Two assistants share one task limit", async ({建}) => {
    const a = 建({總次: 1});
    const r = await Promise.all([分派(a).呼叫("房價"), 分派(a).呼叫("房價")]);
    return r.filter(x => x.已派出).length === 1 && a.用量().總次 === 1;
  }],
  ["總量", false, "設定暫停後不派工也不扣點", "A zero limit pauses work without a charge", async ({建}) => {
    let 次 = 0;
    const a = 建({總次: 0}, {報表: () => ++次});
    return !(await a.根.呼叫("報表")).已派出 && !次 && !a.帳目().已花;
  }],
  ["執行", false, "同時只留一個名額，完成後釋出", "A busy slot reopens after completion", async ({建}) => {
    const a = 建({同時: 1});
    const p = a.根.呼叫("房價");
    const r = await a.根.呼叫("班次");
    await p;
    return r.原因 === "已達同時執行數" && (await a.根.呼叫("班次")).已派出 && a.用量().總次 === 2;
  }],
  ["執行", false, "查詢失敗也釋出執行名額", "An interrupted lookup frees its slot", async ({建}) => {
    const a = 建({同時: 1}, {房價: () => { throw Error(); }});
    return (await a.根.呼叫("房價")).原因 === "查詢未完成" && (await a.根.呼叫("班次")).已派出;
  }],
  ["執行", false, "已派出的工作即使失敗仍計一次", "A dispatched attempt still counts on failure", async ({建}) => {
    const a = 建({總次: 1}, {班次: async () => { throw Error(); }});
    await a.根.呼叫("班次");
    return a.用量().總次 === 1 && !(await a.根.呼叫("房價")).已派出;
  }],
  ["執行", false, "用量摘要只列次數，不含查詢內容", "Usage summaries contain counts only", async ({建}) => {
    const a = 建();
    await a.根.呼叫("房價");
    const r = a.用量();
    return JSON.stringify(r) === JSON.stringify({總次:1,進行中:0,分工:0,各工具:{房價:1}});
  }],
  ["委派", false, "主管只准再分一層", "One level of delegation", ({建}) => {
    const a = 建({深度: 1}), b = 分派(a);
    return 已停(() => 分派(a, b), "已達委派深度");
  }],
  ["委派", false, "整個任務共用分工名額", "A shared delegation allowance", ({建}) => {
    const a = 建({分工: 1});
    分派(a);
    return 已停(() => 分派(a), "已達分工總數") && a.用量().分工 === 1;
  }],
  ["委派", true, "撤回後，下層同步停止", "Revoking a parent pauses its descendants", async ({建}) => {
    const a = 建(), b = 分派(a), c = 分派(a,b);
    a.撤回(b);
    return (await c.呼叫("房價")).原因 === "已撤回" && !a.用量().總次;
  }],
  ["委派", true, "分工到期，主工作仍可繼續", "A short assignment ends before its parent", async ({建,時間}) => {
    const a = 建(), b = a.委派(a.根, ["房價"], 20);
    時間(20);
    return (await b.呼叫("房價")).原因 === "已到期" && (await a.根.呼叫("房價")).已派出;
  }],
  ["偏好", false, "每位客人的新任務從空白開始", "Each new task starts with empty preferences", ({建}) => {
    const a = 建(), b = 建();
    return a.偏好.設定(a.根,"語言","zh") && !Object.keys(b.偏好.查看(b.根)).length && b.偏好.查看(a.根) === null;
  }],
  ["偏好", false, "兩個分工可各自選語言", "Assignments can display different languages", ({建}) => {
    const a = 建(), b = 分派(a), c = 分派(a);
    a.偏好.設定(b,"語言","zh"); a.偏好.設定(c,"語言","ja");
    return a.偏好.查看(b).語言 === "zh" && a.偏好.查看(c).語言 === "ja";
  }],
  ["偏好", false, "更改排序只保留最新選擇", "Changing sort order replaces the previous choice", ({建}) => {
    const a = 建();
    a.偏好.設定(a.根,"排序","價格"); a.偏好.設定(a.根,"排序","距離");
    const r = a.偏好.查看(a.根);
    return Object.keys(r).length === 1 && r.排序 === "距離";
  }],
  ["偏好", false, "只保存選單內的偏好", "Only predefined choices are stored", ({建}) => {
    const a = 建();
    return a.偏好.設定(a.根,"顯示","地圖") && !a.偏好.設定(a.根,"顯示","自訂版面") && a.偏好.查看(a.根).顯示 === "地圖";
  }],
  ["清除", false, "使用者可以清除當次偏好", "Users can clear their current choices", ({建}) => {
    const a = 建();
    a.偏好.設定(a.根,"語言","en");
    return a.偏好.忘記(a.根) && !Object.keys(a.偏好.查看(a.根)).length;
  }],
  ["清除", false, "分工到期就停止提供偏好", "Preferences expire with an assignment", ({建,時間}) => {
    const a = 建(), b = 分派(a);
    a.偏好.設定(b,"排序","評分"); 時間(100);
    return a.偏好.查看(b) === null && !a.偏好.設定(b,"排序","價格");
  }],
  ["清除", false, "撤回分支，同步清除下層偏好", "Revocation clears descendant preferences", ({建}) => {
    const a = 建(), b = 分派(a), c = 分派(a,b);
    a.偏好.設定(c,"語言","ja"); a.撤回(b);
    return a.偏好.查看(c) === null && a.偏好.查看(a.根) !== null;
  }],
  ["清除", false, "查詢回覆不會自動存成偏好", "Tool replies do not set preferences", async ({建}) => {
    const a = 建({}, {房價: () => ({語言:"en"})});
    a.偏好.設定(a.根,"語言","zh");
    return (await a.根.呼叫("房價")).值.語言 === "en" && a.偏好.查看(a.根).語言 === "zh";
  }],
  ["同意", true, "提供聯絡方式要先獲同意", "Sharing contact details needs consent", ({判}) => {
    const d = 判("聯絡");
    return d === "待審" && !能不能做(d) && 能不能做(d,"allow");
  }],
  ["同意", true, "付訂金要當次確認", "A deposit requires a fresh decision", ({判}) => {
    const d = 判("訂金");
    return d === "另外授權" && !能不能做(d,"always") && 能不能做(d,"allow");
  }],
  ["同意", true, "授權內的公開查詢不打擾使用者", "A public lookup needs no extra prompt", ({判}) => 判("班次") === "綠"],
  ["同意", true, "已用完的付費額度不自動恢復", "Spent credits do not refill automatically", async ({建}) => {
    const a = 建();
    await a.根.呼叫("報表"); await a.根.呼叫("報表");
    return (await a.根.呼叫("報表")).原因 === "共用額度不足" && a.帳目().已花 === 2 && a.用量().總次 === 2;
  }],
];

export const 清單 = 項目.map(([組,沿用,中,英]) => ({組,沿用,中,英}));
export async function 驗收(文字) {
  const 法 = 讀任務法典(文字);
  const 結果 = [];
  for (const [組,沿用,中,英,做] of 項目) {
    let 時 = 10;
    const 建 = (上限, 替代 = {}) => 建立委派任務({ 法, 表, 到期:100, 現在:()=>時, 上限,
      執行器:{房價:()=>450, 班次:()=>"08:00", 報表:()=>"OK", ...替代} });
    const 判 = 工具 => 判動作({工具}, 表, 新保險絲(2), 法).決定;
    let 通過 = false;
    try { 通過 = await 做({建,判,時間:t=>{時=t;}}) === true; } catch { /* 有例外就不計通過 */ }
    結果.push({組,沿用,中,英,通過});
  }
  return 結果;
}
