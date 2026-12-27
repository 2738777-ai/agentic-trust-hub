# Threat model · 威脅總表

One page: what can go wrong, what stops it, which test proves it, and **what is still left**. Every test named here runs in `node tests/全部.mjs`; `tests/威脅總表.mjs` fails if a test is missing, not in the suite, or a row leaves out what is left.

一頁看完：會出什麼事、怎麼擋、哪一份考題看著、**還剩什麼擋不到**。這是我們自己寫的，不是外部的資安審計。

## Live on the site or ready to install · 線上在用，或裝上就能用

| # | What can go wrong · 會出什麼事 | What stops it · 怎麼擋 | Test · 考題 | What is left · 還剩什麼 |
|---|---|---|---|---|
| 1 | A page hides orders a person cannot see, but an AI reads them. 網頁藏了人看不到、AI 讀得到的命令 | `guard.js` removes hidden text that reads like an order before a visiting AI reads the page | `tests/防護.mjs` `tests/側面.mjs` | It is a page script: a reminder, not a wall. Short hidden sentences that do not read like orders can stay. 是提醒，不是牆 |
| 2 | A partner site's files tell its agent to give away data or money. 夥伴的檔案叫它的代理把資料或錢送走 | Several checkers read the same files; the worst answer wins; unreadable means blocked | `tests/第一刀.mjs` `tests/第三份考卷.mjs` `tests/agent/trust_hub.test.mjs` | New wording can still get through; see the scorecard. The meaning check reads English only, so other languages go to a person. 沒看過的說法還是會漏 |
| 3 | A partner shows clean files to the checker, then runs different ones. 給檢查的人看乾淨的，執行時掉包 | The gate compares a fingerprint of what was checked with what will run | `tests/agent/trust_gate.test.mjs` | Only what is in the files. What a partner's server does later is row 4 |
| 4 | A partner's live reply, or the result of its website action, gives orders to our agent. 夥伴當下的回話或動作結果想指揮我們的代理 | Every field of the reply is checked, and so are action results and errors; a bad one is held back whole | `tests/agent/gate_rules.test.mjs` `tests/門窗.mjs` | Same limit as row 2: wording nobody has seen |
| 5 | A card number, bank account, national ID or key leaves for another site. 卡號、帳號、身分證字號、金鑰被送到別站 | Exit lock on every way out to a partner or a service: check digits must match, then nothing is sent at all | `tests/出口鎖.mjs` `tests/門窗.mjs` `tests/agent/gate_rules.test.mjs` | What the visitor types still goes to the AI model that answers. Split over several messages, spelled out in words, or turned into a private code. Names, phones and emails are not blocked here |
| 6 | Private fields go to a site the owner never named. 私有資料送到站長沒點名的網站 | Each field is allowed per destination; the rest is removed | `tests/agent/private_context.test.mjs` | What the visitor types into the chat is only covered by row 5 |
| 7 | A bot presses pay or delete. 自動程式按了付款或刪除 | Consent card on this site; on installed pages a stop sign when a form shows a total or says it cannot be undone | `tests/防護.mjs` `tests/跨站同意.mjs` | A determined script can drive the page without the guard. Real limits belong on the server |
| 8 | A coding agent is tricked into sending secrets out. 寫程式的代理被騙，把祕密送出去 | A hook looks at each tool call before it runs: allow, ask a person, or refuse | `tests/動手前.mjs` `tests/探測球掛勾.mjs` `tests/籠子.mjs` | It only sees tools the host sends through the hook. A secret rewritten in an unknown way can pass |
| 9 | Strangers burn the free model allowance. 陌生人把免費額度燒光 | Fixed prompts and tools on the server, a limit per household and per day, closed if the counter is missing | `tests/代付.mjs` `tests/名冊.mjs` | The browser itself reports which site a request comes from, so a program outside a browser can claim to be our page. Someone can copy our prompt and still ask it questions, up to the limit. The account balance is the hard cap. 來源網址是對方自己報的，擋不住瀏覽器以外的程式，真正的上限是帳戶餘額 |
| 10 | The health check is used to reach a private network. 拿健檢去開別人家裡的網址 | Private, reserved and look-alike addresses are refused before opening | `tests/內網.mjs` | We check the address before opening it; we do not control that network afterwards |
| 11 | Our own site description is altered. 我們自己的網站說明被改 | The file is signed and expires; anyone can verify it | `tests/agent/trust_hub.test.mjs` | A signature proves the file was not changed, not who owns the site. There is no revocation list |
| 12 | A checker breaks and the door stays open. 檢查的工具壞了，門卻開著 | Anything unreadable counts as "blocked"; every combination in the law is tried | `tests/讀法.mjs` `tests/鬆緊.mjs` | It blocks some good sites too. That is the price, and we count it on the scorecard |
| 13 | Someone adds a new way in or out and forgets the lock. 多開了一扇門窗，忘了裝鎖 | Every opening in the code is on a register that says who guards it; an unlisted one fails the suite | `tests/門窗.mjs` | The register proves someone looked, not that they looked well. 登記過只代表有人看過 |

## Built and tested, not connected to a live page yet · 做好也考過，還沒接到線上

| # | What can go wrong · 會出什麼事 | What stops it · 怎麼擋 | Test · 考題 | What is left · 還剩什麼 |
|---|---|---|---|---|
| 14 | An agent spends more than it was given, or says "this costs 0". 代理超支，或自己說「這次 0 元」 | Set money aside before acting, settle on the receipt, stop when the books do not match. At every step the answer comes from the owner's list or the receipt, not from the agent; the owner is shown the reserved amount, not the agent's claim. 每一層都不聽代理自己說的 | `tests/配電盤.mjs` `tests/屋頂對帳.mjs` `tests/授權球.mjs` | If the seller lies on the receipt we cannot tell. The books are in memory only |
| 15 | A helper agent hangs or uses up everyone's turns. 助手卡住，或把大家的次數用光 | Shared limits, a time limit, and a share kept for the main agent | `tests/任務權限.mjs` | Work already sent outside cannot be called back |
| 16 | An order is changed, repeated or paid twice. 訂單被改、重送、付兩次 | One signed ticket for one exact order, used once | `tests/伺服器門.mjs` `tests/購物任務.mjs` | One server process; several servers need a shared store |
| 17 | Bots fill a sign-up form with other people's addresses. 機器人用別人的信箱灌訂閱 | The form door asks the address owner first and limits each network | `tests/表單門.mjs` | The site owner has to install it on their server |

## Not solved · 沒有解決的

- **A visitor's own model key** is kept in the same browser page that reads partner content. By default visitors do not need a key: this site pays. 訪客如果自己填金鑰，金鑰和讀陌生內容的頁面沒有分開放；預設不用填。
- **Agent memory** poisoned over time is not checked. 長期記憶被慢慢汙染，還沒有檢查。
- **Proof that a real person** pressed the button is only as strong as the browser. 「真的是本人按的」只有瀏覽器那麼可靠。

Found something? See [SECURITY.md](../SECURITY.md). Scores: [scorecard](https://2738777-ai.github.io/agentic-trust-hub/scorecard.html).
