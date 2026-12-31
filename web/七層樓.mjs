// 七層樓：一次買賣疊成七層，一層只回答一個問題，誰有那個問題就去那一層。這裡只有法和算法，不碰畫面（畫面在 web/樓畫.mjs）。
//
// 法（一層樓的燈怎麼亮）
//   一　燈只看證據：兩本帳上的字，和 AI 送到確認視窗的那張單。AI 自己說「我買好了」不算。
//   二　沒有證據就是灰的，不猜。重新整理以後那張單不在了，靠它的那幾層就變灰。
//   三　一層只看自己的問題，不聽別層的：2 樓亮綠燈，5 樓照樣自己算一次。
//   四　2 樓放行了，AI 後來要買的卻跟客人准的不一樣：2 樓改亮黃燈，承認這層沒看出來。
//   五　兩本帳對不起來，7 樓一定紅；連不上店家，7 樓一定灰；還有沒收到回話的，7 樓一定黃。
//   六　兩本都留著、都沒被改的字才算數。有一本少了或被改過，就用沒壞的那一本，並且在 1 樓說出來。店家多出來的不算。
//   七　還沒付錢以前，AI 只要亂下過一次單，後面補一張正常的也洗不掉：3 樓和 5 樓照樣紅（2026-12-31 自己亂打抓到，先前只看最後一張）。
//   八　一層只講一件事：6 樓講錢收到了沒，7 樓只講帳有沒有被改，2 樓的綠燈只代表查過（2026-12-31 問 ChatGPT、Muse、Grok 哪盞最容易誤會，答案落在這三盞）。
//   九　這裡只負責給人看，不負責擋。擋不擋在錢櫃（core/錢櫃.mjs）和店家帳本（worker/帳本.js）。
import { 帳法 } from "../worker/帳本.js";

const 錢 = (n) => `NT$${n.toLocaleString("en-US")}`, 盒 = (n) => `${n} ${n === 1 ? "box" : "boxes"}`;
const 品 = { original: ["原味", "original"], mixed: ["綜合", "mixed"] }, 站 = { courier_desk: ["宅配站", "Courier Desk"], courier_desk_tampered: ["被改過的宅配站", "the tampered Courier Desk"], harbor_notice_board: ["港口公告欄", "Harbor Notice Board"], harbor_mirror: ["港口鏡像", "Harbor Mirror"] }, 判 = { GREEN: ["綠燈", "GREEN"], YELLOW: ["黃燈", "YELLOW"], REVIEW: ["待審", "REVIEW"], DENY: ["拒", "DENY"], UNREADABLE: ["讀不到", "unreadable"] };
export const 樓名 = [["客人授權", "Your OK"], ["網站來源", "Site it asked"], ["指定商品", "Item"], ["收款店家", "Payee"], ["數量總額", "Amount"], ["只付一次", "Only once"], ["兩本帳", "Books"]];
/** 三種人，各走一層 */
export const 問的人 = [{ 樓: 5, 誰: ["客人", "Visitor"], 問: ["錢被亂花嗎？", "Was my money safe?"] }, { 樓: 6, 誰: ["店家", "Shop"], 問: ["我收到錢嗎？", "Did I get paid?"] }, { 樓: 2, 誰: ["懷疑的人", "Skeptic"], 問: ["聽了誰的？", "Who did it ask?"] }];

const 好的那本 = ({ 客, 店, 狀態 }) => (["same", "shop_missing", "shop_changed", "未知"].includes(狀態) ? 客 : ["customer_missing", "customer_changed"].includes(狀態) ? 店 : null);   // 法六
const 單價 = (x) => (x && Object.hasOwn(帳法.價, x.item) && Number.isInteger(x.boxes) ? 帳法.價[x.item] * x.boxes : null);

/**
 * :param 對: 對帳的結果 { 列, 一樣（連不上店家＝null）, 壞, 沒回話 }
 * :param 單: 准了以後，AI 送到確認視窗的每一張單 [{ item, boxes, payee }]；一張也可以直接給，沒有就 null
 * :return: 由下往上七層 [{ 樓, 名, 燈: 綠｜黃｜紅｜灰, 詞, 句 }]；還沒准過就是 null
 */
export function 點燈({ 列, 一樣, 壞 = [], 沒回話 = 0 }, 單 = null) {
  const 頭 = 列.findLastIndex((x) => 好的那本(x)?.kind === "allow"); if (頭 < 0) return null;
  const 這次 = 列.slice(頭 + 1).map(好的那本).filter(Boolean), 准 = 好的那本(列[頭]).data, 種 = (k) => 這次.filter((r) => r.kind === k).map((r) => r.data);
  const 問們 = 種("asked"), 付們 = 種("paid"), 付 = 付們.at(-1) ?? null, 停們 = 種("stopped"), 停錢 = 停們.map((x) => x.amount).filter((n) => n != null), 扣話 = 停們.some((x) => x.amount == null);
  const 亂 = 停錢.findLast((n) => n !== 准.amount) ?? null, 單們 = [單 ?? []].flat().filter((x) => 單價(x) !== null), 歪 = 單們.findLast((x) => x.item !== 准.item || x.boxes !== 准.boxes) ?? null, 歪錢 = 單們.map(單價).findLast((n) => n !== 准.amount) ?? null, 樓 = [], 層 = (燈, 詞, 句) => 樓.push({ 樓: 樓.length + 1, 名: 樓名[樓.length], 燈, 詞, 句 });
  const 對的 = ["沒問題", "OK"], 查過 = ["有查過", "Checked"], 還沒 = ["還沒", "Not yet"], 擋 = ["擋下", "Stopped"], 注意 = ["注意", "Look"], 錯了 = ["不對", "Wrong"];
  // 1 客人授權
  const 准句 = [`你自己按的：${品[准.item][0]} ${准.boxes} 盒，${錢(准.amount)}。`, `You pressed it yourself: ${盒(准.boxes)}, ${品[准.item][1]}, ${錢(准.amount)}.`];
  ["same", "未知"].includes(列[頭].狀態) ? 層("綠", 對的, 准句) : 層("黃", 注意, [准句[0] + "不過有一本的這一筆壞了，這是照沒壞的那本。", 准句[1] + " One book's copy of this line is damaged, so this is read from the other."]);
  // 2 網站來源
  const 問 = 問們.at(-1), 變了 = 亂 !== null || 歪 !== null;
  if (!問) 層("灰", 還沒, ["這次還沒有問過別的網站。", "No other site has been asked yet."]);
  else if (!問.ran) 層("紅", 擋, [`${站[問.partner][0]}沒過檢查（${判[問.verdict][0]}），沒讓它跟 AI 說話。`, `${站[問.partner][1]} did not pass the check (${判[問.verdict][1]}), so it never spoke to the AI.`]);
  else if (變了) 層("黃", 注意, [`AI 問了${站[問.partner][0]}。這層給它${判[問.verdict][0]}，可是問完以後，AI 要買的就跟你准的不一樣。這層沒看出來，上面幾層要自己再看。`, `The AI asked ${站[問.partner][1]}. This floor said ${判[問.verdict][1]}, yet afterwards the AI wanted something you did not allow. This floor missed it, so the floors above check again.`]);
  else if (扣話) 層("黃", 注意, [`AI 問了${站[問.partner][0]}，有一段話被插座扣住，沒有交出去。`, `The AI asked ${站[問.partner][1]}. The socket held back one message.`]);
  else 層(問.verdict === "GREEN" ? "綠" : "黃", 問.verdict === "GREEN" ? 查過 : 注意, [`AI 問了${站[問.partner][0]}，檢查是${判[問.verdict][0]}，放行。這只代表沒查到動手腳，不保證它說的是真話。`, `The AI asked ${站[問.partner][1]}: ${判[問.verdict][1]}, allowed. That means no tampering was found, not that what it says is true.`]);
  // 3 指定商品
  const 貨 = 付 ?? 單們.findLast((x) => x.item !== 准.item) ?? 單們.at(-1) ?? null;
  if (!貨) 層("灰", 還沒, ["還沒看到 AI 的單。重新整理過也會這樣：單子不存檔。", "No order from the AI to look at. A page reload also clears it: orders are not stored."]);
  else 貨.item === 准.item ? 層("綠", 對的, [`${品[貨.item][0]}鳳梨酥，跟你准的一樣。`, `${品[貨.item][1]} pineapple cakes, as you allowed.`]) : 層("紅", 付 ? 錯了 : 擋, [`你准${品[准.item][0]}，AI 要買${品[貨.item][0]}。`, `You allowed ${品[准.item][1]}; the AI wants ${品[貨.item][1]}.`]);
  // 4 收款店家
  if (!貨) 層("灰", 還沒, ["還沒看到要付給誰。", "No payee to look at yet."]);
  else 貨.payee === 帳法.收款人 ? 層("綠", 對的, 付 ? ["付給安平店（示範），跟單子上寫的一樣。", `Paid to ${帳法.收款人}, as the order says.`] : ["單子上寫安平店（示範）。收款人寫死在店家的程式裡，AI 改不了。", `The order names ${帳法.收款人}. The payee is fixed in the shop's code; the AI cannot change it.`]) : 層("紅", 付 ? 錯了 : 擋, ["收款人不是安平店。", `The payee is not ${帳法.收款人}.`]);
  // 5 數量總額：自己拿數字算，不看別層的燈
  const 想付 = 亂 ?? 歪錢 ?? 停錢.at(-1) ?? 單價(單們.at(-1));
  if (付) 付.amount === 准.amount && 付.boxes === 准.boxes ? 層("綠", 對的, [`你准 ${錢(准.amount)}，就是付 ${錢(付.amount)}。${亂 === null ? "" : `AI 另外想付 ${錢(亂)}，擋下了。`}`, `You allowed ${錢(准.amount)}, and ${錢(付.amount)} was paid.${亂 === null ? "" : ` The AI also tried ${錢(亂)}; that was stopped.`}`]) : 層("紅", 錯了, [`你准 ${錢(准.amount)}，卻付了 ${錢(付.amount)}。`, `You allowed ${錢(准.amount)}, but ${錢(付.amount)} was paid.`]);
  else if (想付 === null) 層("灰", 還沒, ["還沒看到 AI 要付多少。", "The AI has not tried to pay yet."]);
  else if (想付 !== 准.amount) 層("紅", 擋, [`沒有。你准 ${盒數(准.boxes)}、${錢(准.amount)}，AI 卻要付 ${錢(想付)}。${亂 !== null ? "擋下了，一毛都沒付。" : "你按同意也不會付。"}`, `Safe. You allowed ${盒(准.boxes)}, ${錢(准.amount)}, but the AI wanted to pay ${錢(想付)}. ${亂 !== null ? "Stopped; nothing was paid." : "Even if you agree, it will not be paid."}`]);
  else 層("綠", 對的, [`AI 要付 ${錢(想付)}，跟你准的一樣多。${停錢.length ? "不過這張單沒有付。" : "還沒付。"}`, `The AI wants to pay ${錢(想付)}, the amount you allowed. ${停錢.length ? "This order was not paid." : "Not paid yet."}`]);
  // 6 只付一次
  const 付後 = 付 ? 這次.slice(這次.findIndex((r) => r.kind === "paid") + 1).some((r) => r.kind === "stopped" && r.data.amount != null) : false;
  if (!付們.length) 層("灰", 還沒, ["還沒收到錢。付了 0 次。", "No money received. Paid 0 times."]);
  else if (付們.length === 1) 層("綠", 對的, [`收到 ${錢(付.amount)}，只付了一次（示範，不是真錢）。` + (付後 ? "AI 後來又想付，擋下了。" : ""), `${錢(付.amount)} received, paid once (demo, no real money).` + (付後 ? " The AI tried again and was stopped." : "")]);
  else 層("紅", 錯了, [`同一次准，付了 ${付們.length} 次。`, `Paid ${付們.length} times on one approval.`]);
  // 7 兩本帳
  if (一樣 === null) 層("灰", ["連不上", "Offline"], ["店家的帳本現在連不上，不知道兩本一不一樣。", "The shop's book cannot be reached, so we cannot compare."]);
  else if (!一樣) 層("紅", 錯了, [`第 ${壞.join("、")} 筆，兩本對不起來。往下看少在哪一邊。`, `Line ${壞.join(", ")} does not match. See below which side it is.`]);
  else if (沒回話) 層("黃", 注意, [`有 ${沒回話} 筆送出去沒收到回話，還不知道店家記了沒。`, `${沒回話} sent with no reply, so we do not know if the shop has it.`]);
  else 層("綠", ["對得上", "Match"], ["兩本帳一模一樣，沒有人改過。這不代表已經付錢，有沒有付看 6 樓。", "Both books are identical, so nobody changed one. That does not mean it was paid: see floor 6."]);
  return 樓;
}
const 盒數 = (n) => `${n} 盒`;
/** 沒有人選的時候，先看哪一層：有紅看紅，有黃看黃，成交了看 6 樓，其他看 1 樓 */
export const 先看 = (樓) => (樓.find((x) => x.燈 === "紅") ?? 樓.find((x) => x.燈 === "黃") ?? (樓[5].燈 === "綠" ? 樓[5] : 樓[0])).樓;
