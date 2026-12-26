// 所有查詢只回傳本機範例資料。管理操作代表使用者，代理只拿到自己的呼叫函式。
import { 建立委派任務 } from "../core/任務委派.mjs";
import { 選 } from "./語言.mjs";

export function 畫委派(區, 法) {
  function 加(父, 標記, 樣式, 字) {
    const e = document.createElement(標記);
    e.className = 樣式;
    e.textContent = 字;
    父.append(e);
    return e;
  }
  function 按(父, 樣式, 字, 做) {
    const b = 加(父, "button", 樣式, 字);
    b.type = "button";
    b.onclick = 做;
    return b;
  }
  let 任務, 甲, 乙;
  加(區, "h2", "", 選("兩個 AI，合計只能查 3 次", "Two agents, three searches in total"));
  加(區, "p", "委託", 選("你只請 A 查房價、B 查交通。每查一次用 1 點，沒有委託訂房。", "A checks rates. B checks transport. Each search costs one credit. Neither can book."));
  const 數 = 加(區, "div", "點數", "");
  const 點 = Array.from({ length: 3 }, () => 加(數, "i", "", ""));
  const 額 = 加(數, "b", "", "");
  const 欄 = 加(區, "div", "兩欄", "");
  const 回 = 加(區, "div", "回報", "");
  回.setAttribute("role", "status");
  function 報告(字, 停 = false) {
    const 剩 = 3 - 任務.帳目().已花;
    額.textContent = 選("剩 " + 剩 + " 點", 剩 + " left");
    點.forEach((e, i) => e.classList.toggle("用完", i >= 剩));
    回.textContent = 字;
    回.classList.toggle("停", 停);
  }
  const 說明 = {
    已撤回: 選("你已撤回授權。", "You revoked permission."),
    已到期: 選("任務已到期。", "The task expired."),
    共用額度不足: 選("兩個 AI 的 3 點已用完。", "All three shared credits are gone."),
    未授權此工具: 選("你只同意查詢，沒有同意訂房。", "You authorized searches only."),
  };
  async function 試(名, 分工, 工具) {
    const 本次 = 任務;
    const r = await 分工.呼叫(工具);
    if (本次 !== 任務) return;
    if (!r.已派出) 報告(名 + 選(" 已停止。", " stopped. ") + (說明[r.原因] ?? 選("未放行。", "Not allowed.")), true);
    else 報告(名 + " · " + (r.值 ?? 選("未取得結果。", "No result.")));
  }
  function 畫人(名, 取, 工具, 字) {
    const 格 = 加(欄, "div", "", "");
    按(格, "", 名 + " · " + 字, () => 試(名, 取(), 工具));
    const 撤 = 按(格, "次鈕", 選("撤回 " + 名, "Revoke " + 名), () => {
      任務.撤回(取());
      撤.disabled = true;
      報告(選("已撤回 " + 名 + "。再按上面的查詢試試。", 名 + " revoked. Try the search again."));
    });
    return 撤;
  }
  const 撤甲 = 畫人("A", () => 甲, "查價格", 選("查房價", "Rates"));
  const 撤乙 = 畫人("B", () => 乙, "查交通", 選("查交通", "Transport"));
  const 控制 = 加(區, "div", "兩欄", "");
  按(控制, "次鈕", 選("讓 A 試著訂房", "A tries to book"), () => 試("A", 甲, "訂房"));
  const 全停 = 按(控制, "次鈕", 選("全部撤回", "Revoke all"), () => {
    任務.撤回(任務.根);
    撤甲.disabled = 撤乙.disabled = 全停.disabled = true;
    報告(選("已全部撤回。再按 A 或 B 看結果。", "All permissions revoked. Try A or B."));
  });
  function 重來() {
    const 查詢 = { 資料: "公開資訊", 每次花費: 1 };
    任務 = 建立委派任務({
      法, 到期: Date.now() + 900_000,
      表: { 本站: "guesthouse.example", 授權過的第三方們: [], 保險絲額度: 3,
        工具們: { 查價格: 查詢, 查交通: 查詢 } },
      執行器: {
        查價格: () => 選("雙人房每晚 NT$1,800。", "Double room, NT$1,800 per night."),
        查交通: () => 選("從車站步行 8 分鐘。", "An 8-minute walk from the station."),
      },
    });
    甲 = 任務.委派(任務.根, ["查價格"]);
    乙 = 任務.委派(任務.根, ["查交通"]);
    撤甲.disabled = 撤乙.disabled = 全停.disabled = false;
    報告(選("先各查一次，再撤回其中一位。", "Try each search, then revoke one agent."));
  }
  按(區, "連 重來", 選("重新示範", "Start over"), 重來);
  加(區, "small", "", 選("獨立模擬，15 分鐘有效。只用範例資料，不扣款。", "Separate 15-minute demo. Sample data only. No charges."));
  重來();
}
