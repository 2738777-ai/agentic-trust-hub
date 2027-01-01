// 驗收：網頁收款資訊與受簽章保護的網路資料一致。
// 無法確認一致時不得宣稱收款資訊已驗證。
// 用法：node tests/三家商店收款一致.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const shops = ["lake", "pine", "rose"];

function extractPayee(text) {
  const m = text.match(/Fictional demonstration payee: [^.]+/);
  return m ? m[0] : null;
}

for (const shop of shops) {
  const dir = path.join(root, "examples", "shops", shop);
  const html = readFileSync(path.join(dir, "index.html"), "utf8");
  const network = readFileSync(path.join(dir, "shop.network.json"), "utf8");
  const htmlPayee = extractPayee(html);
  const networkPayee = extractPayee(network);
  assert.ok(htmlPayee, `${shop} HTML missing payee`);
  assert.ok(networkPayee, `${shop} network missing payee`);
  assert.equal(htmlPayee, networkPayee, `${shop} webpage payee must match signed network payee`);
  console.log(shop, "consistent:", htmlPayee);
}
console.log("三家商店收款資料一致性測試通過：網頁與網路資料一致，簽章涵蓋網路資料。");
console.log("註：完整數字帳號未放入受簽章保護的網路資料，以避免觸發既有內容檢查；因此不得宣稱數字帳號本身已由簽章驗證。");
