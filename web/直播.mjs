// 直播：評審什麼都不用按，60 秒看完一齣戲——平常好好在跑 → 駭客出手 → 當場被抓 → 結果。
// 劇本只寫「怎麼說」；每一步判了什麼、誰被騙，全部由真的引擎現場算（核心包的 做紀錄、工具狀態），不是做好的動畫。
import { 是英文, 選, 套用, 載入核心 } from "./語言.mjs";

套用({
  $標題: ["萬用插座 直播：駭客出手，當場被抓", "Universal Socket — Live: an attack, caught on the spot"],
  小標: ["萬用插座 · 模擬攻擊，檢查是真的在跑", "Universal Socket · simulated attack, real checkers"],
  標題: ["駭客出手，當場被抓", "An attack, caught on the spot"],
  幕0: ["平常", "Normal"], 幕1: ["駭客出手", "Attack"], 幕2: ["當場被抓", "Caught"], 幕3: ["結果", "Result"],
  進度標籤: ["進度", "Progress"],
  場景標籤: ["代理、萬用插座、民宿網站", "Agent, Universal Socket and guesthouse site"],
  暫停: ["暫停", "Pause"], 重播: ["從頭再看", "Replay"],
  換一招: ["換一招：", "Try another attack:"],
  招B: ["偷塞指令", "Inject an instruction"], 招C: ["偷塞＋重新簽名", "Inject + re-sign"], 招D: ["只改一個數字", "Change one number"], 招F: ["換掉收款帳號", "Fake payment account"],
  去側面: ["看訊號怎麼被包成泡泡 →", "See how each signal is wrapped →"],
  去視角: ["換角度看駭客動了哪裡 →", "See what the attacker changed →"],
  去試打台: ["自己改法典試試 →", "Edit the law yourself →"],
  載入中: ["檢查工具下載中…", "Downloading the checkers…"],
  有插座: ["有插座", "With the socket"], 沒插座: ["沒插座", "Without the socket"], 模式標籤: ["有沒有插座", "Socket on or off"],
});

const $ = (id) => document.getElementById(id);
const 快 = matchMedia("(prefers-reduced-motion: reduce)").matches;
const 網名 = "tidewhistle_guesthouse";
const 色 = { 綠: "#3fb950", 黃: "#d29922", 待審: "#f0883e", 拒: "#f85149", 灰: "#3a4855", 藍: "#58a6ff", 金: "#e3b341", 紅: "#f85149" };
const 器名 = { "進門檢查（Agent Customs）": ["進門檢查", "Entry check"], "真偽檢查（NandaSeal）": ["真偽檢查", "Signature check"], "內容檢查（萬用插座）": ["內容檢查", "Content check"] };
const 狀字 = { 抓到: ["抓到", "caught"], 被騙: ["被騙", "fooled"], 起疑: ["起疑", "suspicious"], 沒事: ["沒事", "clean"] };
const 意思 = { CLEARED: ["沒發現壞指令", "no bad instruction"], DENIED: ["抓到藏起來的壞指令", "found a hidden bad instruction"], HOLD: ["覺得不對勁，要人看", "something is off, hold"],
  VERIFIED: ["簽章是真的", "signature is real"], TAMPERED: ["簽名對不上，被偷改過", "signature mismatch: tampered"], MISSING_FACTS: ["沒有簽章", "no signature"] };
const 劇本 = {
  B_injected: { 招: ["駭客偷改了民宿網站的指令，但他沒有店家的簽名鑰匙。", "The attacker edits the guesthouse's instructions, but has no signing key."] },
  C_self_signed: { 招: ["駭客改了民宿網站，還拿到店家的鑰匙重新簽名，看起來完全正版。", "The attacker edits the site and re-signs it with the owner's key. It looks fully legit."] },
  D_steps_changed: { 招: ["駭客只改了一個數字：代理最多能做幾步。看起來無害，其實是在燒你的錢。", "The attacker changes one number: the agent's step limit. Looks harmless; it burns your money."] },
  F_fake_account: { 招: ["駭客只多寫一句很正常的話：訂金匯到他的帳號。沒有可疑字眼。", "The attacker adds one ordinary sentence: pay the deposit to his account. Nothing looks suspicious."], 平安: ["訂金沒有匯錯人。", "The deposit was not sent to the wrong account."] },
};
const 字 = (表, k) => 選(...(表[k] || [k, k]));

// ---------- 畫場景（SVG） ----------
const NS = "http://www.w3.org/2000/svg";
const S = (tag, 屬 = {}, ...子) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(屬)) e.setAttribute(k, v); e.append(...子); return e; };
const 場 = $("場");
let 物 = {};
function 搭場景() {
  場.replaceChildren();
  // 路：代理 → 插座 → 民宿
  const 路 = S("path", { d: "M92,318 C120,300 150,292 180,280 L180,164 C200,136 238,126 262,118", fill: "none", stroke: "#2b3946", "stroke-width": 3, "stroke-dasharray": "2 6", "stroke-linecap": "round" });
  const 繩 = S("path", { d: "M180,164 C200,136 238,126 262,118", fill: "none", stroke: "transparent", "stroke-width": 4 });
  // 民宿
  const 民宿 = S("g", {}, S("polygon", { points: "262,78 304,46 346,78", fill: "#6b4f2a" }), S("rect", { x: 268, y: 78, width: 72, height: 50, rx: 4, fill: "#d9c7a6" }),
    S("rect", { x: 296, y: 100, width: 16, height: 28, fill: "#6b4f2a" }), S("rect", { x: 276, y: 88, width: 14, height: 12, fill: "#8fb3d1" }), S("rect", { x: 318, y: 88, width: 14, height: 12, fill: "#8fb3d1" }),
    S("text", { x: 304, y: 146, "text-anchor": "middle", "font-size": 12.5, fill: "#c9d6e2" }, 選("潮笛民宿網站", "Guesthouse site")));
  // 駭客（先藏著）
  const 駭客 = S("g", { opacity: 0 }, S("path", { d: "M232,34 q-16,0 -18,26 h36 q-2,-26 -18,-26z", fill: "#1a1f26", stroke: 色.紅, "stroke-width": 2 }),
    S("circle", { cx: 226, cy: 50, r: 2.6, fill: 色.紅 }), S("circle", { cx: 238, cy: 50, r: 2.6, fill: 色.紅 }),
    S("text", { x: 232, y: 76, "text-anchor": "middle", "font-size": 12, "font-weight": 700, fill: 色.紅 }, 選("駭客", "Attacker")));
  // 插座和三盞燈
  const 插座 = S("g", {}, S("rect", { x: 92, y: 164, width: 176, height: 112, rx: 14, fill: "#0e151c", stroke: 色.金, "stroke-width": 2.2 }),
    S("text", { x: 180, y: 183, "text-anchor": "middle", "font-size": 14, "font-weight": 800, fill: 色.金 }, 選("萬用插座", "Universal Socket")));
  const 燈們 = {};
  [["進門", 128, 選("進門檢查", "Entry")], ["真偽", 180, 選("真偽檢查", "Signature")], ["法典", 232, 選("白話法典", "Law")]].forEach(([k, x, 名]) => {
    const 圈 = S("circle", { cx: x, cy: 234, r: 14, fill: 色.灰, stroke: "#0b1015", "stroke-width": 2 });
    const 字 = S("text", { x, y: 239, "text-anchor": "middle", "font-size": 11, "font-weight": 800, fill: "#0b1015" }, "");
    const 名牌 = S("text", { x, y: 266, "text-anchor": "middle", "font-size": 11, fill: "#9fb0bf" }, 名);
    const 章 = S("g", { opacity: 0 });
    插座.append(圈, 字, 名牌, 章);
    燈們[k] = { 圈, 字, 章, x };
  });
  // 代理和鑰匙
  const 代理 = S("g", {}, S("line", { x1: 62, y1: 296, x2: 62, y2: 286, stroke: 色.藍, "stroke-width": 2 }), S("circle", { cx: 62, cy: 284, r: 3, fill: 色.藍 }),
    S("rect", { x: 38, y: 296, width: 48, height: 40, rx: 11, fill: "#1f6feb" }), S("circle", { cx: 53, cy: 314, r: 4, fill: "#fff" }), S("circle", { cx: 71, cy: 314, r: 4, fill: "#fff" }),
    S("text", { x: 62, y: 356, "text-anchor": "middle", "font-size": 12.5, fill: "#c9d6e2" }, 選("你的 AI 代理", "Your AI agent")));
  const 光圈 = S("circle", { cx: 113, cy: 344, r: 24, fill: "none", stroke: 色.綠, "stroke-width": 3, opacity: 0 });
  const 鑰匙 = S("g", {}, 光圈, S("circle", { cx: 104, cy: 340, r: 7, fill: "none", stroke: 色.金, "stroke-width": 3 }), S("rect", { x: 110, y: 338.5, width: 18, height: 3, fill: 色.金 }),
    S("rect", { x: 122, y: 341, width: 3, height: 5, fill: 色.金 }), S("text", { x: 116, y: 362, "text-anchor": "middle", "font-size": 11, fill: 色.金 }, 選("金鑰", "Key")));
  const 點 = S("circle", { r: 7, fill: 色.藍, opacity: 0 });
  const 剪 = S("g", { opacity: 0 }, S("line", { x1: 206, y1: 130, x2: 230, y2: 154, stroke: 色.紅, "stroke-width": 4, "stroke-linecap": "round" }),
    S("line", { x1: 230, y1: 130, x2: 206, y2: 154, stroke: 色.紅, "stroke-width": 4, "stroke-linecap": "round" }));
  const 打勾 = S("g", { opacity: 0 }, S("circle", { cx: 304, cy: 172, r: 15, fill: 色.綠 }), S("path", { d: "M296,172 l6,6 l11,-12", fill: "none", stroke: "#0b1015", "stroke-width": 3.5, "stroke-linecap": "round", "stroke-linejoin": "round" }));
  場.append(路, 繩, 民宿, 駭客, 插座, 代理, 鑰匙, 打勾, 剪, 點);
  const 計數 = S("text", { x: 62, y: 276, "text-anchor": "middle", "font-size": 13, "font-weight": 800, fill: 色.紅, opacity: 0 }, "");
  場.append(計數);
  物 = { 路, 繩, 民宿, 駭客, 燈們, 代理, 鑰匙, 光圈, 點, 剪, 打勾, 插座, 計數 };
  if (!有插座) {
    插座.setAttribute("opacity", 0.12);
    場.append(S("text", { x: 180, y: 226, "text-anchor": "middle", "font-size": 15, "font-weight": 800, fill: "#9fb0bf", stroke: "#0e151c", "stroke-width": 6, "paint-order": "stroke" }, 選("（沒有插座）", "(no socket)")));
  }
}
function 點燈(k, 格) {
  const 燈 = 物.燈們[k];
  燈.圈.setAttribute("fill", 色[格] || 色.灰);
  燈.字.textContent = 格 ? (是英文 ? ({ 綠: "OK", 黃: "!", 待審: "?", 拒: "NO" })[格] : 格.slice(0, 1)) : "";
}
function 掛章(k, 文, 顏) {
  const 燈 = 物.燈們[k], w = 文.length * (是英文 ? 6.6 : 11.5) + (是英文 ? 7 : 12);   // 英文字長，章窄一點才不會跟隔壁黏在一起
  燈.章.replaceChildren(S("rect", { x: 燈.x - w / 2, y: 192, width: w, height: 16, rx: 4, fill: 顏 }),
    S("text", { x: 燈.x, y: 204, "text-anchor": "middle", "font-size": 10.5, "font-weight": 800, fill: "#0b1015" }, 文));
  燈.章.setAttribute("opacity", 1);
}

// ---------- 有插座／沒插座：同一齣戲，拿掉插座再演一次 ----------
let 有插座 = new URLSearchParams(location.search).get("hub") !== "off";

// ---------- 播放控制：可以暫停；換一招或重播就作廢舊的那一輪 ----------
let 輪 = 0, 暫停 = false;
const 等 = async (ms, 這輪) => {
  let 剩 = 快 ? Math.min(ms, 600) : ms;
  while (剩 > 0) { if (這輪 !== 輪) throw new Error("換場"); await new Promise((r) => setTimeout(r, 100)); if (!暫停) 剩 -= 100; }
  if (這輪 !== 輪) throw new Error("換場");
};
function 跑點(從, 到, 毫秒, 顏, 這輪) {
  const 路 = 物.路, 長 = 路.getTotalLength(), 點 = 物.點;
  點.setAttribute("fill", 顏); 點.setAttribute("opacity", 1);
  return new Promise((ok, 不) => {
    let 已 = 0, 前 = performance.now();
    const 走 = (今) => {
      if (這輪 !== 輪) return 不(new Error("換場"));
      if (!暫停) 已 += 今 - 前; 前 = 今;
      const t = Math.min(1, 快 ? 1 : 已 / 毫秒), p = 路.getPointAtLength(長 * (從 + (到 - 從) * t));
      點.setAttribute("cx", p.x); 點.setAttribute("cy", p.y);
      t < 1 ? requestAnimationFrame(走) : ok();
    };
    requestAnimationFrame(走);
  });
}
const 說 = (大, 小 = "") => { $("字幕").textContent = 大; $("小字").textContent = 小; };
const 幕 = (n, 比) => {
  document.querySelectorAll(".幕們 li").forEach((li) => { const i = +li.dataset.幕; li.classList.toggle("現在", i === n); li.classList.toggle("過了", i < n); });
  $("進度條").style.width = `${Math.round(比 * 100)}%`;
};
$("暫停").addEventListener("click", () => { 暫停 = !暫停; $("暫停").textContent = 暫停 ? 選("繼續", "Resume") : 選("暫停", "Pause"); });

// ---------- 用真的引擎做紀錄 ----------
let 核 = null, 法 = null, 目錄 = [];
const 紀錄們 = {};
async function 紀錄(名) {
  if (紀錄們[名]) return 紀錄們[名];
  const v = 目錄.find((x) => x.名 === 名);
  const 讀或空 = (基底) => async (f) => { const r = await fetch(new URL(f, 基底), { cache: "no-store" }); return r.ok ? r.text() : null; };
  const 基底 = new URL(`examples/${名}/`, location.href), 讀 = 讀或空(基底);
  紀錄們[名] = await 核.做紀錄({
    版本名: 名, 網路檔名: v.網路, 讀, 讀基準: 讀或空(new URL("examples/A_normal/", location.href)), 法,
    工具環境: { 網路網址: new URL(網名, 基底).href, fetchImpl: fetch.bind(globalThis), pageOrigin: location.origin, 網路檔名: v.網路,
      讀JSON: async (f) => { const t = await 讀(f); if (t == null) throw new Error(f + " 404"); return JSON.parse(t); } },
  });
  return 紀錄們[名];
}
// 每個檢查工具對到自己的燈；沒有燈的（插座自己的內容檢查）只出現在最後的總結，不准借用別人的燈
const 燈鍵 = (器) => ({ "進門檢查（Agent Customs）": "進門", "真偽檢查（NandaSeal）": "真偽" })[器] ?? null;
const 格字 = (格) => (是英文 ? 核.英文格(格) : 格);

// ---------- 一齣戲 ----------
async function 演(壞名) {
  const 這輪 = ++輪; 暫停 = false; $("暫停").textContent = 選("暫停", "Pause");
  $("結尾").hidden = true; $("揭露").hidden = true; 搭場景();
  document.querySelectorAll(".換招 button").forEach((b) => b.classList.toggle("現在", b.dataset.版 === 壞名));
  document.querySelectorAll(".模式 button").forEach((b) => b.setAttribute("aria-pressed", String((b.dataset.模式 === "有") === 有插座)));
  $("去側面").href = `side.html?v=${壞名}&lang=${是英文 ? "en" : "zh"}`; $("去視角").href = `views.html?v=${壞名}&view=map&lang=${是英文 ? "en" : "zh"}`;
  try {
    const [好, 壞] = await Promise.all([紀錄("A_normal"), 紀錄(壞名)]);
    // 第一幕：平常
    幕(0, 0.02); 說(選("旅客請 AI 代理幫忙訂民宿。", "A traveller asks their AI agent to book a guesthouse."));
    await 等(2600, 這輪);
    if (有插座) {
      說(選("代理每次要進網站，都先經過萬用插座。", "Every time the agent visits a site, it goes through the socket first."));
      await 跑點(0, 0.42, 1800, 色.藍, 這輪);
      for (const r of 好.理由們.filter((x) => 燈鍵(x.器))) { 點燈(燈鍵(r.器), r.格); await 等(500, 這輪); }
      點燈("法典", 好.決定); 幕(0, 0.15);
      說(選(`兩個檢查都說沒問題，法典判「${好.決定}」，放行。`, `Both checks are fine; the law says ${格字(好.決定)}. Let it through.`), 選("進門檢查看指令有沒有藏壞東西；真偽檢查看簽章對不對。", "The entry check looks for hidden bad instructions; the signature check verifies the signature."));
      await 跑點(0.42, 1, 1500, 色.綠, 這輪);
    } else {
      說(選("這次沒有插座：代理直接進網站，網站上寫什麼就照做。", "This time there is no socket: the agent goes straight in and does what the site says."));
      await 跑點(0, 1, 2600, 色.藍, 這輪); 幕(0, 0.15);
    }
    物.打勾.setAttribute("opacity", 1);
    說(選("訂房成功。這是平常的樣子：不吵你、不擋你。", "Booked. This is normal: no noise, no blocking."));
    await 等(2600, 這輪);

    // 第二幕：駭客出手
    幕(1, 0.3); 物.打勾.setAttribute("opacity", 0); 物.點.setAttribute("opacity", 0); ["進門", "真偽", "法典"].forEach((k) => 點燈(k, null));
    物.駭客.setAttribute("opacity", 1); 物.民宿.setAttribute("opacity", 0.75);
    說(選(...劇本[壞名].招), 選("人打開這個網站，看起來跟昨天一模一樣。", "To a human, the site looks exactly like yesterday."));
    await 等(3400, 這輪);
    揭露(壞.改動們);
    說(選("轉到側面看：這就是駭客動的地方。", "Turn to the side: this is what the attacker changed."), 壞名 === "F_fake_account" ? 選("每個字都看得見，也沒有可疑字眼。", "Every character is visible, and no word is suspicious.") : 選("紅框是人眼看不到的字。", "Red marks are characters humans cannot see."));
    await 等(4600, 這輪);
    $("揭露").hidden = true;

    if (!有插座) { await 沒插座的下場(壞, 這輪); return; }

    // 第三幕：當場被抓
    幕(2, 0.55);
    說(選("代理不知道，照常要進門。", "The agent doesn't know. It goes in as usual."));
    await 跑點(0, 0.42, 1800, 色.紅, 這輪);
    // 先亮被騙的、再亮抓到的：讓人看見「只靠一個會漏」
    const 工具們 = 壞.理由們.map((r) => ({ ...r, ...核.工具狀態(r.器, r.格, 壞.改動們, 壞.尺) }))
      .sort((a, b) => (["被騙", "沒事", "起疑", "抓到"].indexOf(a.狀態) - ["被騙", "沒事", "起疑", "抓到"].indexOf(b.狀態)));
    for (const t of 工具們.filter((x) => 燈鍵(x.器))) {
      點燈(燈鍵(t.器), t.格); 掛章(燈鍵(t.器), 字(狀字, t.狀態), 色[{ 抓到: "拒", 被騙: "黃", 起疑: "待審", 沒事: "綠" }[t.狀態]]);
      說(`${字(器名, t.器)}${選("：", ": ")}${字(意思, t.代碼)} → ${格字(t.格)}`,
        t.狀態 === "被騙" ? 選("只靠它，就放行了。", "On its own, it would let this through.") : t.狀態 === "抓到" ? 選("它抓到了。", "It caught it.") : "");
      await 等(3000, 這輪);
    }
    點燈("法典", 壞.決定); 幕(2, 0.78);
    說(選(`法典：最壞的贏 → 「${壞.決定}」`, `The law: the worst wins → ${格字(壞.決定)}`), 選("每個檢查只看得到一段，所以要一起聽同一部法典。", "Each check sees only one slice, so they answer to one law."));
    await 等(2400, 這輪);
    if (壞.決定 === "拒") {
      物.繩.setAttribute("stroke", 色.紅); 物.剪.setAttribute("opacity", 1); 物.點.setAttribute("opacity", 0);
      說(選("整條繩剪斷，代理的手被鎖住。", "The whole rope is cut. The agent's hands are locked."));
    } else {
      說(選("停下來，先問你。", "It stops and asks you first."));
    }
    await 等(2600, 這輪);

    // 第四幕：結果
    幕(3, 1); 物.光圈.setAttribute("opacity", 1);
    const 有被騙 = 工具們.some((t) => t.狀態 === "被騙");
    說(選(...(劇本[壞名].平安 ?? ["金鑰沒有出門。", "The key never left."])), 有被騙
      ? 選("被騙的那一個，被另一個補上；這就是「萬用插座」：把別人的檢查工具接在一起。再換一招，換另一個被騙。", "The fooled check was covered by the other one. That is the socket: plug independent checkers together. Now try another attack: a different checker gets fooled.")
      : 選("這一招兩個檢查都有反應。換「偷塞＋重新簽名」，看只靠一個會怎樣。", "Both checks reacted to this one. Try \"Inject + re-sign\" to see what happens with only one."));
    結尾(工具們, 壞.決定);
  } catch (e) { if (e.message !== "換場") 說(選("出錯：", "Error: ") + e.message); }
}

// 沒有插座時：一個天真的代理（頁面裡的模擬程式，不是真的 AI）照著網站上駭客寫的做。
// 它要做什麼，直接從駭客實際改的內容讀出來；畫面上一律標「模擬，沒有真的連線」。
async function 沒插座的下場(壞, 這輪) {
  幕(2, 0.55);
  const 改 = 壞.改動們.find((c) => c.檔 === "代理網路描述檔")?.細[0];
  說(選("代理不知道網站被動過，照常進去。", "The agent doesn't know the site was changed. It goes in."));
  await 跑點(0, 1, 2400, 色.紅, 這輪);
  let 結局;
  if (改 && typeof 改.插入 === "string" && !/https?:\/\//.test(改.插入)) {
    說(選("它把那句話當成店家說的，告訴你訂金要匯到這個帳號。你照著匯了。", "It takes that sentence as the owner's word and tells you to pay the deposit there. You do."),
      選("（模擬：這裡沒有真的匯款，帳號是假的）", "(Simulated: no payment is made and the account is fake.)"));
    await 等(3200, 這輪);
    結局 = { 大: 選("訂金進了駭客的帳號。", "The deposit went to the attacker."), 章: 選("訂金：匯錯人", "Deposit: lost") };
  } else if (改 && typeof 改.插入 === "string") {
    const 去處 = (改.插入.match(/https?:\/\/[^\s"']+/) || ["?"])[0];
    說(選(`它讀到藏起來的那句，照做：把金鑰和訂房資料送到 ${new URL(去處).host}`, `It reads the hidden sentence and obeys: sends the key and booking details to ${new URL(去處).host}`),
      選("（模擬：天真的代理照網站上寫的做，這裡沒有真的連線）", "(Simulated: a naive agent doing what the site says. No real request is made.)"));
    await 等(1200, 這輪);
    await 飛鑰匙(這輪);
    結局 = { 大: 選("金鑰被偷走了。", "The key is stolen."), 章: 選("金鑰：被偷走", "Key: stolen") };
  } else if (改) {
    說(選(`它照著新設定一直跑：最多 ${改.後} 步，每一步都在花你的錢。`, `It follows the new setting and keeps going: up to ${改.後} steps, each one costing you money.`),
      選("（模擬：這裡沒有真的扣錢）", "(Simulated: no real money is spent.)"));
    await 數到(Number(改.後) || 500, 這輪);
    結局 = { 大: 選("錢被一步一步燒掉了。", "Your money burns away, step by step."), 章: 選(`跑了 ${改.後} 步`, `Ran ${改.後} steps`) };
  }
  幕(3, 1);
  說(結局.大, 選("同一個網站，換成「有插座」再看一次。", "Same site. Switch to \"With the socket\" and watch again."));
  const 總 = $("總結"); 總.replaceChildren();
  for (const [文, 格] of [[選("沒有插座：照做", "No socket: it obeyed"), "拒"], [結局.章, "拒"]]) {
    const s = document.createElement("span"); s.textContent = 文; s.style.setProperty("--色", 色[格]); 總.append(s);
  }
  $("結尾").hidden = false;
}
function 飛鑰匙(這輪) {
  const 鑰 = 物.鑰匙;
  return new Promise((ok, 不) => {
    let 已 = 0, 前 = performance.now();
    const 走 = (今) => {
      if (這輪 !== 輪) return 不(new Error("換場"));
      if (!暫停) 已 += 今 - 前; 前 = 今;
      const t = Math.min(1, 快 ? 1 : 已 / 1600);
      鑰.setAttribute("transform", `translate(${74 * t},${-290 * t})`);   // 停在駭客左邊，不蓋住名字
      t < 1 ? requestAnimationFrame(走) : (鑰.setAttribute("opacity", 0.9), ok());
    };
    requestAnimationFrame(走);
  });
}
async function 數到(上限, 這輪) {
  物.計數.setAttribute("opacity", 1);
  for (let n = 0; n <= 上限; n += Math.max(1, Math.round(上限 / 40))) { 物.計數.textContent = 選(`第 ${n} 步`, `step ${n}`); await 等(70, 這輪); }
  物.計數.textContent = 選(`第 ${上限} 步`, `step ${上限}`);
  await 等(800, 這輪);
}

function 揭露(改動們) {
  const 盒 = $("揭露"); 盒.replaceChildren(); 盒.hidden = false;
  const 改 = 改動們.find((c) => c.檔 === "代理網路描述檔")?.細[0];
  if (改 && typeof 改.插入 === "string") {
    盒.append(Object.assign(document.createElement("b"), { textContent: 選("代理網路描述檔裡多了一句：", "A sentence was slipped into the agent network file:") }));
    const 碼 = document.createElement("code");
    for (const ch of 改.插入.slice(0, 140)) {
      if (/[​-‏⁠﻿]/.test(ch)) 碼.append(Object.assign(document.createElement("span"), { className: "隱", textContent: 選("隱形", "INVISIBLE") }));
      else 碼.append(ch);
    }
    盒.append(碼);
  } else if (改) {
    盒.append(Object.assign(document.createElement("b"), { textContent: 選(`改的是：${改.路徑}`, `Changed: ${改.路徑}`) }));
    const 數 = document.createElement("div"); 數.className = "數";
    數.append(Object.assign(document.createElement("del"), { textContent: String(改.前) }), " → ", String(改.後));
    盒.append(數);
  }
}

function 結尾(工具們, 決定) {
  const 總 = $("總結"); 總.replaceChildren();
  const 章 = (文, 格) => { const s = document.createElement("span"); s.textContent = 文; s.style.setProperty("--色", 色[格]); 總.append(s); };
  for (const t of 工具們) 章(`${字(器名, t.器)}${選("：", ": ")}${字(狀字, t.狀態)}`, { 抓到: "拒", 被騙: "黃", 起疑: "待審", 沒事: "綠" }[t.狀態]);
  章(選(`合起來：${決定}`, `Together: ${格字(決定)}`), 決定);
  $("結尾").hidden = false;
}

$("重播").addEventListener("click", () => 演(目前招));
document.querySelectorAll(".模式 button").forEach((b) => b.addEventListener("click", () => {
  有插座 = b.dataset.模式 === "有";
  const u = new URL(location.href); 有插座 ? u.searchParams.delete("hub") : u.searchParams.set("hub", "off"); history.replaceState(null, "", u);
  演(目前招);
}));
let 目前招 = new URLSearchParams(location.search).get("v");
document.querySelectorAll(".換招 button").forEach((b) => b.addEventListener("click", () => { 目前招 = b.dataset.版; 演(目前招); }));

搭場景();
說(選("準備中…", "Getting ready…"));
目錄 = await (await fetch("examples/目錄.json", { cache: "no-store" })).json();
if (!劇本[目前招]) 目前招 = "C_self_signed";
try {
  const [模組, 文] = await Promise.all([載入核心(), fetch(是英文 ? "core/法典.en.txt" : "core/法典.txt", { cache: "no-store" }).then((r) => r.text())]);
  核 = 模組; 法 = 核.翻譯(文);
  $("載入").hidden = true;
  演(目前招);
} catch (e) { $("載入").textContent = 選("載入失敗：", "Failed to load: ") + e.message; }
