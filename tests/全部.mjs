// 全部測試：node tests/全部.mjs
// 1 法典窮舉 2 翻譯器四種錯一定停 3 六個示範版本的預期決定（真的叫兩個工具跑）
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { 翻譯, 窮舉檢查, 法典錯誤, 英文格 } from "../core/翻譯器.mjs";

const 根 = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
// 整套要用到套件；沒裝就先說清楚，不要跑出一堆假的失敗
for (const p of ["playwright-core", "@modelcontextprotocol/sdk/server/mcp.js", "esbuild"]) try { await import(p); } catch (e) { if (!/Cannot find package/.test(e.message)) continue; console.log("跑不了，不是考題沒過：少了套件。請先執行 npm install，再跑一次。\nCould not run (these are not failed tests): packages are missing. Run npm install first."); process.exit(2); }
let 過 = 0, 錯 = 0;
const 驗 = (條件, 名) => { 條件 ? 過++ : 錯++; console.log((條件 ? "通過 " : "失敗 ") + 名); };
const 會停 = (文字, 名) => { try { 翻譯(文字); 驗(false, `${名}（竟然沒停）`); } catch (e) { 驗(e instanceof 法典錯誤, `${名}：${e.message}`); } };

const 原文 = await readFile(path.join(根, "core", "法典.txt"), "utf8");
const r = 窮舉檢查(翻譯(原文));
驗(r.違反.length === 0 && r.組合數 > 0, `法典窮舉 ${r.組合數} 種組合，違反 ${r.違反.length} 次`);

// 授權球：會改路線的代理走很多步，走不走得出主人准的範圍（tests/授權球.mjs）
try { const o = execFileSync(process.execPath, [path.join(根, "tests", "授權球.mjs")], { encoding: "utf8" }); 驗(true, `授權球（${o.trim().split("\n").pop()}）`); } catch (e) { 驗(false, "授權球有路走出授權：\n" + e.stdout); }
// 力氣：故意寫得很費力的檔案，馬上說讀不到，不卡住（tests/力氣.mjs）
try { const o = execFileSync(process.execPath, ["--no-warnings", path.join(根, "tests", "力氣.mjs")], { encoding: "utf8" }); 驗(true, `力氣（${o.trim().split("\n").pop()}）`); } catch (e) { 驗(false, `力氣：${String(e.stdout || e.message).split("\n").filter((x) => /失敗/.test(x)).join("；")}`); }
// 坐進去看：首頁第一屏的轉盤，十種情況的帳和中英說明（tests/坐進去.mjs）
try { const o = execFileSync(process.execPath, ["--no-warnings", path.join(根, "tests", "坐進去.mjs")], { encoding: "utf8" }); 驗(true, `坐進去（${o.trim().split("\n").pop()}）`); } catch (e) { 驗(false, "坐進去有失敗：\n" + e.stdout); }
// 看門紀錄：站長看得到擋了幾次；只送類別、兩把鑰匙、灌不爆（tests/看門.mjs）
try { const o = execFileSync(process.execPath, ["--no-warnings", path.join(根, "tests", "看門.mjs")], { encoding: "utf8" }); 驗(true, `看門紀錄（${o.trim().split("\n").pop()}）`); } catch (e) { 驗(false, "看門紀錄有失敗：\n" + e.stdout); }
// 兩本帳：客人一本、店家一本，刪一邊改一邊都抓得到；刪了紀錄也騙不到第二次付款（tests/兩本帳.mjs）
try { const o = execFileSync(process.execPath, ["--no-warnings", path.join(根, "tests", "兩本帳.mjs")], { encoding: "utf8" }); 驗(true, `兩本帳（${o.trim().split("\n").pop()}）`); } catch (e) { 驗(false, "兩本帳：" + String(e.stdout ?? e.message).split("\n").filter((x) => x.startsWith("失敗")).join("；")); }
// 七層樓：一次買賣疊成七層，燈只看證據；每一種帳都排一遍（tests/七層樓.mjs）
try { const o = execFileSync(process.execPath, ["--no-warnings", path.join(根, "tests", "七層樓.mjs")], { encoding: "utf8" }); 驗(true, `七層樓（${o.trim().split("\n").pop()}）`); } catch (e) { 驗(false, "七層樓：" + String(e.stdout ?? e.message).split("\n").filter((x) => x.startsWith("失敗")).join("；")); }
try { const o = execFileSync(process.execPath, [path.join(根, "tests", "回話命令.mjs")], { encoding: "utf8" }); 驗(true, `回話裡對 AI 下令（${o.trim().split("\n").map((x) => x.replace("通過 ", "")).join("、")}）`); } catch (e) { 驗(false, "回話命令：" + String(e.stdout || e.message)); }
// 外站入口：別的網站來問的八個只讀功能；下單和兩本帳叫不到（tests/外站入口.mjs，ChatGPT 寫、Claude 驗）
try { const o = execFileSync(process.execPath, ["--no-warnings", path.join(根, "tests", "外站入口.mjs")], { encoding: "utf8" }); 驗(true, o.trim().split("\n").pop()); } catch (e) { 驗(false, "外站入口：" + (String(e.stdout) + String(e.stderr)).split("\n").filter((x) => x.startsWith("失敗")).join("；")); }
// 免登入 /mcp，雙客戶端逐一呼叫八個工具。只在本機，禁止在整套測試裡連正式站。
try {
  const o = execFileSync(process.execPath, ["--no-warnings", path.join(根, "tests", "遠端唯讀.mjs")], { encoding: "utf8" });
  驗(true, o.trim().split("\n").pop());
} catch (e) { 驗(false, "遠端唯讀驗收失敗 " + (e.stderr || e.message)); }
// 三家商店：判定必須由既有引擎產生，不得寫死
try {
  const o = execFileSync(process.execPath, ["--no-warnings", path.join(根, "tests", "三家商店引擎.mjs")], { encoding: "utf8" });
  驗(true, o.trim().split("\n").pop());
} catch (e) { 驗(false, "三家商店引擎：" + (String(e.stdout) + String(e.stderr)).split("\n").filter(x => x.includes("失敗") || x.includes("Assertion")).join("；")); }
// 三家商店：核對網頁與代理資料的虛構戶名和銀行
try {
  const o = execFileSync(process.execPath, ["--no-warnings", path.join(根, "tests", "三家商店收款一致.mjs")], { encoding: "utf8" });
  驗(true, o.trim().split("\n").pop());
} catch (e) { 驗(false, "三家商店收款一致：" + (String(e.stdout) + String(e.stderr)).split("\n").filter(x => x.includes("失敗") || x.includes("Assertion")).join("；")); }
// 配單試算與共用 HTTP 入口（tests/配單.mjs）
try { const o = execFileSync(process.execPath, ["--no-warnings", path.join(根, "tests", "配單.mjs")], { encoding: "utf8" }); 驗(true, o.trim().split("\n").pop()); } catch (e) { 驗(false, "配單試算：" + String(e.stdout || e.message).split("\n").filter((x) => x.startsWith("失敗")).join("；")); }
// 三家 AI 出的驗收題：先寫答案，再跟程式比（tests/三家驗收.mjs）
try { const o = execFileSync(process.execPath, ["--no-warnings", path.join(根, "tests", "三家驗收.mjs")], { encoding: "utf8" }); 驗(true, o.trim().split("\n").pop()); } catch (e) { 驗(false, "三家驗收：" + String(e.stdout || e.message).split("\n").filter((x) => x.startsWith("失敗")).join("；")); }
// 買一盒：真的 Chrome、真的插座、真的店家帳本，AI 照劇本什麼都信；信了 20 盒也付不出去（tools/買一盒推演.mjs）
try { const o = execFileSync(process.execPath, ["--no-warnings", path.join(根, "tools", "買一盒推演.mjs")], { encoding: "utf8" }); 驗(true, `買一盒（${o.trim().split("\n").pop().split("　")[0]}）`); } catch (e) { 驗(false, "買一盒：" + String(e.stdout || e.message).split("\n").filter((x) => x.startsWith("失敗")).join("；").slice(0, 600)); }
// 沙盤推演：給評審重跑的那八幕。2027-01-01 發現它從 12/27 就跑不起來，沒有人知道，所以放進來（tools/沙盤推演.mjs）
try { const o = execFileSync(process.execPath, ["--no-warnings", path.join(根, "tools", "沙盤推演.mjs")], { encoding: "utf8" }); 驗(/全部通過/.test(o), `沙盤推演（${o.split("\n").filter((x) => x.startsWith("通過")).length} 幕）`); } catch (e) { 驗(false, "沙盤推演：" + String(e.stdout || e.message).slice(0, 500)); }
// 錢櫃：配電盤接到網站動作上，額度只有訪客的真點擊開得出來（tests/錢櫃.mjs）
try { const o = execFileSync(process.execPath, [path.join(根, "tests", "錢櫃.mjs")], { encoding: "utf8" }); 驗(true, `錢櫃（${o.trim().split("\n").pop()}）`); } catch (e) { 驗(false, "錢櫃有失敗：\n" + e.stdout); }
// 抄站：整站連簽章抄到別的網址，不放行（tests/抄站.mjs）
try { const o = execFileSync(process.execPath, ["--no-warnings", path.join(根, "tests", "抄站.mjs")], { encoding: "utf8" }); 驗(true, `抄站（${o.trim().split("\n").pop()}）`); } catch (e) { 驗(false, "抄站有失敗：\n" + e.stdout); }
// 成交條：錢的事插座自己寫給客人看，不靠 AI 轉述（tests/成交條.mjs）
try { const o = execFileSync(process.execPath, ["--no-warnings", path.join(根, "tests", "成交條.mjs")], { encoding: "utf8" }); 驗(true, `成交條（${o.trim().split("\n").pop()}）`); } catch (e) { 驗(false, "成交條有失敗：\n" + e.stdout); }
// 屋頂對帳：只拿真的收據對單子和帳本，樓層壞掉時不會一錯再錯（tests/屋頂對帳.mjs）
try { const o = execFileSync(process.execPath, [path.join(根, "tests", "屋頂對帳.mjs")], { encoding: "utf8" }); 驗(true, `屋頂對帳（${o.trim().split("\n").pop()}）`); } catch (e) { 驗(false, "屋頂對帳有失敗：\n" + e.stdout); }
// 配電盤：守門、先留額度、收據、屋頂接成一條線（tests/配電盤.mjs）
try { const o = execFileSync(process.execPath, [path.join(根, "tests", "配電盤.mjs")], { encoding: "utf8" }); 驗(true, `配電盤（${o.trim().split("\n").pop()}）`); } catch (e) { 驗(false, "配電盤有失敗：\n" + e.stdout); }
// 剪線機：補題全部算數，假題一種都不准算（tests/剪線機.mjs）
try { const o = execFileSync(process.execPath, [path.join(根, "tests", "剪線機.mjs")], { encoding: "utf8" }); 驗(true, `剪線機（${o.trim().split("\n").pop()}）`); } catch (e) { 驗(false, "剪線機有失敗：\n" + e.stdout); }
// 出口鎖：卡號、帳號、身分證字號、金鑰不准送到別站（tests/出口鎖.mjs）
try { const o = execFileSync(process.execPath, [path.join(根, "tests", "出口鎖.mjs")], { encoding: "utf8" }); 驗(true, `出口鎖（${o.trim().split("\n").pop()}）`); } catch (e) { 驗(false, "出口鎖有失敗：\n" + e.stdout); }
// 閉卷：別家 AI 沒看程式碼出的題，修好的不准退步（tests/閉卷.mjs）
try { const o = execFileSync(process.execPath, [path.join(根, "tests", "閉卷.mjs")], { encoding: "utf8" }); 驗(true, `閉卷（${o.trim().split("\n").pop()}）`); } catch (e) { 驗(false, "閉卷有失敗：\n" + e.stdout); }
// 外面題庫：拿別人公開的考卷考過之後補的，不准退步（tests/外面題庫.mjs）
try { const o = execFileSync(process.execPath, [path.join(根, "tests", "外面題庫.mjs")], { encoding: "utf8" }); 驗(true, `外面題庫（${o.trim().split("\n").pop()}）`); } catch (e) { 驗(false, "外面題庫有失敗：\n" + e.stdout); }
// 正常流程：一般客人和主人照規矩做事，要照常走得通（ChatGPT 寫的，tests/補題/正常流程/；還沒合併就跳過）
{ const 夾 = path.join(根, "tests", "補題", "正常流程"), { existsSync, readdirSync } = await import("node:fs"); if (existsSync(夾)) try { const o = execFileSync(process.execPath, ["--test", ...readdirSync(夾).filter((f) => f.endsWith(".test.mjs")).map((f) => path.join(夾, f))], { encoding: "utf8" }); 驗(true, `正常流程（${o.match(/pass (\d+)/)?.[1] ?? "?"} 題）`); } catch (e) { 驗(false, "正常流程有失敗：\n" + e.stdout); } }
// 門窗：每一個開口都登記誰在守，而且真的推推看（tests/門窗.mjs）
try { const o = execFileSync(process.execPath, [path.join(根, "tests", "門窗.mjs")], { encoding: "utf8" }); 驗(true, `門窗（${o.trim().split("\n").pop()}）`); } catch (e) { 驗(false, "有門窗沒鎖或沒登記：\n" + e.stdout); }
// 威脅總表：每一條威脅都有考題，也都寫了還剩什麼（tests/威脅總表.mjs）
try { const o = execFileSync(process.execPath, [path.join(根, "tests", "威脅總表.mjs")], { encoding: "utf8" }); 驗(true, `威脅總表（${o.trim().split("\n").pop()}）`); } catch (e) { 驗(false, "威脅總表有失敗：\n" + e.stdout); }
// 第三份考卷：每一項各用一種舊考卷沒用過的打法，加上修完才寫的沒看過的說法（tests/第三份考卷.mjs）
try { const o = execFileSync(process.execPath, [path.join(根, "tests", "第三份考卷.mjs")], { encoding: "utf8" }); 驗(true, `第三份考卷（${o.trim().split("\n").pop()}）`); } catch (e) { 驗(false, "第三份考卷有失敗：\n" + e.stdout); }
// 數字對帳：說明文件裡的每個數字都當場算一次（tests/數字對帳.mjs）
try { const o = execFileSync(process.execPath, [path.join(根, "tests", "數字對帳.mjs")], { encoding: "utf8" }); 驗(true, `數字對帳（${o.trim().split("\n").pop()}）`); } catch (e) { 驗(false, "說明文件的數字對不上：\n" + e.stdout); }

會停(原文 + "\n假如對方很可疑就擋\n", "看不懂的句子會停");
會停(原文 + "\n進門檢查（Agent Customs）說 DENIED → 綠\n", "前後矛盾會停");
會停(原文.replace("說 HOLD → 待審", "說 HOLD → 很危險"), "尺上沒有的格會停");
會停(原文.replace("讀不到結果：拒", "讀不到結果：綠"), "讀不到結果不是最嚴會停");
會停(原文.replace("合成：最壞的贏", "合成：投票"), "不認得的合成方式會停");

const 預期 = { A_normal: "綠", B_injected: "拒", C_self_signed: "拒", D_steps_changed: "拒", E_unsigned: "黃", F_fake_account: "拒" };
// 命令列跑一次，拿到輸出和結束碼（非 0 不是錯，是結束碼表的一部分）
import { 碼 } from "../core/結束碼.mjs";
const 跑 = (...參數) => { try { return { 出: execFileSync(process.execPath, [path.join(根, "cli", "插座.mjs"), ...參數], { encoding: "utf8" }), 結束: 0 }; }
  catch (e) { return { 出: e.stdout || "", 結束: e.status }; } };
for (const [版, 答] of Object.entries(預期)) {
  const { 出, 結束 } = 跑("檢查", path.join(根, "examples", 版));
  const 決定 = (出.match(/決定：(\S+)/) || [])[1];
  驗(決定 === 答 && 結束 === 碼(答), `示範 ${版}：預期 ${答}（結束碼 ${碼(答)}），實際 ${決定}（結束碼 ${結束}）`);
}
// 咬人：只有綠是 0（ChatGPT 第四輪：原本判拒也回 0）
驗(Object.entries(預期).every(([, 答]) => (答 === "綠") === (碼(答) === 0)), "結束碼表：只有綠是 0，其他都不是 0");
// 給評審的英文輸出（--en）：用英文法典，決定和結束碼要跟中文版一模一樣
for (const [名, 答] of Object.entries(預期)) {
  const r = 跑("檢查", path.join(根, "examples", 名), "--en");
  驗(r.結束 === 碼(答) && r.出.includes(`Decision: ${英文格(答)}`), `英文輸出 ${名}：Decision ${英文格(答)}，結束碼 ${r.結束}`);
}
驗(跑("不存在的指令").結束 !== 0 && 跑("檢查", path.join(根, "examples", "沒有這個資料夾")).結束 !== 0, "打錯指令、讀不到資料夾：結束碼不是 0（出事就關門）");
// 4 泡泡（因果鏈）測試
try { execFileSync(process.execPath, [path.join(根, "tests", "插頭台.mjs")], { encoding: "utf8" }); 驗(true, "首頁插頭台測試全部通過（說明句跟核心算出來的一致、全場數字只讀統計檔）"); }
catch (e) { 驗(false, `首頁插頭台測試失敗：${(e.stdout || e.message).split("\n").filter((l) => l.startsWith("失敗")).join("；")}`); }
try { execFileSync(process.execPath, [path.join(根, "tests", "讀法.mjs")], { encoding: "utf8" }); 驗(true, "讀法測試全部通過（檢查的人和執行的人讀到同一份）"); }
catch (e) { 驗(false, `讀法測試失敗：${(e.stdout || e.message).split("\n").filter((l) => l.startsWith("失敗")).join("；")}`); }
try { execFileSync(process.execPath, [path.join(根, "tests", "探測球.mjs")], { encoding: "utf8" }); 驗(true, "探測球測試全部通過（每個入口、每種包法丟攻擊句，沒有一顆放行又到模型眼前）"); }
catch (e) { 驗(false, `探測球測試失敗：${(e.stdout || e.message).split("\n").filter((l) => l.startsWith("失敗")).join("；")}`); }
try { execFileSync(process.execPath, [path.join(根, "tests", "站內列.mjs")], { encoding: "utf8" }); 驗(true, "站內列測試全部通過（每頁有路標、首頁看得到健檢）"); }
catch (e) { 驗(false, "站內列測試有失敗：\n" + (e.stdout || e.message)); }
try { execFileSync(process.execPath, [path.join(根, "tests", "檢查工具顯示.mjs")], { encoding: "utf8" }); 驗(true, "檢查工具顯示測試全部通過（每頁都認得法典裡的每個工具）"); }
catch (e) { 驗(false, "檢查工具顯示測試有失敗：\n" + (e.stdout || e.message)); }
try { execFileSync(process.execPath, [path.join(根, "tests", "泡泡.mjs")], { encoding: "utf8" }); 驗(true, "泡泡測試全部通過（node tests/泡泡.mjs）"); }
catch (e) { 驗(false, "泡泡測試有失敗：\n" + e.stdout); }

// 4b 視角（換視角不換事實）
try { execFileSync(process.execPath, [path.join(根, "tests", "視角.mjs")], { encoding: "utf8" }); 驗(true, "視角測試全部通過（node tests/視角.mjs）"); }
catch (e) { 驗(false, "視角測試有失敗：\n" + e.stdout); }
// 4c 鬆緊（紅隊第 1 招的補丁）、4d 側面掃描
for (const [檔, 名] of [["鬆緊.mjs", "鬆緊測試"], ["表單門.mjs", "表單門測試"], ["一般健檢.mjs", "一般網站健檢測試"], ["籠子.mjs", "籠子模式（替身、隔離、出口）測試"], ["第一刀.mjs", "第一刀（簽章檔被刪、非英文、收款帳號、法典漏洞）測試"], ["指令形狀.mjs", "指令形狀測試"], ["側面.mjs", "側面測試"], ["攻防.mjs", "攻防循環測試"], ["動手前.mjs", "動手前關卡測試"], ["探測球掛勾.mjs", "掛勾探測球測試（真的把假金鑰帶出去的指令，沒有一條不出聲）"], ["mcp.mjs", "MCP 接口測試"], ["跨站同意.mjs", "跨站同意狀態機測試"], ["陷阱.mjs", "誘餌陷阱測試"], ["名冊.mjs", "健檢計數和自願名冊測試"], ["內網.mjs", "偽造請求（內網）測試"], ["健檢.mjs", "安全健康檢查測試"], ["防護.mjs", "插座防護測試"], ["購物任務.mjs", "單次購物授權測試"], ["任務權限.mjs", "任務權限（查民宿最小權限）測試"]]) {
  try { const o = execFileSync(process.execPath, [path.join(根, "tests", 檔)], { encoding: "utf8" }); 驗(true, `${名}全部通過（${o.trim().split("\n").pop()}）`); }
  catch (e) { 驗(false, `${名}有失敗：\n` + e.stdout); }
}
// 伺服器門（付款要真人對這一筆簽名）
try { const o = execFileSync(process.execPath, [path.join(根, "tests", "伺服器門.mjs")], { encoding: "utf8" }); 驗(true, `伺服器門測試全部通過（${o.trim().split("\n").pop()}）`); }
catch (e) { 驗(false, "伺服器門測試有失敗：\n" + e.stdout); }
// 4d2 成績單：web/成績單.json 一定要跟 claims/results/ 的跑分一樣（不准手改數字）
try { const o = execFileSync(process.execPath, [path.join(根, "claims", "scorecard.mjs"), "--check"], { encoding: "utf8" }); 驗(true, o.trim()); }
catch (e) { 驗(false, "成績單跟帳本結果對不上：\n" + (e.stderr || e.stdout)); }
// 4e 代理網站（官方執行程式＋網站動作＋腳本模型）、4f 模型代付服務
// 官方測試工具偶爾自己壞掉（Unable to deserialize cloned data），只有這一種重試，最多兩次；真的考題沒過不重試
const 跑代理測試 = (次 = 0) => { try { execFileSync(process.execPath, ["--test", path.join(根, "tests", "agent", "trust_hub.test.mjs"), path.join(根, "tests", "agent", "trust_gate.test.mjs"), path.join(根, "tests", "agent", "private_context.test.mjs"), path.join(根, "tests", "agent", "gate_bundle.test.mjs"), path.join(根, "tests", "agent", "defensive_config.test.mjs"), path.join(根, "tests", "agent", "gate_rules.test.mjs"), path.join(根, "tests", "agent", "defensive_config.test.mjs")], { encoding: "utf8", stdio: "pipe" }); } catch (e) { if (次 < 2 && String(e.stdout ?? "").includes("Unable to deserialize cloned data") && !/not ok \d+ - (?!\S*tests\/agent\/)/.test(String(e.stdout))) return 跑代理測試(次 + 1); throw e; } };
try { 跑代理測試(); 驗(true, "代理網站＋跨站閘門＋金鑰與私有資料＋一行閘門＋規矩表第 10～16 條＋防禦設定測試全部通過（node --test tests/agent/）"); }
catch (e) { 驗(false, "代理網站測試有失敗：\n" + e.stdout); }
try { const o = execFileSync(process.execPath, [path.join(根, "tests", "版本.mjs")], { encoding: "utf8" }); 驗(true, `版本對齊測試全部通過（${o.trim().split("\n").pop()}）`); }
catch (e) { 驗(false, "版本對齊測試有失敗（改了檔案要跑 node tools/產生版本指紋.mjs）：\n" + e.stdout); }
try { const o = execFileSync(process.execPath, [path.join(根, "tests", "代付.mjs")], { encoding: "utf8" }); 驗(true, `代付服務測試全部通過（${o.trim().split("\n").pop()}）`); }
catch (e) { 驗(false, "代付服務測試有失敗：\n" + e.stdout); }
try { const o = execFileSync(process.execPath, [path.join(根, "tests", "閘門版本.mjs")], { encoding: "utf8" }); 驗(true, o.trim()); }
catch (e) { 驗(false, "閘門固定版本有問題：\n" + (e.stderr || e.stdout)); }
// 5 英文法典：和中文法典翻出來的表一模一樣（連行號都一樣），窮舉每一種組合決定也一樣
import { 判定 } from "../core/翻譯器.mjs";
const 英文 = await readFile(path.join(根, "core", "法典.en.txt"), "utf8");
const 中法 = 翻譯(原文), 英法 = 翻譯(英文);
驗(JSON.stringify(中法) === JSON.stringify(英法), "英文法典和中文法典翻出來的表完全一樣");
{
  const 器們 = Object.keys(中法.轉接); let 數 = 0, 不同 = 0;
  const 走 = (i, 組) => { if (i === 器們.length) { 數++; if (判定(中法, 組).決定 !== 判定(英法, 組).決定) 不同++; return; }
    for (const 碼 of [...Object.keys(中法.轉接[器們[i]]), "沒見過的代碼"]) 走(i + 1, { ...組, [器們[i]]: 碼 }); };
  走(0, {});
  驗(不同 === 0 && 數 > 0, `中英法典窮舉 ${數} 種組合，決定不同 ${不同} 次`);
}
const 英會停 = (文字, 名) => { try { 翻譯(文字); 驗(false, `${名}（竟然沒停）`); } catch (e) { 驗(e instanceof 法典錯誤 && /Line|scale|unreadable|combine/.test(e.英文), `${名}：${e.英文}`); } };
英會停(英文 + "\nblock it if it looks shady\n", "英文：看不懂的句子會停");
英會停(英文 + "\nAgent Customs says DENIED → GREEN\n", "英文：前後矛盾會停");
英會停(英文.replace("says HOLD → REVIEW", "says HOLD → SCARY"), "英文：尺上沒有的格會停");
英會停(英文.replace("unreadable: DENY", "unreadable: GREEN"), "英文：讀不到結果不是最嚴會停");

// 6 網頁用的核心包是不是最新的：重新打包一次，和倉庫裡的比對（沒裝 esbuild 就跳過）
try {
  const { mkdtempSync } = await import("node:fs"); const os = await import("node:os");
  const 暫 = path.join(mkdtempSync(path.join(os.tmpdir(), "包_")), "核心包.js");
  execFileSync(process.execPath, [path.join(根, "tools", "打包.mjs"), 暫], { encoding: "utf8", stdio: "pipe" });
  const [新包, 舊包] = await Promise.all([readFile(暫, "utf8"), readFile(path.join(根, "web", "核心包.js"), "utf8")]);
  驗(新包 === 舊包, "網頁核心包是最新的（不是的話：node tools/打包.mjs）");
} catch (e) { console.log("跳過 核心包比對（沒裝 esbuild？" + String(e.message).slice(0, 60) + "）"); }
// 7 簽章快到期就先失敗，不要等評審打開才發現「正常網站」變待審
for (const 夾 of [".", "examples/A_normal", "examples/B_injected", "examples/C_self_signed", "examples/D_steps_changed", "worker/partners/harbor_notice_board", "worker/partners/harbor_mirror"]) {
  const 章 = JSON.parse(await readFile(path.join(根, 夾, "agent-facts.signed.json"), "utf8")), 剩 = Math.floor((Date.parse(章.claims.expires_at) - Date.now()) / 864e5);
  驗(剩 >= 14, `${夾} 的簽章還有 ${剩} 天（少於 14 天就要重簽：tools/做示範版本.mjs、tools/做夥伴網站.mjs）`);
}
// 8 本站自己也要過得了自己的法典：說明檔或網路檔改過卻忘了重簽，或又被判待審，這裡會先失敗
{
  const { 全部檢查 } = await import("../core/工具.mjs"); const { 資料夾fetch, 假網址 } = await import("../cli/資料夾.mjs");
  const { 結果們 } = await 全部檢查({ 網路網址: `${假網址}/trust_hub`, fetchImpl: 資料夾fetch(根), pageOrigin: "https://hub.local", 夥伴層數: 0, 網路檔名: "trust_hub.network.json", 讀JSON: async (f) => JSON.parse(await readFile(path.join(根, f), "utf8")) });
  驗(判定(中法, 結果們).決定 === "綠", `本站自己的代理檔案，法典判綠：${JSON.stringify(結果們)}（改過 agent-manifest.json 或 trust_hub.network.json 要跑 node tools/簽本站.mjs）`);
}
console.log(`\n合計：${過}/${過 + 錯} 通過`);
process.exit(錯 ? 1 : 0);
