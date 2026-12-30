// 抄站：node tests/抄站.mjs　整站連簽章一字不差抄到別的網址，不准放行（閘門規矩 24）。用真的簽章檔，不連網。
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs"; import { tmpdir } from "node:os"; import path from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url";
import { 檢查夥伴, 安裝閘門 } from "../trust-gate.js"; import * as 翻 from "../core/翻譯器.mjs"; import * as 具 from "../core/工具.mjs"; import { signAgentFacts, generatePublisherKeyPair } from "../vendor/nanda-seal/crypto-seal.js"; import { Engine } from "../runtime/engine.js";
const 根 = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), 讀 = (f) => readFileSync(path.join(根, f), "utf8"), 法 = 讀("core/法典.en.txt"), 核 = { ...翻, ...具 };
let 過 = 0, 錯 = 0; const 驗 = (c, 名, 補 = "") => { c ? 過++ : 錯++; console.log((c ? "通過 " : "失敗 ") + 名 + (c ? "" : "　" + JSON.stringify(補))); };
const 夾 = "worker/partners/harbor_notice_board/", 說明 = JSON.parse(讀(夾 + "agent-manifest.json")), 網 = 說明.networks[0], 原址 = "https://trust-hub-llm.2738777.workers.dev/harbor_notice_board", 章檔 = "agent-facts.signed.json";
// 一個假網站：不管掛在哪個網址，給的都是同一套檔（改 可以換掉其中幾個）
const 店 = (址, 改 = {}) => { const 被問 = [], 抓 = async (u) => { 被問.push(String(u)); const f = new URL(u).href.slice(址.length + 1), 字 = f in 改 ? 改[f] : (() => { try { return 讀(夾 + f); } catch { return null; } })(); return 字 == null ? new Response("", { status: 404 }) : new Response(字, { status: 200 }); }; return { 抓, 被問 }; };
const 看 = async (址, 改, 用 = 核) => { const s = 店(址, 改); try { const r = await 檢查夥伴(址, 網.name, { 核: 用, 法典文字: 法, 底fetch: s.抓 }); return { 放: r.放行, 碼: r.理由.map((x) => x.代碼).join(), 決: r.決定, 說: r.說明們["真偽檢查（NandaSeal）"] }; } catch (e) { return { 放: false, 錯: e.message }; } };
const 重簽 = async (址) => { const k = await generatePublisherKeyPair(); return JSON.stringify(await signAgentFacts({ siteOrigin: 址, publisherName: "Harbor Notice Board mirror", manifest: 說明, network: (await import("../runtime/hocon.js")).parseHocon(讀(夾 + 網.hocon)), ...k })); };

export async function 考(用 = 核) {
  const 出 = [], 記 = (名, c, 補) => 出.push([名, c, 補]); let r;
  r = await 看(原址, {}, 用); 記("本人：在自己的網址，照常綠燈放行", r.放 && r.決 === "綠", r);
  for (const [名, 址] of [["別的網域", "https://copy-cat.example/harbor_notice_board"], ["網域前面一樣、後面多一段", "https://trust-hub-llm.2738777.workers.dev.copy-cat.example/harbor_notice_board"], ["同網域、別的路徑", "https://trust-hub-llm.2738777.workers.dev/other"], ["路徑多幾個字", "https://trust-hub-llm.2738777.workers.dev/harbor_notice_board_2"], ["換埠號", "https://trust-hub-llm.2738777.workers.dev:8443/harbor_notice_board"], ["沒加密", "http://trust-hub-llm.2738777.workers.dev/harbor_notice_board"]]) { r = await 看(址, {}, 用); 記(`整站照抄到：${名}，拒`, !r.放 && /WRONG_ADDRESS/.test(r.碼 ?? "") && r.決 === "拒", r); }
  { const c = JSON.parse(讀(夾 + 章檔)); c.claims.site_origin = "https://copy-cat.example/harbor_notice_board"; r = await 看("https://copy-cat.example/harbor_notice_board", { [章檔]: JSON.stringify(c) }, 用); 記("抄走以後，把簽章上的網址也改掉：簽名對不上，拒", !r.放 && r.決 === "拒" && !/WRONG_ADDRESS|VERIFIED/.test(r.碼 ?? "VERIFIED"), r); }
  for (const [名, 址] of [["空的", ""], ["不是網址", "my shop"], ["javascript:", "javascript:alert(1)"], ["帶帳號", "https://copy-cat.example@trust-hub-llm.2738777.workers.dev/harbor_notice_board"]]) { r = await 看(原址, { [章檔]: await 重簽(址) }, 用); 記(`簽章上的網址看不懂（${名}）：拒`, !r.放 && /WRONG_ADDRESS/.test(r.碼 ?? ""), r); }
  r = await 看(原址, { [章檔]: await 重簽("https://TRUST-hub-llm.2738777.workers.dev/harbor_notice_board/") }, 用); 記("大小寫、多一條斜線：算同一個，照常放行", r.放, r);
  r = await 看(原址, { [章檔]: await 重簽("https://trust-hub-llm.2738777.workers.dev") }, 用); 記("簽章只寫網域：底下的路徑都算，照常放行", r.放, r);
  return 出;
}
if (path.resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) {
  for (const [名, c, 補] of await 考()) 驗(c, 名, 補);
  { const s = 店("https://copy-cat.example/harbor_notice_board"), e = new Engine({ originUrl: "https://me.example" }); e.top = { base: "https://me.example", manifest: { networks: [{ name: "me" }], allowed_peers: [原址] } }; e.actions.remoteLoads ??= new Map(); 安裝閘門(e, { 載入核心: async () => 核, 讀法典: async () => 法, 底fetch: s.抓 }); let 話 = ""; try { await e.resolveRemote(`https://copy-cat.example/harbor_notice_board/${網.name}`, [], null); } catch (x) { 話 = x.message; } 驗(話 && s.被問.length === 0, "抄站不在站長的名單上：連問都不問它", { 話, 被問: s.被問 }); }
  { const r = await 看("https://copy-cat.example/harbor_notice_board", { [章檔]: await 重簽("https://copy-cat.example/harbor_notice_board") }); console.log(`做不到：抄走以後用自己的鑰匙、寫自己的網址重簽，簽章檢查會說${r.放 ? "是真的（放行）" : "不行"}。簽章只證明「這個網址的人沒改過內容」，不證明他是誰；這一種只靠站長的名單擋。`); }
  // 剪線：把比對剪掉，考題要叫
  { const 源 = 讀("core/工具.mjs").replace(/from "(\.\.?\/.+?)"/g, (_, f) => `from "${pathToFileURL(path.join(根, "core", f)).href}"`), 夾2 = mkdtempSync(path.join(tmpdir(), "zhan-")), 沒叫 = []; let i = 0;
    const 剪們 = [["整個不比", "環境.真網址 && !同一個網址", "false && !同一個網址"], ["不比網域", "a.origin === b.origin && ", ""], ["不比路徑", " && 路(b).startsWith(路(a))", ""], ["路徑不補斜線", '.replace(/\\/+$/, "") + "/"', '.replace(/\\/+$/, "")'], ["帳號不管", "!a.username && ", ""], ["看不懂當一樣", "catch { return false; } };\n\n// 網路檔", "catch { return true; } };\n\n// 網路檔"]];
    for (const [名, 甲, 乙] of 剪們) { if (源.split(甲).length !== 2) { 沒叫.push(`${名}（找不到線）`); continue; } const f = path.join(夾2, `${++i}.mjs`); writeFileSync(f, 源.replace(甲, 乙)); if (!(await 考({ ...翻, ...(await import(pathToFileURL(f).href)) })).some(([, c]) => !c)) 沒叫.push(名); }
    驗(!沒叫.length, `剪線：剪 ${剪們.length} 條，考題都會叫`, 沒叫); }
  console.log(`\n合計：${過}/${過 + 錯} 通過`); process.exit(錯 ? 1 : 0);
}
