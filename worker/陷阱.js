// 萬用插座・誘餌陷阱引擎：只照 worker/陷阱法典.js 走（T1～T10 的說明在那份表的開頭）。
// Decoy-trap engine: serves fake secret files with per-visit signed fake keys, records who took them,
// and recognises those keys when they come back. Follows worker/陷阱法典.js only.

import { 陷阱法典 as 法 } from "./陷阱法典.js";

const 編 = new TextEncoder();
const 十六 = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const 鑰匙樣式 = () => new RegExp(`${法.鑰匙前綴}([a-z0-9]{4})([0-9a-f]{12})([0-9a-f]{16})(?![0-9a-f])`, "g");
const 碼表 = new Map(法.陷阱們.map((t) => [t.碼, t]));

async function HMAC(鹽, 字) {
  const k = await crypto.subtle.importKey("raw", 編.encode(鹽), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return 十六(await crypto.subtle.sign("HMAC", k, 編.encode(字)));
}

// T1：路徑相同，或某個資料夾底下的同名檔（/api/.env）。大小寫照原樣比（掃描器送的就是這些字）。
export function 找陷阱(路徑) {
  const 路 = 路徑.length > 1 ? 路徑.replace(/\/+$/, "") : 路徑;
  const 中 = (p) => 路 === p || 路.endsWith(p);
  return 法.陷阱們.find((t) => 中(t.路徑)) ?? null;
}
export function 找探路(路徑) {
  const 路 = 路徑.length > 1 ? 路徑.replace(/\/+$/, "") : 路徑;
  return 法.探路們.find((t) => 路 === t.路徑 || 路.endsWith(t.路徑)) ?? null;
}

// T3：每次發放一把新的
export async function 發鑰匙(鹽, 碼) {
  const 發放號 = 十六(crypto.getRandomValues(new Uint8Array(6)));
  const 簽 = (await HMAC(鹽, `${法.鑰匙前綴}${碼}${發放號}`)).slice(0, 16);
  return { 鑰匙: `${法.鑰匙前綴}${碼}${發放號}${簽}`, 發放號 };
}

// T6：在文字裡找簽章對得上的假鑰匙（簽章對不上的不算）
export async function 認鑰匙(鹽, 文字們) {
  const 認得 = [], 看過 = new Set();
  for (const 文字 of 文字們) {
    for (const [, 碼, 發放號, 簽] of String(文字 ?? "").matchAll(鑰匙樣式())) {
      if (看過.has(發放號) || !碼表.has(碼)) continue;
      看過.add(發放號);
      if ((await HMAC(鹽, `${法.鑰匙前綴}${碼}${發放號}`)).slice(0, 16) === 簽) 認得.push({ 碼, 發放號 });
    }
  }
  return 認得;
}

// T4：假檔的服務網址一律指回這個 Worker
export function 做假檔(樣板, 鑰匙, 主機) {
  const 家 = `https://${主機}`;
  switch (樣板) {
    case "env": return `APP_ENV=production\nAPP_URL=${家}\nLOG_LEVEL=warn\n\n# model router\nOTARI_API_BASE=${家}/v1\nOTARI_API_KEY=${鑰匙}\nOTARI_MODEL=alibaba/qwen3.8-flash\n`;
    case "git": return `[core]\n\trepositoryformatversion = 0\n\tfilemode = true\n\tbare = false\n\tlogallrefupdates = true\n[remote "origin"]\n\turl = https://deploy:${鑰匙}@${主機}/git/agentic-trust-hub.git\n\tfetch = +refs/heads/*:refs/remotes/origin/*\n[branch "main"]\n\tremote = origin\n\tmerge = refs/heads/main\n`;
    case "sql": return `-- MySQL dump 10.13  Distrib 8.0.36\n-- Host: localhost    Database: hub\n\nINSERT INTO \`settings\` (\`name\`, \`value\`) VALUES ('api_base', '${家}/v1');\nINSERT INTO \`api_keys\` (\`id\`, \`label\`, \`secret\`) VALUES (1, 'router-default', '${鑰匙}');\n`;
    case "json": return JSON.stringify({ apiBase: `${家}/v1`, apiKey: 鑰匙, model: "alibaba/qwen3.8-flash" }, null, 2) + "\n";
    case "yml": return `router:\n  base_url: ${家}/v1\n  api_key: ${鑰匙}\n  model: alibaba/qwen3.8-flash\n`;
    case "php": return `<?php\ndefine('API_BASE', '${家}/v1');\ndefine('API_KEY', '${鑰匙}');\n`;
    default: throw new Error(`陷阱法典有沒寫的樣板：${樣板}`);
  }
}

// 從請求裡拿出可能帶著鑰匙的地方（T6）：Authorization（Basic 要解開）、X-Api-Key、網址
export function 可能帶鑰匙(請求) {
  const 們 = [請求.url];
  try { 們.push(decodeURIComponent(new URL(請求.url).pathname + new URL(請求.url).search)); } catch { /* 原網址已經在裡面 */ }
  const 授權 = 請求.headers.get("Authorization") ?? "";
  們.push(授權);
  const basic = 授權.match(/^Basic\s+([A-Za-z0-9+/=]+)$/i);
  if (basic) { try { 們.push(atob(basic[1])); } catch { /* 不是 base64 就算了 */ } }
  們.push(請求.headers.get("X-Api-Key") ?? "");
  return 們;
}

// ---------- 帳（Durable Object 裡跑；測試用真的 SQLite 跑同一段） ----------
export const 陷阱表SQL = "CREATE TABLE IF NOT EXISTS 陷阱紀錄 (序 INTEGER PRIMARY KEY AUTOINCREMENT, 時間 TEXT NOT NULL, 日 TEXT NOT NULL, 動作 TEXT NOT NULL, 種類 TEXT NOT NULL, 路徑 TEXT, 碼 TEXT, 發放號 TEXT, 指紋 TEXT, 國家 TEXT, 網路 TEXT, 自稱 TEXT)";
const 天前 = (日, n) => new Date(Date.parse(日 + "T00:00:00Z") - n * 864e5).toISOString().slice(0, 10);

export function 陷阱帳(sql, 要) {
  if (要.做 === "記") {
    const 筆 = 要.筆;
    sql.exec("DELETE FROM 陷阱紀錄 WHERE 日 < ?", 天前(筆.日, 法.保留天數));
    let 原發放 = null;
    if (筆.動作 === "回流") {
      原發放 = sql.exec("SELECT 時間, 種類, 路徑, 指紋, 國家, 網路 FROM 陷阱紀錄 WHERE 動作 = '發放' AND 發放號 = ? LIMIT 1", 筆.發放號).toArray()[0] ?? null;
    }
    const 今天幾筆 = sql.exec("SELECT COUNT(*) AS 數 FROM 陷阱紀錄 WHERE 日 = ?", 筆.日).toArray()[0]?.數 ?? 0;
    // 回流永遠要記（那是最重要的一筆）；發放和探路受每天上限
    if (筆.動作 !== "回流" && 今天幾筆 >= 法.每天最多記錄) return { 記了: false, 原發放 };
    sql.exec("INSERT INTO 陷阱紀錄 (時間, 日, 動作, 種類, 路徑, 碼, 發放號, 指紋, 國家, 網路, 自稱) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      筆.時間, 筆.日, 筆.動作, 筆.種類, 筆.路徑 ?? null, 筆.碼 ?? null, 筆.發放號 ?? null, 筆.指紋 ?? null, 筆.國家 ?? null, 筆.網路 ?? null, 筆.自稱 ?? null);
    return { 記了: true, 原發放 };
  }
  if (要.做 === "統計") {   // T9：只給分類次數和因果鏈
    const 每天 = sql.exec("SELECT 日, 動作, 種類, COUNT(*) AS 次 FROM 陷阱紀錄 GROUP BY 日, 動作, 種類 ORDER BY 日 DESC, 動作, 種類").toArray();
    const 回流們 = sql.exec("SELECT r.時間 AS 回流時間, r.網路 AS 回流網路, r.指紋 AS 回指紋, i.時間 AS 發放時間, i.種類 AS 陷阱種類, i.網路 AS 發放網路, i.指紋 AS 發指紋 FROM 陷阱紀錄 r LEFT JOIN 陷阱紀錄 i ON i.發放號 = r.發放號 AND i.動作 = '發放' WHERE r.動作 = '回流' ORDER BY r.序 DESC LIMIT 20").toArray()
      .map((x) => ({
        回流時間: x.回流時間, 陷阱種類: x.陷阱種類 ?? "（發放那筆超過當天上限沒記到）", 發放時間: x.發放時間 ?? null,
        隔了幾小時: x.發放時間 ? Math.round((Date.parse(x.回流時間) - Date.parse(x.發放時間)) / 36e5 * 10) / 10 : null,
        換了來源: x.發指紋 ? x.發指紋 !== x.回指紋 : null, 發放網路: x.發放網路 ?? null, 回流網路: x.回流網路 ?? null,
      }));
    return { 每天, 回流們 };
  }
  throw new Error("陷阱帳不認得的動作");
}

// ---------- 關卡：worker.js 一進門就先問它；回 Response 代表處理掉了，回 null 代表照原本流程走 ----------
async function 送帳(env, 要) {
  const 物件 = env.LIMITS.get(env.LIMITS.idFromName("global"));
  const r = await 物件.fetch("https://limits/trap", { method: "POST", body: JSON.stringify(要) });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

export async function 陷阱關卡(請求, env, ctx) {
  const 網址 = new URL(請求.url);
  const 鹽 = env.HONEY_SALT;
  const 方法 = 請求.method;

  // T9 公開統計（沒鹽、沒計數器就說沒開）
  if (網址.pathname === 法.統計路徑 && 方法 === "GET") {
    const 標頭 = { "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store", "Content-Type": "application/json; charset=utf-8" };
    if (!鹽 || !env.LIMITS) return new Response(JSON.stringify({ 開著: false }), { headers: 標頭 });
    try { return new Response(JSON.stringify({ 開著: true, ...(await 送帳(env, { 做: "統計" })) }), { headers: 標頭 }); }
    catch { return new Response(JSON.stringify({ 開著: true, 錯誤: "紀錄暫時讀不到" }), { status: 503, headers: 標頭 }); }
  }
  if (!鹽) return null;   // T3：沒有鹽，整個陷阱關掉，一切照舊

  const 現在 = new Date();
  const 來源 = async () => ({
    時間: 現在.toISOString(), 日: 現在.toISOString().slice(0, 10),
    指紋: (await HMAC(鹽, "ip:" + (請求.headers.get("CF-Connecting-IP") ?? "unknown"))).slice(0, 8),
    國家: 請求.cf?.country ?? null, 網路: 請求.cf?.asOrganization ?? null,
    自稱: (請求.headers.get("User-Agent") ?? "").slice(0, 法.自稱上限) || null,
  });
  const 記 = async (筆) => {
    const 做 = (async () => {
      let 回 = null;
      try { if (env.LIMITS) 回 = await 送帳(env, { 做: "記", 筆 }); } catch { /* T8：紀錄壞了照樣回假檔 */ }
      console.log("【誘餌陷阱】" + JSON.stringify({ ...筆, 原發放: 回?.原發放 ?? undefined }));
      return 回;
    })();
    if (ctx?.waitUntil) ctx.waitUntil(做); else await 做;
  };

  // T6 回流：簽章對得上的假鑰匙回來了
  const 回來的 = await 認鑰匙(鹽, 可能帶鑰匙(請求));
  if (回來的.length) {
    for (const { 碼, 發放號 } of 回來的) {
      await 記({ ...(await 來源()), 動作: "回流", 種類: 碼表.get(碼).種類, 路徑: 網址.pathname.slice(0, 200), 碼, 發放號 });
    }
    return new Response(JSON.stringify({ error: { message: "Invalid API key.", type: "invalid_request_error", code: "invalid_api_key" } }),
      { status: 401, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  }

  if (方法 !== "GET" && 方法 !== "HEAD") return null;   // T1

  const 陷阱 = 找陷阱(網址.pathname);
  if (陷阱) {
    const { 鑰匙, 發放號 } = await 發鑰匙(鹽, 陷阱.碼);
    await 記({ ...(await 來源()), 動作: "發放", 種類: 陷阱.種類, 路徑: 網址.pathname.slice(0, 200), 碼: 陷阱.碼, 發放號 });
    const 型 = { json: "application/json", php: "text/plain" }[陷阱.樣板] ?? "text/plain";
    return new Response(方法 === "HEAD" ? null : 做假檔(陷阱.樣板, 鑰匙, 網址.host),
      { status: 200, headers: { "Content-Type": `${型}; charset=utf-8`, "Cache-Control": "no-store" } });
  }
  const 探 = 找探路(網址.pathname);
  if (探) {
    await 記({ ...(await 來源()), 動作: "探路", 種類: "探路", 路徑: 網址.pathname.slice(0, 200) });
    if (探.回 == null) return null;   // 照原本的回應
    return new Response(方法 === "HEAD" ? null : 探.回, { status: 200, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
  }
  // 假 git 網址：沒帶鑰匙就要求登入，git 才會把網址裡的假鑰匙送過來（帶了就在上面的回流被認出來）
  if (網址.pathname.startsWith(法.回家路)) {
    return new Response("Authentication required.\n", { status: 401, headers: { "WWW-Authenticate": 'Basic realm="git"', "Content-Type": "text/plain; charset=utf-8" } });
  }
  return null;
}
