// 健檢頁：資料流向圖和每個細項底下的修法。
// 流向只用公開檔案推算（core/健檢.mjs 算流向），畫面上一定註明「不是實際流量」。
// 網站來的字（代理名、網址、欄位名）一律用 textContent 放，不當 HTML。
import { 選 } from "./語言.mjs";

const 元素 = (標籤, 類, 字) => { const e = document.createElement(標籤); if (類) e.className = 類; if (字 != null) e.textContent = 字; return e; };
const 主機名 = (來源) => { try { return new URL(來源).host; } catch { return String(來源 ?? ""); } };

export const 同意字 = {
  先問: ["先問你", "Asks you first"],
  不問: ["不問就送", "Sends without asking"],
  不明: ["看不出有沒有先問", "Can't tell if it asks"],
  會被拒: ["會被擋下（不在清單）", "Blocked (not on its list)"],
  不用問: ["同一個網站", "Same site"],
};

function 私密字(私密) {
  if (!私密?.length) return [選("私密欄位：不送", "Private fields: none"), "好"];
  if (私密.includes("*")) return [選("私密欄位：全部都送", "Private fields: all of them"), "壞"];
  return [`${選("私密欄位：", "Private fields: ")}${私密.join(選("、", ", "))}`, "注意"];
}

function 夥伴點(p) {
  const li = 元素("li", `點 夥伴 ${p.同意}`);
  const 頭 = 元素("div", "點頭");
  頭.append(元素("span", `章 ${p.同意}`, 選(...同意字[p.同意])), 元素("span", "點名", `${p.種類 === "MCP" ? 選("工具服務", "Tool service") : p.種類 === "後台連線" ? 選("後台連線", "Backend call") : 選("夥伴代理", "Partner agent")} ${p.名}`));
  li.append(頭, 元素("div", "點址", 主機名(p.來源)));
  // 夥伴鏈（H10 讀了夥伴的公開檔）：標出這一層有沒有藏指令、讀不讀得到
  const 鏈字 = { 下毒: ["這一層的說明藏了像指令的句子（H10）", "This layer's description hides an instruction-like sentence (H10)"], 可疑: ["說明夾了看不見的字或編碼字（H10）", "Its description has invisible or encoded text (H10)"], 讀不到: ["讀不到它的公開檔（H10）", "Its public files could not be read (H10)"], 擋下: ["網址不安全，沒去讀（H10）", "Unsafe address, not read (H10)"], 沒讀: ["超過讀檔上限，沒再追（H10）", "Past the file limit, not followed (H10)"] };
  if (鏈字[p.狀態]) li.append(元素("div", `送 鏈 ${p.狀態}`, `${p.層 ? 選(`第 ${p.層} 層：`, `Layer ${p.層}: `) : ""}${選(...鏈字[p.狀態])}`));
  if (p.同意 === "會被拒") li.append(元素("div", "送", 選("不會送出：它不在這個網站自己的夥伴清單，執行時會被擋下", "Nothing is sent: it is not on the site's own partner list, so the runtime refuses it")));
  else if (p.種類 === "後台連線") li.append(元素("div", "送", 選("代理的工具會直接連到這個網站", "An agent tool calls this site directly")));
  else {
    const [私, 色] = 私密字(p.私密);
    const 送 = 元素("div", "送");
    送.append(document.createTextNode(選("送出：一段模型寫的請求文字 · ", "Sends: a request the model writes · ")), 元素("span", `私 ${色}`, 私));
    li.append(送);
  }
  if (p.夥伴們?.length) li.append(枝(p.夥伴們.map(夥伴點)));   // 多層：夥伴的夥伴
  return li;
}

function 枝(項們) { const ul = 元素("ul", "枝"); for (const x of 項們) ul.append(x); return ul; }

function 一句話(n) {
  const 夥 = n.夥伴們;
  const 處 = (n.模型 ? 1 : 0) + 夥.filter((p) => p.同意 !== "會被拒").length;
  const 問 = 夥.filter((p) => p.同意 === "先問").length, 不問 = 夥.filter((p) => p.同意 === "不問").length, 擋 = 夥.filter((p) => p.同意 === "會被拒").length;
  const 有私 = 夥.filter((p) => p.私密?.length && p.同意 !== "會被拒").length;
  if (!夥.length) return n.模型 ? 選("只把資料送到 1 個地方：模型服務。不找夥伴網站。", "Sends data to 1 place: the model router. It calls no partner sites.") : 選("看不出資料送去哪裡。", "Can't tell where data goes.");
  const 中 = [`會把資料送到 ${處} 個地方：${n.模型 ? "1 個模型服務、" : ""}${夥.length - 擋} 個夥伴`];
  const 英 = [`Sends data to ${處} place${處 === 1 ? "" : "s"}: ${n.模型 ? "1 model router, " : ""}${夥.length - 擋} partner${夥.length - 擋 === 1 ? "" : "s"}`];
  if (問 === 夥.length - 擋 && 問) { 中.push("夥伴都先問你"); 英.push("every partner asks you first"); }
  else { if (不問) { 中.push(`${不問} 個不問就送`); 英.push(`${不問} sent without asking`); } if (擋) { 中.push(`另有 ${擋} 個會被擋下`); 英.push(`${擋} more ${擋 === 1 ? "is" : "are"} blocked`); } }
  中.push(有私 ? `${有私} 個會收到私密欄位` : "不送私密欄位"); 英.push(有私 ? `${有私} ${有私 === 1 ? "receives" : "receive"} private fields` : "no private fields sent");
  return 選(`${中.join("，")}。`, `${英.join("; ")}.`);
}

/** 畫流向圖到容器；流向＝core/健檢.mjs 算流向 的結果 */
export function 畫流向(容器, 流向, 網站) {
  容器.textContent = "";
  if (!流向) { 容器.hidden = true; return; }
  容器.hidden = false;
  容器.append(元素("h2", null, 選("這個網站的代理會把資料送去哪裡", "Where this site's agents send data")));
  容器.append(元素("p", "註", 選("依對方公開檔案推算，不是實際流量。", "Worked out from the site's public files, not from real traffic.")));
  if (!流向.網路們.length) { 容器.append(元素("p", "小", 選("說明檔沒有列出代理網路，畫不出流向。", "The manifest lists no agent network, so there is nothing to draw."))); return; }
  for (const n of 流向.網路們) {
    const 塊 = 元素("div", "流塊");
    塊.append(元素("p", "一句", 一句話(n)));
    塊.append(元素("div", "點 你", 選("你（訪客）", "You (visitor)")));
    塊.append(元素("div", "直線", 選("你打的字", "what you type")));
    const 代 = 元素("div", "點 代理");
    代.append(元素("div", "點名", `${選("代理", "Agent")} ${n.標題 ?? n.前台 ?? n.名 ?? "?"}`), 元素("div", "點址", 主機名(網站)));
    塊.append(代);
    const 項們 = [];
    if (n.模型) {
      const li = 元素("li", "點 模型");
      const 頭 = 元素("div", "點頭");
      頭.append(元素("span", `章 ${n.模型.付 === "網站" ? "網站付" : "訪客付"}`, n.模型.假 ? 選("假模型", "Scripted model") : n.模型.付 === "網站" ? 選("網站付錢", "Site pays") : 選("訪客自帶金鑰", "Visitor's own key")),
        元素("span", "點名", `${選("模型服務", "Model router")}${n.模型.模型名 ? ` · ${n.模型.模型名}` : ""}`));
      li.append(頭, 元素("div", "點址", n.模型.主機 ?? ""), 元素("div", "送", 選("送出：整段對話和工具結果", "Sends: the whole conversation and tool results")));
      項們.push(li);
    } else {
      項們.push(元素("li", "點 模型 不明", 選("說明檔沒寫模型服務，看不出對話送去哪裡", "The manifest names no model router, so it's unclear where the conversation goes")));
    }
    for (const p of n.夥伴們.slice(0, 8)) 項們.push(夥伴點(p));
    if (n.夥伴們.length > 8) 項們.push(元素("li", "點 本站", 選(`還有 ${n.夥伴們.length - 8} 個夥伴`, `${n.夥伴們.length - 8} more partners`)));
    if (n.內部.length || n.本頁工具.length) {
      const li = 元素("li", "點 本站");
      li.append(元素("div", "點名", 選("留在這個網站", "Stays on this site")));
      const 字們 = [];
      if (n.內部.length) 字們.push(`${選("內部代理：", "Inside agents: ")}${n.內部.join(選("、", ", "))}`);
      if (n.本頁工具.length) 字們.push(`${選(`網頁工具 ${n.本頁工具.length} 個：`, `${n.本頁工具.length} page tools: `)}${n.本頁工具.slice(0, 4).join(選("、", ", "))}${n.本頁工具.length > 4 ? "…" : ""}`);
      li.append(元素("div", "送", 字們.join(" · ")));
      項們.push(li);
    }
    塊.append(枝(項們));
    容器.append(塊);
  }
}

/** 在一個細項底下加修法；修＝{ 說: [中, 英], 抄 }（core/健檢法典.mjs 修法表） */
export function 加修法(li, 修, 報, 條名 = "") {
  if (!修) return;
  const 盒 = 元素("div", "修");
  const 說 = 元素("div", "修說");
  說.append(元素("b", null, 選("修法：", "Fix: ")), document.createTextNode(選(...修.說)));
  盒.append(說);
  if (修.抄) {
    const 列 = 元素("div", "修列");
    const 碼 = 元素("code", "修碼", 修.抄);
    const 鈕 = 元素("button", "修鈕", 選("複製", "Copy"));
    鈕.type = "button";
    // 一頁會有好幾顆「複製」：報讀軟體要聽得出是哪一條的修法
    鈕.setAttribute("aria-label", 條名 ? 選(`複製修法：${條名}`, `Copy the fix for ${條名}`) : 選("複製修法", "Copy the fix"));
    // 先用剪貼簿介面；不准時改用選取＋copy（舊手機瀏覽器）；都不行就把字選好讓人長按
    const 選好 = () => { const 範 = document.createRange(); 範.selectNodeContents(碼); const 選取 = getSelection(); 選取.removeAllRanges(); 選取.addRange(範); };
    鈕.addEventListener("click", async () => {
      let 好 = false;
      try { await navigator.clipboard.writeText(修.抄); 好 = true; } catch { /* 改用下面的辦法 */ }
      if (!好) { try { 選好(); 好 = document.execCommand("copy"); if (好) getSelection().removeAllRanges(); } catch { 好 = false; } }
      if (好) { 鈕.textContent = 選("已複製", "Copied"); setTimeout(() => { 鈕.textContent = 選("複製", "Copy"); }, 1500); }
      else { 選好(); 報?.(選("瀏覽器不讓複製，字已經選好，請長按複製", "The browser blocked copying; the text is selected, so copy it by hand")); }
    });
    列.append(碼, 鈕);
    盒.append(列);
  }
  li.append(盒);
}
