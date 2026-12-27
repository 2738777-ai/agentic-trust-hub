// 剪線機自己的考題：node tests/剪線機.mjs　補題全部要算數；騙驗收員的四種假題，一種都不准算
import { spawnSync } from "node:child_process"; import path from "node:path"; import { fileURLToPath } from "node:url";
const 根 = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."); let 過 = 0, 錯 = 0; const 驗 = (c, 名, 補 = "") => { c ? 過++ : 錯++; console.log((c ? "通過 " : "失敗 ") + 名 + (c ? "" : "\n" + 補)); };
const 跑 = (...a) => { const r = spawnSync(process.execPath, ["--expose-internals", "tools/剪線機.cjs", ...a], { cwd: 根, encoding: "utf8", timeout: 600_000 }); return { 碼: r.status, 話: r.stdout + r.stderr }; };
{ const r = 跑("驗"); 驗(r.碼 === 0 && /補題驗收：[1-9]\d* 條算數、0 條不算/.test(r.話), `補題全部算數（${r.話.trim().split("\n").pop()}）`, r.話); }
for (const [檔, 要] of [["什麼都沒檢查", "剪掉了還是過"], ["什麼都沒檢查", "找不到這條線"], ["永遠都叫", "原樣的時候就沒過"], ["沒寫守", "沒有寫「// 守"], ["只比對字", "比對字"]]) { const r = 跑("驗", `tests/補題/騙驗收員/${檔}.mjs`); 驗(r.碼 === 1 && r.話.includes(要) && /0 條算數/.test(r.話), `假題「${檔}」不算：${要}`, r.話); }
console.log(`\n合計：${過}/${過 + 錯} 通過`); process.exit(錯 ? 1 : 0);
