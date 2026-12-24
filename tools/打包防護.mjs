// 把插座防護打包成一個檔（網站根目錄的 guard.js）：node tools/打包防護.mjs
// 原始碼是 web/防護.mjs、core/防護法典.mjs、core/側面法典.mjs、core/側面掃描.mjs；guard.js 是產出來的，不要手改。測試會檢查它是不是最新的。
import { build } from "esbuild";
import path from "node:path";

const 根 = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const 出 = process.argv[2] || path.join(根, "guard.js");
await build({
  entryPoints: [path.join(根, "web", "防護.mjs")],
  bundle: true, minify: true, format: "iife", charset: "utf8", target: "es2022",
  legalComments: "eof", outfile: 出, logLevel: "warning",
  banner: { js: "// 萬用插座 · 插座防護（產出檔：由 tools/打包防護.mjs 打包，不要手改）。授權 Apache-2.0，見 NOTICE。原始碼 https://github.com/2738777-ai/agentic-trust-hub" },
});
console.log("打包好了：" + path.relative(根, 出));
