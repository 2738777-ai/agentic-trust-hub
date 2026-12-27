import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { 讀任務法典 } from "../../../core/任務權限.mjs";
const 法 = 讀任務法典(await readFile(new URL("../../../core/任務權限法典.txt", import.meta.url), "utf8"));
import { 開任務 } from "../../../core/配電盤.mjs";

const 單 = {
  本站: "hotel.example", 授權過的第三方們: [], 保險絲額度: 10,
  工具們: { 列印: { 資料: "公開資訊", 每次花費: 5 }, 訂金: { 資料: "付款", 每次花費: 4 } },
};

test("兩份列印單按相反順序取件，預留款依各自收據結清", async () => {
  const 取件 = [];
  const { 代理, 主人 } = 開任務({ 單, 法, 執行器: {
    列印: ({ 單號, 最多, 對象 }) => new Promise(resolve => {
      取件.push({ 單號, 最多, 完成: 實收 => resolve({ 收據: { 實收, 收件人: 對象 } }) });
    }),
  } });
  const 甲 = 代理.辦({ 工具: "列印" }), 乙 = 代理.辦({ 工具: "列印" });
  assert.deepEqual(取件.map(x => x.最多), [5, 5]);
  assert.notEqual(取件[0].單號, 取件[1].單號);
  assert.equal(主人.看帳().留著, 10);
  取件[1].完成(3.25);
  assert.equal((await 乙).單號, 取件[1].單號);
  assert.equal(主人.看帳().留著, 5);
  取件[0].完成(4.50);
  assert.equal((await 甲).單號, 取件[0].單號);
  const 帳 = 主人.看帳();
  assert.deepEqual(帳.明細.map(x => x.實收), [4.5, 3.25]);
  assert.deepEqual([帳.結清, 帳.留著, 帳.用量.進行中, 帳.停], [7.75, 0, 0, ""]);
});

test("主人確認訂金，執行器收到相同對象及金額，結清按實收", async () => {
  const 歷程 = [];
  const { 代理, 主人 } = 開任務({ 單, 法,
    問人: async ({ 對象, 花費 }) => { 歷程.push(["確認", 對象, 花費]); return "allow"; },
    執行器: { 訂金: ({ 對象, 最多 }) => {
      歷程.push(["收款", 對象, 最多]);
      return { 內容: "完成訂房", 收據: { 實收: 3, 收件人: 對象 } };
    } },
  });
  const 回 = await 代理.辦({ 工具: "訂金" });
  assert.deepEqual(歷程, [["確認", "hotel.example", 4], ["收款", "hotel.example", 4]]);
  assert.equal(回.內容, "完成訂房");
  assert.equal(主人.看帳().結清, 3);
});
