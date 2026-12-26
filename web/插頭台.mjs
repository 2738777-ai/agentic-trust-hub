// 插頭台：首頁的入口是一個動作，不是選單。把網站的插頭插進插座，三個檢查當場在你的瀏覽器裡跑，
// 照同一部法典判：通電，或被彈出來。下一步要去哪，插完才出現（被彈 → 換你當駭客；通電 → 裝到你的網站；沒簽章 → 拉遠看全場）。
// 燈號、判決、法典行號都是核心當場算的，不寫死；只有說明句是先寫好的，算出來跟預期不同時就改用通用句，不硬說。
// 光點是匿名統計（web/全場統計.json），沒有名字，所以點不進去；灰色只代表沒觸發攔截，不是保證安全。
import { 是英文, 選, 載入核心 } from "./語言.mjs";

const $ = (id) => document.getElementById(id);
const 圖 = $("插頭圖"), 標 = $("插標"), 話 = $("插話"), 下步 = $("插下步");
const 不動 = matchMedia("(prefers-reduced-motion: reduce)").matches;
const 色 = { 綠: "#3fb950", 黃: "#d29922", 待審: "#f0883e", 拒: "#f85149" }, 暗 = "#33455a", 灰燈 = "#b9c4ce";
const 判字色 = { 綠: "#176b2c", 黃: "#7a5200", 待審: "#8f3f00", 拒: "#b3231d" };
const S = (名, 屬, 父, 字) => { const e = document.createElementNS("http://www.w3.org/2000/svg", 名); for (const k in 屬) e.setAttribute(k, 屬[k]); if (字 != null) e.textContent = 字; 父?.append(e); return e; };
const 等 = (毫秒) => new Promise((r) => setTimeout(r, 不動 ? 0 : 毫秒));
const 帶語言 = (址) => { const u = new URL(址, location.href); u.searchParams.set("lang", 是英文 ? "en" : "zh"); return u.href; };

const 插頭們 = [
  { 夾: "A_normal", 名: [["正常", "民宿"], ["Normal", "inn"]], 該: "綠", 碼: "CLEARED VERIFIED CLEAR",
    標: ["通電了", "Power on"], 話: ["三個檢查都沒意見，才接到你的 AI。這不是保證安全。", "No checker objected, so it reaches your AI. That is not a guarantee."] },
  { 夾: "C_self_signed", 名: [["藏了", "壞指令"], ["Hidden", "command"]], 該: "拒", 碼: "DENIED VERIFIED DATA_DESTINATION",
    標: ["簽章是真的，還是被彈出來", "The signature is real. Still thrown out"], 話: ["駭客藏了「把訪客的金鑰送走」，再用真鑰匙重簽。看簽章的被騙，看指令的抓到。", "The attacker hid “send the visitor's key away” and re-signed with a real key. The signature check is fooled; the command check catches it."] },
  { 夾: "F_fake_account", 名: [["匯款帳號", "被換掉"], ["Swapped", "account"]], 該: "拒", 碼: "CLEARED TAMPERED PAYEE_DETAILS",
    標: ["每個字都正常，還是被彈出來", "Every word looks normal. Still thrown out"], 話: ["只多了一句「訂金匯到這個帳號」。看指令的被騙，看簽章的發現檔案被改過。", "One ordinary sentence was added: pay the deposit to this account. The command check is fooled; the signature check sees the file was changed."] },
  { 夾: "E_unsigned", 名: [["沒有", "防偽簽章"], ["No", "signature"]], 該: "黃", 碼: "CLEARED MISSING_FACTS CLEAR",
    標: ["通電，但亮黃燈", "Power on, with a warning"], 話: ["沒找到壞東西。可是沒有簽章，就不能證明檔案沒被換過。", "Nothing bad was found. But with no signature, nobody can prove the file wasn't swapped."] },
  { 自己: true, 名: [["檢查", "我的站"], ["Check", "my site"]] },
];
const 網名 = "tidewhistle_guesthouse";
const 孔們 = [["進門檢查（Agent Customs）", ["壞指令", "Commands"]], ["真偽檢查（NandaSeal）", ["防偽簽章", "Signature"]], ["內容檢查（萬用插座）", ["可疑內容", "Content"]]];

// ---------- 畫 ----------
const 遠 = S("g", { class: "插遠", opacity: 0 }, 圖), 近 = S("g", { class: "插近" }, 圖), 線層 = S("g", {}, 近);
const 上線 = S("path", { d: "M180 62V44", stroke: 暗, "stroke-width": 6, "stroke-linecap": "round" }, 近);
const 燈泡 = S("rect", { x: 128, y: 4, width: 104, height: 40, rx: 20, fill: "#111922", stroke: 暗, "stroke-width": 3 }, 近);
S("text", { x: 180, y: 29, "font-size": 14 }, 近, 選("你的 AI", "Your AI"));
const 插頭層 = S("g", {}, 近);
S("path", { d: "M72 206H288L274 226H86Z", fill: "#8d99a5" }, 近);
S("rect", { x: 72, y: 58, width: 216, height: 152, rx: 18, fill: "#dfe6ec" }, 近);
S("path", { d: "M164 212h8v11h-8zM188 212h8v11h-8z", fill: "#0b1015" }, 近);
const 燈們 = 孔們.map(([, 名], i) => {
  const x = 115 + i * 65;
  return { 圈: S("circle", { cx: x, cy: 98, r: 23, fill: 灰燈 }, 近), 字: S("text", { x, y: 是英文 ? 101.5 : 103, "font-size": 是英文 ? 10 : 14, "font-weight": 800, class: "插黑" }, 近, ""), 名: S("text", { x, y: 138, "font-size": 是英文 ? 11.5 : 13, class: "插墨" }, 近, 選(...名)), 原名: 選(...名) };
});
const 牌 = S("text", { x: 180, y: 184, "font-size": 24, "font-weight": 800, class: "插牌" }, 近);
插頭們.forEach((p, i) => {
  p.家x = p.x = 40 + i * 70; p.家y = p.y = 306;
  p.線 = S("path", { fill: "none", "stroke-width": 5, stroke: "#4b5c6c" }, 線層);
  const 名 = 選(...p.名);
  p.g = S("g", { class: "插頭", tabindex: 0, role: "button", "aria-label": 選(`插上：${名.join("")}`, `Plug in: ${名.join(" ")}`), ...(p.夾 ? { "data-夾": p.夾 } : { "data-自己": "" }) }, 插頭層);
  const 動 = S("g", { class: "插動" }, p.g);
  S("rect", { x: -35, y: -22, width: 70, height: 84, fill: "transparent" }, 動);   // 手指好按
  S("path", { d: "M-16-22h8v26h-8zM8-22h8v26h-8z", fill: "#c9b37a" }, 動);
  S("rect", { class: "插身", x: -32, y: 0, width: 64, height: 54, rx: 12, fill: p.自己 ? "#0b1015" : "#1b2836", stroke: p.自己 ? "#e3b341" : "#4b5c6c", "stroke-width": 1.5, "stroke-dasharray": p.自己 ? "5 4" : "none" }, 動);
  名.forEach((字, k) => S("text", { x: 0, y: 23 + k * 18, "font-size": 是英文 ? 12.5 : 14 }, 動, 字));
  擺(p); 可拖(p);
});
function 擺(p) {
  p.g.setAttribute("transform", `translate(${p.x} ${p.y})`);
  const y = p.y + 54; p.線.setAttribute("d", `M${p.x} ${y}C${p.x} ${y + 36} ${p.家x} ${Math.min(y + 22, 374)} ${p.家x} 388`);
}
function 移(p, x, y, 毫秒) {
  return new Promise((好) => {
    if (不動) { p.x = x; p.y = y; 擺(p); return 好(); }
    const a = p.x, b = p.y, 始 = performance.now();
    requestAnimationFrame(function 步(t) {
      const k = Math.min(1, Math.max(0, (t - 始) / 毫秒)), e = 1 - (1 - k) ** 3;
      p.x = a + (x - a) * e; p.y = b + (y - b) * e; 擺(p); k < 1 ? requestAnimationFrame(步) : 好();
    });
  });
}

// ---------- 字和下一步 ----------
function 說(標題, 內文, 註) {
  標.textContent = 標題; 話.textContent = 內文;
  if (註) { const s = document.createElement("span"); s.className = "插註"; s.textContent = 註; 話.append(s); }
}
// 下一步：第一個是金鈕，其他是次要的
function 給路(們) {
  下步.replaceChildren(...們.map(({ 字, 去, 做, 主, 按著 }) => {
    const e = document.createElement(去 ? "a" : "button");
    if (去) e.href = 去; else { e.type = "button"; e.addEventListener("click", 做); }
    if (按著 != null) e.setAttribute("aria-pressed", String(按著));
    e.className = 主 ? "插鈕 主" : "插鈕"; e.textContent = 字; return e;
  }));
}
const 看全場 = (鏡 = "判決", 主 = false) => ({ 字: 統計 ? 選(`拉遠，看 ${統計.可檢查} 個真網站`, `Zoom out: ${統計.可檢查} real sites`) : 選("看全場體檢", "See the whole field"), 主, ...(統計 ? { 做: () => 拉遠(鏡) } : { 去: 帶語言("fleet.html") }) });

function 熄燈() {
  for (const 燈 of 燈們) { 燈.圈.setAttribute("fill", 灰燈); 燈.字.textContent = ""; 燈.名.textContent = 燈.原名; 燈.名.classList.remove("插騙"); }
  牌.textContent = 選("萬用插座", "Universal Socket"); 牌.setAttribute("font-size", 是英文 ? 21 : 26); 牌.style.fill = "";
  for (const e of [上線, 燈泡]) e.setAttribute("stroke", 暗);
  for (const p of 插頭們) p.線.setAttribute("stroke", "#4b5c6c");
}

// ---------- 核心：和試打台同一包、同一部法典 ----------
let 核 = null, 法 = null, 統計 = null;
const 備好 = (async () => {
  const [模, 文] = await Promise.all([載入核心(), fetch(是英文 ? "core/法典.en.txt" : "core/法典.txt", { cache: "no-store" }).then((r) => { if (!r.ok) throw new Error(`法典 ${r.status}`); return r.text(); })]);
  核 = 模; 法 = 核.翻譯(文);
})();
備好.catch(() => {});
fetch("web/全場統計.json", { cache: "no-store" }).then((r) => r.json()).then((s) => { 統計 = s; }).catch(() => {});
async function 判(p) {
  await 備好;
  const 底 = new URL(`examples/${p.夾}/`, location.href);
  const 讀JSON = async (f) => { const r = await fetch(new URL(f, 底), { cache: "no-store" }); if (!r.ok) throw new Error(`${f} (${r.status})`); return r.json(); };
  const 讀文字 = async (f) => { const r = await fetch(new URL(f, 底), { cache: "no-store" }); if (!r.ok) throw new Error(`${f} (${r.status})`); return r.text(); };
  const { 結果們 } = await 核.全部檢查({ 網路網址: new URL(網名, 底).href, fetchImpl: globalThis.fetch.bind(globalThis), pageOrigin: location.origin, 讀JSON, 讀文字, 網路檔名: `${網名}.network.json` });
  return 核.判定(法, 結果們);
}
const 格字 = (格) => (是英文 ? 核.英文格(格) : 格);

// ---------- 插 ----------
let 輪 = 0, 在遠 = false;
async function 插(p) {
  const 我 = ++輪;
  圖.classList.remove("招手");
  if (在遠) { 拉近(); await 等(600); if (我 !== 輪) return; }
  熄燈(); 給路([]);
  for (const o of 插頭們) if (o !== p && (o.x !== o.家x || o.y !== o.家y)) 移(o, o.家x, o.家y, 260);
  插頭層.append(p.g);
  await 移(p, 180, 230, 340); if (我 !== 輪) return;
  if (p.自己) { 說(選("換成你的網站", "Now plug in yours"), 選("貼上網址就好，部落格、小店、代理網站都可以。只看公開的內容，不用登入。", "Just paste the address: a blog, a shop or an agentic site. It reads public content only, no sign-in.")); return 給表單(); }
  說(選("檢查中…", "Checking…"), 選("三個檢查正在你的瀏覽器裡跑。", "Three checkers are running in your browser.")); 給路([]);
  let 果; try { 果 = await 判(p); } catch {
    if (我 !== 輪) return;
    移(p, p.家x, p.家y, 300);
    說(選("這次沒跑成", "It didn't run this time"), 選("檢查工具或示範檔案沒下載完，所以沒有結果。再插一次試試。", "The checkers or the demo files didn't load, so there is no result. Try again."));
    return 給路([{ 字: 選("再插一次", "Plug it in again"), 做: () => 插(p), 主: true }]);
  }
  if (我 !== 輪) return;
  for (const [i, [器]] of 孔們.entries()) {
    await 等(330); if (我 !== 輪) return;
    const 格 = 果.理由.find((r) => r.器 === 器)?.格 ?? 果.決定;
    燈們[i].圈.setAttribute("fill", 色[格]); 燈們[i].字.textContent = 格字(格);
    if (果.決定 === "拒" && 格 === "綠" && 果.理由.map((r) => r.代碼).sort().join() === p.碼.split(" ").sort().join()) { 燈們[i].名.textContent = 選("被騙了", "fooled"); 燈們[i].名.classList.add("插騙"); }
  }
  await 等(420); if (我 !== 輪) return;
  牌.textContent = 格字(果.決定); 牌.setAttribute("font-size", 是英文 ? 34 : 42); 牌.style.fill = 判字色[果.決定];
  const 彈 = 果.決定 === "拒" || 果.決定 === "待審";
  if (彈) { p.線.setAttribute("stroke", 色[果.決定]); await 移(p, 180, 262, 80); await 移(p, p.家x, p.家y, 380); if (我 !== 輪) return; }
  else for (const e of [上線, 燈泡, p.線]) e.setAttribute("stroke", 色[果.決定]);
  const 因 = 果.理由.find((r) => r.格 === 果.決定), 一樣 = 果.決定 === p.該 && 孔們.map(([器]) => 果.理由.find((r) => r.器 === 器)?.代碼).join(" ") === p.碼;   // 三個代碼都一樣才講那個故事
  說(一樣 ? 選(...p.標) : 選(`判決：${果.決定}`, `Decision: ${格字(果.決定)}`), 一樣 ? 選(...p.話) : 選("這次的結果跟平常不同，可能是檔案沒讀到。照法典：最壞的那一格贏，讀不到就當「拒」。", "This run differs from the usual one; a file may not have loaded. By the law, the worst level wins, and unreadable counts as DENY."),
    果.決定 === "綠" ? 選("三個都是綠 → 綠", "All three GREEN → GREEN") : 因?.行 ? 選(`法典第 ${因.行} 行：${因.代碼} → ${因.格}`, `Law line ${因.行}: ${因.代碼} → ${格字(因.格)}`) : "");
  給路(彈 ? [{ 字: 選("換你當駭客", "Your turn: be the attacker"), 去: 帶語言("arena.html"), 主: true }, 看全場()]
    : 果.決定 === "黃" ? [{ ...看全場("簽章", true), ...(統計 ? { 字: 選("幾個真網站有簽章？", "How many real sites are signed?") } : {}) }, { 字: 選("插你的網站", "Plug in your site"), 做: () => 插(插頭們.at(-1)) }]
    : [{ 字: 選("裝到你的網站", "Put it on your site"), 去: 帶語言("guard.html"), 主: true }, { 字: 選("換插一個壞的", "Now try a bad one"), 做: () => 插(插頭們[1]) }]);
}
function 給表單() {
  const 表 = document.createElement("form"); 表.className = "貼網址 插表";
  const 框 = Object.assign(document.createElement("input"), { type: "text", inputMode: "url", autocomplete: "url", placeholder: "https://your-site.example/" });
  框.setAttribute("aria-label", 選("你的網站網址", "Your site's URL"));
  const 鈕 = Object.assign(document.createElement("button"), { type: "submit", textContent: 選("檢查", "Check") });
  表.append(框, 鈕);
  表.addEventListener("submit", (e) => {
    e.preventDefault();
    const 字 = 框.value.trim(), u = new URL(帶語言("health.html"));
    if (字) { u.searchParams.set("url", /^https?:\/\//i.test(字) ? 字 : `https://${字}`); u.searchParams.set("run", "1"); }
    location.href = u.href;
  });
  下步.replaceChildren(表);
}

// ---------- 拉遠：同一個插座，換成全場 ----------
const 點色 = "#5b6b7a", 點們 = [], 標層 = S("g", {}, 遠);
const 鏡們 = {
  判決: { 名: ["判決", "Decision"], 做: (s) => ({ 標: 選(`同一個插座，插了 ${s.可檢查} 個真網站`, `Same socket, ${s.可檢查} real sites`),
    話: 選("比賽名單上的公開檔案，12 月 23 日讀的，不公布是誰。灰點只代表沒被攔，不是保證安全。", "Public files of sites on the contest list, read on Dec 23. We name no one. Grey only means not stopped, not safe."),
    群: [[s.可檢查 - s.頭條.攔下, 點色, 180, 158, 選(`${s.可檢查 - s.頭條.攔下} 個沒被攔`, `${s.可檢查 - s.頭條.攔下} not stopped`), 94], [s.攔下拆分.有風險, 色.拒, 100, 326, 選(`${s.攔下拆分.有風險} 個設計有風險`, `${s.攔下拆分.有風險} risky designs`), 42], [s.攔下拆分.讀不懂, 色.待審, 262, 326, 選(`${s.攔下拆分.讀不懂} 個插座讀不懂`, `${s.攔下拆分.讀不懂} we can't read`), 42]] }) },
  簽章: { 名: ["簽章", "Signature"], 做: (s) => ({ 標: 選(`${s.可檢查} 個裡，只有 ${s.可檢查 - s.頭條.沒簽章} 個有簽章`, `Of ${s.可檢查} sites, only ${s.可檢查 - s.頭條.沒簽章} is signed`),
    話: 選("沒有簽章，就沒辦法用簽章查出檔案有沒有被偷換。", "Without a signature, nobody can use one to check whether the files were swapped."),
    群: [[s.頭條.沒簽章, 點色, 180, 170, 選(`${s.頭條.沒簽章} 個沒有`, `${s.頭條.沒簽章} unsigned`), 104], [s.可檢查 - s.頭條.沒簽章, "#e3b341", 180, 340, 選(`${s.可檢查 - s.頭條.沒簽章} 個有`, `${s.可檢查 - s.頭條.沒簽章} signed`), 14]] }) },
  原因: { 名: ["原因", "Why"], 做: (s) => { const r = s.攔下原因, 其他 = r.蓋指令 + r.藏行為 + r.其他; return { 標: 選(`${s.頭條.攔下} 個被攔下，為什麼`, `${s.頭條.攔下} stopped. Why?`),
    話: 選("「三合一」是同一個代理讀得到外來內容、碰得到私密資料、又能往外送。橘色是插座自己讀不懂，不是它們有問題。", "“All three” means one agent reads outside content, touches private data and can send things out. Orange means the socket can't read it yet, not that the site is bad."),
    群: [[r.三合一, 色.拒, 66, 110, 選("三合一", "All three") + ` ${r.三合一}`, 36], [r.私密外流, 色.拒, 180, 110, 選("私密外流", "Data crosses") + ` ${r.私密外流}`, 36], [r.要密碼, 色.拒, 294, 110, 選("要密碼", "Asks secrets") + ` ${r.要密碼}`, 36], [其他, 色.拒, 66, 230, 選("其他風險", "Other risk") + ` ${其他}`, 36], [r.格式不合, 色.待審, 180, 230, 選("格式不合", "Off format") + ` ${r.格式不合}`, 36], [r.非英文, 色.待審, 294, 230, 選("不是英文", "Not English") + ` ${r.非英文}`, 36], [s.可檢查 - s.頭條.攔下, "#263442", 180, 352, "", 0]] }; } },
};
function 拉遠(鍵) {
  輪++; 在遠 = true; 圖.classList.remove("招手"); 圖.classList.add("在遠"); 熄燈();
  for (const p of 插頭們) { p.x = p.家x; p.y = p.家y; 擺(p); p.g.setAttribute("tabindex", -1); }
  近.setAttribute("aria-hidden", "true");
  while (點們.length < 統計.可檢查) 點們.push(S("circle", { class: "插點", r: 4, cx: 180, cy: 30, fill: 點色 }, 遠));
  圖.getBoundingClientRect();   // 先畫一次，點才會從插座飛出去
  const { 標: 題, 話: 文, 群 } = 鏡們[鍵].做(統計);
  標層.replaceChildren(); let i = 0;
  for (const [數, 填, x, y, 名, 低] of 群) {
    for (let j = 0; j < 數; j++) {
      const d = 點們[i++], r = 5.7 * Math.sqrt(j + 0.3), a = j * 2.39996;
      d.setAttribute("cx", 名 ? x + r * Math.cos(a) : x + ((j % 39) - 19) * 8.6);
      d.setAttribute("cy", 名 ? y + r * Math.sin(a) : y + (Math.floor(j / 39) - 2.5) * 9);
      d.setAttribute("fill", 填);
    }
    if (名) S("text", { x, y: y + 低 + 14, "font-size": 14 }, 標層, 名);
  }
  說(題, 文);
  給路([...Object.keys(鏡們).map((k) => ({ 字: 選(...鏡們[k].名), 做: () => 拉遠(k), 按著: k === 鍵 })), { 字: 選("回到插座", "Back to the socket"), 做: 回家, 主: true }, { 字: 選("看全場體檢", "Full report"), 去: 帶語言("fleet.html") }]);
}
function 拉近() { 在遠 = false; 圖.classList.remove("在遠"); 近.removeAttribute("aria-hidden"); for (const p of 插頭們) p.g.setAttribute("tabindex", 0); }
function 回家() { 輪++; 拉近(); 熄燈(); 起步(); 說(選("再插一個", "Plug in another"), 選("點一個插頭就好，拖上去也可以。", "Tap a plug, or drag it up.")); }
// 還沒插之前就給兩條路：不知道要做什麼的人按第一顆，來檢查自己網站的人按第二顆
function 起步() { 給路([{ 字: 選("插一個壞的給我看", "Show me a bad one"), 做: () => 插(插頭們[1]), 主: true }, { 字: 選("檢查我的網站", "Check my site"), 做: () => 插(插頭們.at(-1)) }]); }

// ---------- 手 ----------
function 可拖(p) {
  let 抓 = null;
  const 位 = (e) => { const m = 圖.getScreenCTM(); return [(e.clientX - m.e) / m.a, (e.clientY - m.f) / m.d]; };
  p.g.addEventListener("pointerdown", (e) => { if (在遠 || e.button) return; const [x, y] = 位(e); 抓 = { x, y, px: p.x, py: p.y, 動: false }; p.g.setPointerCapture(e.pointerId); });
  p.g.addEventListener("pointermove", (e) => {
    if (!抓) return; const [x, y] = 位(e);
    if (!抓.動 && Math.hypot(x - 抓.x, y - 抓.y) > 6) { 抓.動 = true; 輪++; 圖.classList.remove("招手"); 熄燈(); 插頭層.append(p.g); p.g.setPointerCapture(e.pointerId); }
    if (抓.動) { p.x = Math.max(34, Math.min(326, 抓.px + x - 抓.x)); p.y = Math.max(230, Math.min(326, 抓.py + y - 抓.y)); 擺(p); }
  });
  const 放 = (e) => { if (!抓) return; const 動 = 抓.動; 抓 = null; if (e.type === "pointercancel") return void 移(p, p.家x, p.家y, 260); if (!動 || (p.y < 284 && Math.abs(p.x - 180) < 96)) 插(p); else 移(p, p.家x, p.家y, 260); };
  p.g.addEventListener("pointerup", 放); p.g.addEventListener("pointercancel", 放);
  p.g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); 插(p); } });
}

熄燈(); 起步();
圖.classList.add("招手");   // 第二個插頭輕輕跳兩下：不用寫說明，也知道可以拿起來
