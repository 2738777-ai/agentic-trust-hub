// 閘門固定版本：gate/v1/ 這類資料夾放上去就永遠不改。這裡咬三件事：
//  1. 版本們.json 列的每一版，檔案的 SHA-384 和寫的 integrity 一樣（被偷改就失敗）。
//  2. gate/README.md 教別人貼的 importmap 指紋，和最新版一致；教的那行有 catch（載入失敗就關掉叫別站）。
//  3. README、JUDGES 教的安裝網址是固定版本，不是會變的那一份。
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const 根 = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const 讀 = (f) => readFileSync(path.join(根, f));
const 表 = JSON.parse(讀("gate/版本們.json"));
let 過 = 0;
for (const [版, x] of Object.entries(表.版本們)) {
  const 檔 = `gate/${版}/trust-hub-gate.js`;
  assert.ok(existsSync(path.join(根, 檔)), `${檔} 不見了`);
  assert.equal(x.網址, `https://2738777-ai.github.io/agentic-trust-hub/${檔}`);
  const 指紋 = "sha384-" + createHash("sha384").update(讀(檔)).digest("base64");
  assert.equal(指紋, x.integrity, `${檔} 和登記的指紋不一樣：固定版本不准改，要更新請加新的資料夾`);
  過++;
}
const 新 = 表.版本們[表.最新];
const 說明 = 讀("gate/README.md").toString();
assert.ok(說明.includes(`"${新.網址}":"${新.integrity}"`), "gate/README.md 的 importmap 指紋要和最新版一致");
assert.match(說明, /try \{\s*\n\s*\(await import\("https:\/\/2738777-ai\.github\.io\/agentic-trust-hub\/gate\/v\d+\/trust-hub-gate\.js"\)\)\.install\(booted\.engine\);\s*\n\} catch \{\s*\n\s*booted\.engine\.resolveRemote = /, "教的那行要有 catch 把叫別站關掉");
for (const f of ["README.md", "JUDGES.md"]) {
  const 字 = 讀(f).toString();
  assert.ok(字.includes(新.網址), `${f} 要教固定版本 ${表.最新}`);
}
過 += 3;
console.log(`閘門固定版本：${過} 項通過（最新 ${表.最新}）`);
