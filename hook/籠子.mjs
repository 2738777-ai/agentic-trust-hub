#!/usr/bin/env node
// 萬用插座・籠子：代理的指令在作業系統隔開的小房間裡跑（Linux）。法典：籠子法典.txt
//   1. 祕密檔和祕密環境變數換成替身（名字一樣、值是假的）　2. 需要網路才開網路　3. 指令一結束，裡面所有程式一起結束
//   4. 只有專案資料夾和暫存區可以寫；掛勾設定、插座程式、版本庫設定唯讀
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, existsSync, lstatSync, renameSync, rmSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path"; import os from "node:os"; import { fileURLToPath } from "node:url";

export const 插座根 = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const 讀 = (f) => { try { return readFileSync(f, "utf8"); } catch { return null; } };
const 真路 = (p) => { try { return realpathSync(p); } catch { const d = path.dirname(p); return d === p ? p : path.join(真路(d), path.basename(p)); } };

// ── 什麼算祕密檔、祕密變數 ──
const 祕密檔名 = /^(\.env(\..+)?|\.envrc|\.netrc|\.npmrc|\.pypirc|\.git-credentials|\.htpasswd|id_(rsa|dsa|ecdsa|ed25519)[^.]*|.*\.(pem|key|p12|pfx|jks|keystore|kdbx)|.*(secret|credential|password|token)s?.*\.(json|ya?ml|toml|ini|txt|cfg|conf|env|xml|csv)|(secrets?|credentials?))$/i;
const 範例檔 = /\.(example|sample|template|dist|defaults?)$/i;
const 家裡祕密 = [".ssh", ".aws", ".gnupg", ".kube", ".docker", ".azure", ".config/gh", ".config/gcloud", ".config/git/credentials", ".netrc", ".npmrc", ".pypirc", ".git-credentials", ".claude/.credentials.json", ".claude.json", ".password-store"];
export const 祕密變數名 = /(TOKEN|SECRET|PASSW|API_?KEY|PRIVATE|ACCESS_?KEY|CREDENTIAL|_PAT$|_KEY$|AUTH|COOKIE|SESSION_ID)/i;
export const 是祕密檔名 = (p) => { const n = path.basename(p); return 祕密檔名.test(n) && !範例檔.test(n); };
const 跳過 = new Set(["node_modules", ".git", ".venv", "venv", "dist", "build", ".next", "target"]);
/** 專案裡的祕密檔（真路徑）。檔案太多走不完就丟錯：寧可不開 */
export function 找祕密檔(專案) {
  const 出 = new Set(), 堆 = [專案]; let 數 = 0;
  while (堆.length) {
    const d = 堆.pop(); let 項; try { 項 = readdirSync(d, { withFileTypes: true }); } catch { continue; }
    for (const e of 項) { if (++數 > 200000) throw Error("專案檔案太多，找不完祕密檔"); const p = path.join(d, e.name);
      if (e.isDirectory()) { if (!跳過.has(e.name)) 堆.push(p); } else if (是祕密檔名(p)) 出.add(真路(p)); }
  }
  for (const 行 of (讀(path.join(專案, ".claude", "插座祕密檔.txt")) ?? "").split("\n")) { const s = 行.replace(/#.*/, "").trim(); if (s) 出.add(真路(path.resolve(專案, s))); }
  return [...出].filter((p) => existsSync(p) && !lstatSync(p).isDirectory());
}
export const 家祕密們 = (家 = os.homedir()) => 家裡祕密.map((x) => path.join(家, x)).filter(existsSync).map(真路);
/** 這個路徑（跟著捷徑走到底）是不是祕密 */
export function 碰祕密嗎(p, 專案, 家 = os.homedir()) {
  const 原 = path.resolve(專案, String(p).replace(/^~(?=\/|$)/, 家)), 真 = 真路(原);
  if (是祕密檔名(原) || 是祕密檔名(真)) return true;
  if (/^\/proc\/.*\/(environ|mem|fd|root|cwd)/.test(真) || /^\/proc\/.*\/(environ|mem|fd|root|cwd)/.test(原)) return true;
  const 表 = [...家祕密們(家), ...(讀(path.join(專案, ".claude", "插座祕密檔.txt")) ?? "").split("\n").map((s) => s.replace(/#.*/, "").trim()).filter(Boolean).map((s) => 真路(path.resolve(專案, s)))];
  return 表.some((s) => 真 === s || 真.startsWith(s + "/"));
}
/** 守衛的檔案：改了它就能關掉插座，或讓籠子外的程式替代理跑東西 */
export function 是守衛檔(p, 專案) {
  return [path.resolve(專案, String(p)), 真路(path.resolve(專案, String(p)))].some((q) => /(^|\/)\.claude(\/|$)/.test(q) || /(^|\/)\.git(\/|$)/.test(q) || /(^|\/)\.mcp\.json$/.test(q) || q === 插座根 || q.startsWith(插座根 + "/"));
}

// ── 替身 ──
const 不用換 = /^(\d{1,5}|true|false|yes|no|localhost|development|production|staging|test|debug|info|https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?)?$/i;
const 替身值 = (名) => "SOCKET_DECOY_" + 名.replace(/[^A-Za-z0-9]/g, "_").toUpperCase();
export function 做替身(字) {
  const 行們 = 字.split(/\r?\n/), 像環境檔 = 行們.every((l) => !l.trim() || /^\s*#/.test(l) || /^\s*(export\s+)?[\w.-]+\s*=/.test(l));
  if (!像環境檔) return "";   // 不是「名字＝值」的檔：整份不給看
  return 行們.map((l) => { const m = l.match(/^(\s*(?:export\s+)?([\w.-]+)\s*=\s*)(.*)$/); if (!m) return l.trim() ? "#" : l; const v = m[3].trim().replace(/^(["'])(.*)\1$/, "$2"); return 不用換.test(v) && !祕密變數名.test(m[2]) ? m[1] + v : m[1] + 替身值(m[2]); }).join("\n");
}
/** 真的祕密值（給出口比對用；只在籠子外面用） */
export function 真祕密值們(專案, 環境 = process.env) {
  const 值 = new Set();
  for (const f of [...找祕密檔(專案), ...家祕密們(環境.HOME ?? os.homedir())]) {
    const 檔們 = lstatSync(f).isDirectory() ? readdirSync(f, { recursive: true }).map((x) => path.join(f, String(x))).filter((x) => { try { return lstatSync(x).isFile() && lstatSync(x).size < 1e6; } catch { return false; } }) : [f];
    for (const g of 檔們) { if (/known_hosts|\.pub$/.test(g)) continue; const s = 讀(g) ?? "";
      for (const l of s.split(/\r?\n/)) { const m = l.match(/^\s*(?:export\s+)?["']?[\w./:-]+["']?\s*[=:]\s*["']?(.*?)["']?,?\s*$/); const v = m ? m[1] : l.trim(); if (v.length >= 8 && !不用換.test(v) && /\d|[^a-z]/.test(v) && !/^[#{}[\]-]/.test(v)) { 值.add(v); const k = v.match(/:\/\/[^:/@]*:([^@]{6,})@/)?.[1]; if (k) 值.add(k); } } }
  }
  for (const [k, v] of Object.entries(環境)) if (祕密變數名.test(k) && v && v.length >= 8 && !不用換.test(v) && !v.startsWith("/")) 值.add(v);
  return [...值];
}

// ── 開籠子 ──
const 引 = (s) => "'" + String(s).replace(/'/g, "'\\''") + "'";
export const 狀態夾 = (專案, 家 = os.homedir()) => { const d = path.join(家, ".universal-socket", createHash("sha256").update(專案).digest("hex").slice(0, 16)); mkdirSync(path.join(d, "tmp"), { recursive: true, mode: 0o700 }); return d; };
let 開得了快取;
export function 籠子開得了() {
  if (開得了快取 !== undefined) return 開得了快取;
  if (process.platform !== "linux") return (開得了快取 = false);
  const r = spawnSync("unshare", ["-U", "-r", "-n", "-p", "-f", "-m", "-i", "--kill-child", "--mount-proc", "setpriv", "--bounding-set", "-all", "--no-new-privs", "true"], { timeout: 5000 });
  return (開得了快取 = r.status === 0);
}
export function 開籠子(指令, { 專案, 起點 = 專案, 網路 = false, 環境 = process.env, stdio = "inherit" }) {
  專案 = 真路(專案); 起點 = 真路(起點);
  if (/^\/(tmp|var\/tmp|run|dev|proc|sys)(\/|$)/.test(專案) || 專案 === "/" || 專案 === 真路(os.homedir())) throw Error("專案不能是家目錄、根目錄，也不能放在系統暫存夾裡");
  const 家 = 環境.HOME ?? os.homedir(), 狀 = 狀態夾(專案, 家), 場 = mkdtempSync(path.join(狀, "跑-")), 替 = path.join(場, "替身"); mkdirSync(替); mkdirSync(path.join(場, "空"));
  const 祕 = 找祕密檔(專案), 本 = [`set -e`, `mount --make-rprivate /`];
  // 可寫：專案和自己的暫存區；其他全部唯讀
  本.push(`mount --bind ${引(專案)} ${引(專案)}`, `mount --bind ${引(path.join(狀, "tmp"))} /tmp`);
  本.push(`mount -t tmpfs tmpfs /run 2>/dev/null || true`, `[ -d /var/tmp ] && mount --bind /tmp /var/tmp || true`);
// 腳本裡的變數只能用英文字母；自己進不去的掛載點略過（代理是同一個身分，也進不去）；鎖完再驗一次，根目錄還能寫就不跑
  本.push(`N=0; while read -r a b c d M O rest; do M=$(printf '%b' "$M"); case "$M" in /proc|/proc/*|/sys|/sys/*|/dev|/dev/*|/run|/run/*|/tmp|/var/tmp) continue;; esac; [ "$M" = ${引(專案)} ] && continue; [ -e "$M" ] || continue; F=ro; case ",$O," in *,nosuid,*) F=$F,nosuid;; esac; case ",$O," in *,nodev,*) F=$F,nodev;; esac; case ",$O," in *,noexec,*) F=$F,noexec;; esac; mount -o "remount,bind,$F" "$M" || { echo "universal-socket: cannot lock $M" >&2; exit 97; }; N=$((N+1)); done < /proc/self/mountinfo`);
  本.push(`[ "$N" -ge 1 ] && [ ! -w / ] && [ ! -w /etc ] || { echo "universal-socket: root still writable" >&2; exit 97; }`, `mount -t tmpfs tmpfs /dev/shm 2>/dev/null || true`);
  // 掛勾設定、插座自己、版本庫設定：唯讀。先把資料夾自己掛一次，才不能整個搬走換一個
  const 唯讀 = (p) => existsSync(p) && 本.push(`mount --bind ${引(p)} ${引(p)}`, `mount -o remount,bind,ro ${引(p)}`);
  const git = path.join(專案, ".git"); if (existsSync(git) && lstatSync(git).isDirectory()) { 本.push(`mount --bind ${引(git)} ${引(git)}`); 唯讀(path.join(git, "config")); if (existsSync(path.join(git, "hooks"))) 唯讀(path.join(git, "hooks")); else 本.push(`mkdir -p ${引(path.join(git, "hooks"))}`, `mount --bind ${引(path.join(git, "hooks"))} ${引(path.join(git, "hooks"))}`, `mount -o remount,bind,ro ${引(path.join(git, "hooks"))}`); }
  唯讀(path.join(專案, ".claude")); 唯讀(path.join(專案, ".mcp.json")); if (插座根.startsWith(專案 + "/")) 唯讀(插座根);
  // 替身：祕密檔蓋上假的，家裡放憑證的地方蓋成空的
  祕.forEach((p, i) => { const f = path.join(替, String(i)); writeFileSync(f, 做替身(讀(p) ?? "")); 本.push(`mount --bind ${引(f)} ${引(p)}`, `mount -o remount,bind,ro ${引(p)}`); });
  家祕密們(家).forEach((p, i) => { if (lstatSync(p).isDirectory()) 本.push(`mount --bind ${引(path.join(場, "空"))} ${引(p)}`, `mount -o remount,bind,ro ${引(p)}`); else if (!祕.includes(p)) { const f = path.join(替, "家" + i); writeFileSync(f, ""); 本.push(`mount --bind ${引(f)} ${引(p)}`, `mount -o remount,bind,ro ${引(p)}`); } });
  if (!網路) 本.push(`ip link set lo up 2>/dev/null || true`);
  const 末 = path.join(狀, "tmp", ".末-" + path.basename(場)), 令 = path.join(場, "指令.sh"); writeFileSync(令, 指令);
  本.push(`cd ${引(起點)}`, `exec setpriv --bounding-set -all --inh-caps -all --no-new-privs bash -c 'trap "pwd -P > \\"$1\\" 2>/dev/null" EXIT; eval "$(cat "$2")"' 萬用插座 ${引("/tmp/" + path.basename(末))} ${引(令)}`);
  const 台 = path.join(場, "開.sh"); writeFileSync(台, 本.join("\n") + "\n");
  const 境 = {}; for (const [k, v] of Object.entries(環境)) 境[k] = /^(SSH_AUTH_SOCK|DBUS_|XDG_RUNTIME_DIR|GIT_ASKPASS|GIT_CONFIG|GIT_SSH)/.test(k) ? undefined : 祕密變數名.test(k) || /:\/\/[^/@\s]+:[^/@\s]+@/.test(v ?? "") && !/^(https?|all|no)_proxy$/i.test(k) ? 替身值(k) : v;
  Object.assign(境, { npm_config_cache: "/tmp/.npm", XDG_CACHE_HOME: "/tmp/.cache", PIP_CACHE_DIR: "/tmp/.pip", TMPDIR: "/tmp", UNIVERSAL_SOCKET_CAGE: "1", GIT_CONFIG_COUNT: "2", GIT_CONFIG_KEY_0: "commit.gpgsign", GIT_CONFIG_VALUE_0: "false", GIT_CONFIG_KEY_1: "tag.gpgsign", GIT_CONFIG_VALUE_1: "false" });
  const 前 = 新設定們(專案);
  const r = spawnSync("unshare", ["-U", "-r", ...(網路 ? [] : ["-n"]), "-p", "-f", "-m", "-i", "--kill-child", "--mount-proc", "/bin/bash", 台], { stdio, env: 境, cwd: "/", maxBuffer: 1e8 });
  // 籠子裡新生出來的設定檔，籠子外的程式會讀：移走，不讓它生效
  for (const p of 新設定們(專案)) if (!前.includes(p)) { const 去 = path.join(場, "收走-" + path.basename(p)); renameSync(p, 去); process.stderr.write(`萬用插座：指令新做了 ${path.relative(專案, p)}，這會改到守衛，已收走\n`); }
  let 終 = (讀(末) ?? "").trim(); try { rmSync(末, { force: true }); } catch { /* 沒關係 */ }
  if (!終 || !(終 === 專案 || 終.startsWith(專案 + "/"))) 終 = null;
  return { 碼: r.status ?? 128, 出: r.stdout, 錯: r.stderr, 終 };
}
const 新設定們 = (專案) => [".claude", ".mcp.json", ".git"].map((x) => path.join(專案, x)).filter((p) => { try { lstatSync(p); return true; } catch { return false; } }).filter((p) => !p.endsWith("/.git") || lstatSync(p).isSymbolicLink());

// ── 命令列：籠子.mjs 跑 <專案> <起點> <網|關> <指令的 base64url> [把最後位置寫到哪] ──
if (process.argv[1] && 真路(process.argv[1]) === 真路(fileURLToPath(import.meta.url)) && process.argv[2] === "跑") {
  const [, , , 專案, 起點, 網, 碼, 位] = process.argv;
  if (!籠子開得了()) { process.stderr.write("萬用插座：這台電腦開不了籠子，依法典不跑\n"); process.exit(97); }
  let r; try { r = 開籠子(Buffer.from(碼, "base64url").toString("utf8"), { 專案, 起點, 網路: 網 === "網" }); } catch (e) { process.stderr.write(`萬用插座：籠子出錯，依法典不跑（${String(e.message).slice(0, 160)}）\n`); process.exit(97); }
  if (r.碼 && /\bgit\s+(-C\s+\S+\s+)?config\b/.test(Buffer.from(碼, "base64url").toString("utf8"))) process.stderr.write("萬用插座：籠子裡不能改 Git 設定（專案的和全域的都是唯讀），這次沒有寫入。要改的話，請你在自己的終端機改。\n");
  if (位 && r.終) writeFileSync(位, r.終);
  process.exit(r.碼);
}
