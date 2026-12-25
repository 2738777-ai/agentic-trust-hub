// 封存：算 cases.json 的 SHA-256，寫進 sealed/SEAL.txt。run.mjs 跑之前會重算，對不上就不跑。
// 封存的時間證明靠 git：SEAL.txt 和 cases.json 要在跑測試之前先提交（git log 看得到先後）。
import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { 帳本 } from "./ledger.mjs";
const 這裡 = path.dirname(new URL(import.meta.url).pathname);
const 批 = process.argv[2] === "2" ? "2" : "";
const 文 = await readFile(path.join(這裡, "sealed", 批 ? "cases-2.json" : "cases.json"));
const 雜湊 = createHash("sha256").update(文).digest("hex");
const 表 = JSON.parse(文);
await writeFile(path.join(這裡, "sealed", 批 ? "SEAL-2.txt" : "SEAL.txt"), `${批 ? "cases-2.json" : "cases.json"} sha256 ${雜湊}\n題數 ${表.題數}\n規矩：跑完不准改預期；要改預期，重產考題、重新封存、另外提交，並在報告寫明。\n`);
// 帳本也輸出一份表格（給試算表或評審看）
const 欄 = ["編號", "來源", "位置", "原句", "元件", "測法", "資格", "註"];
const 引 = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
await writeFile(path.join(這裡, "ledger.csv"), "\ufeff" + [欄.join(","), ...帳本.map((c) => 欄.map((k) => 引(c[k])).join(","))].join("\n") + "\n");
console.log(`封存 ${表.題數} 題，sha256 ${雜湊}；帳本 ${帳本.length} 列`);
