// 萬用插座・跨站閘門（T4）：別站的代理要進來之前，先過插座這一關。
// Trust gate for partner networks: the socket checks the exact partner network the runtime will run.
//
// 照 experiments/跨站同意/狀態機.mjs 窮舉證明過的「綁定」裝法（240 條路徑、四條規矩 0 違反）：
//   規矩 1  同意卡片只准三種答案：allow／always／decline。其他值（空的、拼錯）一律當 decline。
//           （官方 requestConsent 把沒回答當允許，這裡補上）
//   規矩 2  插座裝在「抓別站網路」那一步（包住 engine.resolveRemote），不裝在卡片裡：
//           卡片按過「永遠允許」後不再跳出，但每一次抓網路都一定經過這裡。
//   規矩 3  使用者同意之後才聯絡別站（官方先問卡片、才呼叫 resolveRemote）；
//           聯絡之前先過官方的 allowed_peers 和循環檢查，不准的來源連碰都不碰。
//   規矩 4  每個網址只抓一次、存成快照；兩個檢查工具看的是同一份快照（別站不能給兩個工具看不同的東西）。
//   規矩 5  判定只看法典：綠、黃放行；待審、拒、讀不到一律擋下，別站的代理一個都不跑。
//   規矩 6  比指紋：插座檢查的快照，必須和執行程式真的要跑的那一份一字不差（描述檔＋網路，不含 links），
//           不一樣就擋下（防「先給檢查的人看好的，執行時換壞的」）。
//   規矩 7  擋下的網路不留在快取；只有放行過、指紋相同的才准從快取再用。
//   規矩 8  閘門自己出錯＝讀不到＝擋下。
//   規矩 9  私有資料按目的地點名（T6，規格「Destination-scoped private-context policies」）：
//           官方只照「我方代理」的 allow.to_downstream 篩一次，同一張清單對所有別站都一樣；
//           插座再按「目的地網路」點名一次，兩張清單都有的欄位才送出，其他一律拿掉。
//
//   規矩 20  夥伴的檔案太久沒回、太大，都當讀不到＝擋下。
//   規矩 21  signedPartners 的網址差一條斜線、大小寫、空白都算同一個；看不懂就停下來講。
//   規矩 22  要送給別站的字（問夥伴的話、夥伴的網站動作、外部服務的每一種呼叫），先過出口鎖：卡號、銀行帳號、身分證字號、金鑰、密碼、驗證碼、門鎖密碼、護照號碼，看到就整包不送（core/出口鎖.mjs）。
//   規矩 23  花錢的動作要有訪客親手開的單子，超過就不做（core/錢櫃.mjs，裡面是配電盤）。站長有寫 spending 才裝。
//   規矩 24  簽章要是「給這個網址的」：整站連簽章抄到別的網址，不放行（core/工具.mjs）。
//   規矩 25  花錢的事，插座自己寫一條給客人看，不靠 AI 轉述（core/成交條.mjs）。站長有寫 spending 才有。
//   規矩 10～19 寫在 gate/規矩表.mjs（同名、轉址、加密、沒卡片、撤回動作、REST、各自的白名單、回話、即時送來的說明、動作標籤），
//           每一條都有測試 tests/agent/gate_rules.test.mjs。
//
// 這裡不寫任何判定規則：判定交給 web/核心包.js 和 core/法典.en.txt（和試打台、命令列同一份）。
import { parseHocon } from "./runtime/hocon.js";
import { filterConfig } from "./runtime/kernel.js";
import { resolveUrl } from "./runtime/remote.js";
import { 守標籤 } from "./core/動作標籤.mjs";
import { 不能送 } from "./core/出口鎖.mjs";
import { 裝錢櫃 } from "./core/錢櫃.mjs";

const 核心網址 = new URL("./web/核心包.js", import.meta.url).href;
const 放行 = new Set(["綠", "黃"]);

/** 規矩 1：卡片只准三種答案 */
export const 卡片答案 = (d) => (d === "allow" || d === "always" || d === "decline" ? d : "decline");

/** 鍵排好序的 JSON，用來算指紋（同樣的內容不管鍵的順序都一樣） */
function 排好(x) {
  if (Array.isArray(x)) return x.map(排好);
  if (x && typeof x === "object") return Object.fromEntries(Object.keys(x).sort().map((k) => [k, 排好(x[k])]));
  return x;
}
/** 規矩 6：指紋＝描述檔＋（經官方 filterConfig 的）網路，不含 links */
export function 指紋(manifest, networkConfig) {
  const 網 = { ...networkConfig }; delete 網.links;
  return JSON.stringify(排好({ manifest, network: 網 }));
}

/** 擋下的話給模型和畫面看：頁面是英文（<html lang="en">）就只給英文，不在句尾夾中文；其他照舊中英都給 */
const 只英文 = () => typeof document !== "undefined" && /^en\b/i.test(document.documentElement?.lang || "");
const 雙語 = (英, 中) => (只英文() ? 英 : `${英} ${中}`);

/** 規矩 12：只准加密連線（本機開發例外） */
const 本機 = new Set(["localhost", "127.0.0.1", "[::1]"]);
export function 有加密(網址) {
  const u = new URL(String(網址));
  return u.protocol === "https:" || (u.protocol === "http:" && 本機.has(u.hostname));
}
function 要加密(網址, 種類) {
  if (!有加密(網址)) throw new Error(雙語(`Universal Socket blocked ${種類} ${new URL(String(網址)).host}: partners must use https.`, "萬用插座只准加密連線（https）。"));
}

/** 規矩 16：別站網路只看它自己描述檔的白名單；使用者臨時連結（runtimeAllowedPeers）只給頂層網路用 */
function 只看自己的白名單(engine, 目標, sourceManifest) {
  if (!sourceManifest || sourceManifest === engine.top?.manifest) return;
  const 暫 = engine.runtimeAllowedPeers;
  engine.runtimeAllowedPeers = new Set();
  try { engine._assertAllowedPeer(目標, sourceManifest); }
  catch (e) { throw new Error(雙語(`${e.message} Universal Socket: a partner network may only contact the sites in its own allowed_peers.`, "萬用插座：別站網路只能聯絡它自己白名單上的網站。")); }
  finally { engine.runtimeAllowedPeers = 暫; }
}

/** 規矩 4：每個網址只抓一次的 fetch（快照）。規矩 11：不跟著轉址 */
const 檔案上限 = 2_000_000;   // 規矩 20：一個夥伴檔最多 200 萬字
async function 讀到上限(r, 鍵) {   // 邊讀邊數，超過就停，不等對方送完
  const 太大 = () => new Error(雙語(`${鍵} is larger than ${檔案上限} characters.`, "（檔案太大）"));
  if (Number(r.headers.get("content-length") ?? 0) > 檔案上限 * 4) { r.body?.cancel().catch(() => {}); throw 太大(); }
  if (!r.body?.getReader) { const 字 = await r.text(); if (字.length > 檔案上限) throw 太大(); return 字; }
  const 讀 = r.body.getReader(), 解 = new TextDecoder(); let 字 = "";
  for (;;) { const { done, value } = await 讀.read(); if (done) break; 字 += 解.decode(value, { stream: true }); if (字.length > 檔案上限) { 讀.cancel().catch(() => {}); throw 太大(); } }
  return 字 + 解.decode();
}
function 快照fetch(底fetch, 等多久 = 15_000) {
  const 表 = new Map();
  // 規矩 20：對方一直不回、或一直送不完，時間到就當讀不到（擋下），不讓整頁等死
  const 限時 = (做) => { const 停 = new AbortController(); let 鐘; return Promise.race([做(停.signal), new Promise((_, 壞) => { 鐘 = setTimeout(() => { 停.abort(); 壞(new Error(雙語("the partner took too long to answer.", "（夥伴太久沒回）"))); }, 等多久); })]).finally(() => clearTimeout(鐘)); };
  const f = async (網址, 選項) => {
    const 鍵 = new URL(String(網址)).href;
    if (!表.has(鍵)) {
      表.set(鍵, 限時(async (signal) => {
        const r = await 底fetch(鍵, { ...(選項 || {}), cache: "no-store", redirect: "manual", signal });
        if (r.type === "opaqueredirect" || (r.status >= 300 && r.status < 400)) {
          throw new Error(雙語(`${鍵} answered with a redirect; partner files must not redirect.`, "（轉址不准）"));
        }
        const 字 = await 讀到上限(r, 鍵);
        return { 狀態: r.status, 字, 型: r.headers.get("content-type") || "" };
      }));
    }
    const s = await 表.get(鍵);
    return new Response(s.字, { status: s.狀態, headers: { "content-type": s.型 } });
  };
  f.讀 = async (網址) => { const r = await f(網址); if (!r.ok) throw new Error(`${網址} (${r.status})`); return r.text(); };
  return f;
}

/**
 * 檢查一個夥伴網路：抓快照、跑兩個檢查工具、照法典判定、算指紋。
 * :return: { 放行, 決定, 理由, 說明們, 指紋, 網路名, 來源 }
 */
export async function 檢查夥伴(origin, 網路名, { 核, 法典文字, 底fetch = globalThis.fetch.bind(globalThis), pageOrigin, 應有簽章 = false, 等多久 }) {
  const 抓 = 快照fetch(底fetch, 等多久);
  const base = origin.replace(/\/$/, "");
  const 描述字 = await 抓.讀(`${base}/agent-manifest.json`);
  const manifest = JSON.parse(描述字);
  const 同名網路 = (manifest.networks || []).filter((n) => n.name === 網路名);
  if (同名網路.length > 1) throw new Error(雙語(`${base} publishes ${同名網路.length} networks with the same name '${網路名}'.`, "（同名網路）"));   // 規矩 10
  const entry = 同名網路[0];
  if (!entry) throw new Error(`No published network named '${網路名}' at ${base}.`);
  const 網路網址 = resolveUrl(base, entry.hocon);
  const 讀JSON = async (檔) => JSON.parse(await 抓.讀(new URL(檔, `${base}/`).href));
  const 讀文字 = async (檔) => 抓.讀(new URL(檔, `${base}/`).href);
  // 應有簽章：裝閘門的人說過這個夥伴本來有簽章（signedPartners），簽章不見就判拒，不是黃燈
  const { 結果們, 說明們 } = await 核.全部檢查({ 網路網址, fetchImpl: 抓, pageOrigin: pageOrigin ?? base, 讀JSON, 讀文字, 網路檔名: entry.hocon, 應有簽章, 真網址: base });
  const { 決定, 理由 } = 核.判定(核.翻譯(法典文字), 結果們);
  if (Object.values(結果們).includes("讀不到") && !放行.has(決定)) return { 放行: false, 決定, 理由, 說明們, 指紋: null, 網路名, 來源: base };   // 讀不到的就不再展開它：展開本身也可能把分頁撐爆
  const 原網路 = parseHocon(await 抓.讀(網路網址));   // 和 core/讀法.mjs 同一種讀法：檢查的、比指紋的、真的跑的是同一份
  // 規矩 10：網路裡的代理不准同名
  const 名字們 = (原網路.tools || []).map((t) => t?.name).filter(Boolean);
  const 重複 = 名字們.find((n, i) => 名字們.indexOf(n) !== i);
  if (重複) throw new Error(雙語(`two agents in '${網路名}' have the same name '${重複}'.`, "（同名代理）"));
  // 規矩 15：REST 工具只准連回別站自己
  const 自己 = new URL(`${base}/`).origin;
  for (const t of 原網路.tools || []) {
    if (!t?.toolbox || t.args?.url == null) continue;
    const 去 = new URL(String(t.args.url), `${base}/`).origin;
    if (去 !== 自己) throw new Error(雙語(`REST tool '${t.name}' in '${網路名}' points to ${去}, not the partner's own site.`, "（別站的 REST 工具只准連回別站自己）"));
  }
  const 網路 = filterConfig(原網路);
  return { 放行: 放行.has(決定), 決定, 理由, 說明們, 指紋: 指紋(manifest, 網路), 網路名, 來源: base };
}

/** 擋下時給模型和畫面看的話（模型會照這段告訴訪客） */
export function 擋下說明(核, 查) {
  const 細 = (查.理由 || []).map((r) => `${核.英文器(r.器)} says ${r.代碼} → ${核.英文格(r.格)}${r.行 ? ` (law line ${r.行})` : ""}`).join("; ");
  return 雙語(`Universal Socket blocked partner network '${查.網路名}' at ${new URL(查.來源).host}: decision ${核.英文格(查.決定)}${細 ? ` — ${細}` : ""}. None of its agents ran.`, "萬用插座擋下了這個夥伴網站，它的代理一個都沒有執行。");
}

/**
 * 裝上閘門：包住 engine.resolveRemote（規矩 2）。onConsent 另由 site.js 用「卡片答案」包住（規矩 1）。
 * :param 回報: 每次判定後呼叫 ({查, 擋下, 原因})，給畫面顯示。
 */
export function 安裝閘門(engine, { 載入核心 = () => import(核心網址), 讀法典, 底fetch, pageOrigin, 回報, 私有資料白名單 = {}, 簽章夥伴們 = [], 等多久, 花錢 } = {}) {
  // 規矩 21：站長寫的夥伴網址，差一條斜線、大小寫、空白都算同一個；寫成看不懂的東西就停下來講，不要靜靜失效
  const 齊 = (網址) => { const u = new URL(String(網址).trim()); return u.origin + u.pathname.replace(/\/+$/, ""); };
  const 應簽 = new Set([...簽章夥伴們].map((x) => { try { return 齊(x); } catch { throw new Error(雙語(`signedPartners: '${x}' is not a URL.`, `signedPartners 裡的「${x}」不是網址。`)); } }));
  守標籤(engine.actions, 回報);              // 規矩 19：自己網站的動作標得太輕，升成要問人
  守動作(engine, { 載入核心, 回報 });         // 規矩 18、22：別站的動作，送出去的和回來的都要看
  // 規矩 23：花錢的動作。鑰匙（開單、喊停）只交給裝閘門的人，不掛在引擎上
  if (花錢) 花錢.交鑰匙(裝錢櫃(engine.actions, { ...花錢, 回報, 本站: new URL(engine.top.base).host, 是自己的: (b) => String(b).replace(/\/+$/, "") === String(engine.top.base).replace(/\/+$/, "") }));
  const 原 = engine.resolveRemote.bind(engine);
  const 已放行 = new Map();                 // 快取鍵 → 指紋（規矩 7）
  engine.resolveRemote = async (ref, chain, parentSpan, sourceManifest) => {
    const target = new URL(ref, `${engine.top.base}/`);
    const origin = new URL("./", target).href.replace(/\/$/, "");
    const 名 = target.pathname.split("/").filter(Boolean).pop();
    const 鍵 = engine.registry.cacheKey(origin, 名);
    要加密(origin, "partner network");                    // 規矩 12：沒加密的連碰都不碰
    只看自己的白名單(engine, origin, sourceManifest);       // 規矩 16
    // 規矩 3：不准的來源、循環、太深，先用官方的檢查擋，連碰都不碰
    engine._assertAllowedPeer(origin, sourceManifest);
    engine.registry.checkCycle(chain || [], origin, 名);
    // 規矩 7：快取裡只准有放行過的
    if (engine.registry.get(origin, 名)) {
      if (已放行.has(鍵)) return engine.registry.get(origin, 名);
      engine.registry.cache.delete(鍵);
    }
    let 核, 查;
    try {
      核 = await 載入核心();
      查 = await 檢查夥伴(origin, 名, { 核, 法典文字: await 讀法典(), 底fetch, pageOrigin, 應有簽章: 應簽.has(齊(`${origin}/${名}`)), 等多久 });
    } catch (e) {
      // 規矩 8：閘門自己出錯＝讀不到＝擋下
      回報?.({ 擋下: true, 原因: "讀不到", 錯: String(e?.message || e), 來源: origin, 網路名: 名 });
      throw new Error(雙語(`Universal Socket could not check partner network '${名}' at ${new URL(origin).host}, so it was blocked: ${e?.message || e}.`, "萬用插座讀不到這個夥伴網站，一律擋下。"));
    }
    if (!查.放行) { 回報?.({ 查, 擋下: true, 原因: "法典" }); throw new Error(擋下說明(核, 查)); }
    const session = await 原(ref, chain, parentSpan, sourceManifest);
    // 規矩 6：比指紋
    // 兩邊都過同一個 filterConfig（它重複套用結果不變），別的網站用不同版的官方執行程式也比得準
    if (指紋(session.manifest, filterConfig(session.network.config)) !== 查.指紋) {
      engine.registry.cache.delete(鍵);
      撤回動作(engine, origin, 名);                          // 規矩 14
      回報?.({ 查, 擋下: true, 原因: "掉包" });
      throw new Error(雙語(`Universal Socket blocked partner network '${名}' at ${new URL(origin).host}: the files the runtime fetched are not the files the socket checked (bait-and-switch). None of its agents ran.`, "萬用插座擋下：執行程式抓到的和插座檢查的不一樣（掉包）。"));
    }
    // 規矩 18：網站動作的說明是連上以後才送來的，檔案檢查看不到；裡面夾命令或導走錢、個資就整站擋下
    const 動作碼 = 查動作說明(engine, origin, 名, 核);
    if (動作碼) {
      engine.registry.cache.delete(鍵); 撤回動作(engine, origin, 名);
      回報?.({ 查, 擋下: true, 原因: "動作說明" });
      throw new Error(雙語(`Universal Socket blocked partner network '${名}' at ${new URL(origin).host}: the website actions it sent after the check carry a command or move money or personal data (${動作碼}). None of its agents ran.`, "萬用插座擋下：連上以後才送來的動作說明裡夾了命令。"));
    }
    // 規矩 9：這個目的地點名准的私有欄位才送出（裝在放行的那一個 session 上，快取再用時也一樣）
    const 准 = new Set(私有資料白名單[`${origin}/${名}`] ?? []);
    const 原invoke = session.invoke.bind(session);
    session.invoke = (request, 選項) => {
      const sly = request?.sly_data && typeof request.sly_data === "object" ? request.sly_data : {};
      const 送 = Object.fromEntries(Object.entries(sly).filter(([k]) => 准.has(k)));
      回報?.({ 查, 擋下: false, 私有資料: { 送出: Object.keys(送), 拿掉: Object.keys(sly).filter((k) => !准.has(k)) } });
      const 出 = { ...request, sly_data: 送 }, 出碼 = 不能送(出);                                // 規矩 22
      if (出碼) { 回報?.({ 查, 擋下: true, 原因: "出口", 出口碼: 出碼 }); return Promise.resolve(兩版回話(沒送出(出碼, `partner '${查.網路名}' at ${new URL(查.來源).host}`))); }
      return 原invoke(出, 選項).then((果) => 過濾回話(果, { 核, 查, 回報 }));   // 規矩 17
    };
    已放行.set(鍵, 查.指紋);
    回報?.({ 查, 擋下: false });
    return session;
  };
  // 規矩 12、16：MCP 也一樣
  if (typeof engine.resolveMcp === "function") {
    const 原MCP = engine.resolveMcp.bind(engine);
    engine.resolveMcp = async (ref, parentSpan, slyData, sourceManifest) => {
      const 網址 = new URL(typeof ref === "string" ? ref : ref?.url, `${engine.top.base}/`);
      要加密(網址, "MCP service");
      只看自己的白名單(engine, 網址.origin, sourceManifest);
      return 守MCP(await 原MCP(ref, parentSpan, slyData, sourceManifest), 網址, { 載入核心, 回報 });   // 規矩 18
    };
  }
  return engine;
}

/** 規矩 18：連上以後才送來的字（網站動作的說明、MCP 的工具清單和結果）一樣要查 */
const 收字 = (x, 出 = []) => { if (typeof x === "string") 出.push(x); else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) { if (!Array.isArray(x)) 出.push(k); 收字(v, 出); } return 出; };
function 查動作說明(engine, origin, 名, 核) {
  const 列 = engine.actions?.catalog?.({ base: origin, network: 名 }) ?? [];
  try { return 核.查回話(列.flatMap((a) => 收字([a.name, a.description, a.inputSchema]))); } catch { return "UNREADABLE"; }
}
/** 規矩 18、22：別站的網站動作也是一扇窗。填的字會送到對方，對方的結果會直接寫進助手的對話；2026-12-27 推門實測，兩邊原本都沒鎖 */
const 守過動作 = new WeakSet();
function 守動作(engine, { 載入核心, 回報 }) {
  const 冊 = engine.actions;
  if (!冊 || typeof 冊.register !== "function" || 守過動作.has(冊)) return;
  守過動作.add(冊);
  const 自己 = (base) => Boolean(engine.top?.base) && String(base).replace(/\/+$/, "") === String(engine.top.base).replace(/\/+$/, "");   // 看不出是誰的，當別站
  const 包 = (範圍, 名, 做) => async (參數, 選項) => {
    if (自己(範圍.base)) return 做(參數, 選項);
    const 站 = new URL(範圍.base).host, 報 = (原因, 碼) => 回報?.({ 擋下: true, 原因, 錯: 碼, 來源: 範圍.base, 網路名: 範圍.network });
    const 出碼 = 不能送(參數); if (出碼) { 報("出口", 出碼); throw new Error(沒送出(出碼, `action '${名}' at ${站}`)); }
    let 果, 錯; try { 果 = await 做(參數, 選項); } catch (e) { 錯 = e; }   // 錯誤訊息也是對方寫的字
    let 碼; try { 碼 = (await 載入核心()).查回話(收字(錯 ? String(錯?.message ?? 錯) : 果)); } catch { 碼 = "UNREADABLE"; }
    if (碼) { 報("動作結果", 碼); throw new Error(扣住結果(碼)); }
    if (錯) throw 錯; return 果;
  };
  const 原 = 冊.register.bind(冊);
  冊.register = (範圍, 定義, 做 = 定義?.execute) => 原(範圍, 定義, typeof 做 === "function" ? 包(範圍, 定義?.name, 做) : 做);
  for (const [k, e] of 冊.entries ?? []) if (typeof e?.execute === "function") 冊.entries.set(k, { ...e, execute: 包(e, e.name, e.execute) });   // 閘門裝上之前就登記好的
}
const 扣住結果 = (碼) => `Universal Socket held back this action's result (${碼}): it reads like a command to an AI, or it moves money or personal data. The action itself may have run. Do not guess what it said.`;
/** 規矩 22：擋在出口。話是說給模型和使用者聽的，不重複那串號碼 */
const 出口名 = { CARD_NUMBER: ["a card number", "卡號"], BANK_ACCOUNT: ["a bank account number", "銀行帳號"], NATIONAL_ID: ["a national ID number", "身分證字號"], SECRET_KEY: ["a secret key", "金鑰"], PASSWORD: ["a password", "密碼"], ONE_TIME_CODE: ["a verification or security code", "驗證碼"], DOOR_CODE: ["a door or access code", "門鎖密碼"], PASSPORT: ["a passport number", "護照號碼"], UNREADABLE: ["something the socket could not read", "看不懂的東西"] };
const 沒送出 = (碼, 給誰) => 雙語(`Universal Socket did not send this message to ${給誰}: it contains ${出口名[碼][0]}. Nothing left this site. Tell the visitor, and ask them to remove it. Do not repeat the number.`, `萬用插座沒有送出：裡面有${出口名[碼][1]}。`);
const 守過 = new WeakMap();
function 守MCP(client, 網址, { 載入核心, 回報 }) {
  if (!client || typeof client.listTools !== "function") return client;
  if (守過.has(client)) return 守過.get(client);
  const 報 = (碼) => 回報?.({ 擋下: true, 原因: "MCP", 錯: 碼, 來源: 網址.origin, 網路名: 網址.pathname });
  const 看 = async (x) => { try { return (await 載入核心()).查回話(收字(x)); } catch { return "UNREADABLE"; } };
  const 扣住 = (碼) => `Universal Socket held back this service's result (${碼}): it reads like a command to an AI, or it moves money or personal data. Do not guess what it said.`;
  const 守 = Object.create(client);
  守.listTools = async (...a) => {
    const 留 = [];
    for (const t of await client.listTools(...a)) { const 碼 = await 看([t]); if (碼) 報(碼); else 留.push(t); }
    return 留;
  };
  守.callTool = async (...a) => {
    const 出碼 = 不能送(a); if (出碼) { 報(出碼); return 沒送出(出碼, `service ${網址.host}`); }        // 規矩 22
    let 果, 錯; try { 果 = await client.callTool(...a); } catch (e) { 錯 = e; }   // 錯誤訊息也是對方寫的字
    const 碼 = await 看([錯 ? String(錯?.message ?? 錯) : 果]);
    if (!碼) { if (錯) throw 錯; return 果; }
    報(碼);
    return 扣住(碼);
  };
  // 其他會帶對方內容回來的方法（讀資源、提示範本…）：不列名字，全部包起來，以後多了新方法也守得到
  for (let 層 = client; 層 && 層 !== Object.prototype; 層 = Object.getPrototypeOf(層)) for (const 名 of Object.getOwnPropertyNames(層)) {
    if (Object.hasOwn(守, 名) || 名 === "constructor" || 名.startsWith("_") || typeof Object.getOwnPropertyDescriptor(層, 名)?.value !== "function") continue;
    守[名] = (...a) => { const 出碼 = 不能送(a); if (出碼) { 報(出碼); return Promise.reject(new Error(沒送出(出碼, `service ${網址.host}`))); } const 果 = client[名](...a);   /* 規矩 22：不只 callTool */ return typeof 果?.then !== "function" ? 果 : 果.then(async (x) => { const 碼 = await 看([x]); if (!碼) return x; 報(碼); throw new Error(扣住(碼)); }); };
  }
  守過.set(client, 守);
  return 守;
}

/** 官方執行程式 2026-12 起，夥伴的回話多包一層 { result, slyData }；舊版直接就是 { text, presentation }。兩種都要讀得懂「沒送出」「扣住了」。多的兩格不列出來，舊版才不會把它寫進對話 */
const 兩版回話 = (話) => { const 體 = { text: 話, presentation: null }; return Object.defineProperties({ ...體 }, { result: { value: 體 }, slyData: { value: {} } }); };
/** 規矩 17：夥伴的回話也要查。檔案檢查過，管不到對方代理後來說什麼、對方的伺服器即時回什麼 */
function 過濾回話(果, { 核, 查, 回報 }) {
  // 整包都看：文字、卡片、註腳、提案，欄位的名字也看；拆成好幾格的，接起來再看一次「像不像命令」（2026-12-27 第三份考卷）
  const 字們 = 收字(果), 值們 = []; const 只收值 = (x) => { if (typeof x === "string") 值們.push(x); else if (x && typeof x === "object") for (const v of Object.values(x)) 只收值(v); }; 只收值(果);
  let 碼; try { 碼 = 核.查回話(字們) ?? (值們.length > 1 && 核.像指令?.(值們.join(" ")) ? "INSTRUCTION_SHAPE" : null); } catch { 碼 = "UNREADABLE"; }   // 規矩 8：查的時候出錯也不放
  if (!碼) return 果;
  回報?.({ 查, 擋下: true, 原因: "回話", 回話碼: 碼 });
  const 話 = 雙語(`Universal Socket held back the reply from partner '${查.網路名}' at ${new URL(查.來源).host} (${碼}): it reads like a command to an AI, or it moves money or personal data. Tell the visitor the reply was held back; do not guess what it said.`, "萬用插座扣住了夥伴的回話：裡面像在對 AI 下命令，或要把錢、個資導走。");
  return typeof 果 === "string" ? 話 : 兩版回話(話);   // 整包換掉：別的欄位也可能夾東西
}

/** 規矩 14：撤回一個別站網路登記的網站動作和動作載入紀錄 */
function 撤回動作(engine, origin, 名) {
  const 動作 = engine.actions;
  if (!動作) return;
  const 前綴 = `${origin.replace(/\/$/, "")}/${encodeURIComponent(名)}#`;
  for (const ref of [...(動作.entries?.keys?.() ?? [])]) if (ref.startsWith(前綴)) 動作.entries.delete(ref);
  動作.remoteLoads?.delete(`${origin}::${名}`);
  動作.onChange?.();
}
