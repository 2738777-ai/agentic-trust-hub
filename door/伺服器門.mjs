// 萬用插座・伺服器門：付款這類動作，要真人用指紋、臉或密碼對「這一筆」簽名，伺服器才做。
// 用的是瀏覽器現成的通行密鑰（WebAuthn），不裝任何套件。照 門法典.txt 判，這裡只負責翻譯成代碼。
// 網頁裡的 guard.js 擋不住「直接把訂單送到伺服器」的代理，這道門補那個洞。
import crypto from "node:crypto";
import { readFileSync } from "node:fs";
import { 翻譯, 判定 } from "../core/翻譯器.mjs";

export const 讀門法典 = () => 翻譯(readFileSync(new URL("門法典.txt", import.meta.url), "utf8"));
const 雜湊 = (x) => crypto.createHash("sha256").update(x).digest();
// 欄位排好順序再算，同一筆單不會因為順序不同就變成兩筆；讀不懂的值（例如 NaN）直接丟錯，不猜
const 排好 = (v) => {
  if (v === null || typeof v === "string" || typeof v === "boolean") return JSON.stringify(v);
  if (typeof v === "number" && Number.isFinite(v)) return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(排好).join(",")}]`;
  if (typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype) return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${排好(v[k])}`).join(",")}}`;
  throw new TypeError("單子裡有讀不懂的值");
};
const 解 = (s) => { if (typeof s !== "string" || s.length > 20000) throw new TypeError("讀不懂"); return Buffer.from(s, "base64url"); };

/** 開一道門。網站＝"https://shop.example"（瀏覽器看到的來源）；票活幾毫秒；鑰匙們＝存登記的地方（預設放記憶體，正式用請換成資料庫） */
export function 開門({ 網站, 票活 = 120000, 鑰匙們 = new Map(), 現在 = Date.now, 最多票 = 10000, 一人最多票 = 5 }) {
  const 源 = new URL(網站), 法 = 讀門法典(), 票們 = new Map();
  if (源.protocol !== "https:" && 源.hostname !== "localhost") throw new Error("網站要用 https（localhost 測試除外）");
  const 發 = (資料) => {
    for (const [k, v] of 票們) if (v.到 < 現在()) 票們.delete(k);
    const 他的 = [...票們].filter(([, v]) => v.人 === 資料.人); while (他的.length >= 一人最多票) 票們.delete(他的.shift()[0]);   // 同一個人一直領，舊的作廢，不會擠到別人
    if (票們.size >= 最多票) throw new Error("票太多，晚一點再試");
    const 號 = crypto.randomBytes(24).toString("base64url"); 票們.set(號, { ...資料, 到: 現在() + 票活 }); return 號;
  };
  const 題 = (用途, 號, 人, 字) => 雜湊(JSON.stringify([用途, 號, 人, 字])).toString("base64url");
  const 收 = (號) => { const t = 票們.get(號); 票們.delete(號); return t; };   // 看過一次就作廢，不管後來過不過
  const 看簽名 = (人, 票, 該是) => {
    const 把 = (鑰匙們.get(人) ?? []).find((k) => k.id === 票.鑰);
    const 說 = 解(票.說), 證 = 解(票.證), 話 = JSON.parse(說);
    const 單碼 = 話.challenge === 該是 ? "跟簽的一樣" : "跟簽的不一樣";
    if (!把) return [單碼, "不認得的鑰匙"];
    if (話.type !== "webauthn.get" || 話.origin !== 源.origin || 話.crossOrigin === true || 證.length < 37 || !證.subarray(0, 32).equals(雜湊(源.hostname))) return [單碼, "別的網站簽的"];
    if ((證[32] & 5) !== 5) return [單碼, "沒有真人驗證"];   // 1＝有人在、4＝驗過是本人
    const 公鑰 = crypto.createPublicKey({ key: 解(把.公鑰), format: "der", type: "spki" });
    return [單碼, crypto.verify("sha256", Buffer.concat([證, 雜湊(說)]), 公鑰, 解(票.簽)) ? "真人簽的" : "簽名是假的"];
  };
  const 判 = (用途, 人, 單, 票) => {
    const 碼 = {};
    try {
      if (!票) 碼.票檢查 = "沒有票";
      else {
        const t = 收(票.號);
        碼.票檢查 = !t || t.用途 !== 用途 ? "沒發過或用過了" : t.到 < 現在() ? "過期" : t.人 !== 人 ? "別人的票" : "有效";
        [碼.單檢查, 碼.真人檢查] = 看簽名(人, 票, 題(用途, 票.號, 人, 排好(單)));
      }
    } catch { /* 讀不懂：少掉的檢查會被法典當「讀不到結果」＝拒 */ }
    const { 決定, 理由 } = 判定(法, 碼);
    const 壞 = 理由.filter((r) => r.格 !== "綠");
    return { 可以: 決定 === "綠", 決定, 原因: (壞.find((r) => r.行) ?? 壞[0])?.代碼 ?? "", 代碼: 碼 };
  };
  return {
    /** 人要付款時先來領票。回給瀏覽器的 door/門.js 用 */
    發票: (人, 單) => { const 字 = 排好(單), 號 = 發({ 人, 用途: "付" }); return { 號, 題: 題("付", 號, 人, 字), 鑰們: (鑰匙們.get(人) ?? []).map((k) => k.id), 站: 源.hostname }; },
    /** 伺服器真的去做之前，最後問這一句 */
    可以做嗎: (人, 單, 票) => 判("付", 人, 單, 票),
    /** 登記鑰匙：第一把在開戶（已經確認是本人）時登記；之後要再加，必須用舊的那把簽名，不然代理自己加一把就進來了 */
    登記票: (人) => { const 號 = 發({ 人, 用途: "登" }); return { 號, 題: 題("登", 號, 人, ""), 站: 源.hostname, 加鑰匙: (鑰匙們.get(人) ?? []).length > 0 }; },
    登記: (人, { 號, id, 公鑰, 說 } = {}, 舊鑰簽的票) => {
      try {
        const 有 = 鑰匙們.get(人) ?? [], t = 收(號), 話 = JSON.parse(解(說));
        if (!t || t.用途 !== "登" || t.人 !== 人 || t.到 < 現在()) return { 可以: false, 原因: "沒發過或用過了" };
        if (話.type !== "webauthn.create" || 話.origin !== 源.origin || 話.challenge !== 題("登", 號, 人, "")) return { 可以: false, 原因: "別的網站簽的" };
        if (有.length) { const r = 判("付", 人, { 加鑰匙: id }, 舊鑰簽的票); if (!r.可以) return { 可以: false, 原因: "要用舊的鑰匙簽名才能加新的" }; }
        crypto.createPublicKey({ key: 解(公鑰), format: "der", type: "spki" });
        if (typeof id !== "string" || !id || [...鑰匙們.values()].flat().some((k) => k.id === id)) return { 可以: false, 原因: "這把已經登記過" };
        鑰匙們.set(人, [...有, { id, 公鑰 }]); return { 可以: true, 原因: "" };
      } catch { return { 可以: false, 原因: "讀不懂" }; }
    },
  };
}
