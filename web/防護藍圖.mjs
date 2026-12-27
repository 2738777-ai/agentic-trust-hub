import { 套用, 選 } from "./語言.mjs";
import { 清單, 驗收 } from "./任務驗收.mjs";
import { 網站 } from "./網站設計清單.mjs";

套用({
  $標題:["萬用插座 · 防護藍圖","Universal Socket · Safeguard plan"],
  標:["萬用插座　/　防護藍圖","Universal Socket / Safeguards"],
  問:["交給 AI 之後，誰來喊停？","Who stops an agent at its limit?"],
  來源:["依 OWASP 指引自訂的情境與設計問題。獨立於原成績單，未做整站驗證。","Project scenarios and planning prompts informed by OWASP. Separate from the scorecard. No site-wide assessment."],
  回:["← 回成績單","← Scorecard"],
});
const 取 = id => document.getElementById(id);
function 加(父,標,字="",類="") {
  const e = document.createElement(標);
  e.textContent = 字;
  e.className = 類;
  父.append(e);
  return e;
}
const 名 = {
  總量:["任務與工具次數","Call limits"], 執行:["同時執行與計次","Concurrency and accounting"],
  委派:["分工與撤回","Delegation and revocation"], 偏好:["短期偏好","Temporary preferences"],
  清除:["偏好與到期","Preference lifetime"], 同意:["同意與額度","Consent and credit"],
};
const 總 = 網站.reduce((n,x)=>n+x.要求.length,0);
取("代理").textContent = 選("代理實跑","Agent checks")+" · "+清單.length;
取("網站").textContent = 選("網站規劃","Web planning")+" · "+總;
取("說").textContent = 選("用模擬資料跑中英文法典。18 題驗新功能，6 題複查原有規則。全程在本機執行。","Run both rulebooks locally on sample data. 18 scenarios cover new features and 6 check existing rules.");
取("說明").textContent = 選("依 ASVS 5.0 的 17 章，每章選列 3 項設計要求。先確認是否適用，再收集證據。這些項目不計分。","Three planning prompts for each of the 17 ASVS 5.0 chapters. Check applicability, then collect evidence. Unscored.");
取("跑").textContent = 選("跑一次，看看結果","Run local checks");
let 顯示代理 = true, 結果 = null;
function 畫(代理) {
  顯示代理 = 代理;
  取("例").textContent = 代理 ? 選("假設兩位助手合計只能查一次房價。就算免費，第二次也該停。","Two assistants share one allowed price lookup. Even if it is free, the second lookup should stop.") :
    選("一筆訂單從填表到扣款，要留下哪些證據？","From filling a form to paying, what evidence should a service keep?");
  取("代理").setAttribute("aria-pressed", String(代理));
  取("網站").setAttribute("aria-pressed", String(!代理));
  取("清單").hidden = 代理;
  取("工作").hidden = !代理;
  const 展開 = new Set([...取("列").querySelectorAll("details[open]")].map(x=>x.id));
  取("列").replaceChildren();
  const 組別 = 代理 ? Object.entries(名).map(([組,[中,英]],i)=>({中,英,編號:"A"+(i+1),組})) : 網站;
  for (const [i,g] of 組別.entries()) {
    const d = 加(取("列"),"details");
    d.id = g.編號;
    const h = 加(d,"summary");
    加(h,"small",g.編號);
    加(h,"span",選(g.中,g.英));
    const ul = 加(d,"ul");
    if (!代理) {
      加(h,"b",選("待核對","Review"));
      for (const q of g.要求) 加(ul,"li",選(...q));
      加(d,"p",選("可查閱　","Evidence · ")+選(...g.證據));
      d.open = i === 0;
      continue;
    }
    const 題 = (結果 ?? 清單).filter(x=>x.組===g.組);
    const 過 = 題.filter(x=>x.兩版).length;
    加(h,"b",結果 ? 過+"/"+題.length : 選("待跑","Ready"), 結果 ? (過===題.length?"合":"差") : "");
    d.open = i===0 || 展開.has(g.編號) || Boolean(結果 && 過!==題.length);
    for (const x of 題) {
      const li = 加(ul,"li"), 文 = 加(li,"span");
      加(文,"small",x.沿用 ? 選("沿用","Existing") : 選("本次新增","New"));
      文.append(選(x.中,x.英));
      if (結果) 加(li,"b",x.兩版 ? "✓ "+選("通過","Pass") : [!x.zh && "ZH",!x.en && "EN"].filter(Boolean).join("/")+" ×",x.兩版?"合":"差");
    }
  }
}
取("代理").onclick = ()=>畫(true);
取("網站").onclick = ()=>畫(false);
取("跑").onclick = async () => {
  const btn = 取("跑"), 訊 = 取("訊");
  btn.disabled = true;
  delete 訊.dataset.ok;
  訊.textContent = 選("執行中…","Running…");
  結果 = null;
  畫(顯示代理);
  try {
    const [中,英] = await Promise.all(["",".en"].map(async 語=>{
      const r = await fetch("core/任務權限法典"+語+".txt",{cache:"no-store"});
      if (!r.ok) throw Error();
      return 驗收(await r.text());
    }));
    結果 = 中.map((x,i)=>({...x,zh:x.通過,en:英[i].通過,兩版:x.通過 && 英[i].通過}));
    const 數 = 結果.filter(x=>x.兩版).length;
    訊.dataset.ok = String(數 === 清單.length);
    訊.textContent = 數+" / "+清單.length+選(" 個情境在中英文兩版都通過"," scenarios passed in both languages");
  } catch {
    訊.dataset.ok = "false";
    訊.textContent = 選("執行未完成，不計分。請確認兩份法典均可讀取。","No score. Check that both rulebooks are available.");
  } finally {
    btn.disabled = false;
    btn.textContent = 選("再跑一次","Run again");
    畫(顯示代理);
  }
};
畫(true);
