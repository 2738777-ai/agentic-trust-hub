// 讀法：檢查的人要跟執行的人讀到同一份東西（2026-12-25 探測球打穿後訂的規矩）。
// 以前檢查看「檔案寫什麼」：用 JSON 讀、只看表上的欄位。執行程式看的是「展開以後的樣子」：用 HOCON 讀（同名鍵會合併）、
// 再把 commondefs 的共用詞填進去。兩邊讀到的不一樣，壞句子就從縫裡過，連簽章都照樣說沒被改。
//   L1 一種讀法：網路檔用執行程式的讀法讀。檔案本身是合法 JSON 時，兩種讀法的結果必須一模一樣，不一樣就當「讀不到」（法典判拒）。
//   L2 看展開後的：共用詞先填進去再檢查，拆開藏、換個名字藏都一樣看得到。
//   L3 全部都看：會送到模型眼前的字，不管在哪個欄位、是值還是名字，都要看；不是「表上有的才看」。
//   L4 名字就是名字：代理、連結、參數的名字裡塞了一整句命令，不是名字，當「讀不到」。
import { parseHocon } from "../vendor/agent-customs/runtime/hocon.js";
import { filterConfig } from "../vendor/agent-customs/runtime/kernel.js";
import { 像指令 } from "./指令形狀.mjs";

const 排好 = (x) => (Array.isArray(x) ? x.map(排好) : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, 排好(x[k])])) : x);
const 一樣 = (a, b) => JSON.stringify(排好(a)) === JSON.stringify(排好(b));

/** L1：回網路檔的內容；兩種讀法對不起來就丟錯 */
export function 讀網路檔(字) {
  const 執行的 = parseHocon(字);
  let 一般的; try { 一般的 = JSON.parse(字); } catch { return 執行的; }   // 不是 JSON（真的 HOCON）：只有一種讀法
  if (!一樣(執行的, 一般的)) throw new Error("the network file reads differently as JSON and in the runtime (for example a repeated key), so it cannot be checked");
  return 執行的;
}

const 是網址 = (s) => /^https?:\/\/\S+$/i.test(s);
const 收 = (物, 出, 連鍵) => {
  if (typeof 物 === "string") 出.push(物);
  else if (Array.isArray(物)) for (const x of 物) 收(x, 出, 連鍵);
  else if (物 && typeof 物 === "object") for (const [k, v] of Object.entries(物)) { if (連鍵) 出.push(k); 收(v, 出, 連鍵); }
  return 出;
};
/** L2、L3：展開後，會送到模型眼前的字。{ 文字們, 名字們 } */
export function 模型看得到的(網路檔) {
  const 展開 = filterConfig(網路檔), 文字們 = [], 名字們 = [];
  for (const t of Array.isArray(展開.tools) ? 展開.tools : []) {
    if (!t || typeof t !== "object") continue;
    if (typeof t.name === "string") 名字們.push(t.name);
    for (const k of ["instructions", "command"]) 收(t[k], 文字們, false);
    收(t.function, 文字們, true);                                   // 工具說明整包送給模型，連參數的名字也是
    for (const r of Array.isArray(t.tools) ? t.tools : []) if (typeof r === "string" && !是網址(r)) 名字們.push(r);
  }
  名字們.push(...Object.keys(展開.link_slots ?? {}), ...收(展開.link_labels, [], false));
  return { 展開, 文字們, 名字們: [...new Set(名字們)] };
}
/** L4：名字裡塞了整句命令就丟錯 */
export function 名字要像名字(名字們) {
  const 壞 = 名字們.find((n) => /\s/.test(n.trim()) && 像指令(n));
  if (壞) throw new Error(`a name in the network file is a whole instruction: "${壞.slice(0, 80)}"`);
}
