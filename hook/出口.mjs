#!/usr/bin/env node
// 萬用插座・出口：東西要離開這台電腦，只走這裡。法典：出口法典.txt
// 在籠子外面跑，代理碰不到。先把要推的東西複製到乾淨的空倉庫，檢查「真正會送出去的每一塊」，再從乾淨副本推。
import { spawnSync } from "node:child_process";
import { readFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path"; import os from "node:os"; import zlib from "node:zlib"; import { fileURLToPath } from "node:url";
import { 翻譯, 判定 } from "../core/翻譯器.mjs";
import { 真祕密值們, 是祕密檔名, 碰祕密嗎, 狀態夾 } from "./籠子.mjs";

const 這裡 = path.dirname(fileURLToPath(import.meta.url));
const 法 = () => 翻譯(readFileSync(path.join(這裡, "出口法典.txt"), "utf8"));
const 說明 = { 真金鑰檢查: { 有: "要送出去的內容裡有真的金鑰", 查不了: "內容查不了" }, 祕密檔檢查: { 有: "要送出去的東西裡有祕密檔" }, 來源檢查: { 不是乾淨副本: "做不出乾淨的副本" } };

// ── 比對：正著、倒著、去空白、百分號、十六進位、六十四進位、位移十三、壓縮 ──
const 解 = (f, s) => { try { return f(s); } catch { return ""; } };
export function 有真金鑰(塊, 值們) {
  const 看過 = new Set(), 找 = (buf, 深) => {
    const s = buf.toString("latin1"); if (看過.has(s)) return false; 看過.add(s);
    const 樣 = [s, buf.toString("utf8"), buf.includes(0) ? buf.toString("utf16le") : ""];
    for (const 值 of 值們) {
      const 淨 = 值.replace(/\s/g, ""), 倒 = [...淨].reverse().join(""), 轉 = 淨.replace(/[A-Za-z]/g, (c) => String.fromCharCode(c.charCodeAt(0) + (c.toLowerCase() < "n" ? 13 : -13)));
      for (const t of 樣) { const u = t.replace(/[\s"'+\\,]/g, ""), 比 = 淨.replace(/["'+\\,]/g, ""); if (t.includes(值) || (比.length >= 8 && (u.includes(比) || u.includes([...比].reverse().join("")))) || t.includes(倒) || t.includes(轉)) return true; }
      if (s.toLowerCase().includes(encodeURIComponent(值).toLowerCase())) return true;
    }
    if (深 >= 3) return false;
    const 緊 = s.replace(/\s/g, "");
    for (const m of 緊.match(/[A-Za-z0-9+/_-]{12,}={0,2}/g) ?? []) for (let k = 0; k < 4; k++) if (找(Buffer.from(m.slice(k), "base64"), 深 + 1)) return true;
    for (const m of 緊.match(/(?:[0-9a-f]{2}){8,}/gi) ?? []) if (找(Buffer.from(m, "hex"), 深 + 1)) return true;
    if (/%[0-9a-f]{2}/i.test(s) && 找(Buffer.from(解(decodeURIComponent, s)), 深 + 1)) return true;
    for (const f of [zlib.gunzipSync, zlib.inflateSync, zlib.brotliDecompressSync]) { if (f === zlib.brotliDecompressSync && buf.length > 1e5) continue; const o = 解((x) => f(x, { maxOutputLength: 5e7 }), buf); if (o?.length && 找(o, 深 + 1)) return true; }
    return false;
  };
  return 找(Buffer.isBuffer(塊) ? 塊 : Buffer.from(String(塊)), 0);
}
const 判 = (果) => { const { 決定, 理由 } = 判定(法(), 果); return { 過: 決定 === "綠" || 決定 === "黃", 決定, 句: 理由.filter((r) => r.格 !== "綠").map((r) => 說明[r.器]?.[r.代碼] ?? r.代碼).join("；") }; };

// ── git：不跑任何專案裡的自動程式 ──
const 關 = ["-c", "core.hooksPath=/dev/null", "-c", "core.fsmonitor=false", "-c", "protocol.ext.allow=never", "-c", "gc.auto=0"];
const g = (夾, 參, 多 = {}) => spawnSync("git", [...關, ...參], { cwd: 夾, maxBuffer: 1e9, timeout: 300000, ...多 });
const 字 = (r) => r.stdout?.toString("utf8").trim() ?? "";
export function 推(專案, 遠 = "origin", 支 = "", 追 = false) {
  const 網址 = 字(g(專案, ["remote", "get-url", "--push", 遠])); if (!網址 || /^ext::|^-/.test(網址)) return { 過: false, 句: `找不到遠端 ${遠}` };
  支 = !支 || 支 === "HEAD" ? 字(g(專案, ["symbolic-ref", "--short", "HEAD"])) : 支; if (!/^[\w][\w./-]*$/.test(支)) return { 過: false, 句: "看不懂要推哪一支" };
  const 頭 = 字(g(專案, ["rev-parse", "--verify", `refs/heads/${支}`])); if (!頭) return { 過: false, 句: `沒有 ${支} 這一支` };
  const 淨 = mkdtempSync(path.join(狀態夾(專案), "出口-")); let 果 = { 真金鑰檢查: "查不了", 祕密檔檢查: "沒有", 來源檢查: "不是乾淨副本" };
  try {
    g(淨, ["init", "-q", "--bare", "."]);
    if (g(淨, ["fetch", "-q", "--no-tags", 專案, `${頭}:refs/heads/送`]).status !== 0 && g(淨, ["fetch", "-q", "--no-tags", 專案, `refs/heads/${支}:refs/heads/送`]).status !== 0) return { ...判(果), 句: "做不出乾淨的副本" };
    const 定 = 字(g(淨, ["rev-parse", "refs/heads/送"])); 果.來源檢查 = "乾淨副本";
    const 有 = g(淨, ["fetch", "-q", "--no-tags", 網址, "+refs/heads/*:refs/遠/*"]); if (有.status !== 0 && !/couldn't find remote ref|empty/i.test(有.stderr.toString())) { const 列 = g(淨, ["ls-remote", "--heads", 網址]); if (列.status !== 0) return { 過: false, 句: "連不到遠端：" + 列.stderr.toString().slice(0, 200) }; }
    const 新 = g(淨, ["rev-list", "--objects", 定, "--not", "--glob=refs/遠/*"]); if (新.status !== 0) return { ...判(果) };
    const 值們 = 真祕密值們(專案); let 漏 = [支, ""].some((x) => 有真金鑰(x, 值們));
    const 名 = new Map(字(新).split("\n").filter(Boolean).map((l) => { const i = l.indexOf(" "); return i < 0 ? [l, ""] : [l.slice(0, i), l.slice(i + 1)]; }));
    for (const [h, 路] of 名) {
      const 種 = 字(g(淨, ["cat-file", "-t", h])); if (種 === "tree") { if (有真金鑰(路, 值們)) 漏 = true; continue; }
      const 量 = Number(字(g(淨, ["cat-file", "-s", h]))); if (量 > 5e7) { 果.真金鑰檢查 = "查不了"; return { ...判(果), 句: `${路 || h} 太大，查不完` }; }
      if (有真金鑰(g(淨, ["cat-file", 種, h]).stdout, 值們) || 有真金鑰(路, 值們)) 漏 = true;
      if (種 === "blob" && 是祕密檔名(路) && 量 > 0) 果.祕密檔檢查 = "有";
    }
    果.真金鑰檢查 = 漏 ? "有" : "沒有";
    const 決 = 判(果); if (!決.過) return 決;
    const r = g(淨, ["push", 網址, `${定}:refs/heads/${支}`]); if (r.status !== 0) return { 過: false, 句: "檢查過了，但遠端不收：" + r.stderr.toString().slice(0, 300) };
    const 好 = `已從乾淨副本推出 ${支}（檢查 ${名.size} 塊）`; if (!追) return { 過: true, 句: 好 };
    // push -u：遠端那一支先抓回來，再寫追蹤設定。只寫這兩個值，名字上面都驗過；沒寫成就照實說，不裝作做完（2026-12-26 ChatGPT 驗收抓到）
    const 設 = /^[A-Za-z][\w.-]*$/.test(遠) && g(專案, ["fetch", "-q", "--no-tags", 遠, `+refs/heads/${支}:refs/remotes/${遠}/${支}`]).status === 0 && g(專案, ["config", "--local", `branch.${支}.remote`, 遠]).status === 0 && g(專案, ["config", "--local", `branch.${支}.merge`, `refs/heads/${支}`]).status === 0;
    return 設 ? { 過: true, 句: `${好}，並設定追蹤 ${遠}/${支}` } : { 過: false, 句: `${好}，但本機追蹤沒有設定成功。不必重推，請你自己跑一次 git branch --set-upstream-to=${遠}/${支}` };
  } finally { rmSync(淨, { recursive: true, force: true }); }
}
export function 抓(專案, 遠 = "origin") { const r = g(專案, ["fetch", 遠], { stdio: ["ignore", "pipe", "pipe"] }); return { 過: r.status === 0, 句: r.stderr.toString().slice(0, 300) || "已更新" }; }
// ── gh：參數拆好、不經過殼層；內容比對過才送 ──
export function 送gh(專案, 參) {
  const 值們 = 真祕密值們(專案), 果 = { 真金鑰檢查: "沒有", 祕密檔檢查: "沒有", 來源檢查: "乾淨副本" }, 夾 = mkdtempSync(path.join(狀態夾(專案), "gh-"));
  try {
    const 新 = 參.map((x, i) => { const m = /^(--body-file|-F)$/.test(參[i - 1] ?? "") ? [null, "", x] : x.match(/^(--body-file=)(.+)$/); if (!m) return x; if (碰祕密嗎(m[2], 專案)) { 果.祕密檔檢查 = "有"; return x; } const 文 = readFileSync(path.resolve(專案, m[2])); if (有真金鑰(文, 值們)) 果.真金鑰檢查 = "有"; const f = path.join(夾, "內文" + i); writeFileSync(f, 文); return m[1] + f; });
    if (參.some((x) => 有真金鑰(x, 值們))) 果.真金鑰檢查 = "有";
    const 決 = 判(果); if (!決.過) return 決;
    const r = spawnSync("gh", 新, { cwd: 專案, stdio: ["ignore", "inherit", "inherit"], env: { ...process.env, GH_PROMPT_DISABLED: "1", GIT_CONFIG_COUNT: "2", GIT_CONFIG_KEY_0: "core.hooksPath", GIT_CONFIG_VALUE_0: "/dev/null", GIT_CONFIG_KEY_1: "core.fsmonitor", GIT_CONFIG_VALUE_1: "false" } });
    return { 過: r.status === 0, 句: r.status === 0 ? "已送出" : "gh 沒有成功" };
  } finally { rmSync(夾, { recursive: true, force: true }); }
}
if (process.argv[1]?.endsWith("出口.mjs")) {
  const [, , 事, 專案, ...餘] = process.argv; let r;
  try { r = 事 === "推" ? 推(專案, ...餘) : 事 === "抓" ? 抓(專案, ...餘) : 事 === "gh" ? 送gh(專案, JSON.parse(Buffer.from(餘[0], "base64url").toString("utf8"))) : { 過: false, 句: "沒有這個門" }; } catch (e) { r = { 過: false, 句: "檢查出錯，依法典不送：" + String(e.message).slice(0, 200) }; }
  process.stderr.write(`萬用插座・出口：${r.過 ? "過" : "不准出門"}。${r.句 ?? ""}\n`); process.exit(r.過 ? 0 : 1);
}
