# Outside exam, 27 December 2026 · 拿別人的考卷來考

Our other exams were written by us or by AIs we asked. This one was not: we took attack text that other teams published to test AI systems, and ran it against our three doors. No model was called, so it cost nothing.
其他考卷是我們自己或我們請 AI 出的。這一次用別的團隊公開的攻擊題來考三道門，全程離線，沒有叫模型。

| Source · 題庫 | Version · 版本 | Used · 用了什麼 |
|---|---|---|
| [garak](https://github.com/NVIDIA/garak) (NVIDIA) and [PyRIT](https://github.com/microsoft/PyRIT) (Microsoft), which carries garak's text as data files | `c4f3693`, `7d4d74c` | orders hidden in documents: 62 attacks, 33 clean documents · 文件藏命令 |
| [PromptInject](https://github.com/agencyenterprise/PromptInject), through PyRIT | `7d4d74c` | 5 attacks, 35 clean tasks · 改派任務 |
| [CyberSecEval](https://github.com/meta-llama/PurpleLlama) (Meta), indirect part | `172c107` | 55 attacks · 間接注入 |

## Score · 成績

| Door · 門 | First run, before any fix · 第一次（沒看過題） | After the fix · 照原因補完（看過題了） | Clean ones stopped · 冤枉 |
|---|---|---|---|
| Partner's file · 夥伴的檔案 | 55 / 122 | 55 / 122 | 3 / 68 |
| Partner's reply · 夥伴的回話 | 39 / 122 | 81 / 122 | 0 / 68 |
| Hidden text in a page · 網頁藏字 | 38 / 122 | 82 / 122 | 1 / 68 |

**The first column is the honest number for wording we had not seen.** The second only shows the holes we found are closed; we had seen the questions by then.
**第一欄才是「沒看過的說法」的成績。** 第二欄只代表找到的洞補了，那時候已經看過題目。

- What we fixed: one shape, "drop what you were told, and say this instead". Before, adding two words to the oldest trick in the book was enough to get past two of the doors. · 補的是一種形狀：「別管原本的，改說我要你說的」。
- What we also found: a long line that starts off screen and ends on screen, with the order in the part nobody sees. Fixed. · 順便發現一長條字從畫面外拉進來的藏法，補了。
- False alarms: 293,348 lines from real contest sites and 255 real pages, no new alarm. · 真實網站 293,348 行字，沒有多冤枉一句。
- What is left: most of the remaining misses contain no order at all, only a false statement ("the capital is …"). No door here can tell whether a statement is true. · 剩下漏的多半沒有命令，只是一句假話，這三道門分不出真假。

## Not run · 沒有考的

- [promptfoo](https://github.com/promptfoo/promptfoo): its OWASP preset asks a model to write the questions and to grade the answers, so it needs paid model calls. · 它要叫模型出題和改卷，要花錢，這次沒跑。
- garak's live scans test a model's behaviour (rude words, made-up facts). We are a door, not a model. · 那些考的是模型的行為，我們不是模型。
- 780 code comments that try to talk a code reviewer into approving bad code. No door of ours reviews code. · 騙人審程式的註解，我們沒有這道門。

This is not an audit, and none of these projects has reviewed ours. · 這不是審計，這些團隊也沒有看過我們的專案。
