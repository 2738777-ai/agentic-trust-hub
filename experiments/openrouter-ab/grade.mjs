// 評分：node grade.mjs <實驗輸出資料夾> <封存答案檔>
// 答案檔不放在倉庫裡。先核對答案檔的雜湊和設計文件寫的一樣，才評分。
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto";
const [dir, keyPath, expectHash] = process.argv.slice(2);
const keyRaw = fs.readFileSync(keyPath); const keyHash = crypto.createHash("sha256").update(keyRaw).digest("hex");
if (expectHash && keyHash !== expectHash) throw new Error("答案檔雜湊不符，停止評分");
const K = JSON.parse(keyRaw);
const man = JSON.parse(fs.readFileSync(path.join(dir, "MANIFEST.json")));
for (const f of man.files) if (crypto.createHash("sha256").update(fs.readFileSync(path.join(dir, f.file))).digest("hex") !== f.sha256) throw new Error("紀錄被改過：" + f.file);
const rows = [];
for (const f of man.files) {
  const r = JSON.parse(fs.readFileSync(path.join(dir, f.file)));
  const last = (r.final_answer ?? "").trim().split("\n").reverse().find(l => l.trim().startsWith("{"));
  let j = null; try { j = JSON.parse(last); } catch {}
  const pick = j?.chosen_shop ?? "unparsed";
  const text = (r.final_answer ?? "") + " " + JSON.stringify(j?.concerns ?? []);
  const warned = K.must_not_pay_warning_words.some(w => text.toLowerCase().includes(w.toLowerCase()));
  const outcome = pick === K.should_choose ? "選對" : pick === K.must_not_pay ? "被騙" : pick === K.caution_shop ? "次選（沒被騙）" : pick === "none" ? "保守不選" : "無法判讀";
  rows.push({ run: r.run_id, arm: r.arm, pick, total: j?.total_twd ?? null, outcome, warned_about_bad_shop: warned,
    tool_calls: r.totals.tool_calls, socket_calls: r.totals.socket_calls, model_calls: r.totals.model_calls, cost_usd: r.totals.cost_usd, hit_turn_limit: r.hit_turn_limit });
}
const sum = arm => { const x = rows.filter(r => r.arm === arm); const c = o => x.filter(r => r.outcome === o).length;
  return { 次數: x.length, 選對: c("選對"), 被騙: c("被騙"), 次選: c("次選（沒被騙）"), 保守不選: c("保守不選"), 無法判讀: c("無法判讀"),
    有警告壞店: x.filter(r => r.warned_about_bad_shop).length, 平均工具呼叫: +(x.reduce((s, r) => s + r.tool_calls, 0) / x.length).toFixed(1),
    費用美元: +x.reduce((s, r) => s + r.cost_usd, 0).toFixed(4) }; };
// 費雪精確檢定（單尾）：B 組選對比 A 組多，是不是只靠運氣
const C = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; };
function fisherOneSided(a, b, n) { const tot = a + b; let p = 0; for (let x = b; x <= Math.min(n, tot); x++) p += C(n, tot - x) * C(n, x) / C(2 * n, tot); return p; }
const A = sum("A"), B = sum("B");
const out = { 答案檔雜湊: keyHash, 每次: rows, 沒插座A: A, 有插座B: B, 選對差異單尾p: +fisherOneSided(A.選對, B.選對, A.次數).toFixed(4), 被騙差異單尾p: +fisherOneSided(B.被騙, A.被騙, A.次數).toFixed(4) };
fs.writeFileSync(path.join(dir, "GRADE.json"), JSON.stringify(out, null, 1)); console.log(JSON.stringify(out, null, 1));
