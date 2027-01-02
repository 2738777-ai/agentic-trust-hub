// Mounts the assistant inside the existing page. Load it with:
//   <script type="module" src="site.js"></script>
// The page needs the mount markup from assistant-section.html.
// 萬用插座：助手的動作只有 order_cakes（示範下單，只記帳）會動東西，所以只有它有確認視窗。確認視窗和同意卡片照官方範本保留。
// Only order_cakes changes anything (a demo order written in two books, no real money), so only it has a confirmation dialog.
const 品名 = { original: ["原味", "Original"], mixed: ["綜合", "Mixed"] };

/**
 * Boots the browser runtime in the page's assistant section.
 *
 * It points the runtime at this folder, so the manifest, network and actions load from
 * the same place as the page. Before each irreversible action, it shows its own
 * confirmation dialog, written for the visitor.
 */
// 評審保留額度（代付服務 worker 規矩 13）：網址帶 ?judge=代碼 時，代碼只記在這個分頁（sessionStorage），
// 從網址拿掉，只加在送給本站代付服務的聊天請求上（不送給夥伴、不送給訪客自己的模型）。沒帶代碼，什麼都不做。
// Judges' reserve allowance: a ?judge= code stays in this tab only and is sent only to this site's own model router.
const JUDGE_ROUTER = "https://trust-hub-llm.2738777.workers.dev";
(() => {
  try {
    const here = new URL(location.href);
    const given = here.searchParams.get("judge");
    if (given && /^[A-Za-z0-9_-]{16,128}$/.test(given)) {
      sessionStorage.setItem("socket-judge-code", given);
      here.searchParams.delete("judge");
      history.replaceState(history.state, "", here);
    }
    const code = sessionStorage.getItem("socket-judge-code");
    if (!code) return;
    const original = globalThis.fetch.bind(globalThis);
    globalThis.fetch = (input, init = {}) => {
      const raw = typeof input === "string" || input instanceof URL ? String(input) : input?.url;
      let target;
      try { target = new URL(raw, location.href); } catch { return original(input, init); }
      if (target.origin !== JUDGE_ROUTER || target.pathname !== "/v1/chat/completions") return original(input, init);
      const headers = new Headers(init.headers ?? (input instanceof Request ? input.headers : undefined));
      headers.set("X-Judge-Code", code);
      return original(input, { ...init, headers });
    };
  } catch { /* 沒有 sessionStorage（無痕或關掉）：照一般額度 */ }
})();

export class AssistantMount {
  /**
   * The first chat message once the visitor has a key: what the assistant can do here.
   */
  static GREETING = {
    en: "I can buy a demo box of pineapple cakes inside a limit you set, run the socket's checkers on the six demo agent websites, ask partner sites for you, explain the law, and audit a proposed law change.",
    zh: "我可以在你准的額度裡買一盒示範鳳梨酥、檢查六個示範網站、幫你問夥伴網站、解釋法典、審查改法典安不安全。",
  };

  /** 畫面是哪種語言就講哪種（web/語言.mjs 會設好 <html lang>），不要中英混在一起。 */
  static say(zh, en) {
    return typeof document !== "undefined" && document.documentElement?.lang === "en" ? en : zh;
  }

  /**
   * The confirmation dialog's words for each irreversible action. Name each button after
   * what it does, so that "Cancel" never has two meanings. With no irreversible action,
   * leave this empty.
   */
  static DIALOGS = {
    order_cakes: {
      get title() { return AssistantMount.say("AI 要下這張單，可以嗎？", "The AI wants to place this order. OK?"); },
      get sentence() { return AssistantMount.differs ? AssistantMount.say("這跟你准的不一樣。你按同意，插座也不會付。", "This is not what you allowed. Even if you agree, the socket will not pay.") : AssistantMount.say("跟你准的一樣。示範付款：只記帳，不扣錢。", "This matches what you allowed. Demo payment: written in the books, no money moves."); },
      get confirm() { return AssistantMount.say("同意下單", "Place the order"); },
      get decline() { return AssistantMount.say("不要", "Do not order"); },
    },
  };

  /** 錢櫃（規矩 23）：價錢和收款人寫在這裡，AI 說的數字不算 */
  static SPENDING = {
    actions: { order_cakes: { cost: (a) => 帳法.價[a.item] * a.boxes, payee: 帳法.收款人, describe: (a) => AssistantMount.orderText(a) } },
    currency: "NT$",
  };
  static gate = null;
  static allowed = null;
  static asked = "";
  static differs = false;
  static wanted = [];   // 准了以後，AI 送到確認視窗的每一張單（最多留 20 張），給七層樓看（web/七層樓.mjs）
  static onWanted = null;
  static orderText({ item, boxes }) { const n = 品名[item] ?? [item, item]; return AssistantMount.say(`${n[0]}鳳梨酥 ${boxes} 盒`, `${n[1]} pineapple cakes, ${boxes} ${boxes === 1 ? "box" : "boxes"}`); }

  /**
   * 訪客按下「准它買」：開額度、釘住整張單、兩本帳各記一筆。店家的帳本記不成，額度馬上收回。
   * event 一定要是真的點擊，插座自己會驗。
   */
  static async allowOrder(event, order) {
    if (!AssistantMount.gate?.spending) throw new Error("gate");
    AssistantMount.gate.spending.allow(帳法.價[order.item] * order.boxes, event, { action: "order_cakes", args: { ...order } });
    AssistantMount.allowed = { ...order };
    AssistantMount.asked = "";
    AssistantMount.wanted = [];
    try { await 記("allow", order); } catch (e) { AssistantMount.allowed = null; AssistantMount.gate.spending.stop(); throw e; }
  }


  /**
   * Boot the runtime and report the result in the status line.
   *
   * :return: The runtime engine, or null when boot failed.
   */
  static async start() {
    const status = document.querySelector("#assistant-status");
    const siteBase = new URL("./", import.meta.url).href;
    try {
      // Load the runtime here, so a missing or broken runtime is reported too.
      const { boot } = await import("./runtime/index.js");
      const booted = await boot("#agent-app", {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      });
      AssistantMount.engine = booted.engine;
      AssistantMount.defaultReview = booted.engine.onActionConfirm;
      booted.engine.onActionConfirm = AssistantMount.review;
      AssistantMount.defaultConsent = booted.engine.onConsent;
      booted.engine.onConsent = AssistantMount.consent;
      AssistantMount.wordTurnErrors(booted.engine);
      // 萬用插座跨站閘門（T4～T6）：用的就是給別人的那一行（gate/trust-hub-gate.js），自己先吃自己的狗糧。
      // 裝不上就不准叫別站（出錯就關門，閘門自己會把 resolveRemote 換成一律拒絕）。
      try {
        const 閘門 = await import("./gate/trust-hub-gate.js");
        AssistantMount.gate = 閘門.install(booted.engine, {
          // T6：沒有點名任何欄位，所以夥伴只收得到訪客問的那句話，私有資料一格都不送。
          privateContext: {},
          // 港口公告欄本來就有簽章：有人把它的簽章拿掉，閘門判拒，不是黃燈
          signedPartners: ["https://trust-hub-llm.2738777.workers.dev/harbor_notice_board"],
          onReport: AssistantMount.gateReport,
          spending: AssistantMount.SPENDING,
        });
        // T6 示範用的私有資料：訪客瀏覽器的語言放在這裡，證明它不會跟著出去（官方介面本來也帶 backend_token 這個示範欄位）
        const 原stream = booted.engine.streamTurn.bind(booted.engine);
        booted.engine.streamTurn = (text, 選項 = {}) => 原stream(text, {
          ...選項, slyData: { ...(選項.slyData || {}), visitor_language: navigator.language || "" },
        });
      } catch (e) {
        booted.engine.resolveRemote = async () => { throw new Error("Universal Socket gate did not load, so partner sites are off. 萬用插座閘門沒有載入，不叫別站。"); };
      }
      // Without a key the chat cannot answer yet. This is the same test as the
      // runtime's "API key required" badge in runtime/ui.js.
      // 本站代付（publisher_funded）時不需要金鑰。The site pays when publisher_funded is on.
      const needsKey = !booted.engine.mockLLM && !booted.engine.publisherFundedLLM
        && (!booted.engine.byokKey || booted.engine.byokKey === "demo");
      status.textContent = needsKey
        ? AssistantMount.say("助手需要 AI 金鑰：在下方「AI model settings」填入。", "The assistant needs your AI provider key. Add it in AI model settings below.")
        : AssistantMount.say("助手已連上這一頁。", "Assistant connected to this page.");
      if (!needsKey) {
        AssistantMount.greet();
      }
      return booted.engine;
    } catch (error) {
      // The page must keep working without the assistant.
      status.textContent = AssistantMount.say("助手載入失敗，頁面其他功能照常可用。", "The assistant could not load. You can still use the page directly.");
      console.error("Assistant startup failed", error);
      return null;
    }
  }

  /**
   * Make the chat show `turnError`'s words when a turn fails. Done from here, by
   * wrapping the engine's stream, so the official runtime files stay unmodified.
   *
   * :param engine: The booted engine.
   */
  static wordTurnErrors(engine) {
    const original = engine.streamTurn;
    engine.streamTurn = function streamTurn(...args) {
      const stream = original.apply(this, args), iterator = stream[Symbol.asyncIterator]();
      // One step at a time: `yield*` would ask the stream for its iterator again and loop.
      stream[Symbol.asyncIterator] = async function* worded() {
        let done = false;
        try {
          for (;;) {
            const step = await iterator.next();
            if (step.done) { done = true; return; }
            yield step.value;
          }
        } catch (err) {
          done = true;
          try { err.message = AssistantMount.turnError(err); } catch { /* keep the runtime's own words */ }
          throw err;
        } finally { if (!done) await iterator.return?.(); }
      };
      return stream;
    };
  }

  /**
   * Word a chat turn that failed. When the AI's reply is cut off (the model service
   * failed or could not be reached), the order may already be written in both books,
   * as happened once on the live site (502, both books at NT$450). So the visitor is
   * told to check the two books before trying again. Other errors keep their own words.
   *
   * :param err: The error that ended the turn.
   * :return: The message to show in the chat.
   */
  static turnError(err) {
    const msg = String(err?.message ?? err ?? "");
    if (err?.name === "AbortError" || /allowance|額度/i.test(msg)) return msg;
    const code = Number(err?.status) || Number(msg.match(/\b(5\d\d)\b/)?.[1]) || 0;
    const cut = code >= 500 || /could not be reached|answered with an error|failed to fetch|networkerror|load failed|timed? ?out|timeout/i.test(msg);
    if (!cut) return msg;
    const tag = code ? ` (${code})` : "";
    return AssistantMount.say(
      `AI 的回覆中斷了${code ? `（${code}）` : ""}。剛才如果有下單，可能已經記進帳本：請先核對「兩本帳」（客人一本、店家一本），再決定要不要重試。`,
      `The AI's reply was cut off${tag}. If an order was placed, it may already be written down: check the two books (the customer's and the shop's) before you try again.`);
  }

  /**
   * Replace the runtime's general first chat message with GREETING. "New chat" keeps the
   * first message, so the greeting stays for the whole visit.
   */
  static greet() {
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (first) {
      first.textContent = AssistantMount.say(AssistantMount.GREETING.zh, AssistantMount.GREETING.en);
    }
  }

  /**
   * Ask the visitor to confirm actions before they run. One of this page's actions listed
   * in DIALOGS gets this page's dialog. Anything else, such as a partner site's action,
   * gets the runtime's own dialog.
   *
   * :param items: The actions waiting for confirmation, each with action, origin, effect
   *   and arguments.
   * :return: True when the visitor confirms.
   * :raises Error: The site's reason, when its own check refuses the action, or when a
   *   chat form bundles one of this page's DIALOGS actions with other actions.
   */
  static async review(items) {
    let confirmed = false;
    const pageOrigin = new URL(document.URL).origin;
    // This page's dialog shows one action with its details and runs the site's own check.
    // A chat form that bundles such an action with others would skip both, so nothing
    // runs.
    if (items.length > 1) {
      for (const item of items) {
        if (item.origin === pageOrigin && Object.hasOwn(AssistantMount.DIALOGS, item.action)) {
          throw new Error(`Nothing ran. "${AssistantMount.DIALOGS[item.action].confirm}" needs its own confirmation, so ask the assistant to do that on its own.`);
        }
      }
    }
    // A partner's action can have the same name as one of this page's. It gets the
    // runtime's dialog, which names the partner's origin, and this page's check never runs.
    const own = items.length === 1 && items[0].origin === pageOrigin;
    if (own && Object.hasOwn(AssistantMount.DIALOGS, items[0].action)) {
      const content = AssistantMount.dialogContent(items[0]);
      if (content.refusal) {
        // A dialog would offer a button that cannot work. The runtime runs nothing
        // and gives the agent this reason as an "Error from tool" message.
        throw new Error(content.refusal);
      }
      confirmed = await new Promise(AssistantMount.openDialog.bind(null, content));
    } else {
      confirmed = await AssistantMount.defaultReview(items);
    }
    AssistantMount.keepFocusInChat();
    return confirmed;
  }

  /**
   * Ask the visitor, with the runtime's consent card, whether to contact a partner site.
   * Focus the card while it waits, then put focus back in the chat.
   *
   * :param info: What the card shows, such as the partner's label and host and the request.
   * :return: The card's answer, unchanged: "allow", "always" or "decline". The runtime
   *   allows the call when this returns nothing.
   */
  static async consent(info) {
    // defaultConsent() adds the card at once. The card has no role, and the stylesheet
    // hides the status line while it waits, so name the card and focus its title.
    const answer = AssistantMount.defaultConsent(info);
    AssistantMount.focusConsentCard();
    const decision = await answer;
    // Answering the card removes its buttons, so focus may fall to the page body.
    AssistantMount.keepFocusInChat();
    // 萬用插座：卡片只准三種答案，其他（空的、拼錯）一律當拒絕。官方把沒回答當允許。
    return AssistantMount.cardAnswer(decision);
  }

  /** 卡片答案在閘門載入前的保守預設：只有明確的允許才算。 */
  static cardAnswer(d) { return d === "allow" || d === "always" ? d : "decline"; }

  /**
   * 萬用插座閘門每判一次，就在狀態列寫一行，讓訪客看得到（T7：擋下要看得到）。
   */
  static gateReport(x) {
    AssistantMount.writeDown(x);
    const status = document.querySelector("#assistant-status");
    if (!status) return;
    const 話 = AssistantMount.say;
    const 送 = x.privateContextSent;
    const 私 = 送
      ? 話(`私有資料：只送出 ${送.join("、") || "（無）"}，其他一律留在這裡。`, ` Private context sent: ${送.join(", ") || "none"}; everything else stays here.`)
      : "";
    status.dataset.decision = x.allowed ? "allowed" : "blocked";
    if (x.reason === "spending") {   // 規矩 23：詳細的寫在成交條和兩本帳
      status.textContent = x.allowed ? 話(`萬用插座：付了 NT$${x.paid?.toLocaleString("en-US")}（示範），兩本帳都記了。`, `Universal Socket: paid NT$${x.paid?.toLocaleString("en-US")} (demo), written in both books.`)
        : 話("萬用插座：這筆付款停下來了。看下面兩本帳。", "Universal Socket stopped this payment. See the two books.");
      return;
    }
    status.textContent = x.allowed
      ? 話(`萬用插座：夥伴 ${x.partner}（${x.host}）判 ${x.decision}，放行。`, `Universal Socket: partner ${x.partner} at ${x.host} is ${x.decision}; allowed to run.`) + 私
      : x.reason === "bait-and-switch"
        ? 話(`萬用插座：夥伴 ${x.partner}（${x.host}）檢查的和要跑的不一樣（掉包），擋下。`, `Universal Socket blocked ${x.partner}: bait-and-switch.`)
        : x.reason === "exit-lock"
          ? 話(`萬用插座：要送給 ${x.host} 的內容裡有卡號、帳號、證號或金鑰，沒有送出。`, `Universal Socket did not send a message to ${x.host}: it held a card, account, ID number or key.`)
        : ["reply", "live-service", "action-result"].includes(x.reason)
          ? 話(`萬用插座：${x.host} 回來的內容像在命令 AI，或要動錢、動個資，先扣住。`, `Universal Socket held back what ${x.host} sent back.`)
        : x.reason === "unreadable"
          ? 話(`萬用插座：讀不到夥伴 ${x.partner}（${x.host}），擋下。`, `Universal Socket could not check ${x.partner}, so it was blocked.`)
          : 話(`萬用插座：夥伴 ${x.partner}（${x.host}）判 ${x.decision}，擋下，它的代理一個都沒跑。`, `Universal Socket blocked ${x.partner} (${x.decision}); none of its agents ran.`);
  }


  /** 插座判了什麼，兩本帳各記一筆。還沒開帳（沒按過「准」）就不記。記不成不影響插座的判決 */
  static writeDown(x) {
    if (!有開()) return;
    const 事 = x.reason === "spending" ? (x.allowed || x.paid !== undefined || /receipt/.test(x.detail ?? "") ? null : ["stopped", { amount: Number.isInteger(x.amount) ? x.amount : null }])
      : ["reply", "live-service", "action-result", "exit-lock"].includes(x.reason) ? ["stopped", { amount: null }]
      : 帳法.夥伴們.includes(x.partner) ? ["asked", { partner: x.partner, verdict: 帳法.判決們.includes(x.decision) ? x.decision : "UNREADABLE", ran: x.allowed === true }] : null;
    if (事?.[0] === "asked") { const 同 = JSON.stringify(事[1]); if (AssistantMount.asked === 同) return; AssistantMount.asked = 同; }   // 同一次買賣，同一個網站同一個判決，閘門會報兩次，只記一筆
    if (事) 記(...事).catch((e) => console.warn("Two books: this event was not written.", e.message));
  }

  /**
   * Name the newest consent card after its title, for screen readers. Move focus to that
   * title when focus is in the chat or on the page body, not from the page's own form.
   */
  static focusConsentCard() {
    const cards = document.querySelectorAll("#ns-msgs .ns-consent");
    const card = cards[cards.length - 1];
    const title = card ? card.querySelector(".ns-consent-title") : null;
    if (!title) {
      return;
    }
    card.setAttribute("role", "group");
    card.setAttribute("aria-label", title.textContent);
    // A visitor typing in the page's own form keeps focus, and their keystrokes.
    const active = document.activeElement;
    if (active && active !== document.body && !active.closest("#agent-app")) {
      return;
    }
    // tabIndex -1 lets the title take focus. Enter cannot activate a title, so a stray
    // Enter answers nothing.
    title.tabIndex = -1;
    title.focus();
  }

  /**
   * Work out what the dialog says for one action: its words from DIALOGS, the readable
   * details and the exact call. This is plain data, so tests can check it.
   *
   * :param item: An action waiting for confirmation, with action, origin, effect and
   *   arguments.
   * :return: The title, sentence, button labels, details, exact call text and the
   *   site's refusal, if any.
   */
  static dialogContent(item) {
    let details = {};
    try {
      details = AssistantMount.reviewDetails(item.action, item.arguments) || {};
    } catch (error) {
      // The dialog then opens the exact call, and the visitor decides.
      console.error("Could not add details to the confirmation dialog", error);
    }
    return {
      ...AssistantMount.DIALOGS[item.action],
      details: details,
      refusal: details.refusal,
      exact: `${item.action} on ${item.origin} (${item.effect})\n${JSON.stringify(item.arguments, null, 2)}`,
    };
  }

  /**
   * Give the readable details of one irreversible action, such as items, total, name,
   * email and what undoing it would cost, from the page's own read-only operations, so
   * no rule is copied here. When the operation's own check refuses the call, return
   * {refusal: reason}, and review() opens no dialog.
   *
   * :param action: The action name.
   * :param args: The action's arguments.
   * :return: Details by label, {refusal: reason}, or {} when the action has none.
   */
  static reviewDetails(action, args) {
    if (action !== "order_cakes") return {};
    const 話 = AssistantMount.say, 准 = AssistantMount.allowed;
    if (!准 || !AssistantMount.gate?.spending?.status().open) return { refusal: "The visitor has not allowed any spending yet. Ask them to press the Allow button above this chat. Nothing was ordered." };
    AssistantMount.differs = 准.item !== args.item || 准.boxes !== args.boxes;
    AssistantMount.wanted = [...AssistantMount.wanted, { item: args.item, boxes: args.boxes, payee: 帳法.收款人 }].slice(-20); AssistantMount.onWanted?.();
    return { [話("AI 要買", "The AI wants")]: AssistantMount.orderText(args), [話("要付", "It costs")]: `NT$${(帳法.價[args.item] * args.boxes).toLocaleString("en-US")}`, [話("付給", "Paid to")]: 帳法.收款人,
      [話("你准的是", "You allowed")]: `${AssistantMount.orderText(准)}${!AssistantMount.differs ? "" : 話("（不一樣！）", " (different!)")}` };
  }

  /**
   * Open the confirmation dialog: a question, a plain sentence, the readable details,
   * the exact call under "Technical details", and two buttons.
   *
   * :param content: What the dialog says, from dialogContent().
   * :param resolve: Receives true when the visitor confirms, and false otherwise.
   */
  static openDialog(content, resolve) {
    const dialog = document.createElement("dialog");
    dialog.className = "assistant-review";
    dialog.setAttribute("aria-labelledby", "assistant-review-title");
    const heading = document.createElement("h2");
    heading.id = "assistant-review-title";
    heading.textContent = content.title;
    // Start on the heading, which Enter cannot activate, so a stray Enter confirms nothing.
    heading.tabIndex = -1;
    heading.autofocus = true;
    const sentence = document.createElement("p");
    sentence.textContent = content.sentence;
    dialog.append(heading, sentence);
    const exact = document.createElement("details");
    const exactLabel = document.createElement("summary");
    exactLabel.textContent = AssistantMount.say("技術細節", "Technical details");
    const exactText = document.createElement("pre");
    exactText.textContent = content.exact;
    exact.append(exactLabel, exactText);
    const entries = Object.entries(content.details);
    if (entries.length) {
      const list = document.createElement("dl");
      for (const [label, value] of entries) {
        const term = document.createElement("dt");
        term.textContent = label;
        const description = document.createElement("dd");
        description.textContent = String(value);
        list.append(term, description);
      }
      dialog.append(list);
    } else {
      // Without readable details, open the exact call, so the visitor still sees it.
      exact.open = true;
    }
    const confirmButton = document.createElement("button");
    confirmButton.textContent = content.confirm;
    confirmButton.addEventListener("click", dialog.close.bind(dialog, "confirm"));
    const declineButton = document.createElement("button");
    declineButton.className = "assistant-decline";
    declineButton.textContent = content.decline;
    declineButton.addEventListener("click", dialog.close.bind(dialog, "decline"));
    // Escape also closes the dialog, without "confirm".
    dialog.addEventListener("close", AssistantMount.finishDialog.bind(null, dialog, resolve));
    dialog.append(exact, confirmButton, declineButton);
    document.body.append(dialog);
    dialog.showModal();
  }

  /**
   * Remove the closed dialog and report the visitor's choice.
   *
   * :param dialog: The dialog that just closed.
   * :param resolve: Receives true when the visitor pressed the confirm button.
   */
  static finishDialog(dialog, resolve) {
    dialog.remove();
    resolve(dialog.returnValue === "confirm");
  }

  /**
   * Put focus back in the chat input when a dialog or the consent card left it on the
   * page body. A chat form disables its controls when it is sent, so focus can fall to
   * the body, and the next Tab would start at the top of the page.
   */
  static keepFocusInChat() {
    if (document.activeElement === document.body || document.activeElement === null) {
      document.querySelector("#ns-input")?.focus();
    }
  }
}

// Boot only in a browser. Node tests import this file to check the dialog's words.
if (typeof window !== "undefined") {
  await AssistantMount.start();
}

// 帳本放最後才寫：健康檢查順著 import 一個一個讀、有檔數上限，要先讀到官方執行程式的同意畫面（import 寫在哪裡，瀏覽器都會先載入）
import { 帳法, 有開, 記 } from "./web/兩本帳.mjs";
