// 替任何一個開放代理網站簽 NandaSeal 章（健檢頁 H8「黃：少簽章」的修法）。
// 用法：node tools/簽章.mjs <網站資料夾> <網站來源，例如 https://your-site.example> <代理網路名> [發布者名稱]
// 讀資料夾裡的 agent-manifest.json 和 <網路名>.network.json，寫出 agent-facts.signed.json（90 天）。
// 每次都換一把新的簽章鑰匙；私鑰用完就丟，不存檔、不印出來（和 tools/簽本站.mjs 同一種做法）。
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { generatePublisherKeyPair, signAgentFacts } from "../vendor/nanda-seal/crypto-seal.js";

const [資料夾, 來源, 網路名, 發布者] = process.argv.slice(2);
if (!資料夾 || !來源 || !網路名) { console.error("用法：node tools/簽章.mjs <網站資料夾> <網站來源> <代理網路名> [發布者名稱]"); process.exit(2); }
let 源;
try { 源 = new URL(來源); } catch { console.error(`網站來源拆不開：${來源}`); process.exit(2); }
if (源.protocol !== "https:") { console.error("網站來源要是 https"); process.exit(2); }
const 讀 = async (f) => JSON.parse(await readFile(path.join(資料夾, f), "utf8"));
const 說明 = await 讀("agent-manifest.json");
const 章 = await signAgentFacts({ siteOrigin: 源.origin, publisherName: 發布者 || 說明.brand || 源.hostname, manifest: 說明, network: await 讀(`${網路名}.network.json`), ttlHours: 24 * 90, ...(await generatePublisherKeyPair()) });
await writeFile(path.join(資料夾, "agent-facts.signed.json"), JSON.stringify(章, null, 2) + "\n");
console.log(`簽好了：${path.join(資料夾, "agent-facts.signed.json")}，到期 ${章.claims.expires_at}`);
