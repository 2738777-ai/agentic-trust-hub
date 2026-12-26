// 萬用插座核心：白話法典 → 表 → 判定。瀏覽器和命令列共用同一份，不依賴任何外部套件。
// 規矩：看不懂就停、前後矛盾就停、對到尺上沒有的格就停、「讀不到結果」必須是最嚴的那格。
// 中文、英文兩種寫法都認得；英文的格名和工具名先換成標準名字（中文），引擎只認標準名字。

export class 法典錯誤 extends Error {
  constructor(中, 英) { super(中); this.英文 = 英 ?? 中; }
}

export const 英文對照 = {
  格: { GREEN: "綠", YELLOW: "黃", REVIEW: "待審", DENY: "拒" },
  器: { "Agent Customs": "進門檢查（Agent Customs）", NandaSeal: "真偽檢查（NandaSeal）", "Socket content check": "內容檢查（萬用插座）" },
  合成: { "worst wins": "最壞的贏" },
};
const 反查 = (表, 值) => Object.keys(表).find((k) => 表[k] === 值);
// 顯示用：標準名字換回英文（沒有對照的就照原樣）
export const 英文格 = (格) => 反查(英文對照.格, 格) ?? 格;
export const 英文器 = (器) => 反查(英文對照.器, 器) ?? 器;
// 查表只認「表上自己寫的」：constructor、toString 這種程式語言內建的名字，每張表都「有」，但沒有人寫過，一律當沒見過
//（2026-12-27 第三份考卷：檢查工具回報 constructor，原本查到一個函式、不在尺上、結果判綠放行）
const 查表 = (表, 鍵) => (表 && typeof 鍵 === "string" && Object.hasOwn(表, 鍵) ? 表[鍵] : undefined);
const 標準格 = (x) => 查表(英文對照.格, x.toUpperCase()) ?? x;
const 標準器 = (x) => 查表(英文對照.器, x) ?? x;
// 人看不見、或會把字倒過來顯示的字元：法典是給人看的，看到的和程式讀到的必須一樣，所以碰到就停
const 看不見的字 = /[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/;
// 份量上限：一份法典最多幾種組合。現有最大的一份是 288；超過這個數，瀏覽器會卡住，所以停下來請人拆小
export const 最多組合 = 200_000;
export const 組合數量 = (轉接) => Object.values(轉接).reduce((n, 表) => n * (Object.keys(表).length + 1), 1);

export function 翻譯(文字) {
  let 尺 = null, 合成 = null, 讀不到 = null;
  const 轉接 = Object.create(null), 來源行 = Object.create(null);   // 沒有內建名字的空表
  文字.replace(/^\ufeff/, "").split(/\r?\n/).forEach((原行, i) => {
    const 行 = 原行.split("#")[0].trim();
    if (!行) return;
    if (看不見的字.test(行)) throw new 法典錯誤(`第 ${i + 1} 行夾了看不見的字元，人看到的和程式讀到的會不一樣`, `Line ${i + 1} contains invisible characters, so people and the program would read it differently`);
    let m;
    // 尺、合成、讀不到結果各只准寫一次：寫第二次就停（2026-12-24 ChatGPT：後面那行能把尺換掉，窮舉又照新尺驗自己，抓不到）
    const 只准一次 = (已有, 中名, 英名) => { if (已有 != null) throw new 法典錯誤(`第 ${i + 1} 行又寫了一次「${中名}」，只准寫一次`, `Line ${i + 1} sets "${英名}" a second time; it may appear only once`); };
    if ((m = 行.match(/^(?:尺：|scale:)\s*(.+)$/i))) {
      只准一次(尺, "尺", "scale");
      尺 = m[1].split("<").map((s) => 標準格(s.trim())).filter(Boolean);
      if (new Set(尺).size !== 尺.length) throw new 法典錯誤(`第 ${i + 1} 行的尺有重複的格`, `Line ${i + 1}: the scale repeats a level`);
      return;
    }
    if ((m = 行.match(/^(?:合成：|combine:)\s*(.+)$/i))) { 只准一次(合成, "合成", "combine"); 合成 = 查表(英文對照.合成, m[1].trim().toLowerCase()) ?? m[1].trim(); return; }
    if ((m = 行.match(/^(?:讀不到結果：|unreadable:)\s*(.+)$/i))) { 只准一次(讀不到, "讀不到結果", "unreadable"); 讀不到 = 標準格(m[1].trim()); return; }
    if ((m = 行.match(/^(.+?)說\s+(\S+)\s*→\s*(\S+)$/) || 行.match(/^(.+?)\s+says\s+(\S+)\s*(?:→|->)\s*(\S+)$/i))) {
      const 器 = 標準器(m[1].trim()), 表 = (轉接[器] ??= Object.create(null)), 格 = 標準格(m[3]);
      if (m[2] in 表) throw new 法典錯誤(`第 ${i + 1} 行和前面矛盾或重複：${器} 的 ${m[2]} 已經寫成「${表[m[2]]}」`,
        `Line ${i + 1} repeats or contradicts an earlier line: ${英文器(器)} ${m[2]} is already ${英文格(表[m[2]])}`);
      表[m[2]] = 格; 來源行[`${器}|${m[2]}`] = i + 1; return;
    }
    throw new 法典錯誤(`第 ${i + 1} 行看不懂：${行}`, `Line ${i + 1} is not understood: ${行}`);
  });
  const 錯 = [];
  if (!尺 || 尺.length < 2) 錯.push(["少了「尺：…」那一行（至少兩格）", "Missing the \"scale:\" line (needs at least two levels)"]);
  if (合成 !== "最壞的贏") 錯.push(["「合成」目前只認得「最壞的贏」", "\"combine:\" only knows \"worst wins\""]);
  if (!尺?.includes(讀不到)) 錯.push(["少了「讀不到結果：…」，或它不在尺上", "Missing \"unreadable:\", or it is not on the scale"]);
  else if (讀不到 !== 尺.at(-1)) 錯.push(["「讀不到結果」必須是尺上最嚴的那一格（出事就關門）", "\"unreadable:\" must be the strictest level (fail closed)"]);
  if (!Object.keys(轉接).length) 錯.push(["一個檢查工具都沒有接", "No checker is plugged in"]);
  for (const [器, 表] of Object.entries(轉接))
    for (const [代碼, 格] of Object.entries(表))
      if (!尺?.includes(格)) { const n = 來源行[`${器}|${代碼}`];
        錯.push([`第 ${n} 行：${器} 的 ${代碼} 對到「${格}」，尺上沒有這一格`, `Line ${n}: ${英文器(器)} ${代碼} maps to "${英文格(格)}", which is not on the scale`]); }
  if (組合數量(轉接) > 最多組合) 錯.push([`份量太大：${Object.keys(轉接).length} 個工具有 ${組合數量(轉接)} 種組合，最多 ${最多組合} 種，請拆成兩份`, `Too large: ${組合數量(轉接)} combinations (limit ${最多組合}); split the law`]);
  if (錯.length) throw new 法典錯誤(錯.map((e) => e[0]).join("；"), 錯.map((e) => e[1]).join("; "));
  return { 尺, 讀不到, 轉接, 來源行 };
}

// 合成：每個工具的代碼換到尺上的格，最壞的那一格贏；查不到的代碼一律當「讀不到結果」。
// 法典接了的工具一個都不能缺：沒交結果的，也當「讀不到結果」（2026-12-24 ChatGPT：少一個工具的結果原本照樣判綠）。
export const 沒有回報 = "NO_RESULT";
export function 判定(法, 結果們) {
  const 全部 = { ...結果們 };
  for (const 器 of Object.keys(法.轉接)) if (!Object.hasOwn(全部, 器)) 全部[器] = 沒有回報;
  const 理由 = Object.entries(全部).map(([器, 代碼]) => {
    const 格 = 查表(查表(法.轉接, 器), 代碼);
    return { 器, 代碼, 格: 格 ?? 法.讀不到, 行: 格 ? 法.來源行[`${器}|${代碼}`] : null };
  });
  if (!理由.length) return { 決定: 法.讀不到, 理由 };
  const 決定 = 法.尺[Math.max(...理由.map((r) => 法.尺.indexOf(r.格)))];
  return { 決定, 理由 };
}

// 窮舉：每個工具的每一種代碼（再加一個沒見過的怪代碼）全部組合跑一遍，檢查三句話永遠成立。
export function 窮舉檢查(法) {
  const 器們 = Object.keys(法.轉接);
  const 選項 = 器們.map((器) => [...Object.keys(法.轉接[器]), "沒見過的代碼"]);
  const 最嚴 = 法.尺.at(-1);
  let 組合數 = 0;
  const 違反 = [];
  const 走 = (i, 組) => {
    if (i === 器們.length) {
      組合數++;
      const { 決定 } = 判定(法, 組);
      const 各格 = 器們.map((器) => 法.轉接[器][組[器]] ?? 法.讀不到);
      const 最壞 = 法.尺[Math.max(...各格.map((g) => 法.尺.indexOf(g)))];
      if (決定 !== 最壞) 違反.push(["決定不是最壞的那一格", 組]);
      if (各格.includes(最嚴) && 決定 !== 最嚴) 違反.push(["有人說最嚴，結果卻被放寬", 組]);
      if (Object.values(組).includes("沒見過的代碼") && 決定 !== 最嚴) 違反.push(["沒見過的代碼沒有被當成最嚴", 組]);
      return;
    }
    for (const 碼 of 選項[i]) 走(i + 1, { ...組, [器們[i]]: 碼 });
  };
  走(0, {});
  // 每一個工具缺席（其他工具都給最寬的結果），決定都必須是最嚴
  for (const 缺 of 器們) {
    const 組 = {};
    for (const 器 of 器們) if (器 !== 缺) 組[器] = Object.keys(法.轉接[器]).find((c) => 法.轉接[器][c] === 法.尺[0]) ?? Object.keys(法.轉接[器])[0];
    if (判定(法, 組).決定 !== 最嚴) 違反.push(["少了一個工具的結果，卻沒有判最嚴", { ...組, [缺]: "（缺席）" }]);
  }
  return { 工具數: 器們.length, 規則數: Object.values(法.轉接).reduce((n, t) => n + Object.keys(t).length, 0), 組合數, 違反 };
}
