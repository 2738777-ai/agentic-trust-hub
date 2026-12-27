import test from "node:test";
import assert from "node:assert/strict";
import 服務, { 規矩 } from "../../../worker/worker.js";
import { 版本 } from "../../../worker/版本.js";

async function 讀(路) {
  const 來源 = "https://hotel.example";
  const 請求 = new Request("https://service.example" + 路, { headers: { Origin: 來源 } });
  let 外呼 = 0;
  const 回 = await 服務.fetch(請求, { ALLOWED_ORIGINS: 來源 }, {}, () => {
    外呼++;
    throw Error("測試不使用網路");
  });
  assert.equal(外呼, 0);
  assert.equal(回.status, 200);
  assert.match(回.headers.get("Content-Type"), /^application\/json/);
  return 回;
}

test("健康頁回傳本版服務名稱和版本號，重新整理取得當次資料", async () => {
  const 回 = await 讀("/health");
  assert.equal(回.headers.get("Cache-Control"), "no-store");
  assert.ok(版本.總指紋);
  assert.deepEqual(await 回.json(), { 服務: "trust-hub-llm", 總指紋: 版本.總指紋 });
});

test("網站讀取可選模型目錄，保留設定順序與標準清單格式", async () => {
  const 回 = await 讀("/v1/models");
  const 目錄 = await 回.json();
  assert.equal(回.headers.get("Access-Control-Allow-Origin"), "https://hotel.example");
  assert.equal(目錄.object, "list");
  assert.ok(目錄.data.length > 0);
  assert.deepEqual(目錄.data, 規矩.模型們.map(id => ({ id, object: "model" })));
});
