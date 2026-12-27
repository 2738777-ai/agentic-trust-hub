import { 是英文, 選 } from "./語言.mjs";
import { 民宿題, 跑民宿題 } from "./民宿範例題.mjs";

const 區 = document.getElementById("guesthouse");
const 加 = (父, 標, 類, 字) => {
  const e = document.createElement(標);
  e.className = 類;
  e.textContent = 字;
  父.append(e);
  return e;
};
const 名 = {
  綠: ["可執行", "Allow"], 黃: ["執行並記錄", "Log & allow"], 待審: ["先問你", "Ask first"],
  另外授權: ["另行授權", "Get approval"], 拒: ["不執行", "Stop"],
};
const 判語 = 碼 => 名[碼] ? 選(...名[碼]) : 選("未知", "Unknown");

async function 啟動() {
  const 回應 = await fetch(選("core/任務權限法典.txt", "core/任務權限法典.en.txt"), { cache: "no-store" });
  if (!回應.ok) throw Error("Permission rules unavailable");
  const 法典 = await 回應.text();
  加(區, "div", "民宿標", 選("民宿情境  /  6 道範例題", "GUESTHOUSE  /  6 EXAMPLES"));
  加(區, "h2", "", 選("你准 AI 做到哪一步？", "How far can the agent go?"));
  加(區, "p", "", 選("切換授權，看看第 3、4 題怎麼變。", "Switch permissions and watch questions 3 and 4."));
  const 開關 = 加(區, "div", "授權切換", "");
  const 狀態 = 加(區, "div", "授權結果", "");
  狀態.setAttribute("role", "status");
  const 表 = 加(區, "div", "民宿題目", "");
  const 鈕們 = [選("只查公開資訊", "Public info only"), 選("也准填表", "Allow form filling")].map((字, i) => {
    const 鈕 = 加(開關, "button", "", 字);
    鈕.type = "button";
    鈕.onclick = () => 顯示(i);
    return 鈕;
  });
  const 列 = 民宿題.map((題, i) => {
    const 框 = 加(表, "details", "", "");
    const 頭 = 加(框, "summary", "", "");
    加(頭, "span", "題碼", String(i + 1).padStart(2, "0"));
    加(頭, "span", "動作名", 選(...題.動作));
    const 判 = 加(頭, "b", "", "");
    加(框, "p", "客人", 是英文 ? 題.原文 : 題.中文);
    if (!是英文) 加(框, "p", "原文", 題.原文).lang = "en";
    const 對照 = 加(框, "p", "核對", "");
    return { 判, 對照 };
  });
  function 顯示(i) {
    const 答 = 跑民宿題(法典, i);
    鈕們.forEach((e, j) => e.setAttribute("aria-pressed", String(i === j)));
    const 合 = 答.filter(x => x.符合).length;
    const 界線 = i ? 選("可以預填，送出聯絡資料前要先問。", "Fill the form. Ask before sending contact details.")
      : 選("只能查公開資料，不能填表。", "Read public information. Do not fill forms.");
    狀態.textContent = 界線 + " " + 合 + "/" + 答.length + 選(" 符合預期", " match expectations");
    答.forEach(({ 決定, 符合 }, j) => {
      const { 判, 對照 } = 列[j];
      判.className = 符合 ? "判" + 決定 : "不合";
      判.textContent = (符合 ? "" : "⚠ ") + 判語(決定);
      const 期 = 判語(民宿題[j].預期[i]);
      對照.textContent = 選("預期", "Expected") + " · " + 期 + " / " + 選("實際", "Actual") + " · " + 判語(決定);
    });
  }
  顯示(0);
  加(區, "p", "註解", 選("點開看原題。題目來自 Tidewhistle 民宿範例。每題由我們挑一個動作，設定預期結果，再用任務法典即時判定。只測權限，不測 AI 讀題，不會真的訂房。這組另計，不列入 1,239 題。", "Expand a row for the original Tidewhistle question. We label one action per question and set the expected outcome. The permission rules run locally. No AI interpretation or real bookings. Separate from the 1,239 questions."));
  區.hidden = false;
  if (location.hash === "#guesthouse") 區.scrollIntoView();
}

啟動().catch(() => {
  區.textContent = 選("民宿題未執行，請重新載入。", "Guesthouse checks did not run. Please reload.");
  區.hidden = false;
});
