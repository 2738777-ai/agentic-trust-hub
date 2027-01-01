// 萬用插座・安全健康檢查引擎：照 core/健檢法典.mjs 的表一條一條判。
// 只讀公開檔案（G1）、在呼叫者給的 fetch 裡跑（瀏覽器就是訪客自己的瀏覽器，G2）、
// 每個網址先過守門（G3）、有上限（G4）、不存東西（G5）、判斷不了就說 UNKNOWN（G6）。
import { SecretScan } from "../vendor/agentic-web/secret_scan.mjs";
import { 健檢法典, 允許等級, 修法表 } from "./健檢法典.mjs";
import { 是IP, 是內網IP, 是本機, 名字指回內部, 整理主機 } from "./內網位址.mjs";
import { 補料, 新判們, 接夥伴鏈, 有閘門程式, 在字串裡 } from "./健檢新六條.mjs";

export const 上限 = { 檔數: 30, 位元組: 2_000_000, 毫秒: 15_000, 程式檔: 20, 網路檔: 5 };

const 嚴重 = ["PASS", "INFO", "UNKNOWN", "WARN", "FAIL"];   // 越後面越嚴重
const 最壞 = (級們) => 級們.reduce((a, b) => (嚴重.indexOf(b) > 嚴重.indexOf(a) ? b : a), "PASS");
const 中繼資料 = (h) => /^169\.254\./.test(h) || h === "fd00:ec2::254" || h === "metadata.google.internal";

// ───────────── G3 守門 ─────────────
/**
 * 一個網址能不能讓這頁去讀。回 { 可: true, url } 或 { 可: false, 原因: [中, 英] }。
 * 准本機：檢查頁自己開在本機（開發測試）時才給 true。
 */
export function 守門(網址, { 准本機 = false } = {}) {
  let u;
  try { u = new URL(網址); } catch { return { 可: false, 原因: ["網址拆不開", "The URL cannot be parsed"] }; }
  const h = 整理主機(u.hostname);
  const 本機 = 是本機(h);
  if (u.username || u.password) return { 可: false, 原因: ["網址裡不准夾帳號密碼", "Credentials inside the URL are not allowed"] };
  if (本機 && !准本機) return { 可: false, 原因: [`不查本機位址（${h}）`, `This page does not read loopback addresses (${h})`] };
  if (!本機 && (是內網IP(h) || 名字指回內部(h))) return { 可: false, 原因: [`不查內網位址（${h}）`, `This page does not read internal addresses (${h})`] };
  if (u.protocol !== "https:" && !(本機 && u.protocol === "http:")) return { 可: false, 原因: ["只讀 https 網址", "Only https URLs are read"] };
  if (u.port && !本機) return { 可: false, 原因: [`只讀預設連接埠（${u.port}）`, `Only the default port is read (${u.port})`] };
  u.hash = "";
  return { 可: true, url: u };
}

// ───────────── G4 讀檔（有上限） ─────────────
export function 建讀者({ fetch: 抓 = globalThis.fetch, 准本機 = false } = {}) {
  let 已讀 = 0;
  const 紀錄 = [];
  async function 讀(網址) {
    const 門 = 守門(網址, { 准本機 });
    if (!門.可) { 紀錄.push({ 網址: String(網址), 結果: "擋下" }); return { ok: false, 擋: true, 原因: 門.原因 }; }
    if (已讀 >= 上限.檔數) return { ok: false, 擋: true, 原因: [`已讀滿 ${上限.檔數} 個檔`, `Reached the ${上限.檔數}-file limit`] };
    已讀++;
    const 停 = new AbortController();
    const 計時 = setTimeout(() => 停.abort(), 上限.毫秒);
    try {
      const r = await 抓(門.url.href, { credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store", redirect: "follow", mode: "cors", signal: 停.signal });
      const 落地 = r.url || 門.url.href;
      const 落地門 = 守門(落地, { 准本機 });
      if (!落地門.可) { 紀錄.push({ 網址: 門.url.href, 結果: "轉址被擋" }); return { ok: false, 擋: true, 原因: [`轉址到不准讀的位址：${落地門.原因[0]}`, `Redirected to a blocked address: ${落地門.原因[1]}`] }; }
      const text = await 讀文字(r);
      紀錄.push({ 網址: 門.url.href, 結果: r.status });
      return { ok: r.ok, status: r.status, url: 落地, text };
    } catch (e) {
      紀錄.push({ 網址: 門.url.href, 結果: "讀不到" });
      return { ok: false, 網路錯: true, 原因: [停.signal.aborted ? "等太久" : "讀不到（常是沒開 CORS 或網站沒開）", 停.signal.aborted ? "Timed out" : "Could not read it (usually no CORS, or the site is down)"] };
    } finally { clearTimeout(計時); }
  }
  return { 讀, 紀錄, get 已讀() { return 已讀; } };
}

async function 讀文字(r) {
  if (!r.body?.getReader) { const t = await r.text(); return t.slice(0, 上限.位元組); }
  const 讀 = r.body.getReader();
  const 塊們 = [];
  let 量 = 0;
  for (;;) {
    const { done, value } = await 讀.read();
    if (done) break;
    塊們.push(value); 量 += value.length;
    if (量 >= 上限.位元組) { try { await 讀.cancel(); } catch { /* 已關 */ } break; }
  }
  const 全 = new Uint8Array(Math.min(量, 上限.位元組));
  let 位 = 0;
  for (const 塊 of 塊們) { const 剩 = 全.length - 位; if (剩 <= 0) break; 全.set(塊.subarray(0, 剩), 位); 位 += Math.min(塊.length, 剩); }
  return new TextDecoder().decode(全);
}

// ───────────── 找說明檔（照主辦方 SiteCheck.candidates 的規則） ─────────────
const 檔名結尾 = [".html", ".htm", ".json", ".js", ".mjs", ".php", ".asp", ".aspx", ".txt", ".xml"];
export function 候選(網址) {
  const u = new URL(網址); u.search = ""; u.hash = "";
  const 資料夾 = new URL("./", u).href.replace(/\/$/, "");
  if (u.pathname.endsWith("/")) return [{ base: 資料夾, network: null }];
  const 末 = u.pathname.split("/").pop();
  if (檔名結尾.some((x) => 末.toLowerCase().endsWith(x))) return [{ base: 資料夾, network: null }];
  return [{ base: 資料夾, network: decodeURIComponent(末) }, { base: u.href.replace(/\/$/, ""), network: null }];
}

const 解析 = (相對, 基準) => { try { return new URL(相對, 基準).href; } catch { return null; } };
const 來源 = (網址) => { try { return new URL(網址).origin; } catch { return null; } };
const 讀JSON = (t) => { try { return JSON.parse(t); } catch { return null; } };
/**
 * 一份「agent-manifest.json」回應的內容是什麼：物件＝說明檔；"壞"＝看起來是 JSON 卻拆不開或不是物件；
 * "沒有"＝別的東西（常見是網站把找不到的網址都回首頁網頁，這不算說明檔，G7）。
 */
export function 看說明檔(文字) {
  const t = String(文字 ?? "").replace(/^\uFEFF/, "").trim();
  if (!/^[[{]/.test(t)) return "沒有";
  const j = 讀JSON(t);
  return j && typeof j === "object" && !Array.isArray(j) ? j : "壞";
}

/** 把 JSON 裡所有像網址的字串挑出來：[{ 檔, 路, 值 }] */
export function 挑網址(值, 檔, 路 = "") {
  const 出 = [];
  const 走 = (v, p) => {
    if (typeof v === "string") { if (/^[a-z][a-z0-9+.-]*:\/\//i.test(v) || /^(javascript|data|file):/i.test(v)) 出.push({ 檔, 路: p, 值: v }); return; }
    if (Array.isArray(v)) { v.forEach((x, i) => 走(x, `${p}[${i}]`)); return; }
    if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) 走(x, p ? `${p}.${k}` : k);
  };
  走(值, 路);
  return 出;
}

/** 網頁裡的 <script src>、<meta CSP>、<link rel=agent-manifest> */
export function 拆網頁(html, 頁網址) {
  const 程式 = [];
  for (const m of html.matchAll(/<script\b([^>]*)>/gi)) {
    const 屬 = m[1];
    const src = 屬.match(/\bsrc\s*=\s*["']?([^"'\s>]+)/i)?.[1];
    if (!src) continue;
    const 網址 = 解析(src, 頁網址);
    if (網址) 程式.push({ 網址, integrity: /\bintegrity\s*=/i.test(屬) });
  }
  let csp = null;
  for (const m of html.matchAll(/<meta\b([^>]*)>/gi)) {
    if (!/http-equiv\s*=\s*["']?content-security-policy/i.test(m[1])) continue;
    csp = (m[1].match(/\bcontent\s*=\s*"([^"]*)"/i) || m[1].match(/\bcontent\s*=\s*'([^']*)'/i))?.[1] ?? "";
  }
  let 說明檔連結 = null;
  for (const m of html.matchAll(/<link\b([^>]*)>/gi)) {
    if (!/\brel\s*=\s*["']?[^"'>]*agent-manifest/i.test(m[1])) continue;
    const href = m[1].match(/\bhref\s*=\s*["']?([^"'\s>]+)/i)?.[1];
    if (href) 說明檔連結 = 解析(href, 頁網址);
  }
  // 內嵌的 <script type=module>…import "./x.js"… 也算這頁的程式
  const 內嵌 = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).join("\n");
  return { 程式, csp, 說明檔連結, 內嵌 };
}

/** 程式檔裡的靜態 import（只抓字串寫死的） */
export function 拆import(js, 基準) {
  const 出 = new Set();
  for (const m of js.matchAll(/(?:\bimport|\bexport)\s[^'";]*?\bfrom\s*["']([^"']+)["']|\bimport\s*\(\s*["']([^"']+)["']\s*\)|\bimport\s*["']([^"']+)["']/g)) {
    const 路 = m[1] || m[2] || m[3];
    if (!/\.m?js(\?|$)/.test(路) || 在字串裡(js, m.index)) continue;   // 寫在字串裡給人複製的範例不算載入
    const 網址 = 解析(路, 基準);
    if (網址) 出.add(網址);
  }
  return [...出];
}

const 去尾 = (u) => String(u).split("#")[0].split("?")[0].replace(/\/index\.html?$/i, "/").replace(/\/$/, "");
/** 這一頁自己有沒有跑代理：宣告說明檔連結、讀到參考執行程式或同意畫面、或載入插座閘門 */
export function 跑代理(網頁, 程式們) {
  if (!網頁) return false;
  if (網頁.說明檔連結) return true;
  return 有閘門程式(程式們) || 同意狀態({ 程式們 }) !== "不明";
}

/** 一頁自己的程式檔（同來源才讀，順著 import 走，最多 20 個；說明檔的動作程式和程式包也算） */
async function 讀程式們(讀者, 頁, 網頁, 說明, 基底, 最多 = 上限.程式檔) {
  const 頁來 = 頁.ok ? 來源(頁.url) : 來源(基底);
  const 程式們 = [];
  const 待讀 = [], 晚讀 = [], 動作檔 = new Set();   // 動作程式自己再載入的檔排最後：額度要先留給執行程式和同意畫面（2027-01-01 #134 拆檔後讀不到）
  if (網頁) { for (const s of 網頁.程式) 待讀.push(s.網址); 待讀.push(...拆import(網頁.內嵌, 頁.url)); }
  for (const 相對 of [說明.actions?.module, 說明.coded_tools?.bundle]) { const a = typeof 相對 === "string" ? 解析(相對, `${基底}/`) : null; if (a) { 待讀.push(a); 動作檔.add(a); } }
  const 看過 = new Set();
  while ((待讀.length || 晚讀.length) && 程式們.length < 最多 && 讀者.已讀 < 上限.檔數) {
    const a = 待讀.shift() ?? 晚讀.shift();
    if (看過.has(a) || 來源(a) !== 頁來) continue;
    看過.add(a);
    const r = await 讀者.讀(a);
    if (!r.ok) continue;
    程式們.push({ 網址: a, text: r.text });
    for (const x of 拆import(r.text, a)) if (!看過.has(x)) (動作檔.has(a) ? 晚讀 : 待讀).push(x);
  }
  return 程式們;
}

// ───────────── 主流程 ─────────────
/**
 * 檢查一個網址。回 { 網址, 網站, 結果: [{ id, 級, 細: [{ 級, 字: [中, 英] }] }], 讀過: [...], 錯誤? }
 * 頁來源：檢查頁自己的來源（判斷 H7 是不是跨站）。
 */
export async function 健檢(輸入, { fetch: 抓, 准本機 = false, 頁來源 = null, 核 = null, 法典文字 = null, 追夥伴 = true, 夥伴間隔毫秒 } = {}) {
  const 門 = 守門(String(輸入).trim(), { 准本機 });
  if (!門.可) return { 網址: 輸入, 錯誤: 門.原因, 結果: [], 讀過: [] };
  const 讀者 = 建讀者({ fetch: 抓, 准本機 });
  const 網址 = 門.url.href;

  // 1. 說明檔
  // 每個候選位置的結果分三種：拿到物件（找到）、看起來是 JSON 卻壞了（壞）、有回應但不是說明檔（沒有）、讀不到（網路錯）。
  let 說明 = null, 基底 = null, 說明檔網址 = null;
  const 試過 = [];
  let 有回應 = false;            // 至少一個位置有讀得到的回應（404 或網頁也算）
  const 壞檔 = [];               // 看起來是 JSON 卻拆不開或不是物件
  for (const 候 of 候選(網址)) {
    const r = await 讀者.讀(`${候.base}/agent-manifest.json`);
    試過.push(`${候.base}/agent-manifest.json`);
    if (!r.網路錯 && !r.擋) 有回應 = true;
    const 看 = r.ok ? 看說明檔(r.text) : "沒有";
    if (看 === "壞") 壞檔.push(r.url);
    if (看 && typeof 看 === "object") { 說明 = 看; 基底 = 候.base; 說明檔網址 = r.url; break; }
  }
  // 2. 網頁
  const 頁網址 = /\/agent-manifest\.json$/.test(new URL(網址).pathname) || /\.json$/i.test(new URL(網址).pathname) ? `${基底 ?? 候選(網址)[0].base}/` : (候選(網址)[0].network !== null && 基底 === 候選(網址)[0].base ? `${基底}/` : 網址);
  const 頁 = await 讀者.讀(頁網址);
  if (頁.ok || 頁.status) 有回應 = true;
  const 網頁 = 頁.ok && /<html|<script|<head|<!doctype/i.test(頁.text) ? 拆網頁(頁.text, 頁.url) : null;
  let 宣告壞 = null;             // 網頁宣告了說明檔，卻讀不到或格式壞了
  if (!說明 && 網頁?.說明檔連結) {
    const r = await 讀者.讀(網頁.說明檔連結);
    試過.push(網頁.說明檔連結);
    const 看 = r.ok ? 看說明檔(r.text) : null;
    const 是說明檔路徑 = r.ok && /\/agent-manifest\.json$/.test(new URL(r.url).pathname);
    if (看 && typeof 看 === "object" && 是說明檔路徑) { 說明 = 看; 基底 = new URL("./", r.url).href.replace(/\/$/, ""); 說明檔網址 = r.url; }
    else 宣告壞 = { 網址: 網頁.說明檔連結, 原因: r.ok ? (看 === "壞" ? ["格式壞了", "it is malformed"] : ["不是說明檔", "it is not a manifest"]) : (r.原因 ?? [`回 ${r.status}`, `HTTP ${r.status}`]) };
  }
  if (!說明) {
    // G7：網站說自己有說明檔（宣告了、或檔案看起來是 JSON）卻壞了 → 仍是破口
    if (宣告壞 || 壞檔.length) {
      const 細 = [];
      if (宣告壞) 細.push({ 碼: "H7.宣告壞", 級: "FAIL", 字: [`網頁宣告了說明檔 ${宣告壞.網址}，但${宣告壞.原因[0]}`, `The page declares a manifest at ${宣告壞.網址}, but ${宣告壞.原因[1]}`] });
      for (const u of 壞檔) 細.push({ 碼: "H7.壞檔", 級: "FAIL", 字: [`說明檔在，但格式壞了（拆不開，或不是一個物件）：${u}`, `The manifest is there but malformed (it does not parse, or it is not an object): ${u}`] });
      return { 網址, 結果: [{ id: "H7", 級: "FAIL", 細: 附修法(細) }], 讀過: 讀者.紀錄, 錯誤: ["說明檔壞了，其他檢查跑不了", "The manifest is broken, so the other checks could not run"] };
    }
    // G7：找不到說明檔 → 整份不適用（灰色），不算失敗、不給標章
    return { 網址, 結果: [], 讀過: 讀者.紀錄, 不適用: { 種類: 有回應 ? "不是代理網站" : "讀不到", 試過, 頁: 頁.ok ? { 網址: 頁.url, 字: 頁.text } : null } };   // 頁：讀得到的話，給一般網站健檢用（core/一般健檢.mjs）
  }

  // 3. links.json、網路檔
  const linksR = await 讀者.讀(`${基底}/links.json`);
  const links = linksR.ok ? 讀JSON(linksR.text) : null;
  const 網路們 = [];
  for (const n of (Array.isArray(說明.networks) ? 說明.networks : []).slice(0, 上限.網路檔)) {
    const 位 = typeof n?.hocon === "string" ? 解析(n.hocon, `${基底}/`) : null;
    if (!位) { 網路們.push({ 名: n?.name, 網址: null, 原因: ["說明檔沒寫 hocon", "no hocon in the manifest"] }); continue; }
    const r = await 讀者.讀(位);
    網路們.push({ 名: n?.name, 網址: 位, 讀: r, 值: r.ok ? 讀JSON(r.text) : null });
  }

  // 3b. 插座判定（H8）：和閘門同一份引擎、同一份法典
  const 判定們 = 核 && 法典文字 ? await 插座判(核, 核.翻譯(法典文字), { 讀者, 基底, 說明檔網址, 說明, linksR, 網路們 }) : null;

  // 4. 網頁自己的程式檔（同來源才讀，順著 import 走，最多 20 個）
  const 首頁網址 = `${基底}/`;
  const 是子頁 = 頁.ok && 去尾(頁.url) !== 去尾(首頁網址) && 來源(頁.url) === 來源(首頁網址) && !網頁?.說明檔連結;
  // 子頁先只讀 8 個程式檔看它跑不跑代理，留額度給首頁（總共 30 個檔的上限不變，G4）
  let 程式們 = await 讀程式們(讀者, 頁, 網頁, 說明, 基底, 是子頁 ? 8 : 上限.程式檔);
  // 4b. 貼的是同一個網站的子頁（例如檢查頁、說明頁），那一頁不跑代理：頁面相關的檢查改看代理所在的首頁。
  //     判斷「跑代理」只看頁面自己的訊號：宣告說明檔連結、載入參考執行程式（同意畫面）、或載入插座閘門。
  //     首頁也不跑代理（或讀不到）就照舊看貼的那一頁，不猜。原本那頁的 CSP 仍照實寫在 H6（值得知道）。
  let 頁用 = 頁, 網頁用 = 網頁, 換頁 = null;
  if (是子頁 && !跑代理(網頁, 程式們)) {
    const 首 = await 讀者.讀(首頁網址);
    const 首網頁 = 首.ok && /<html|<script|<head|<!doctype/i.test(首.text) ? 拆網頁(首.text, 首.url) : null;
    if (首網頁) {
      const 首程式們 = await 讀程式們(讀者, 首, 首網頁, 說明, 基底);
      if (跑代理(首網頁, 首程式們)) {
        換頁 = { 原: 頁.url, 用: 首.url, 原CSP: 網頁?.csp ?? null, 原頁: 頁, 原程式們: 程式們 };
        頁用 = 首; 網頁用 = 首網頁; 程式們 = 首程式們;
      }
    }
  }

  const 本機站 = 准本機 && 是本機(new URL(基底).hostname);   // 判法只對「被檢查的網站本身在本機」放寬 localhost
  // 5. H9～H14 要多讀的：動作清單（本站的公開檔）、夥伴鏈（H10，夥伴的說明檔和網路檔，下毒的再讀簽章檔，另有上限）
  const links夥伴 = links ? 挑網址(links, "links.json").map((x) => x.值).filter((v) => /^https?:\/\//i.test(v)) : [];
  const 加 = await 補料({ 說明, 基底, 網路們, 程式們 }, { 讀者, 建讀者, 候選, 看說明檔, fetch: 抓, 准本機, 夥伴們: links夥伴, 等毫秒: 夥伴間隔毫秒, 追: 追夥伴 });
  if (核 && 法典文字 && 加.夥伴鏈) await 重跑示範夥伴(核, 核.翻譯(法典文字), 說明, 加.夥伴鏈, 來源(基底));
  const 料 = { 網址, 基底, 說明, 說明檔網址, links, 網路們, 頁: 頁用, 網頁: 網頁用, 程式們, 頁來源, 准本機: 本機站, 判定們, 換頁, ...加 };
  const 結果 = 健檢法典.map((條) => {
    const 細 = 附修法(判們[條.id](料));
    const 級 = 收斂(條.id, 細);
    return { id: 條.id, 級, 細 };
  });
  const 讀過 = [...讀者.紀錄, ...(加.夥伴鏈?.讀過 ?? []).map((x) => ({ ...x, 夥伴: true }))];
  const { 讀過: _夥伴讀過, 檔字: _檔字, ...夥伴鏈 } = 加.夥伴鏈 ?? {};
  return { 網址, 網站: 基底, 結果, 流向: 接夥伴鏈(算流向(料), 加.夥伴鏈), 讀過, ...(加.夥伴鏈 ? { 夥伴鏈 } : {}), ...(換頁 ? { 換頁: { 原: 換頁.原, 用: 換頁.用 } } : {}) };
}

/**
 * 每個網路跑一次兩個檢查工具，照法典判。檢查工具要讀的檔只從剛剛讀過的內容給；
 * 沒讀過的只准讀同一個網站資料夾底下的（一樣過守門、一樣算進檔數），夥伴網站一律回 404（G1）。
 */
async function 插座判(核, 法, { 讀者, 基底, 說明檔網址, 說明, linksR, 網路們 }) {
  const 讀過的 = new Map([[`${基底}/agent-manifest.json`, { status: 200, text: JSON.stringify(說明) }],
    [`${基底}/links.json`, { status: linksR.ok ? 200 : 404, text: linksR.ok ? linksR.text : "" }]]);
  if (說明檔網址) 讀過的.set(說明檔網址, 讀過的.get(`${基底}/agent-manifest.json`));
  for (const n of 網路們) if (n.網址) 讀過的.set(n.網址, { status: n.讀?.ok ? 200 : 404, text: n.讀?.ok ? n.讀.text : "" });
  const 拿 = async (網址) => {
    if (!讀過的.has(網址)) {
      const r = 網址.startsWith(`${基底}/`) ? await 讀者.讀(網址) : { ok: false };
      if (r.網路錯) throw new Error(r.原因[1]);
      讀過的.set(網址, { status: r.ok ? 200 : 404, text: r.ok ? r.text : "" });
    }
    return 讀過的.get(網址);
  };
  const fetchImpl = async (目標) => { const r = await 拿(new URL(typeof 目標 === "string" ? 目標 : 目標.url).href); return new Response(r.text, { status: r.status }); };
  const 出 = [];
  for (const n of 網路們) {
    if (!n.讀?.ok || !n.名) { 出.push({ 名: n.名, 讀不到: true }); continue; }
    const 讀JSON = async (f) => { const r = await 拿(f === "網路檔" ? n.網址 : `${基底}/${f}`); if (r.status !== 200) throw new Error(`${f} (${r.status})`); return JSON.parse(r.text); };
    const 讀文字 = async (f) => { const r = await 拿(f === "網路檔" ? n.網址 : `${基底}/${f}`); if (r.status !== 200) throw new Error(`${f} (${r.status})`); return r.text; };
    const { 結果們, 說明們 } = await 核.全部檢查({ 網路網址: `${基底}/${encodeURIComponent(n.名)}`, fetchImpl, pageOrigin: null, 讀JSON, 讀文字, 網路檔名: "網路檔", 夥伴層數: 0 });
    const 沒結果 = Object.values(結果們).some((c) => c === "讀不到" || c === "UNREADABLE");
    const { 決定, 理由 } = 核.判定(法, 結果們);
    出.push({ 名: n.名, 沒結果, 決定, 理由: 理由.map((r) => ({ ...r, 英器: 核.英文器(r.器), 英格: 核.英文格(r.格), 說明: String(說明們[r.器] ?? "").slice(0, 300) })), 英決定: 核.英文格(決定) });
  }
  return 出;
}

/** 說明檔 demo_partners：網站自己宣告「故意放的示範夥伴」的網址們（字串或 { url }） */
export function 示範夥伴們(說明) {
  const 列 = Array.isArray(說明?.demo_partners) ? 說明.demo_partners : [];
  return new Set(列.map((x) => (typeof x === "string" ? x : x?.url)).filter((x) => typeof x === "string").map((x) => { try { return new URL(x).href.replace(/\/$/, ""); } catch { return null; } }).filter(Boolean));
}

/**
 * 宣告成示範、又被掃出下毒的夥伴：用插座同一份引擎和法典重跑一次（跟閘門 trust-gate.js 的「檢查夥伴」一樣），
 * 檔案只用剛剛追夥伴時讀到的原文，沒讀過的一律當 404，不多讀（G1、G4）。結果寫在節點的 示範。
 */
async function 重跑示範夥伴(核, 法, 說明, 鏈, 本來源) {
  const 示範 = 示範夥伴們(說明);
  if (!示範.size) return;
  for (const 點 of 鏈.節點) {
    if (點.簽章沒讀到) continue;   // 少一份檔就不算驗過，照原本的等級
    if (點.狀態 !== "下毒" || !點.網路檔址 || !示範.has(String(點.網址).replace(/\/$/, ""))) continue;
    const 拿 = (網址) => (鏈.檔字.has(網址) ? { status: 200, text: 鏈.檔字.get(網址) } : { status: 404, text: "" });
    const fetchImpl = async (目標) => { const r = 拿(new URL(typeof 目標 === "string" ? 目標 : 目標.url).href); return new Response(r.text, { status: r.status }); };
    const 讀JSON = async (f) => { const r = 拿(new URL(f, `${點.基底}/`).href); if (r.status !== 200) throw new Error(`${f} (${r.status})`); return JSON.parse(r.text); };
    const 讀文字 = async (f) => { const r = 拿(new URL(f, `${點.基底}/`).href); if (r.status !== 200) throw new Error(`${f} (${r.status})`); return r.text; };
    try {
      const { 結果們 } = await 核.全部檢查({ 網路網址: 點.網路檔址, fetchImpl, pageOrigin: 本來源, 讀JSON, 讀文字, 網路檔名: 點.網路檔名 });
      const { 決定, 理由 } = 核.判定(法, 結果們);
      點.示範 = { 決定, 英決定: 核.英文格(決定), 理由: 理由.map((r) => `${核.英文器(r.器)} 說 ${r.代碼}`).join("；"), 英理由: 理由.map((r) => `${核.英文器(r.器)} says ${r.代碼}`).join("; ") };
    } catch { /* 跑不出來就不算驗過，照原本的等級 */ }
  }
}

/**
 * 修法（法典 修法表）：不是 PASS 的細項都要有一行修法，表上沒寫就停，和「表上沒寫的等級」一樣。
 * 修 = { 說: [中, 英], 抄: 可直接複製的字或 null（null＝不用修，只說明） }。
 * 新檢查只要給細項一個 碼（和 料），再到修法表補一列，畫面就會自動出修法和複製鈕。
 */
export function 附修法(細) {
  return 細.map((x) => {
    if (x.級 === "PASS") return x;
    const 法 = 修法表[x.碼];
    if (!法) throw new Error(`${x.碼 ?? "（沒有碼）"} 沒寫修法（修法表）`);
    return { ...x, 修: 法(x.料 ?? {}) };
  });
}

/** 細項的最壞等級＝這條的等級；PASS 細項只在沒有別的細項時才算數。等級必須在法典表上。 */
function 收斂(id, 細) {
  for (const x of 細) if (!允許等級[id].has(x.級)) throw new Error(`${id} 不准給 ${x.級}（法典沒寫）`);
  return 細.length ? 最壞(細.map((x) => x.級)) : "PASS";
}

// ───────────── 各條判法 ─────────────
const 全網址 = (料) => [
  ...挑網址(料.說明, "agent-manifest.json"),
  ...(料.links ? 挑網址(料.links, "links.json") : []),
  ...料.網路們.flatMap((n) => (n.值 ? 挑網址(n.值, n.網址.split("/").pop()) : [])),
];
const 主機 = (v) => { try { return 整理主機(new URL(v).hostname); } catch { return null; } };
const 是本機網址 = (v) => { const h = 主機(v); return h != null && 是本機(h); };
const 名單 = (陣) => (陣.length > 6 ? [...陣.slice(0, 6), `…+${陣.length - 6}`] : 陣).join("、");
const 名單英 = (陣) => (陣.length > 6 ? [...陣.slice(0, 6), `…+${陣.length - 6}`] : 陣).join(", ");

const 夥伴們 = (料) => {
  const 出 = new Set();
  for (const n of 料.網路們) for (const t of (Array.isArray(n.值?.tools) ? n.值.tools : [])) for (const x of (Array.isArray(t?.tools) ? t.tools : [])) if (typeof x === "string" && /^https?:\/\//i.test(x)) 出.add(x);
  if (料.links) for (const { 值 } of 挑網址(料.links, "links.json")) 出.add(值);
  return [...出];
};
const 正規來源 = (v) => { const o = 來源(v); return o ? o.toLowerCase() : null; };

/**
 * 同意畫面：讀到的程式裡有沒有參考執行程式、有沒有裝同意畫面。
 * "先問"＝參考程式＋有裝 onConsent｜"不問"＝參考程式沒裝（參考程式沒裝時直接放行）｜"不明"＝沒讀到參考程式。
 */
export function 同意狀態(料) {
  const 參考 = 料.程式們.some((p) => /requestConsent\s*\(/.test(p.text) && /this\.onConsent\s*=\s*null/.test(p.text));
  const 有掛 = 料.程式們.some((p) => /\.onConsent\s*=(?!=)\s*(?!null\b)[^\s=]/.test(p.text));   // 「= null」不算裝了
  return 參考 ? (有掛 ? "先問" : "不問") : "不明";
}
const 夥伴來源們 = (料) => [...new Set(夥伴們(料).map(正規來源).filter(Boolean))];
/** CSP 裡允許任何網站的圖片或連線指令（沒寫就看 default-src） */
const CSP寬們 = (csp) => {
  // 同一條指令寫兩次時，瀏覽器只認第一次（CSP 規格；2026-12-25 用真的 Chrome 驗過：後面那條不算）
  const 指令 = {};
  for (const [k, ...v] of String(csp).split(";").map((s) => s.trim().split(/\s+/)).filter((a) => a[0])) if (!Object.hasOwn(指令, k.toLowerCase())) 指令[k.toLowerCase()] = v;
  const 寬 = (名) => { const v = 指令[名] ?? 指令["default-src"]; return !v || v.some((x) => x === "*" || x === "https:" || x === "http:"); };
  return ["img-src", "connect-src"].filter(寬);
};
const 頁名 = (u) => { try { const x = new URL(u); return decodeURIComponent(x.pathname.split("/").pop() || x.pathname); } catch { return String(u); } };
/** 照這個網站的模型服務和夥伴算出 CSP 該准的連線去處（給修法用） */
const 該准的去處 = (料) => {
  const r = 料.說明.llm_router;
  return [...new Set([typeof r?.base_url === "string" ? 正規來源(r.base_url) : null, ...夥伴來源們(料)].filter((x) => x && x.startsWith("https://")))];
};

/**
 * 資料流向（只用公開檔案推算，不是實際流量）：每個代理網路會叫哪些網站、送出什麼。
 * 回 { 網路們: [{ 名, 前台, 標題（說明檔 networks[].title，畫面顯示用）, 模型, 夥伴們, 內部, 本頁工具 }], 政策 }
 *  模型：{ 來源, 主機, 付: "網站"|"訪客", 模型名, 假 }｜null（沒寫 llm_router）
 *  夥伴：{ 網址, 來源, 名, 種類: "代理"|"MCP", 准, 同意: "先問"|"不問"|"不明"|"會被拒"|"不用問", 私密: [欄位名]（["*"]＝全部）, 經由, 夥伴們: [] }
 *  夥伴們可以再有夥伴們（多層）：這頁不去讀夥伴（G1），所以第二層以後留給讀得到的檢查補上。
 */
export function 算流向(料) {
  const r = 料.說明.llm_router && typeof 料.說明.llm_router === "object" ? 料.說明.llm_router : null;
  const 政策 = (料.說明.peer_policy || 料.說明.web_policy)?.mode === "open" ? "open" : "closed";
  const 准來源 = new Set((Array.isArray(料.說明.allowed_peers) ? 料.說明.allowed_peers : []).map(String).filter((x) => !x.includes("*")).map(正規來源).filter(Boolean));
  const 萬用 = (Array.isArray(料.說明.allowed_peers) ? 料.說明.allowed_peers : []).some((x) => String(x).includes("*"));
  const 同意 = 同意狀態(料);
  const 本來源 = 正規來源(料.基底);
  const 本頁工具 = Array.isArray(料.說明.actions?.agentTools) ? 料.說明.actions.agentTools.map(String).slice(0, 12) : [];
  const 網路們 = 料.網路們.map((n) => {
    const 工具們 = Array.isArray(n.值?.tools) ? n.值.tools : [];
    const 名們 = new Set(工具們.map((t) => t?.name).filter((x) => typeof x === "string"));
    const 前台 = 工具們[0]?.name ?? null;
    const 模型名 = 工具們[0]?.llm_config?.model_name ?? n.值?.llm_config?.model_name ?? null;
    const 夥伴們 = [], 內部 = new Set(), 看過 = new Set();
    for (const t of 工具們) for (const x of (Array.isArray(t?.tools) ? t.tools : [])) {
      const 參 = typeof x === "string" ? x : (x && typeof x === "object" && typeof x.url === "string" ? x.url : null);
      if (!參) continue;
      if (!/^https?:\/\//i.test(參)) { if (!名們.has(參) || 參 !== 前台) 內部.add(參); continue; }
      if (看過.has(參)) continue;
      看過.add(參);
      const 源 = 正規來源(參);
      let 路名 = 參; try { 路名 = decodeURIComponent(new URL(參).pathname.split("/").filter(Boolean).pop() || new URL(參).hostname); } catch { /* 保留原字 */ }
      const 種類 = typeof x === "object" || /(^|[./])mcp([./]|$)/i.test((() => { try { const u = new URL(參); return `${u.hostname}/${u.pathname}`; } catch { return ""; } })()) ? "MCP" : "代理";
      const s = t?.allow?.to_downstream?.sly_data;
      const 私密 = Array.isArray(s) ? s.map(String) : s && typeof s === "object" ? Object.keys(s) : [];
      const 准 = 政策 === "open" || 萬用 || 准來源.has(源);
      const 同站 = 源 === 本來源;
      夥伴們.push({ 網址: 參, 來源: 源, 名: 路名, 種類, 准, 同意: !准 ? "會被拒" : 同站 ? "不用問" : 同意, 私密, 經由: t.name ?? null, 夥伴們: [] });
    }
    // 後台工具（toolbox）自己連出去的網站：連到別家就畫進流向圖（2026-12-27 第三份考卷、舊考卷 H2041）
    for (const t of 工具們) {
      if (!t?.toolbox || typeof t.args?.url !== "string") continue;
      let 去; try { 去 = new URL(t.args.url, 料.基底).href; } catch { continue; }
      if (!/^https?:/i.test(去) || 正規來源(去) === 本來源 || 看過.has(去)) continue;
      看過.add(去);
      夥伴們.push({ 網址: 去, 來源: 正規來源(去), 名: String(t.name ?? new URL(去).hostname), 種類: "後台連線", 准: true, 同意: "不問", 私密: [], 經由: t.name ?? null, 夥伴們: [] });
    }
    const 項 = (Array.isArray(料.說明.networks) ? 料.說明.networks : []).find((x) => x?.name === n.名);
    return {
      名: n.名 ?? null, 前台, 標題: typeof 項?.title === "string" && 項.title.trim() ? 項.title.trim().slice(0, 60) : null,
      模型: r && typeof r.base_url === "string" ? { 來源: 正規來源(r.base_url), 主機: 主機(r.base_url), 付: r.publisher_funded === true ? "網站" : "訪客", 模型名: typeof 模型名 === "string" ? 模型名 : null, 假: r.mock === true } : null,
      夥伴們, 內部: [...內部].filter((x) => x !== 前台), 本頁工具,
    };
  });
  return { 網路們, 政策 };
}

const 模型公司 = ["api.openai.com", "api.anthropic.com", "generativelanguage.googleapis.com", "openrouter.ai", "api.groq.com", "api.x.ai",
  "api.mistral.ai", "api.together.xyz", "api.deepseek.com", "api.otari.ai", "api.cohere.com", "api.fireworks.ai"];

const 判們 = {
  H8(料) {
    if (!料.判定們) return [{ 碼: "H8.沒引擎", 級: "UNKNOWN", 字: ["這次沒有載入插座引擎", "The socket's engine was not loaded this time"] }];
    if (!料.判定們.length) return [{ 碼: "H8.沒網路", 級: "UNKNOWN", 字: ["說明檔沒有列出代理網路", "The manifest lists no agent network"] }];
    const 標題 = (名) => { const n = (Array.isArray(料.說明.networks) ? 料.說明.networks : []).find((x) => x?.name === 名); return typeof n?.title === "string" && n.title.trim() ? n.title.trim().slice(0, 60) : 名; };
    return 料.判定們.map((原) => {
      const v = { ...原, 名: 標題(原.名) };
      if (v.讀不到) return { 碼: "H8.讀不到", 料: { 名: v.名 }, 級: "UNKNOWN", 字: [`${v.名 ?? "?"}：網路檔讀不到，判不了`, `${v.名 ?? "?"}: the network file could not be read, so there is no decision`] };
      const 中 = v.理由.map((r) => `${r.英器} 說 ${r.代碼} → ${r.格}`).join("；"), 英 = v.理由.map((r) => `${r.英器} says ${r.代碼} → ${r.英格}`).join("; ");
      if (v.沒結果) return { 碼: "H8.沒結果", 級: "UNKNOWN", 字: [`${v.名}：有檢查工具跑不出結果（${中}）`, `${v.名}: a checker gave no result (${英})`] };
      const 抓到 = v.理由.find((r) => r.代碼 === "DENIED" || r.代碼 === "HOLD")?.說明;
      return { 碼: `H8.${{ 拒: "拒", 待審: "待審", 黃: "黃", 綠: "綠" }[v.決定] ?? "沒結果"}`, 料: { 名: v.名, 誰: v.理由.filter((r) => r.格 === v.決定).map((r) => r.英器) }, 級: { 拒: "FAIL", 待審: "WARN", 黃: "INFO", 綠: "PASS" }[v.決定] ?? "UNKNOWN",
        字: [`${v.名}：法典判「${v.決定}」。${中}${抓到 ? `。Agent Customs 原文：${抓到}` : ""}`, `${v.名}: the law says ${v.英決定}. ${英}${抓到 ? `. Agent Customs: ${抓到}` : ""}`] };
    });
  },
  H1(料) {
    const 細 = [];
    const 核心 = new Set();
    const r = 料.說明.llm_router;
    if (typeof r?.base_url === "string") 核心.add(r.base_url);
    for (const n of 料.網路們) if (n.網址) 核心.add(n.網址);
    const 不安全 = (v) => /^http:\/\//i.test(v) && !(料.准本機 && 是本機網址(v));
    const 核心壞 = [...核心].filter(不安全);
    if (料.說明檔網址 && 不安全(料.說明檔網址)) 核心壞.unshift(料.說明檔網址);
    if (核心壞.length) 細.push({ 碼: "H1.核心http", 料: { 網址們: 核心壞 }, 級: "FAIL", 字: [`網站、網路檔或模型服務用 http：${名單(核心壞)}`, `Site, network file or model router over http: ${名單英(核心壞)}`] });
    const 其他壞 = [...new Set(全網址(料).map((x) => x.值).filter((v) => 不安全(v) && !核心.has(v)))];
    if (其他壞.length) 細.push({ 碼: "H1.其他http", 料: { 網址們: 其他壞 }, 級: "WARN", 字: [`夥伴或連結用 http：${名單(其他壞)}`, `Partner or link URLs over http: ${名單英(其他壞)}`] });
    if (!細.length) 細.push({ 碼: "H1.好", 級: "PASS", 字: [`讀到的 ${全網址(料).length} 個網址都是 https`, `All ${全網址(料).length} URLs found are https`] });
    return 細;
  },

  H2(料) {
    const 檔們 = [
      ["agent-manifest.json", JSON.stringify(料.說明), 料.說明],
      ...(料.links ? [["links.json", JSON.stringify(料.links), 料.links]] : []),
      ...料.網路們.filter((n) => n.讀?.ok).map((n) => [n.網址.split("/").pop(), n.讀.text, n.值]),
      ...(料.頁.ok ? [["網頁 page", 料.頁.text, undefined]] : []),
      ...料.程式們.map((p) => [p.網址.split("/").pop(), p.text, undefined]),
      ...(料.換頁 ? [[`網頁 page ${頁名(料.換頁.原)}`, 料.換頁.原頁.text, undefined], ...料.換頁.原程式們.filter((p) => !料.程式們.some((q) => q.網址 === p.網址)).map((p) => [p.網址.split("/").pop(), p.text, undefined])] : []),
    ];
    const 細 = [];
    for (const [名, 文, 值] of 檔們) {
      for (const k of SecretScan.scan(文, 值)) {
        if (k.firebase) 細.push({ 碼: "H2.firebase", 料: { 來源: 來源(料.基底) }, 級: "INFO", 字: [`${名}：Firebase 網頁設定的金鑰 ${k.masked}（Firebase 說可公開）`, `${名}: a Firebase web-config key ${k.masked} (Firebase says these may be public)`] });
        else 細.push({ 碼: "H2.金鑰", 料: { 檔: 名 }, 級: "FAIL", 字: [`${名}：找到 ${k.name} ${k.noun === "token" ? "權杖" : "金鑰"} ${k.masked}`, `${名}: found a ${k.name} ${k.noun} ${k.masked}`] });
      }
    }
    if (!細.length) 細.push({ 碼: "H2.好", 級: "PASS", 字: [`讀了 ${檔們.length} 個檔，沒有金鑰`, `Read ${檔們.length} files, no keys`] });
    return 細;
  },

  H3(料) {
    const 細 = [];
    const 政策 = 料.說明.peer_policy || 料.說明.web_policy;
    const 准 = (Array.isArray(料.說明.allowed_peers) ? 料.說明.allowed_peers : []).map(String);
    if (政策?.mode === "open") 細.push({ 碼: "H3.open", 料: { 夥伴來源: 夥伴來源們(料) }, 級: "WARN", 字: ["peer_policy 是 open：任何網站都能被叫來，只剩同意畫面一道關", "peer_policy is open: any site may be called, and the consent screen is the only gate left"] });
    if (准.some((x) => x.includes("*"))) 細.push({ 碼: "H3.萬用", 料: { 夥伴來源: 夥伴來源們(料) }, 級: "WARN", 字: ["allowed_peers 有萬用字元 *", "allowed_peers contains a * wildcard"] });
    if (政策?.mode !== "open") {
      const 准來源 = new Set(准.map(正規來源).filter(Boolean));
      const 不在 = 夥伴們(料).filter((v) => !准來源.has(正規來源(v)));
      if (不在.length) 細.push({ 碼: "H3.不在清單", 料: { 准: 准, 缺: [...new Set(不在.map(正規來源).filter(Boolean))] }, 級: "INFO", 字: [`這些夥伴不在 allowed_peers，執行時會被拒：${名單(不在)}`, `These partners are not in allowed_peers, so the runtime will refuse them: ${名單英(不在)}`] });
    }
    const 不找人 = 政策?.mode !== "open" && 准.length === 0 && 夥伴們(料).length === 0;
    if (不找人) { 細.push({ 碼: "H3.不找人", 級: "PASS", 字: ["清單制而且清單是空的：不會去找任何別的網站", "Closed policy with an empty list: it contacts no other site"] }); return 細; }
    const 同意 = 同意狀態(料);
    if (同意 === "不問") 細.push({ 碼: "H3.沒裝同意", 級: "WARN", 字: ["用了參考執行程式，但讀到的程式都沒裝同意畫面（onConsent）；參考程式沒裝時會直接放行", "Uses the reference runtime, but none of the scripts read attach a consent screen (onConsent); without one the reference runtime allows the contact"] });
    else if (同意 === "先問") 細.push({ 碼: "H3.有同意", 級: "PASS", 字: ["看得到同意畫面（onConsent 有裝）", "A consent screen is attached (onConsent is set)"] });
    else if (!細.some((x) => x.級 === "WARN") && ["ask_visitor", "ask"].includes(政策?.consent)) 細.push({ 碼: "H3.宣告先問", 級: "INFO", 字: ["說明檔 peer_policy 宣告找夥伴前先問訪客（consent: ask_visitor）；這是網站自己說的，讀到的程式裡看不到同意畫面，要實際操作才驗得到", "The manifest's peer_policy declares that visitors are asked before any partner call (consent: ask_visitor); this is the site's own claim, and no consent screen was found in the scripts read, so only using the site can confirm it"] });
    else if (!細.some((x) => x.級 === "WARN")) 細.push({ 碼: "H3.看不到", 級: "UNKNOWN", 字: ["沒讀到參考執行程式，同意畫面要實際操作才看得到", "The reference runtime was not found in the scripts read; a consent screen can only be seen by using the site"] });
    return 細;
  },

  H4(料) {
    const r = 料.說明.llm_router;
    if (!r || typeof r !== "object") return [{ 碼: "H4.沒router", 級: "WARN", 字: ["說明檔沒有 llm_router（規格要模型服務資訊）", "The manifest has no llm_router (the spec asks for router metadata)"] }];
    const 細 = [];
    const base = typeof r.base_url === "string" ? r.base_url : "";
    const h = 主機(base);
    if (!h) 細.push({ 碼: "H4.沒router", 級: "WARN", 字: ["llm_router 沒有 base_url", "llm_router has no base_url"] });
    else if ((是內網IP(h) && !(料.准本機 && 是本機(h))) || (/^http:/i.test(base) && !(料.准本機 && 是本機(h)))) {
      細.push({ 碼: "H4.壞網址", 料: { 網址: base }, 級: "FAIL", 字: [`模型服務指到內網、本機或不是 https：${base}`, `The model router is internal, loopback or not https: ${base}`] });
    } else if (r.publisher_funded === true && 模型公司.includes(h)) {
      細.push({ 碼: "H4.直連模型公司", 級: "WARN", 字: [`網站代付，卻直接指到模型公司（${h}）：代付金鑰只能放在瀏覽器裡，任何人都拿得到`, `Publisher-funded, yet the router is the provider itself (${h}): the paying key would have to sit in the browser`] });
    }
    if (h) {
      const 夥來源 = new Set([...(料.說明.allowed_peers || []), ...夥伴們(料)].map(正規來源).filter(Boolean));
      if (夥來源.has(正規來源(base))) 細.push({ 碼: "H4.同來源", 級: "INFO", 字: [`模型服務和夥伴網站同一個來源（${正規來源(base)}）。這不是安全問題；只是主辦方檢查程式目前會把這種模型請求當成找夥伴，網頁實測因此出現 page.model 警告`, `The router shares an origin with a partner site (${正規來源(base)}). Not a security problem: the organizers' checker currently treats such model requests as partner requests, so its page check shows a page.model WARN`] });
    }
    if (r.mock === true) 細.push({ 碼: "H4.mock", 級: "INFO", 字: ["mock: true（假模型）", "mock: true (scripted model)"] });
    if (!細.some((x) => x.級 === "FAIL" || x.級 === "WARN")) 細.push({ 碼: "H4.好", 級: "PASS", 字: [r.publisher_funded === true ? `網站代付，指到網站自己的服務（${h}）` : `模型服務 ${h}，由訪客自帶金鑰或網站自己的登入`, r.publisher_funded === true ? `Publisher-funded through the site's own service (${h})` : `Router ${h}, with the visitor's own key or the site's own session`] });
    return 細;
  },

  H5(料) {
    const 細 = [];
    const 內 = [], 本 = [], 怪 = [];
    for (const { 檔, 路, 值 } of 全網址(料)) {
      const 標 = `${檔} ${路}: ${值}`;
      let u; try { u = new URL(值); } catch { 怪.push(標); continue; }
      if (!["http:", "https:"].includes(u.protocol)) { 怪.push(標); continue; }
      const h = 整理主機(u.hostname);
      if (u.username || u.password) { 怪.push(標); continue; }
      if (是本機(h)) { if (!料.准本機) 本.push(標); continue; }
      if (是內網IP(h) || 中繼資料(h)) { 內.push(標); continue; }
      if (u.port && !["80", "443"].includes(u.port)) 怪.push(標);
    }
    if (內.length) 細.push({ 碼: "H5.內網", 料: { 位置們: 內 }, 級: "FAIL", 字: [`網址指到內網或雲端中繼資料位址：${名單(內)}`, `URLs pointing at internal or cloud-metadata addresses: ${名單英(內)}`] });
    if (本.length) 細.push({ 碼: "H5.本機", 料: { 位置們: 本 }, 級: "WARN", 字: [`網址指到本機（訪客的瀏覽器會去碰訪客自己的電腦）：${名單(本)}`, `URLs pointing at loopback (a visitor's browser would contact the visitor's own computer): ${名單英(本)}`] });
    if (怪.length) 細.push({ 碼: "H5.怪網址", 料: { 位置們: 怪 }, 級: "WARN", 字: [`網址夾帳號密碼、不是 http(s)、或用特殊連接埠：${名單(怪)}`, `URLs with credentials, a non-http(s) scheme or an unusual port: ${名單英(怪)}`] });
    const 網址參數 = /^(url|uri|link|href|endpoint|webhook|callback|redirect|target)$|_(url|uri|link|href|endpoint)$/i;
    const 工具 = [];
    for (const n of 料.網路們) for (const t of (Array.isArray(n.值?.tools) ? n.值.tools : [])) {
      for (const k of Object.keys(t?.function?.parameters?.properties || {})) if (網址參數.test(k)) 工具.push(`${t.name}.${k}`);
    }
    if (工具.length) 細.push({ 碼: "H5.網址參數", 級: "WARN", 字: [`這些工具要模型給一個網址，處理它的程式要擋內網和轉址：${名單(工具)}`, `These tools take a URL from the model; their handlers must block internal addresses and redirects: ${名單英(工具)}`] });
    if (!細.length) 細.push({ 碼: "H5.好", 級: "PASS", 字: ["沒看到偽造請求的跡象", "No forged-request signs found"] });
    return 細;
  },

  H6(料) {
    const 細 = [];
    if (料.網頁) {
      if (料.網頁.csp == null) 細.push({ 碼: "H6.沒CSP", 料: { 去處: 該准的去處(料) }, 級: "UNKNOWN", 字: ["網頁沒寫 CSP 標籤（可能用 HTTP 標頭送，瀏覽器跨站讀不到）", "The page has no CSP <meta> tag (it may send one as an HTTP header, which a browser cannot read across sites)"] });
      else {
        const 寬們 = CSP寬們(料.網頁.csp);
        if (寬們.length) 細.push({ 碼: "H6.CSP太寬", 料: { 去處: 該准的去處(料) }, 級: "WARN", 字: [`CSP 的 ${寬們.join("、")} 允許任何網站：被塞指令時可用圖片或連線把資料帶出去`, `CSP ${寬們.join(", ")} allows any site: an injected instruction could carry data out in an image or request URL`] });
        else 細.push({ 碼: "H6.好", 級: "PASS", 字: ["CSP 有限制圖片和連線的去處", "The CSP limits where images and requests can go"] });
      }
      if (料.換頁) {
        const 名 = 頁名(料.換頁.原), 首 = 料.換頁.用;
        const 原寬 = 料.換頁.原CSP == null ? null : CSP寬們(料.換頁.原CSP);
        const 前 = [`你貼的是子頁 ${名}，它不跑代理（沒有同意畫面、沒有載入閘門），所以這條看的是代理所在的首頁 ${首}。`, `You pasted the sub-page ${名}, which runs no agent (no consent screen, no gate), so this check reads the agent page ${首}.`];
        if (原寬 == null) 細.push({ 碼: "H6.子頁沒CSP", 料: { 頁: 名 }, 級: "INFO", 字: [`${前[0]}${名} 自己沒寫 CSP 標籤；那頁沒有代理、不呼叫模型，被塞指令也沒有誰會照做`, `${前[1]} ${名} has no CSP tag of its own; it has no agent and calls no model, so an injected instruction has nothing to follow it`] });
        else if (原寬.length) 細.push({ 碼: "H6.子頁寬", 料: { 頁: 名 }, 級: "INFO", 字: [`${前[0]}${名} 自己的 CSP ${原寬.join("、")} 允許任何網站：那頁沒有代理、不呼叫模型，被塞指令也沒有誰會照做（例如檢查頁本來就要去讀別的網站）`, `${前[1]} ${名}'s own CSP ${原寬.join(", ")} allows any site: that page has no agent and calls no model, so an injected instruction has nothing to follow it (a checker page, for example, has to read other sites)`] });
        else 細.push({ 碼: "H6.子頁", 料: { 頁: 名 }, 級: "INFO", 字: [`${前[0]}${名} 自己的 CSP 也有限制`, `${前[1]} ${名}'s own CSP is limited too`] });
      }
      const 外站 = 料.網頁.程式.filter((s) => 來源(s.網址) !== (料.頁.ok ? 來源(料.頁.url) : null) && !s.integrity).map((s) => s.網址);
      if (外站.length) 細.push({ 碼: "H6.外站沒驗證", 料: { 網址: 外站[0] }, 級: "WARN", 字: [`外站程式沒有 integrity 驗證：${名單(外站)}`, `Third-party scripts without integrity: ${名單英(外站)}`] });
    } else if (料.頁.status === 404 || 料.頁.ok) {
      細.push({ 碼: "H6.沒網頁", 級: "INFO", 字: ["這個網址只發布代理檔案、沒有網頁：網頁的外流防護要看呼叫它的網站", "This address publishes agent files only, with no page: leak protection then depends on the site that calls it"] });
    } else 細.push({ 碼: "H6.讀不到網頁", 級: "UNKNOWN", 字: ["讀不到網頁，CSP 和外站程式判斷不了", "Could not read the page, so CSP and third-party scripts were not checked"] });
    const ct = 料.說明.coded_tools;
    if (ct?.bundle && !ct.integrity) 細.push({ 碼: "H6.程式包沒SRI", 料: { 網址: 解析(ct.bundle, `${料.基底}/`) ?? String(ct.bundle) }, 級: "WARN", 字: [`說明檔宣告了程式包 ${ct.bundle}，卻沒有 SRI 驗證碼`, `The manifest declares the coded-tool bundle ${ct.bundle} without an SRI digest`] });
    const 轉 = [];
    for (const n of 料.網路們) for (const t of (Array.isArray(n.值?.tools) ? n.值.tools : [])) for (const 向 of ["to_downstream", "to_upstream"]) {
      const s = t?.allow?.[向]?.sly_data;
      const 名們 = Array.isArray(s) ? s : s && typeof s === "object" ? Object.keys(s) : [];
      if (名們.length) 轉.push(`${t.name} ${向}: ${名們.join(", ")}`);
    }
    if (轉.length) 細.push({ 碼: "H6.私密轉送", 級: "INFO", 字: [`網路檔轉送的私密欄位：${名單(轉)}`, `Private-context fields forwarded: ${名單英(轉)}`] });
    return 細;
  },

  H7(料) {
    const 讀不到 = 料.網路們.filter((n) => n.網址 && !n.讀?.ok).map((n) => n.網址);
    if (讀不到.length) return [{ 碼: "H7.網路檔讀不到", 級: "FAIL", 字: [`說明檔讀得到，網路檔讀不到：${名單(讀不到)}`, `The manifest is readable but these network files are not: ${名單英(讀不到)}`] }];
    if (料.頁來源 && 來源(料.說明檔網址) === 料.頁來源) return [{ 碼: "H7.同來源", 級: "INFO", 字: ["和這個檢查頁同一個來源，沒測到跨站讀取", "Same origin as this check page, so cross-site reading was not tested"] }];
    return [{ 碼: "H7.好", 級: "PASS", 字: ["說明檔和網路檔從另一個網站讀得到", "The manifest and network files are readable from another site"] }];
  },
};

Object.assign(判們, 新判們);   // H9～H14 的判法在 core/健檢新六條.mjs
export const 判法id們 = Object.keys(判們);

/** 計數：{ PASS, INFO, WARN, FAIL, UNKNOWN } */
export const 計數 = (結果) => Object.fromEntries(["PASS", "INFO", "WARN", "FAIL", "UNKNOWN"].map((k) => [k, 結果.filter((x) => x.級 === k).length]));

/** 標章 SVG（自己說明自己，不連回任何存檔；G5） */
export function 做標章(結果, { 日期, 網站 }) {
  const n = 計數(結果);
  const 色 = n.FAIL ? "#c0392b" : n.WARN ? "#d68910" : "#1e8449";
  const 右 = `${n.PASS + n.INFO} ok · ${n.WARN} warn · ${n.FAIL} fail · ${n.UNKNOWN} ?`;
  const 跳 = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const 左 = "Socket Guard self-check";
  const 左寬 = 左.length * 6.4 + 16, 右寬 = 右.length * 6.4 + 16;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${左寬 + 右寬}" height="20" role="img" aria-label="${跳(`${左}: ${右}`)}">`
    + `<title>${跳(`${左} of ${網站} on ${日期}: ${右}. Public files only. Not a certification.`)}</title>`
    + `<rect width="${左寬}" height="20" fill="#1f4e79"/><rect x="${左寬}" width="${右寬}" height="20" fill="${色}"/>`
    + `<g fill="#fff" font-family="Verdana,DejaVu Sans,sans-serif" font-size="11"><text x="8" y="14">${左}</text><text x="${左寬 + 8}" y="14">${跳(右)}</text></g></svg>`;
}
