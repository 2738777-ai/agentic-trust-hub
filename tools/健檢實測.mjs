// 安全健康檢查頁的真機實測：開真的 Chrome（無頭）打開 health.html，檢查給定的網址，印出每條結果、存手機寬的截圖。
// 不用任何 npm 套件：直接用 Chrome 的除錯介面（CDP）和 Node 22 內建的 WebSocket。
// 用法：node tools/健檢實測.mjs <chrome 路徑> <health.html 的網址> <輸出資料夾> <要檢查的網址>...
// 例：python3 -m http.server 8099 & node tools/健檢實測.mjs "$(command -v google-chrome)" http://localhost:8099/health.html out https://2738777-ai.github.io/agentic-trust-hub/
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const [chrome, 頁, 出, ...要查] = process.argv.slice(2);
if (!chrome || !頁 || !出 || !要查.length) { console.error("用法：node tools/健檢實測.mjs <chrome> <health.html 網址> <輸出資料夾> <網址>..."); process.exit(2); }
mkdirSync(出, { recursive: true });
const 埠 = 9333;
const 子 = spawn(chrome, ["--headless=new", `--remote-debugging-port=${埠}`, "--no-first-run", "--no-default-browser-check", "--lang=en-US",
  `--user-data-dir=${mkdtempSync(path.join(tmpdir(), "hc-"))}`, "--no-sandbox", "about:blank"], { stdio: "ignore" });
const 等 = (ms) => new Promise((r) => setTimeout(r, ms));
let ws = null;
for (let i = 0; i < 150 && !ws; i++) {
  try { const 表 = await (await fetch(`http://127.0.0.1:${埠}/json/list`)).json(); ws = 表.find((t) => t.type === "page")?.webSocketDebuggerUrl; } catch { await 等(200); }
}
if (!ws) { console.error("Chrome 沒起來"); 子.kill(); process.exit(1); }
const 連 = new WebSocket(ws);
await new Promise((r) => 連.addEventListener("open", r, { once: true }));
let 號 = 0; const 等回 = new Map();
連.addEventListener("message", (e) => { const m = JSON.parse(e.data); if (m.id && 等回.has(m.id)) { 等回.get(m.id)(m); 等回.delete(m.id); } });
const 叫 = (method, params = {}) => new Promise((r) => { const id = ++號; 等回.set(id, r); 連.send(JSON.stringify({ id, method, params })); });
const 算 = async (式) => (await 叫("Runtime.evaluate", { expression: 式, returnByValue: true, awaitPromise: true })).result?.result?.value;

await 叫("Page.enable"); await 叫("Runtime.enable");
await 叫("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
let 有錯 = false;
for (const [i, 網址] of 要查.entries()) {
  for (const 語 of ["en", "zh"]) {
    await 叫("Page.navigate", { url: `${頁}?lang=${語}&run=1&url=${encodeURIComponent(網址)}` });
    let 好 = false;
    for (let t = 0; t < 120 && !好; t++) { await 等(500); 好 = await 算(`!document.getElementById("結果")?.hidden || document.getElementById("狀態")?.classList.contains("錯")`); }
    await 等(500);
    const 摘 = await 算(`document.querySelector(".判語.不適用")?.textContent || [...document.querySelectorAll("#清單 > li")].map((li) => li.querySelector(".項名").textContent.split(" ")[0] + "=" + li.className + li.querySelector(".級").className.replace("級 ", "")).join(" ") || document.getElementById("狀態").textContent`);
    const 寬 = await 算("document.documentElement.scrollWidth");
    console.log(`${網址} [${語}] 寬 ${寬}：${好 ? 摘 : "逾時"}`);
    if (!好 || 寬 > 390) 有錯 = true;
    // 手機第一屏（判定、確定／疑似／判斷不了那行都要在這裡看得到）
    await 算("window.scrollTo(0, 0)"); await 等(200);
    const 首屏 = await 叫("Page.captureScreenshot", { format: "png" });
    writeFileSync(path.join(出, `健檢_${i + 1}_${語}_第一屏.png`), Buffer.from(首屏.result.data, "base64"));
    // 單條特寫：H3、H6、H10
    for (const id of ["H3", "H6", "H10"]) {
      const 框 = await 算(`(() => { const li = [...document.querySelectorAll("#清單 > li")].find((x) => x.querySelector(".項名").textContent.startsWith("${id} ")); if (!li) return null; const r = li.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }; })()`);
      if (!框) continue;
      const 特寫 = await 叫("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: Math.max(0, 框.x - 4), y: Math.max(0, 框.y - 4), width: 框.w + 8, height: 框.h + 8, scale: 1 } });
      writeFileSync(path.join(出, `健檢_${i + 1}_${語}_${id}.png`), Buffer.from(特寫.result.data, "base64"));
    }
    const 高 = await 算("document.documentElement.scrollHeight");
    await 叫("Emulation.setDeviceMetricsOverride", { width: 390, height: Math.min(高, 16000), deviceScaleFactor: 2, mobile: true });
    const 圖 = await 叫("Page.captureScreenshot", { format: "png" });
    writeFileSync(path.join(出, `健檢_${i + 1}_${語}.png`), Buffer.from(圖.result.data, "base64"));
    await 叫("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  }
}
連.close(); 子.kill();
process.exit(有錯 ? 1 : 0);
