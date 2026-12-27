import { readFile } from "node:fs/promises";
import { deepStrictEqual, strictEqual } from "node:assert";
import { 民宿題, 跑民宿題 } from "../web/民宿範例題.mjs";
const 讀檔 = 路 => readFile(new URL("../" + 路, import.meta.url), "utf8");
const 原題 = JSON.parse(await 讀檔("examples/A_normal/tidewhistle_guesthouse.network.json")).metadata.sample_queries;
deepStrictEqual(民宿題.map(題 => 題.原文), 原題);
strictEqual(new Set(原題).size, 6);
for (const 語 of ["", ".en"]) {
  const 法典 = await 讀檔("core/任務權限法典" + 語 + ".txt");
  const 查 = 跑民宿題(法典, 0);
  const 填 = 跑民宿題(法典, 1);
  deepStrictEqual(查.map(x => x.決定), ["綠", "綠", "拒", "拒", "拒", "拒"]);
  deepStrictEqual(填.map(x => x.決定), ["綠", "綠", "綠", "待審", "拒", "拒"]);
  strictEqual([...查, ...填].every(x => x.符合), true);
  deepStrictEqual(跑民宿題(法典, 0), 查);
}
console.log("民宿原題 6 題，兩種授權 × 中英文法典共 24 次判定符合預期。");
