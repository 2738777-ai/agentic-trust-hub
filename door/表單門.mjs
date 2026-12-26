// 萬用插座・表單門：機器人拿別人的信箱填你的表單，讓你的主機替它寄信騷擾陌生人。這道門放在寄信之前。
// 判決照 表單門法典.txt：一張票只開一張表、只用一次；看寄給誰；看總共多少。不需要任何外部套件或服務。
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto"; import { readFileSync } from "node:fs";
import { 翻譯, 判定 } from "../core/翻譯器.mjs";
export const 讀表單法典 = () => 翻譯(readFileSync(new URL("./表單門法典.txt", import.meta.url), "utf8"));
export const 預設 = { 票有效秒: 86400, 冷卻秒: 7 * 86400, 每天至少: 6, 平常幾倍: 3, 看幾天: 14, 沒人認上限: 12, 至少幾成認: 1 / 3, 同網域最多算: 3, 確認有效秒: 14 * 86400 };
const 日 = 86400, 公用信箱 = /^(gmail|outlook|hotmail|live|msn|icloud|me|aol|gmx|proton|protonmail|zoho|qq|163|126|sina|naver|daum|yahoo)\.(com|net|me|cn)$|^yahoo\.(com?\.)?[a-z]{2}$|^(ms\d+\.)?hinet\.net$|^(pchome|seed\.net)\.?(com\.)?tw$/;

/** 信箱整理：大小寫、加號後面的字、Gmail 的點，都算同一個人。看不懂就回 null */
export function 整理信箱(字) {
  const s = String(字 ?? "").trim().toLowerCase(); if (s.length > 254 || !/^[^\s@<>",;:()[\]\\]+@[a-z0-9.-]+\.[a-z0-9-]{2,}$/.test(s)) return null;
  let [名, 域] = s.split("@"); 名 = 名.split("+")[0]; if (域 === "googlemail.com") 域 = "gmail.com"; if (域 === "gmail.com") 名 = 名.replace(/\./g, ""); return 名 ? `${名}@${域}` : null;
}
/** 預設的帳：放在記憶體，重開就沒了。正式上線請換成你的資料庫，每個動作各自要一次做完（原子） */
export function 記憶體帳() {
  const 票 = new Map(), 人 = new Map(), 認過 = new Map(); let 寄 = [], 認 = [];
  return {
    用票(id, 到期, 時) { for (const [k, t] of 票) if (t < 時) 票.delete(k); if (票.has(id)) return false; 票.set(id, 到期); return true; },
    占信箱(k, 冷卻, 時) { for (const [x, t] of 人) if (時 - t >= 冷卻) 人.delete(x); if (人.has(k)) return false; 人.set(k, 時); return true; },
    放信箱(k) { 人.delete(k); },
    占名額(時, 從, 可以) { 寄 = 寄.filter((t) => t >= 從); if (!可以(寄, 認.filter((x) => x.時 >= 從).map((x) => x.時))) return false; 寄.push(時); return true; },   // 數總量和記一筆要一次做完，不然同時來的會一起衝過去
    放名額(時) { const i = 寄.lastIndexOf(時); if (i >= 0) 寄.splice(i, 1); },
    /** 本人按了確認。同一個人只算一次；同一個網域最多算幾個（自己買一個網域就能生出無限個信箱） */
    記確認(人鍵, 域鍵, 最多, 時, 留) { for (const [k, t] of 認過) if (時 - t >= 留) 認過.delete(k); 認 = 認.filter((x) => 時 - x.時 < 留); const 有 = 認過.has(人鍵); 認過.set(人鍵, 時); if (有 || (域鍵 && 認.filter((x) => x.域 === 域鍵).length >= 最多)) return false; 認.push({ 時, 域: 域鍵 }); return true; },
    認過嗎(人鍵) { return 認過.has(人鍵); },
  };
}
const 對外 = {   // 對外說的話：寄過和沒寄過說一樣的，不讓人拿來試誰訂閱過
  收到: ["收到了。如果這是你的信箱，請去收確認信。沒收到，請用那個信箱寄一封空白信給我們。", "Got it. If this is your mailbox, check it for a confirmation. Nothing there? Send us a blank email from it."],
  請寄信: ["現在填表的人特別多。請用你要訂閱的信箱，寄一封空白信給我們，就完成了。", "The form is unusually busy. Send us a blank email from the mailbox you want to use, and you're in."],
  重來: ["這一頁放太久或已經送出過了，請重新整理再填一次。", "This page expired or was already used. Please reload and try again."],
};
export function 開表單門({ 密鑰, 帳 = 記憶體帳(), 設定 = {}, 現在 = () => Math.floor(Date.now() / 1000), 法 = 讀表單法典() } = {}) {
  if (!密鑰 || Buffer.byteLength(String(密鑰)) < 32) throw Error("密鑰至少 32 個字，放在伺服器的環境變數，不要寫在程式裡");
  const 定 = { ...預設, ...設定 }, 簽 = (s) => createHmac("sha256", 密鑰).update(s).digest("base64url");
  const 查票 = async (表, 票, 時) => {
    const p = typeof 票 === "string" && 票.length < 400 ? 票.split(".") : []; if (p.length !== 4) return "沒有票";
    const a = Buffer.from(簽(p.slice(0, 3).join("."))), b = Buffer.from(p[3]); if (a.length !== b.length || !timingSafeEqual(a, b)) return "沒有票";
    if (Buffer.from(p[0], "base64url").toString() !== 表) return "別張表的票"; if (時 - Number(p[1]) > 定.票有效秒) return "過期的票";
    return (await 帳.用票(p[2], Number(p[1]) + 定.票有效秒 + 1, 時)) ? "這張表的新票" : "用過的票";
  };
  // 「平常」只看本人按過確認的，不看寄了多少：寄了多少是機器人自己就能墊高的（2026-12-26 模擬：每天頂滿，42 天就從一天 6 封養到 1458 封）
  const 看量 = (時, 果) => (寄, 認) => {
    const 幾 = (們, 從, 到) => 們.filter((t) => 時 - t >= 從 && 時 - t < 到).length, 前 = Array.from({ length: 定.看幾天 }, (_, i) => 幾(認, (i + 1) * 日, (i + 2) * 日)).sort((a, b) => a - b);
    if (幾(寄, 0, 日) >= Math.max(定.每天至少, 定.平常幾倍 * 前[前.length >> 1]) + 幾(認, 0, 日)) { 果.說 = "突然變多"; return false; }   // 今天每有一個人按確認，就多開一個名額：真的讀者湧進來，門會跟著開大
    const 寄了 = 幾(寄, 3600, 7 * 日), 認了 = 幾(認, 0, 7 * 日); if (寄了 - 認了 >= 定.沒人認上限 && 認了 < 寄了 * 定.至少幾成認) { 果.說 = "寄了沒人認"; return false; }
    return true;
  };
  const 做確認碼 = (人, 人鍵, 時) => { const 域 = 人.split("@")[1], s = ["c", 人鍵, 公用信箱.test(域) ? "" : 簽("域|" + 域), 時].join("."); return `${s}.${簽("認|" + s)}`; };
  return {
    /** 確認信裡放連結，連到一頁有按鈕的網頁，按下按鈕（POST）才叫這個。不要一打開連結就算：公司的郵件掃描會自己打開每一個連結 */
    async 按了確認(碼) {
      const p = typeof 碼 === "string" && 碼.length < 400 ? 碼.split(".") : []; if (p.length !== 5 || p[0] !== "c") return { 確認: false };
      const a = Buffer.from(簽("認|" + p.slice(0, 4).join("."))), b = Buffer.from(p[4]), 時 = 現在(); if (a.length !== b.length || !timingSafeEqual(a, b) || 時 - Number(p[3]) > 定.確認有效秒) return { 確認: false };
      await 帳.記確認(p[1], p[2], 定.同網域最多算, 時, (定.看幾天 + 1) * 日); return { 確認: true };
    },
    /** 每次畫表單時發一張，放進表單的隱藏欄位。頁面有快取的話，改成送出前再來拿 */
    發票(表) { const s = [Buffer.from(String(表)).toString("base64url"), 現在(), randomBytes(12).toString("base64url")].join("."); return `${s}.${簽(s)}`; },
    /** 寄信之前問：回 { 寄, 決定, 說, 理由, 確認碼 }。寄 是 true 才能寄，確認碼放進信裡的連結 */
    async 送({ 表, 票, 信箱 }) {
      const 時 = 現在(), 人 = 整理信箱(信箱); if (!人) return { 寄: false, 決定: "拒", 說: ["信箱寫法不對，請再看一次。", "That email address doesn't look right."], 理由: ["信箱看不懂"] };
      try {
        const 票檢查 = await 查票(String(表), 票, 時), 人鍵 = 簽("人|" + 人), 鍵 = (await 帳.認過嗎(人鍵)) ? 簽(`人|${人}|${表}`) : 人鍵, 果 = { 說: "跟平常一樣" }; let 占了 = false, 有名額 = false, 收件人檢查 = "七天內沒寄過", 總量檢查 = "跟平常一樣";
        if (票檢查 === "這張表的新票") { 占了 = await 帳.占信箱(鍵, 定.冷卻秒, 時); if (!占了) 收件人檢查 = "七天內寄過"; else { 有名額 = await 帳.占名額(時, 時 - (定.看幾天 + 1) * 日, 看量(時, 果)); if (!有名額) 總量檢查 = 果.說; } }
        const { 決定, 理由 } = 判定(法, { 票檢查, 收件人檢查, 總量檢查 }), 寄 = 決定 === "綠";
        if (!寄) { if (占了) await 帳.放信箱(鍵); if (有名額) await 帳.放名額(時); }   // 沒寄出去就不算寄過
        return { 寄, 決定, 說: 對外[寄 || 決定 === "黃" ? "收到" : 決定 === "待審" ? "請寄信" : "重來"], 理由: 理由.filter((r) => r.格 !== "綠").map((r) => r.代碼), ...(寄 ? { 確認碼: 做確認碼(人, 人鍵, 時) } : {}) };
      } catch { return { 寄: false, 決定: "拒", 說: 對外.重來, 理由: ["帳讀不到"] }; }   // 讀不到就不寄
    },
    /** 本人從自己的信箱寄信來：寄件人要通過郵件驗證（DMARC）才算，寄件人名字可以偽造 */
    本人來信({ 寄件人, 驗證 }) { return 驗證 === "pass" && 整理信箱(寄件人) ? { 算本人: true, 信箱: String(寄件人).trim().toLowerCase() } : { 算本人: false }; },
  };
}
