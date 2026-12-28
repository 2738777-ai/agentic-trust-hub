// 剪線機：故意弄壞一條線，看考題會不會叫。考題沒叫＝那條規矩沒有人看著＝缺的那一題。（業界叫 mutation testing）
//
//   找缺題：node --expose-internals tools/剪線機.cjs 剪 [--檔 core/任務委派.mjs] [--最多 40] [--出 結果.jsonl]
//   驗新題：node --expose-internals tools/剪線機.cjs 驗 [tests/補題/某檔.mjs]
//
// 法（一題算不算數，機器判，不靠人看）
//   一　新題放 tests/補題/，檔頭寫「// 守：線號 線號 …」，線號從缺題單抄。
//   二　程式原樣的時候，新題要過。原樣就沒過 → 不算。
//   三　把它守的那條線剪掉，新題要叫。剪了還過 → 不算。每一條線分開驗。
//   四　線號找不到（程式改過了）→ 不算，回去重抄缺題單。
//   五　一條線都沒守 → 不算。
//   六　要真的去用那個功能。只是把程式檔打開來比對字 → 不算（那種題，程式換個寫法就亂叫，真的壞了反而看不出來）。
// 只在暫存的副本裡剪，不動這個資料夾的檔案；不連網、不碰真的網站。
//
// 做不到的事：它只找得到「有寫規矩、沒人看著」。連規矩都沒寫的地方，它看不見，要靠設計清單。
//   有些線剪了本來就不該叫（後面還有第二道鎖、或怎麼寫都一樣），要寫進 tests/補題/不用補.txt，一行一條：線號　理由。
"use strict";
let parse; try { ({ parse } = require("internal/deps/acorn/acorn/dist/acorn")); } catch { console.error("請加 --expose-internals：node --expose-internals tools/剪線機.cjs"); process.exit(2); }
const fs = require("node:fs"), os = require("node:os"), path = require("node:path"), { createHash } = require("node:crypto"), { spawnSync } = require("node:child_process");
const 根 = path.join(__dirname, ".."), T = (...a) => a.map((x) => `tests/${x}.mjs`);
const 圖 = {   // 每個檔案由哪些考題看著（快的放前面）
  "core/翻譯器.mjs": T("鬆緊", "任務權限", "第三份考卷", "讀法", "agent/trust_hub.test"), "core/鬆緊.mjs": T("鬆緊", "第三份考卷"), "core/內容檢查.mjs": T("第三份考卷", "指令形狀", "agent/trust_hub.test", "第一刀"), "core/工具.mjs": T("第三份考卷", "agent/trust_hub.test", "第一刀"),
  "core/健檢.mjs": T("一般健檢", "第三份考卷", "健檢"), "core/內網位址.mjs": T("內網", "第三份考卷"), "core/動作標籤.mjs": T("agent/gate_rules.test"),
  "core/任務權限.mjs": T("任務權限", "授權球", "配電盤"), "core/任務委派.mjs": T("任務權限", "防護藍圖"), "core/任務邊界.mjs": T("防護藍圖", "配電盤"), "core/屋頂對帳.mjs": T("屋頂對帳", "配電盤"), "core/配電盤.mjs": T("配電盤"),
  "door/伺服器門.mjs": T("伺服器門", "購物任務"), "door/購物任務.mjs": T("購物任務"), "door/表單門.mjs": T("表單門"),
  "hook/判斷.mjs": T("第三份考卷", "動手前", "探測球掛勾"), "hook/出口.mjs": T("籠子"), "hook/籠子判.mjs": T("籠子"), "hook/籠子.mjs": T("籠子"),
  "mcp/伺服器.mjs": T("mcp"), "trust-gate.js": T("agent/trust_gate.test", "agent/gate_rules.test", "agent/private_context.test"),
  "worker/worker.js": T("第三份考卷", "代付"), "worker/名冊.js": T("名冊"), "worker/看門.js": T("看門"), "core/看門鈴.mjs": T("看門"), "worker/來客.js": T("第三份考卷", "名冊"), "worker/陷阱.js": T("陷阱"),
  // web/防護.mjs 不在這裡：它的考題會比對打包檔，改一個字就叫，不代表那條規矩有人看著；要用真的瀏覽器量（tools/防護實測.mjs）
};
const 走 = (n, f) => { if (!n || typeof n.type !== "string") return; f(n); for (const k of Object.keys(n)) { const v = n[k]; if (Array.isArray(v)) v.forEach((x) => 走(x, f)); else if (v && typeof v === "object" && typeof v.type === "string") 走(v, f); } };
const 會停 = (s) => !!s && (["ReturnStatement", "ThrowStatement", "ContinueStatement"].includes(s.type) || (s.type === "BlockStatement" && s.body.length > 0 && 會停(s.body.at(-1))));
const 名 = { 檢查: "拿掉一個檢查", 且: "「而且」換成「或者」", 或: "「或者」換成「而且」", 界: "界線挪一格", 不: "拿掉「不是」" };

// 一個檔案有哪些線可以剪。線號照內容算（檔名＋種類＋那一行的字＋同樣的第幾個），上面加幾行不會變。
function 找線(檔, 原) {
  const 線 = [], 次 = new Map(); const 加 = (n, 種, a, b, 換) => { const 頭 = 原.lastIndexOf("\n", a) + 1, 尾 = 原.indexOf("\n", b), 行字 = 原.slice(頭, 尾 < 0 ? undefined : 尾).trim(); const 底 = `${檔}|${種}|${行字}`, k = (次.get(底) ?? 0) + 1; 次.set(底, k); 線.push({ 號: createHash("sha256").update(`${底}|${k}`).digest("hex").slice(0, 8), 檔, 行: n.loc.start.line, 種: 名[種], 剪這裡: 原.slice(a, Math.min(b, a + 80)).replace(/\s+/g, " "), 那行: 行字.slice(0, 200), a, b, 換 }); };
  走(parse(原, { ecmaVersion: "latest", sourceType: "module", allowHashBang: true, locations: true }), (n) => {
    if (n.type === "IfStatement" && 會停(n.consequent)) 加(n, "檢查", n.test.start, n.test.end, "false");
    if (n.type === "LogicalExpression" && n.operator !== "??") { const i = 原.indexOf(n.operator, n.left.end); 加(n, n.operator === "&&" ? "且" : "或", i, i + 2, n.operator === "&&" ? "||" : "&&"); }
    if (n.type === "BinaryExpression" && ["<", "<=", ">", ">="].includes(n.operator)) { const i = 原.indexOf(n.operator, n.left.end); 加(n, "界", i, i + n.operator.length, { "<": "<=", "<=": "<", ">": ">=", ">=": ">" }[n.operator]); }
    if (n.type === "UnaryExpression" && n.operator === "!" && n.argument.type !== "UnaryExpression") 加(n, "不", n.start, n.start + 1, "");
  });
  return 線;
}
const 剪開 = (原, x) => 原.slice(0, x.a) + x.換 + 原.slice(x.b);
const 跑 = (副, t, 再) => { const r = spawnSync(process.execPath, [...(t.endsWith(".test.mjs") ? ["--test"] : []), t], { cwd: 副, timeout: 60_000, stdio: "ignore", env: { ...process.env, CHROME_PATH: "" } }); if (r.status !== 0 && t.endsWith(".test.mjs") && !再) return 跑(副, t, true); return r.status === 0; };   // 官方測試工具偶爾自己壞掉，失敗時再跑一次才算
function 開副本() { const 副 = fs.mkdtempSync(path.join(os.tmpdir(), "line-cut-")); for (const f of fs.readdirSync(根)) if (![".git", "node_modules"].includes(f)) fs.cpSync(path.join(根, f), path.join(副, f), { recursive: true }); if (fs.existsSync(path.join(根, "node_modules"))) fs.symlinkSync(fs.realpathSync(path.join(根, "node_modules")), path.join(副, "node_modules")); return 副; }
function 讀不用補() { const p = path.join(根, "tests/補題/不用補.txt"); return new Set((fs.existsSync(p) ? fs.readFileSync(p, "utf8") : "").split("\n").map((l) => l.match(/^([0-9a-f]{8})\s+\S/)?.[1]).filter(Boolean)); }

function 剪(選) {
  const 副 = 開副本(), 不用 = 讀不用補(), 補們 = fs.existsSync(path.join(根, "tests/補題")) ? fs.readdirSync(path.join(根, "tests/補題")).filter((f) => f.endsWith(".mjs")).map((f) => `tests/補題/${f}`) : [];
  let 共 = 0, 沒 = 0; try { for (const [檔, 舊考] of Object.entries(圖)) {
    if (選.檔 && 選.檔 !== 檔) continue; const p = path.join(副, 檔), 原 = fs.readFileSync(p, "utf8"), 全 = 找線(檔, 原).filter((x) => !不用.has(x.號)), 考 = [...補們.filter((t) => 守(t).some((h) => 全.some((x) => x.號 === h))), ...舊考];
    const 壞 = 考.filter((t) => !跑(副, t)); if (壞.length) { console.log(`${檔}：原樣就沒過 ${壞.join("、")}，先修好再剪`); process.exitCode = 1; continue; }
    const 步 = Math.max(1, 全.length / 選.最多), 抽 = []; for (let i = 0; i < 全.length; i += 步) 抽.push(全[Math.floor(i)]);
    let 本沒 = 0; for (const x of 抽) { 共++; let 叫 = false; try { fs.writeFileSync(p, 剪開(原, x)); 叫 = 考.some((t) => !跑(副, t)); } finally { fs.writeFileSync(p, 原); } if (!叫) { 沒++; 本沒++; const { a, b, 換, ...給人看 } = x; console.log(`  沒叫 ${x.號} 第 ${x.行} 行 ${x.種}：${x.剪這裡}`); if (選.出) fs.appendFileSync(選.出, JSON.stringify(給人看) + "\n"); } }
    console.log(`${檔}：${全.length} 條線，剪了 ${抽.length}，沒叫 ${本沒}`); } } finally { fs.rmSync(副, { recursive: true, force: true }); }
  console.log(`\n剪線機：剪 ${共} 條，叫 ${共 - 沒}，沒叫 ${沒}`);
}
const 守 = (t) => [...(fs.readFileSync(path.join(根, t), "utf8").match(/^\/\/\s*守[：:](.*)$/gm) ?? []).join(" ").matchAll(/\b[0-9a-f]{8}\b/g)].map((m) => m[0]);
const 偷看 = (t, 檔) => { const 文 = fs.readFileSync(path.join(根, t), "utf8").replace(/^\s*import\s[^;]*?from\s*["'][^"']+["'];?/gm, ""); return /readFile|createReadStream|\.open\(/.test(文) && 文.includes(path.basename(檔)); };
function 驗(們) {
  const 副 = 開副本(); let 算 = 0, 不 = 0; const 線表 = new Map(); for (const 檔 of Object.keys(圖)) for (const x of 找線(檔, fs.readFileSync(path.join(根, 檔), "utf8"))) 線表.set(x.號, x);
  try { for (const t of 們) { const 號們 = 守(t); if (!號們.length) { 不++; console.log(`不算 ${t}：檔頭沒有寫「// 守：線號」`); continue; } if (!跑(副, t)) { 不 += 號們.length; console.log(`不算 ${t}：程式原樣的時候就沒過`); continue; }
    for (const 號 of 號們) { const x = 線表.get(號); if (!x) { 不++; console.log(`不算 ${號}：找不到這條線，程式可能改過了`); continue; } if (偷看(t, x.檔)) { 不++; console.log(`不算 ${號}：這題只是打開 ${x.檔} 比對字，沒有真的去用`); continue; } const p = path.join(副, x.檔), 原 = fs.readFileSync(p, "utf8"); let 叫; try { fs.writeFileSync(p, 剪開(原, x)); 叫 = !跑(副, t); } finally { fs.writeFileSync(p, 原); } 叫 ? 算++ : 不++; console.log(`${叫 ? "算數" : "不算"} ${號} ${x.檔} 第 ${x.行} 行 ${x.種}${叫 ? "" : "：剪掉了還是過"}`); } } } finally { fs.rmSync(副, { recursive: true, force: true }); }
  console.log(`\n補題驗收：${算} 條算數、${不} 條不算`); process.exitCode = 不 ? 1 : 0;
}
const [, , 令, ...餘] = process.argv, 值 = (k) => { const i = 餘.indexOf(k); return i < 0 ? undefined : 餘[i + 1]; };
if (令 === "剪") { const 最多 = Number(值("--最多") ?? 40), 檔 = 值("--檔"); if (!(最多 > 0) || (檔 && !圖[檔])) { console.error("看不懂的設定"); process.exit(2); } 剪({ 檔, 最多, 出: 值("--出") }); }
else if (令 === "驗") 驗(餘.length ? 餘 : fs.readdirSync(path.join(根, "tests/補題")).filter((f) => f.endsWith(".mjs")).map((f) => `tests/補題/${f}`));
else { console.log("用法：剪 或 驗，看檔頭說明"); process.exit(2); }
