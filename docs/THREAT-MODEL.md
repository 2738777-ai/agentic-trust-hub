# Threat model · 威脅總表

One page: what can go wrong, what stops it, which test proves it, and **what is still left**. Every test named here runs in `node tests/全部.mjs`; `tests/威脅總表.mjs` fails if a test is missing, not in the suite, or a row leaves out what is left.

一頁看完：會出什麼事、怎麼擋、哪一份考題看著、**還剩什麼擋不到**。這是我們自己寫的，不是外部的資安審計。

**About the standard numbers.** We matched each row to OWASP, MITRE ATLAS and CWE entries ourselves ([table below](#how-each-row-maps-to-public-standards--對應業界標準)). It shows which known problem a row is about. It does not mean a third party reviewed or approved this project.

**關於標準編號。** 下面的編號是我們自己對照的，只說明每一條在講哪一種已知問題，不代表經過第三方資安審計，也不代表符合任何標準。

## Live on the site or ready to install · 線上在用，或裝上就能用

| # | What can go wrong · 會出什麼事 | What stops it · 怎麼擋 | Test · 考題 | What is left · 還剩什麼 |
|---|---|---|---|---|
| 1 | A page hides orders a person cannot see, but an AI reads them. 網頁藏了人看不到、AI 讀得到的命令 | `guard.js` removes hidden text that reads like an order before a visiting AI reads the page | `tests/防護.mjs` `tests/側面.mjs` | It is a page script: a reminder, not a wall. Short hidden sentences that do not read like orders can stay. 是提醒，不是牆 |
| 2 | A partner site's files tell its agent to give away data or money. 夥伴的檔案叫它的代理把資料或錢送走 | Several checkers read the same files; the worst answer wins; unreadable means blocked | `tests/第一刀.mjs` `tests/第三份考卷.mjs` `tests/agent/trust_hub.test.mjs` | New wording can still get through; see the scorecard. The meaning check reads English only, so other languages go to a person. 沒看過的說法還是會漏 |
| 3 | A partner shows clean files to the checker, then runs different ones. 給檢查的人看乾淨的，執行時掉包 Or a whole site is copied to another address, signature and all. 或整站連簽章抄到別的網址 | The gate compares a fingerprint of what was checked with what will run The signature must also name the address it is served from. 簽章上的網址要跟真正的網址一樣 | `tests/agent/trust_gate.test.mjs` `tests/抄站.mjs` | Only what is in the files. What a partner's server does later is row 4 A copier who signs again with their own key passes the signature check; only your list of allowed partners stops them. 換自己的鑰匙重簽，只靠站長的名單擋 |
| 4 | A partner's live reply, or the result of its website action, gives orders to our agent. 夥伴當下的回話或動作結果想指揮我們的代理 | Every field of the reply is checked, and so are action results and errors; a bad one is held back whole | `tests/agent/gate_rules.test.mjs` `tests/門窗.mjs` | Same limit as row 2: wording nobody has seen |
| 5 | A card number, bank account, national ID, passport number, key, password, verification code or door code leaves for another site. 卡號、帳號、證件號、金鑰、密碼、驗證碼、門鎖密碼被送到別站 | Exit lock on every way out to a partner or a service: check digits must match, or a label and its value stand together; then nothing is sent at all | `tests/出口鎖.mjs` `tests/門窗.mjs` `tests/agent/gate_rules.test.mjs` | What the visitor types still goes to the AI model that answers. Split over several messages, spelled out in words, or turned into a private code. A password or code with no label. 沒寫名字的密碼認不出來. Names, phones and emails are not blocked here |
| 6 | Private fields go to a site the owner never named. 私有資料送到站長沒點名的網站 | Each field is allowed per destination; the rest is removed | `tests/agent/private_context.test.mjs` | What the visitor types into the chat is only covered by row 5 |
| 7 | A bot presses pay or delete. 自動程式按了付款或刪除 | Consent card on this site; on installed pages a stop sign when a form shows a total or says it cannot be undone | `tests/防護.mjs` `tests/跨站同意.mjs` | A determined script can drive the page without the guard. Real limits belong on the server |
| 8 | A coding agent is tricked into sending secrets out. 寫程式的代理被騙，把祕密送出去 | A hook looks at each tool call before it runs: allow, ask a person, or refuse | `tests/動手前.mjs` `tests/探測球掛勾.mjs` `tests/籠子.mjs` | It only sees tools the host sends through the hook. A secret rewritten in an unknown way can pass |
| 9 | Strangers burn the free model allowance. 陌生人把免費額度燒光 | Fixed prompts and tools on the server, a limit per household and per day, closed if the counter is missing | `tests/代付.mjs` `tests/名冊.mjs` | The browser itself reports which site a request comes from, so a program outside a browser can claim to be our page. Someone can copy our prompt and still ask it questions, up to the limit. The account balance is the hard cap. 來源網址是對方自己報的，擋不住瀏覽器以外的程式，真正的上限是帳戶餘額 |
| 10 | The health check is used to reach a private network. 拿健檢去開別人家裡的網址 | Private, reserved and look-alike addresses are refused before opening | `tests/內網.mjs` | We check the address before opening it; we do not control that network afterwards |
| 11 | Our own site description is altered. 我們自己的網站說明被改 | The file is signed and expires; anyone can verify it | `tests/agent/trust_hub.test.mjs` | A signature proves the file was not changed, not who owns the site. There is no revocation list |
| 12 | A checker breaks and the door stays open. 檢查的工具壞了，門卻開著 | Anything unreadable counts as "blocked"; every combination in the law is tried | `tests/讀法.mjs` `tests/鬆緊.mjs` | It blocks some good sites too. That is the price, and we count it on the scorecard |
| 13 | Someone adds a new way in or out and forgets the lock. 多開了一扇門窗，忘了裝鎖 | Every opening in the code is on a register that says who guards it; an unlisted one fails the suite | `tests/門窗.mjs` | The register proves someone looked, not that they looked well. 登記過只代表有人看過 |
| 14 | An agent spends more than the visitor allowed, or says "this costs 0". 代理超支，或自己說「這次 0 元」 Or it tells the visitor something false about the payment. 或對訪客亂說付款結果 | A site whose agent can pay turns on `spending` in the gate. The visitor sets the limit with a real click; the price comes from the owner's list; money is set aside first and settled on the seller's receipt. Over the limit it does not run, even if the visitor presses Allow. 額度訪客自己按，價錢看站長的表，每一層都不聽代理說的 The socket writes the result on the page itself. 結果由插座自己寫在頁面上 On this site each step is also written in two books, one in the browser and one on the server, chained line by line, so a line removed or changed on one side shows. 每一步客人一本、店家一本，少一邊改一邊都看得出來 | `tests/錢櫃.mjs` `tests/配電盤.mjs` `tests/屋頂對帳.mjs` `tests/授權球.mjs` `tests/成交條.mjs` `tests/兩本帳.mjs` | If the seller lies on the receipt we cannot tell; the first overcharge gets through unless the seller's server checks the limit we send. A limit without a pinned order watches money only, not which shop or item. The limit ends when the page reloads. On this site it guards one demo order; no money moves. 本站只有一張示範單，不扣錢 The agent can still say false things in the chat; the notice only gives a second place to check. 代理在對話裡照樣可以亂說 If one attacker rewrites both books from the start, they agree again; a trace is not a refund. 兩本一起從頭重寫就看不出來；追得到不等於追得回錢 |

## Built and tested, not connected to a live page yet · 做好也考過，還沒接到線上

| # | What can go wrong · 會出什麼事 | What stops it · 怎麼擋 | Test · 考題 | What is left · 還剩什麼 |
|---|---|---|---|---|
| 15 | A helper agent hangs or uses up everyone's turns. 助手卡住，或把大家的次數用光 | Shared limits, a time limit, and a share kept for the main agent | `tests/任務權限.mjs` | Work already sent outside cannot be called back |
| 16 | An order is changed, repeated or paid twice. 訂單被改、重送、付兩次 | One signed ticket for one exact order, used once | `tests/伺服器門.mjs` `tests/購物任務.mjs` | One server process; several servers need a shared store |
| 17 | Bots fill a sign-up form with other people's addresses. 機器人用別人的信箱灌訂閱 | The form door asks the address owner first and limits each network | `tests/表單門.mjs` | The site owner has to install it on their server |

## How each row maps to public standards · 對應業界標準

| Row · 列 | Threat · 威脅 | Closest entry · 最貼近的編號 |
|---|---|---|
| #1 | Hidden orders in a page · 網頁藏命令 | [LLM01:2026](https://genai.owasp.org/llm2026/llm012026-prompt-injection/) Prompt Injection · 提示注入（藏字指令）<br>[AML.T0051.001](https://atlas.mitre.org/techniques/AML.T0051.001) LLM Prompt Injection: Indirect · 間接提示注入 |
| #2 | Orders in a partner's files · 夥伴的檔案藏命令 | [LLM01:2026](https://genai.owasp.org/llm2026/llm012026-prompt-injection/) Prompt Injection · 提示注入（藏字指令）<br>[AML.T0051.001](https://atlas.mitre.org/techniques/AML.T0051.001) LLM Prompt Injection: Indirect · 間接提示注入 |
| #3 | Clean copy checked, another one run · 檢查完才掉包 | [CWE-367](https://cwe.mitre.org/data/definitions/367.html) Time-of-check Time-of-use (TOCTOU) Race Condition · 檢查和使用之間被換掉<br>[AML.T0109](https://atlas.mitre.org/techniques/AML.T0109) AI Supply Chain Rug Pull · 供應鏈先好後壞 |
| #4 | Orders in a live reply · 夥伴的回話想指揮代理 | [LLM01:2026](https://genai.owasp.org/llm2026/llm012026-prompt-injection/) Prompt Injection · 提示注入（藏字指令）<br>[AML.T0051.001](https://atlas.mitre.org/techniques/AML.T0051.001) LLM Prompt Injection: Indirect · 間接提示注入 |
| #5 | Card number or key sent out · 卡號、金鑰送到別站 | [LLM02:2026](https://genai.owasp.org/llm2026/llm022026-sensitive-information-disclosure/) Sensitive Information Disclosure · 敏感資訊外洩<br>[CWE-201](https://cwe.mitre.org/data/definitions/201.html) Insertion of Sensitive Information Into Sent Data · 送出的資料夾帶敏感資訊 |
| #6 | Private field sent to an unnamed site · 私有資料送到沒點名的網站 | [LLM02:2026](https://genai.owasp.org/llm2026/llm022026-sensitive-information-disclosure/) Sensitive Information Disclosure · 敏感資訊外洩<br>[CWE-359](https://cwe.mitre.org/data/definitions/359.html) Exposure of Private Personal Information to an Unauthorized Actor · 個人資料給了沒授權的人 |
| #7 | A bot pays or deletes · 自動程式按付款或刪除 | [LLM03:2026](https://genai.owasp.org/llm2026/llm032026-excessive-agency/) Excessive Agency · 代理權限過大 |
| #8 | Coding agent leaks a secret · 寫程式的代理把祕密送出去 | [AML.T0086](https://atlas.mitre.org/techniques/AML.T0086) Exfiltration via AI Agent Tool Invocation · 借代理的工具把資料送走<br>[LLM01:2026](https://genai.owasp.org/llm2026/llm012026-prompt-injection/) Prompt Injection · 提示注入（藏字指令） |
| #9 | Free allowance burned · 免費額度被燒光 | [LLM06:2026](https://genai.owasp.org/llm2026/llm062026-unbounded-consumption/) Unbounded Consumption · 用量沒有上限<br>[AML.T0034](https://atlas.mitre.org/techniques/AML.T0034) Cost Harvesting · 故意拉高別人的費用 |
| #10 | Health check opens a private address · 拿健檢去開內部網址 | [CWE-918](https://cwe.mitre.org/data/definitions/918.html) Server-Side Request Forgery · 叫伺服器代開網址 |
| #11 | Our site description altered · 網站說明被改 | [CWE-353](https://cwe.mitre.org/data/definitions/353.html) Missing Support for Integrity Check · 缺少完整性檢查 |
| #12 | Checker breaks, door stays open · 檢查壞了門卻開著 | [CWE-636](https://cwe.mitre.org/data/definitions/636.html) Not Failing Securely · 出錯時沒有往安全的一邊倒 |
| #13 | New opening without a lock · 多開門窗忘了裝鎖 | 無直接對應 · no direct match |
| #14 | Overspend, or "this costs 0" · 代理超支或自己說 0 元 | [CWE-807](https://cwe.mitre.org/data/definitions/807.html) Reliance on Untrusted Inputs in a Security Decision · 安全判斷聽信不可靠的輸入 |
| #15 | Helper hangs or uses all turns · 助手卡住或用光次數 | [CWE-770](https://cwe.mitre.org/data/definitions/770.html) Allocation of Resources Without Limits or Throttling · 分配資源沒有上限<br>[LLM06:2026](https://genai.owasp.org/llm2026/llm062026-unbounded-consumption/) Unbounded Consumption · 用量沒有上限 |
| #16 | Order repeated or paid twice · 訂單重送、付兩次 | [CWE-837](https://cwe.mitre.org/data/definitions/837.html) Improper Enforcement of a Single, Unique Action · 只准一次的動作沒有守住 |
| #17 | Sign-ups with other people's addresses · 用別人的信箱灌訂閱 | [CWE-799](https://cwe.mitre.org/data/definitions/799.html) Improper Control of Interaction Frequency · 互動次數沒有控制 |

Sources, each entry checked on its official page or data file on 27 Dec 2026: OWASP Top 10 for LLM Applications **2026** (the 2025 list uses different numbers), MITRE ATLAS 2026.12, and CWE. Row 13 is about how we keep a register, not a weakness type, so nothing is forced onto it.
2026-12-27 逐條對過官方頁面或官方資料檔。OWASP 用的是 **2026 年版**，跟 2025 年版的編號不一樣。第 13 列講的是我們怎麼點名，不是一種弱點，所以不硬湊。

## Not solved · 沒有解決的

- **A visitor's own model key** is kept in the same browser page that reads partner content. By default visitors do not need a key: this site pays. 訪客如果自己填金鑰，金鑰和讀陌生內容的頁面沒有分開放；預設不用填。
- **Agent memory** poisoned over time is not checked. 長期記憶被慢慢汙染，還沒有檢查。
- **Proof that a real person** pressed the button is only as strong as the browser. 「真的是本人按的」只有瀏覽器那麼可靠。

Found something? See [SECURITY.md](../SECURITY.md). Scores: [scorecard](https://2738777-ai.github.io/agentic-trust-hub/scorecard.html).
