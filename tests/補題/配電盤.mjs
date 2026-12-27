// 補題：配電盤（本機界線測試）
// 守：da05deaf 8cce4b6d 1e0455e4 c11f6788 ca4beb91 fc920476 98a877fa
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { 讀任務法典 } from "../../core/任務權限.mjs";
const 法 = 讀任務法典(readFileSync(new URL("../../core/任務權限法典.txt", import.meta.url), "utf8"));
import { 開任務 } from "../../core/配電盤.mjs";

const 價目 = (每次花費, 資料 = "公開資訊") => ({ 每次花費, 資料 });
function 開(工具們, 執行器, { 額度 = 5, 問人 } = {}) {
  const 單 = { 本站: "shop.example", 授權過的第三方們: [], 工具們, 保險絲額度: 額度 };
  return 開任務({ 單, 法, 執行器, 問人 });
}
const 收 = 實收 => () => ({ 收據: { 實收 } });

// 工具需要同時有價目和可呼叫的執行器。
const 項目 = { 報表: 價目(1) };
assert.throws(() => 開({}, { 報表: 收(1) }), TypeError);
assert.throws(() => 開(項目, { 報表: null }), TypeError);
assert.doesNotThrow(() => 開(項目, { 報表: 收(1) }));

// 金額比較容差為 10⁻⁹，帳目則按六位小數結清。正好等於容差仍在範圍內。
{
  const { 代理, 主人 } = 開(項目, { 報表: 收(1.000000001) });
  assert.equal((await 代理.辦({ 工具: "報表" })).做了, true);
  assert.equal(主人.看帳().停, "");
  assert.equal(主人.看帳().結清, 1);
}
{
  const { 代理, 主人 } = 開(項目, { 報表: 收(1) }, { 額度: 0.999999999 });
  assert.equal((await 代理.辦({ 工具: "報表" })).做了, true);
  assert.deepEqual([主人.看帳().結清, 主人.看帳().留著], [1, 0]);
}

// 主人停止後，下一筆不產生確認卡。法典已判定拒絕時也不打擾主人。
{
  let 提示 = 0, 執行 = 0;
  const 做 = () => { 執行++; return { 收據: { 實收: 1 } }; };
  const { 代理, 主人 } = 開(
    { 付款: 價目(1, "付款"), 個人訊息: 價目(0, "私人對話") },
    { 付款: 做, 個人訊息: 做 },
    { 問人: () => { 提示++; return "decline"; } },
  );
  assert.deepEqual(await 代理.辦({ 工具: "個人訊息" }), { 做了: false, 原因: "守門不准" });
  assert.equal(提示, 0);
  主人.停();
  assert.deepEqual(await 代理.辦({ 工具: "付款" }), { 做了: false, 原因: "主人喊停" });
  assert.deepEqual([提示, 執行, 主人.看帳().明細.length], [0, 0, 0]);
}

// 缺收據先留款；補到時只結清一次，對已結清及不存在的單號均不改帳。
{
  const { 代理, 主人 } = 開(項目, { 報表: () => ({}) });
  const 回 = await 代理.辦({ 工具: "報表" });
  assert.equal(回.做了, "不明");
  assert.equal(主人.看帳().留著, 1);
  assert.equal(主人.對帳(回.單號, {}), "收據不明，錢先留著");
  assert.equal(主人.看帳().留著, 1);
  const 據 = { 實收: 0.75 };
  assert.equal(主人.對帳(回.單號, 據), "");
  const 定稿 = 主人.看帳();
  assert.deepEqual([定稿.結清, 定稿.留著], [0.75, 0]);
  for (const 號 of [回.單號, "無此單"]) {
    assert.equal(主人.對帳(號, 據), "沒有這筆不明的");
    assert.deepEqual(主人.看帳(), 定稿);
  }
}
