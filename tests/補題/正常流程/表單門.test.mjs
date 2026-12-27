import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { 開表單門 } from "../../../door/表單門.mjs";

function 訂閱服務(設定 = {}) {
  return 開表單門({ 密鑰: randomUUID(), 設定, 現在: () => 1_800_000_000 });
}

test("兩位讀者訂閱刊物，確認時各自對上原來的代號", async () => {
  const 門 = 訂閱服務();
  const 表 = "旅宿月刊";
  const 甲 = await 門.送({ 表, 票: 門.發票(表), 信箱: "guest-a@example.com" });
  const 乙 = await 門.送({ 表, 票: 門.發票(表), 信箱: "guest-b@example.com" });
  assert.ok(甲.寄 && 乙.寄);
  assert.notEqual(甲.代號, 乙.代號);
  for (const 回 of [乙, 甲]) {
    assert.deepEqual(await 門.按了確認(回.確認碼), { 確認: true, 代號: 回.代號 });
  }
});

test("訂閱成功提供雙語訊息及可讀的中文郵件主旨，全程不寄信", async () => {
  const 門 = 訂閱服務({ 收信址: "desk@example.com" });
  const 表 = "活動通知";
  const 回 = await 門.送({ 表, 票: 門.發票(表), 信箱: "guest@example.com" });
  assert.equal(回.決定, "綠");
  assert.equal(回.說.length, 2);
  assert.ok(回.說.every(x => typeof x === "string" && x.trim()));
  const 信 = new URL(回.寄信連結);
  assert.deepEqual([信.protocol, 信.pathname], ["mailto:", "desk@example.com"]);
  assert.equal(信.searchParams.get("subject"), "我要訂閱");
});
