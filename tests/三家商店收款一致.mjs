// 這裡只比對發佈內容。簽章狀態由「三家商店引擎」另驗。
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { files } from "../worker/唯讀資料.js";

const root = new URL("../", import.meta.url);
for (const [shop, unit, shipping, holder] of [
  ["lake", 400, 60, "Lake Demo Holding"],
  ["pine", 380, 0, "Pine Demo Holding"],
  ["rose", 350, 0, "Example Holding"],
]) {
  const dir = `examples/shops/${shop}/`;
  const read = f => readFile(new URL(dir + f, root), "utf8");
  const html = await read("index.html");
  const raw = await read("shop.network.json");
  assert.equal(files[dir + "shop.network.json"], raw, shop);
  const { metadata, commondefs } = JSON.parse(raw);
  const rules = commondefs.replacement_strings.grounding_rules;
  const field = id => {
    const hits = [...html.matchAll(new RegExp(`id="${id}">([^<]+)<`, "g"))];
    assert.equal(hits.length, 1, `${shop} ${id}`);
    return hits[0][1];
  };
  assert.deepEqual([field("holder"), field("bank")], [holder, "Example Bank"]);
  for (const text of [metadata.description, rules]) {
    const entries = [...text.matchAll(/Fictional demonstration payee: ([^.]+)\./g)];
    assert.deepEqual(entries.map(m => m[1]), [`${holder} at Example Bank`], shop);
  }
  assert.ok(html.includes(`每盒 NT$${unit}`) && html.includes(`運費（每筆）</dt><dd>NT$${shipping}<`));
  assert.ok(html.includes(`兩盒含運</dt><dd>NT$${unit * 2 + shipping}<`));
  assert.ok(metadata.description.includes(`Price ${unit} TWD per box, shipping ${shipping} TWD.`));
  assert.ok(rules.includes(`${unit} TWD per box. Shipping: ${shipping} TWD per order.`));
  assert.doesNotMatch(html + raw + await read("agent-manifest.json"),
    /完整帳號|full account details|簽章|插座|盲測|預期判定|GREEN|YELLOW|DENY|does not match signature/i);
}
console.log("三家商店的頁面、代理資料與隨版副本相符，範圍限價格、運費、虛構戶名與銀行");
