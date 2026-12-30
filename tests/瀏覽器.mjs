// 要真瀏覽器的考題從這裡拿。少了套件就講清楚「跑不了」，不要讓人以為是考題沒過（2026-12-30 Muse 沒先 npm install，把跑不了當成錯）。
export const 沒裝 = (e) => ["ERR_MODULE_NOT_FOUND", "MODULE_NOT_FOUND"].includes(e?.code) && /Cannot find package/.test(e.message);
export const 沒裝的話 = "跑不了，不是考題沒過：少了套件。請先執行 npm install，再跑一次。\nCould not run (this is not a failed test): packages are missing. Run npm install first.";
export let chromium;
try { ({ chromium } = await import("playwright-core")); } catch (e) { if (!沒裝(e)) throw e; console.log(沒裝的話); process.exit(2); }
