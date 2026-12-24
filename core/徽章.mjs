// 檢查徽章：網站主人檢查完可以貼在自己網站上的小圖，點了回到健檢頁、在看的人自己的瀏覽器重新檢查一次。
// Badge a site owner can post after a check. Clicking it re-runs the check live in the viewer's browser.
//
// 規矩（測試 tests/名冊.mjs 咬）：
//  B1 字要誠實：只說「哪一天用萬用插座檢查過、結果幾條沒過」。不准出現「認證、安全保證、verified、certified」這類字。
//  B2 連回健檢頁：網址帶 ?url=（編碼過）&run=1，點了在看的人的瀏覽器重跑；所以看到的是當下結果，不是我們存的紀錄。
//  B3 網站名字一律跳脫（SVG 和 HTML 兩邊都是），別人的網址不能變成標籤或屬性。
//  B4 一行 HTML 只用 data: 圖片，不從我們的伺服器載圖，貼的網站不會因此被我們追蹤。
import { 計數 } from "./健檢.mjs";

export const 健檢頁網址 = "https://2738777-ai.github.io/agentic-trust-hub/health.html";
// 改名只改這一行（名字還沒定：Agentic Trust Hub 或 Universal Socket）
export const 徽章名 = ["萬用插座檢查過", "Checked with Agentic Trust Hub"];

const 跳 = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const 寬 = (s) => [...String(s)].reduce((w, c) => w + (/[\u2E80-\uFFFF]/.test(c) ? 11 : 6.3), 0) + 16;
const 轉base64 = (字) => { let b = ""; for (const x of new TextEncoder().encode(字)) b += String.fromCharCode(x); return btoa(b); };

/** 結果：健檢的結果陣列；網站：檢查的網址；日期：YYYY-MM-DD；英文：true/false
 *  回 { svg, html, 連結, 說明 } */
export function 做徽章(結果, { 日期, 網站, 英文 = false }) {
  const n = 計數(結果);
  const 色 = n.FAIL ? "#c0392b" : n.WARN ? "#b9770e" : "#1e8449";
  const 左 = 英文 ? 徽章名[1] : 徽章名[0];
  const 右 = 英文
    ? `${日期} · ${n.FAIL ? `${n.FAIL} fail` : "no fail"}${n.WARN ? ` · ${n.WARN} warn` : ""}`
    : `${日期} · ${n.FAIL ? `${n.FAIL} 個破口` : "沒有破口"}${n.WARN ? ` · ${n.WARN} 個建議修` : ""}`;
  const 說明 = 英文
    ? `${網站} was self-checked with the Agentic Trust Hub on ${日期}, using public files only: ${n.FAIL} fail, ${n.WARN} warn. Not a certification. Click to re-check it now in your own browser.`
    : `${網站} 在 ${日期} 用萬用插座自己檢查過（只看公開檔案）：${n.FAIL} 個破口、${n.WARN} 個建議修。不是認證。點一下會在你自己的瀏覽器重新檢查。`;
  const 左寬 = 寬(左), 右寬 = 寬(右), 全寬 = Math.round(左寬 + 右寬);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${全寬}" height="20" role="img" aria-label="${跳(`${左}: ${右}`)}">`
    + `<title>${跳(說明)}</title>`
    + `<rect width="${左寬}" height="20" rx="3" fill="#1f4e79"/><rect x="${左寬 - 3}" width="${右寬 + 3}" height="20" rx="3" fill="${色}"/><rect x="${左寬 - 3}" width="4" height="20" fill="${色}"/>`
    + `<g fill="#fff" font-family="Verdana,DejaVu Sans,Noto Sans TC,PingFang TC,Microsoft JhengHei,sans-serif" font-size="11"><text x="8" y="14">${跳(左)}</text><text x="${左寬 + 8}" y="14">${跳(右)}</text></g></svg>`;
  const 連結 = `${健檢頁網址}?url=${encodeURIComponent(網站)}&run=1&lang=${英文 ? "en" : "zh"}`;
  const html = `<a href="${跳(連結)}" target="_blank" rel="noopener" title="${跳(說明)}"><img src="data:image/svg+xml;base64,${轉base64(svg)}" width="${全寬}" height="20" alt="${跳(`${左}: ${右}`)}"></a>`;
  return { svg, html, 連結, 說明 };
}
