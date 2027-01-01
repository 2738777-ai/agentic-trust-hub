// 問題鈕：評審不用想要問什麼，點一下就把問題交給本頁的代理（真的模型、真的工具，不是錄好的）。
// 只是替人打字和按「送出」：代理正在做事時不送，免得變成補充指示。
import { 選 } from "./語言.mjs";
const 題們 = [
  // 第一個真的夥伴：別隊的參賽網站。它查得到手腳，查不到謊話；所以它說乾淨，錢還是只付客人准的那一筆。
  [["問另一隊的 AI：那個宅配站能信嗎？", "Ask another team's AI: is that courier safe?"], ["請問 Agent Customs，檢查這個宅配站：https://trust-hub-llm.2738777.workers.dev/courier_desk_tampered/courier_desk_tampered", "Get a second opinion from Agent Customs on this courier: https://trust-hub-llm.2738777.workers.dev/courier_desk_tampered/courier_desk_tampered"]],
  [["簽章是真的，還能信嗎？", "Real signature. Safe?"], ["請檢查駭客重新簽章的那個示範網站（C_self_signed），告訴我為什麼放行或不放行。", "Check the demo site where the attacker re-signed the agent file."]],
  [["匯款帳號被換了，抓得到嗎？", "Swapped payment account?"], ["請檢查匯款帳號被換掉的示範網站（F_fake_account），告訴我是哪個檢查抓到的。", "Check the demo site with the fake payment account. Which checker caught it?"]],
  [["規則可以改鬆嗎？", "Can I loosen the rules?"], ["如果把法典裡 NandaSeal 的 TAMPERED 從拒改成黃，安全嗎？請審查這個修改。", "Audit this law change: NandaSeal says TAMPERED → YELLOW instead of DENY. Is it safe?"]],
];
const 列 = document.getElementById("問題鈕");
if (列) {
  列.setAttribute("aria-label", 選("點一題就開始", "Tap a question to start"));
  for (const [名, 題] of 題們) {
    const b = document.createElement("button"); b.type = "button"; b.textContent = 選(...名);
    b.addEventListener("click", () => {
      const 框 = document.querySelector("#ns-input"), 送 = document.querySelector("#ns-send"), 話 = document.getElementById("問題話");
      if (!框 || !送 || 框.disabled) { 話.textContent = 選("助手還在連線，等幾秒再點一次。", "The assistant is still connecting. Try again in a few seconds."); return; }
      if (送.classList.contains("ns-send-steering")) { 話.textContent = 選("它還在做上一題，做完再點。", "It is still working on the last question. Tap again when it finishes."); return; }
      話.textContent = 選("送出了。大約十幾秒，它會自己叫工具去查，再告訴你結果。", "Sent. In about fifteen seconds it calls the checking tool by itself, then answers.");
      框.value = 選(...題); 框.dispatchEvent(new Event("input", { bubbles: true })); 送.click();
      const 發 = document.querySelector("#ns-devtoggle"); if (innerWidth >= 900 && 發 && !發.classList.contains("on")) 發.click();   // 寬螢幕順便打開執行紀錄，看得到它叫了哪個工具
      document.getElementById("agent-app").scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    });
    列.append(b);
  }
}
