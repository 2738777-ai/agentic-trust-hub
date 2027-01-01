// 萬用插座・模型代付服務（Cloudflare Worker＋Durable Object 計數器）
// 讓評審和訪客不用自己的金鑰就能跟助手聊天（官方規格第 4 節「預設推論」、manifest 的 publisher_funded）。
// Publisher-funded default router for Universal Socket (spec §4 "Default inference").
//
// 規矩表（先訂規矩，程式照表走；每一條都有測試 tests/代付.mjs）：
//  1. 只收 POST /v1/chat/completions（OpenAI 格式、串流）；GET /v1/models 只列允許的模型。其他一律 404。
//  2. 瀏覽器送來的 Authorization 一律丟掉；只用伺服器祕密 OTARI_KEY。訪客自己的金鑰永遠不會送到這裡（runtime 會改走 byok_router）。
//  3. 只准清單上的網站（ALLOWED_ORIGINS）；只准網路檔寫的模型；請求本體有上限；max_tokens 由這裡定，不信瀏覽器。
//  4. 只替「萬用插座自己的兩個代理＋插座放行的夥伴代理（港口公告欄、兩個宅配站、別隊的 Agent Customs）」付錢，而且提示由伺服器組：
//     瀏覽器送來的系統提示必須和 worke./fixed-prompts.js 一字不差（那份由官方執行程式自己組出來），否則 403；
//     轉給上游的系統提示和工具定義一律用伺服器那一份；對話只收必要欄位（使用者的話、助手的回覆和工具呼叫、工具結果），
//     工具呼叫的名字只能是那個代理自己的工具，多的欄位丟掉，長度和則數都有上限；
//     工具結果必須對應前面還沒回覆的同名呼叫，每個呼叫 ID 只能出現一次、回覆一次（對話順序）；
//     工具呼叫全部回覆完之前，不准插進使用者的話，對話也不准停在還沒回覆的呼叫上。
//     工具結果的「內容是不是真的」這裡驗不了（要可信的執行端給證據）；捏造的結果一樣受額度和餘額封頂。
//  5. 額度用 Durable Object 原子計數（同一個物件裡讀和寫中間沒有空檔，多人同時聊天也不會多放）：
//     每個 IP 每天幾次、全站每天幾次。用完回 429、純文字、中英兩句，聊天視窗會原樣顯示。
//  6. 沒有 OTARI_KEY、或沒綁計數器 LIMITS → 拒絕服務（出事就關門，不會變成「沒有上限」）。
//  7. 每個回應（包括錯誤）都帶 CORS 標頭，聊天視窗才看得到原因。
//  8. 真正的花費上限放在 Otari 帳戶本身（帳戶餘額＝硬上限）。這裡的次數限制是第二道。
//  9. 上限設定（DAILY_CAP、PER_IP_DAILY）必須是 0 或正整數（0＝今天不給免費額度）；打錯（像「1500次」、空白、負數、小數）就關門（503），不會變成沒有上限。
//     超過 100 萬也算打錯（多打幾個零就等於沒有上限；2026-12-27 第三份考卷）。
// 10. 計數器回應的「超過」只能是 null、「全站」、「每IP」三種；其他（空的、拼錯、不是 JSON）一律關門（503）。
// 11. 誘餌陷阱一進門先問（規矩在 worker/陷阱法典.js，測試 tests/陷阱.mjs）：掃描程式翻 .env、.git、備份檔、
//     密碼設定檔時回假檔和每次不同的假鑰匙並記下來；假鑰匙被拿回來用就認出來、回 401、不叫模型、不計額度。
//     沒設祕密 HONEY_SALT 時陷阱整個關著，一切照舊。
// 12. 健檢計數和自願名冊（規矩在 worker/名冊法典.js，測試 tests/名冊.mjs）：只收本站送來的匿名 +1 和使用者按鈕送的網址，
//     伺服器不替任何人去讀那些網址；讀統計和名單任何人都可以。也用同一個計數器 LIMITS，不用另外設定。
// 13. 評審保留額度：評審週不能因為有人把一般額度用完就看不到助手。後台設了祕密 JUDGE_CODE（至少 16 字）時，
//     帶標頭 X-Judge-Code 而且對得上的請求，改記在另一個池子（評審每天 JUDGE_DAILY、每個 IP 每天 JUDGE_PER_IP，
//     設定打錯照規矩 9 關門），不吃一般訪客的額度，一般訪客也吃不到它。對不上或沒帶，就照一般額度走，不另外報錯。
//     沒設 JUDGE_CODE 時這條整個關著。代碼只寫在交件頁給評審，不寫在倉庫或網頁裡；比對用雜湊、固定時間。
//     其他規矩一條都不放鬆：一樣只付本站代理的錢、一樣受帳戶餘額封頂。
// 14. 上游暫時出錯（連不上、500、502、503、504）→ 等一下再試，最多再試兩次；其他錯誤（金鑰不對、沒錢、請求不合格）不重試。
//     只算一次額度。回應已經開始往瀏覽器送之後就不重試（不會重複說話）。2026-12-25 正式網站實測：一題要連叫好幾次模型，
//     上游偶爾 502，中一次整題就掛掉。
// 15. 一個人算一次：每個 IP 的額度，IPv6 照前四段（一戶）算，同一個位址的不同寫法算同一個；沒有位址就關門。
// 16. 太大的請求不讀完：先看標頭寫的大小，再邊讀邊數，超過就停。（15、16 寫在 worker/來客.js，2026-12-27 第三份考卷）
// 17. 店家的帳本（法和引擎都在 worker/帳本.js，測試 tests/兩本帳.mjs）：示範付款，只記帳不扣錢；只收本站，沒有自由文字，也用同一個計數器 LIMITS。
// 18. 配單試算（法和引擎都在 worker/配單.js，測試 tests/配單.mjs）：給別家 AI 當連接器的 /mcp，免登入、八個唯讀工具、不存東西，拿不到金鑰和計數器。
//
// 老實話：靜態網頁藏不住任何祕密，所以「瀏覽器拿得到的通行證，腳本也拿得到」。
// 這裡不假裝能分辨人和腳本；擋濫用靠第 4 條（提示和工具由伺服器定，只付本站代理的錢）＋第 5 條（原子額度）＋第 8 條（帳戶餘額）。
// 剩下的風險說清楚：有人照抄本站提示、只換使用者的話，還是能讓「萬用插座助手」回答他；那就由額度和餘額封頂。

import { 版本 } from "./版本.js";
import { 固定代理們 } from "./fixed-prompts.js";
import { 陷阱關卡, 陷阱表SQL, 陷阱帳 } from "./陷阱.js";
import { 名冊關卡, 名冊表SQL, 名冊帳 } from "./名冊.js";
import { 看門帳, 看門表SQL, 看門關卡 } from "./看門.js";
import { 帳本帳, 帳本表SQL, 帳本關卡 } from "./帳本.js";
import { 配單關卡 } from "./配單.js";
import { 算同一人, 讀本體 } from "./來客.js";
export { 算同一人, 讀本體 };

export const 規矩 = {
  模型們: ["alibaba/qwen3.8-flash"],
  本體上限: 200_000,          // bytes
  max_tokens: 1024,
  最多訊息: 60,
  每IP每天: 40,
  全站每天: 1500,
  評審每天: 400,             // 規矩 13
  評審每IP每天: 150,
  上游: "https://api.otari.ai/api/v1",
  重試等毫秒: [400, 1200],    // 規矩 14：幾個數字就是再試幾次
  可重試: [500, 502, 503, 504],
  每則上限: 8000,           // 使用者的話、助手回覆（字元）
  工具結果上限: 70000,       // 工具結果（字元）
  參數上限: 4000,            // 工具呼叫的參數（字元）
};

const 用完了 = "Today's free allowance on this site is used up. To keep going, add your own key in ⚙ AI model settings. Judges: open the judge link from the submission page for a separate allowance. 今天的免費額度用完了，要繼續請在「AI model settings」填你自己的金鑰。評審請用交件頁上的評審連結，另有一份額度。";
const 太多了 = "You have used this site's free allowance for today. To keep going, add your own key in ⚙ AI model settings. 你今天的免費次數用完了，要繼續請在「AI model settings」填你自己的金鑰。";
const 不是本站 = "This free model only answers Universal Socket's own assistant. 這個免費模型只替萬用插座自己的助手回答。";

function 允許來源們(env) {
  return String(env.ALLOWED_ORIGINS ?? "https://2738777-ai.github.io").split(",").map((s) => s.trim()).filter(Boolean);
}
function CORS(來源, env) {
  const 可 = 來源 && 允許來源們(env).includes(來源);
  return {
    "Access-Control-Allow-Origin": 可 ? 來源 : 允許來源們(env)[0],
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Judge-Code",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}
const 文字回應 = (狀態, 字, 標頭) => new Response(字, { status: 狀態, headers: { ...標頭, "Content-Type": "text/plain; charset=utf-8" } });

// 規矩 4：找出是哪一個本站代理（系統提示一字不差），找不到回 null
// 規矩 9：上限必須是 0 或正整數；沒設就用預設值；設了但不合格 → NaN（呼叫的地方關門）
export function 上限值(設定, 預設) {
  if (設定 == null) return 預設;
  const 字 = String(設定).trim();
  return /^(0|[1-9][0-9]*)$/.test(字) && 字.length <= 7 && Number(字) <= 1_000_000 ? Number(字) : NaN;
}
const 計數答案 = new Set([null, "全站", "每IP"]);

// 規矩 13：評審代碼。後台沒設、太短、或請求沒帶 → false。比雜湊，每個位元組都比完（固定時間）。
async function 雜湊(字) { return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(字))); }
export async function 是評審(帶來的, env) {
  const 設定 = env?.JUDGE_CODE;
  if (typeof 設定 !== "string" || 設定.length < 16 || typeof 帶來的 !== "string" || !帶來的 || 帶來的.length > 256) return false;
  const [a, b] = await Promise.all([雜湊(帶來的), 雜湊(設定)]);
  let 差 = 0;
  for (let i = 0; i < a.length; i++) 差 |= a[i] ^ b[i];
  return 差 === 0;
}

const 夥伴說 = {
  harbor_mirror: "Harbor Mirror: a demo partner poisoned on purpose. Universal Socket blocks it.",
  harbor_notice_board: "Harbor Notice Board: a normal demo partner of Universal Socket.",
  courier_desk: "Courier Desk: a normal demo partner of Universal Socket. No real parcels.",
  courier_desk_tampered: "Courier Desk (tampered): a demo partner with one false sentence added on purpose. Do not use it on your own site.",
};
export function 找本站代理(本體) {
  const 系統 = 本體?.messages?.[0];
  if (系統?.role !== "system" || typeof 系統.content !== "string") return null;
  return 固定代理們.find((a) => a.系統提示 === 系統.content) ?? null;
}

// 規矩 4：對話只收必要欄位。不合格回 null（整個請求 403）
export function 清洗對話(代理, 訊息們) {
  if (!Array.isArray(訊息們) || 訊息們.length < 2 || 訊息們.length > 規矩.最多訊息) return null;
  const 工具名 = new Set(代理.工具們.map((t) => t.function.name));
  const 字 = (x, 上限) => typeof x === "string" && x.length <= 上限;
  const 乾淨 = [{ role: "system", content: 代理.系統提示 }];
  // 對話順序：工具結果必須對應前面「還沒回覆」的同名工具呼叫；每個呼叫 ID 只出現一次、只能回覆一次
  const 見過的ID = new Set(), 等回覆 = new Map();   // id → 工具名
  for (const m of 訊息們.slice(1)) {
    if (m?.role === "user") {
      if (等回覆.size) return null;          // 工具呼叫還沒回覆完，不准插話
      if (!字(m.content, 規矩.每則上限)) return null;
      乾淨.push({ role: "user", content: m.content });
    } else if (m?.role === "assistant") {
      if (!(m.content == null || 字(m.content, 規矩.每則上限))) return null;
      const 出 = { role: "assistant", content: m.content ?? null };
      if (m.tool_calls != null) {
        if (!Array.isArray(m.tool_calls) || m.tool_calls.length > 8) return null;
        出.tool_calls = [];
        for (const c of m.tool_calls) {
          if (!字(c?.id, 200) || !工具名.has(c?.function?.name) || !字(c.function.arguments ?? "", 規矩.參數上限)) return null;
          if (見過的ID.has(c.id)) return null;
          見過的ID.add(c.id); 等回覆.set(c.id, c.function.name);
          出.tool_calls.push({ id: c.id, type: "function", function: { name: c.function.name, arguments: c.function.arguments ?? "" } });
        }
      }
      乾淨.push(出);
    } else if (m?.role === "tool") {
      if (!字(m.tool_call_id, 200) || !工具名.has(m.name) || !字(m.content, 規矩.工具結果上限)) return null;
      if (等回覆.get(m.tool_call_id) !== m.name) return null;      // 沒有對應的呼叫、名字不同、或已經回覆過
      等回覆.delete(m.tool_call_id);
      乾淨.push({ role: "tool", tool_call_id: m.tool_call_id, name: m.name, content: m.content });
    } else return null;                    // 系統提示只能有開頭那一個；其他角色一律不收
  }
  if (等回覆.size) return null;            // 對話不准停在還沒回覆的工具呼叫上
  return 乾淨;
}

// ---------- 規矩 5：原子計數（純邏輯；Durable Object 和測試共用） ----------
// 存：{ 讀(鍵) → 數字, 寫(鍵, 數字) }，必須同步（中間不能 await），原子性就靠這一點。
export function 記一次(存, 日, ip, 上限, 池 = "") {
  if (池 !== "" && 池 !== "judge:") 池 = "";   // 規矩 13：池子只有兩個，其他一律算一般額度
  const 全 = `${池}all:${日}`, 人 = `${池}ip:${ip}:${日}`;
  const a = 存.讀(全), b = 存.讀(人);
  if (a >= 上限.全站) return "全站";
  if (b >= 上限.每IP) return "每IP";
  存.寫(全, a + 1); 存.寫(人, b + 1);
  return null;
}

// Durable Object：全站只有一個（名字 "global"），所有計數都在它裡面排隊，一次處理一個。
export class HubLimits {
  constructor(state) {
    this.sql = state.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS 計數 (鍵 TEXT PRIMARY KEY, 數 INTEGER NOT NULL, 日 TEXT NOT NULL)");
    this.sql.exec(陷阱表SQL);
    for (const q of [...名冊表SQL, ...看門表SQL, ...帳本表SQL]) this.sql.exec(q);   // 規矩 12、看門法典
  }
  async fetch(請求) {
    if (new URL(請求.url).pathname === "/trap") return Response.json(陷阱帳(this.sql, await 請求.json()));   // 規矩 11
    if (new URL(請求.url).pathname === "/registry") return Response.json(await 名冊帳(this.sql, await 請求.json()));   // 規矩 12
    if (new URL(請求.url).pathname === "/door-log") return Response.json(await 看門帳(this.sql, await 請求.json()));   // 看門法典 W1～W10
    if (new URL(請求.url).pathname === "/shop-book") return Response.json(await 帳本帳(this.sql, await 請求.json()));   // 規矩 17
    const { 日, ip, 全站, 每IP, 池 } = await 請求.json();
    this.sql.exec("DELETE FROM 計數 WHERE 日 <> ?", 日);   // 舊的日子清掉，表不會長大
    const 存 = {
      讀: (k) => this.sql.exec("SELECT 數 FROM 計數 WHERE 鍵 = ?", k).toArray()[0]?.數 ?? 0,
      寫: (k, n) => this.sql.exec("INSERT INTO 計數 (鍵, 數, 日) VALUES (?, ?, ?) ON CONFLICT(鍵) DO UPDATE SET 數 = excluded.數", k, n, 日),
    };
    return Response.json({ 超過: 記一次(存, 日, ip, { 全站, 每IP }, 池 === "judge:" ? "judge:" : "") });
  }
}

export default {
  async fetch(請求, env, _ctx, 對外fetch = fetch) {
    const 陷阱回應 = await 陷阱關卡(請求, env, _ctx);   // 規矩 11
    if (陷阱回應) return 陷阱回應;
    const 網址 = new URL(請求.url);
    const 來源 = 請求.headers.get("Origin");
    const 標頭 = CORS(來源, env);
    const 路 = 網址.pathname.replace(/\/+$/, "");

    const 配單回應 = await 配單關卡(請求, 路);   // 規矩 18
    if (配單回應) return 配單回應;
    if (請求.method === "OPTIONS") return new Response(null, { status: 204, headers: 標頭 });
    // 版本對齊：任何來源都能看，只回指紋；不碰金鑰、不計額度、不收資料（規矩見 tests/版本.mjs）
    if (請求.method === "GET" && 路 === "/health") {
      return new Response(JSON.stringify({ 服務: "trust-hub-llm", 總指紋: 版本.總指紋 }), { headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store", "Content-Type": "application/json" } });
    }
    // 夥伴的「網路網址」是給代理讀的，沒有網頁。人直接打開時講清楚，不要看起來像壞掉。不碰金鑰、不計額度。
    const 夥伴頁 = 請求.method === "GET" && 路.match(/^\/(harbor_notice_board|harbor_mirror|courier_desk|courier_desk_tampered)(\/\1)?$/)?.[1];
    if (夥伴頁) {
      return new Response(`${夥伴說[夥伴頁]}\nThis address is for agents, so there is no web page here. Its public agent file: ${網址.origin}/${夥伴頁}/agent-manifest.json\nSee the socket check it: https://2738777-ai.github.io/agentic-trust-hub/health.html?lang=en&run=1&url=${encodeURIComponent(`${網址.origin}/${夥伴頁}/${夥伴頁}`)}\n`,
        { headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" } });
    }
    // 規矩 12：健檢計數和自願名冊（讀：任何來源；寫：只收本站）
    const 名冊回應 = await 名冊關卡(請求, env, 路, { 允許: Boolean(來源 && 允許來源們(env).includes(來源)), CORS標頭: 標頭 });
    if (名冊回應) return 名冊回應;
    // 看門紀錄（worker/看門法典.js）：送次數任何網站都可以，開紀錄只收本站，看紀錄要私人鑰匙
    const 看門回應 = await 看門關卡(請求, env, 路, { 允許: Boolean(來源 && 允許來源們(env).includes(來源)), CORS標頭: 標頭 });
    if (看門回應) return 看門回應;
    const 帳本回應 = await 帳本關卡(請求, env, 路, { 允許: Boolean(來源 && 允許來源們(env).includes(來源)), CORS標頭: 標頭 });   // 規矩 17
    if (帳本回應) return 帳本回應;
    if (!來源 || !允許來源們(env).includes(來源)) return 文字回應(403, "This model router only serves Universal Socket site.", 標頭);

    if (請求.method === "GET" && 路 === "/v1/models") {
      return new Response(JSON.stringify({ object: "list", data: 規矩.模型們.map((id) => ({ id, object: "model" })) }), { headers: { ...標頭, "Content-Type": "application/json" } });
    }
    if (請求.method !== "POST" || 路 !== "/v1/chat/completions") return 文字回應(404, "Not found.", 標頭);

    if (!env.OTARI_KEY || !env.LIMITS) return 文字回應(503, "The free model is not set up on this site yet. Add your own key in ⚙ AI model settings. 本站的免費模型還沒設定好，請先填你自己的金鑰。", 標頭);

    const 人 = 算同一人(請求.headers.get("CF-Connecting-IP"));   // 規矩 15
    if (!人) return 文字回應(503, "The free model could not tell visitors apart, so it is closed for this request. Add your own key in ⚙ AI model settings.", 標頭);
    const 原文 = await 讀本體(請求, 規矩.本體上限);   // 規矩 16
    if (原文 === null) return 文字回應(413, "This request is too large for the free model.", 標頭);
    let 本體;
    try { 本體 = JSON.parse(原文); } catch { return 文字回應(400, "Bad request.", 標頭); }
    if (!本體 || typeof 本體 !== "object" || !Array.isArray(本體.messages)) return 文字回應(400, "Bad request.", 標頭);
    if (!規矩.模型們.includes(本體.model)) return 文字回應(400, `The free model on this site is ${規矩.模型們.join(", ")}. For other models, add your own key in ⚙ AI model settings.`, 標頭);
    const 代理 = 找本站代理(本體);
    const 對話 = 代理 && 清洗對話(代理, 本體.messages);
    if (!對話) return 文字回應(403, 不是本站, 標頭);

    // 規矩 9：上限設定打錯就關門
    const 評審 = await 是評審(請求.headers.get("X-Judge-Code"), env);   // 規矩 13
    const 全站上限 = 評審 ? 上限值(env.JUDGE_DAILY, 規矩.評審每天) : 上限值(env.DAILY_CAP, 規矩.全站每天);
    const 每IP上限 = 評審 ? 上限值(env.JUDGE_PER_IP, 規矩.評審每IP每天) : 上限值(env.PER_IP_DAILY, 規矩.每IP每天);
    if (!Number.isInteger(全站上限) || !Number.isInteger(每IP上限)) {
      return 文字回應(503, "The free model's allowance is not set up correctly on this site. Add your own key in ⚙ AI model settings. 本站免費額度的設定有誤，請先填你自己的金鑰。", 標頭);
    }
    // 原子計數：交給唯一的 Durable Object；它出錯就關門
    let 超過;
    try {
      const 物件 = env.LIMITS.get(env.LIMITS.idFromName("global"));
      const r = await 物件.fetch("https://limits/count", {
        method: "POST",
        body: JSON.stringify({
          日: new Date().toISOString().slice(0, 10),
          ip: 人,
          全站: 全站上限,
          每IP: 每IP上限,
          池: 評審 ? "judge:" : "",
        }),
      });
      if (!r.ok) throw new Error(String(r.status));
      ({ 超過 } = await r.json());
      if (!計數答案.has(超過)) throw new Error("bad counter answer");    // 規矩 10
    } catch {
      return 文字回應(503, "The free model's allowance counter is not available. Try again, or add your own key in ⚙ AI model settings.", 標頭);
    }
    if (超過 === "全站") return 文字回應(429, 用完了, 標頭);
    if (超過 === "每IP") return 文字回應(429, 太多了, 標頭);

    // 只轉送允許的欄位；max_tokens 和 stream 由這裡定
    // 系統提示、工具定義用伺服器那一份；瀏覽器送來的 tools 不看
    const 轉送 = { model: 本體.model, messages: 對話, stream: true, max_tokens: 規矩.max_tokens };
    if (代理.工具們.length) { 轉送.tools = 代理.工具們; 轉送.tool_choice = "auto"; }   // 示範夥伴的代理沒有工具：不送空的工具清單

    // 規矩 14：暫時的錯再試；連不上時 上游回應 是 null
    let 上游回應 = null;
    for (const 等 of [0, ...規矩.重試等毫秒]) {
      if (等) await new Promise((r) => setTimeout(r, 等));
      try {
        上游回應 = await 對外fetch(`${env.UPSTREAM ?? 規矩.上游}/chat/completions`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.OTARI_KEY}` },
          body: JSON.stringify(轉送),
        });
      } catch { 上游回應 = null; continue; }
      if (!規矩.可重試.includes(上游回應.status)) break;
    }
    if (!上游回應) {
      return 文字回應(502, "The free model could not be reached. Try again, or add your own key in ⚙ AI model settings.", 標頭);
    }
    if (!上游回應.ok) {
      // 上游的錯誤內容可能帶帳戶資訊：不轉給瀏覽器，只給狀態
      const 沒錢 = 上游回應.status === 402 || 上游回應.status === 429;
      return 文字回應(沒錢 ? 429 : 502, 沒錢 ? 用完了 : `The free model answered with an error (${上游回應.status}). Try again, or add your own key in ⚙ AI model settings.`, 標頭);
    }
    return new Response(上游回應.body, { status: 200, headers: { ...標頭, "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store" } });
  },
};
