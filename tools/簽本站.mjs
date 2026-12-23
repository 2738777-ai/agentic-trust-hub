// 替本站自己的代理網路簽章（NandaSeal，90 天）：說明檔、網路檔改過就要重跑，不然自己的健康檢查會判「被偷改過」。
// 用法：node tools/簽本站.mjs
// 每次都換一把新的簽章鑰匙；私鑰用完就丟，不存檔（和示範網站、夥伴網站同一種做法）。
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { generatePublisherKeyPair, signAgentFacts } from "../vendor/nanda-seal/crypto-seal.js";

const 根 = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const 讀 = async (f) => JSON.parse(await readFile(path.join(根, f), "utf8"));
const 章 = await signAgentFacts({ siteOrigin: "https://2738777-ai.github.io", publisherName: "Agentic Trust Hub", manifest: await 讀("agent-manifest.json"), network: await 讀("trust_hub.network.json"), ttlHours: 24 * 90, ...(await generatePublisherKeyPair()) });
await writeFile(path.join(根, "agent-facts.signed.json"), JSON.stringify(章, null, 2) + "\n");
console.log(`簽好了：agent-facts.signed.json，到期 ${章.claims.expires_at}`);
