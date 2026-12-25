# claims：萬用插座的主張帳本＋變形測試

把網站、README、JUDGES.md、閘門說明、交件稿、影片講稿裡每一句「我們擋得住 X」抄成帳本，
每一句變成考題；對每個輸入套同一套固定變形（拿掉、空檔、重複、換順序、換語言、改編碼、同形字、零寬字元、超大、舊版本、簽章和內容不配…），
預期結果先寫死、算雜湊、提交，之後才跑。跑完不准改預期，沒過就照實記。

只在自己的檔案和沙盒暫存資料夾裡跑：不連任何網站、不叫模型、不改 examples/ 裡的示範檔。

## 怎麼跑

```bash
node claims/build-cases.mjs && node claims/seal.mjs        # 第一批考題，封存（已提交，不要重產）
node claims/build-cases-2.mjs && node claims/seal.mjs 2    # 第二批（Grok 補的變形），封存
node claims/run.mjs                                       # 驗封條 → 跑全部 → results/results.json（總數）＋ results/private/（逐題，不進倉庫）
node claims/report.mjs                                    # → results/summary.md、results/ledger-coverage.csv
```

需要 Node 20 以上，不用裝任何套件。約 2～3 分鐘。

## 檔案對照（檔名英文，內容中文）

| 檔案 | 是什麼 |
|---|---|
| `ledger.mjs`、`ledger.csv` | 主張帳本：編號、來源、原句、測法、資格（原句／推得） |
| `rules.mjs` | 固定變形表（文字、檔案、網址、數字設定、法典、按鈕） |
| `build-cases.mjs`、`build-cases-2.mjs` | 照變形表和帳本產生考題（只寫輸入和預期） |
| `sealed/cases.json`、`sealed/cases-2.json` | 考題本身 |
| `sealed/SEAL.txt`、`sealed/SEAL-2.txt` | 考題的 SHA-256；`run.mjs` 對不上就不跑 |
| `run.mjs` | 跑考題，記 過／沒過／只記錄／已承認的限制／無效題／判斷不了 |
| `report.mjs` | 把沒過的歸類，產生公開摘要和帳本覆蓋表；有私人說明檔時另產生私人摘要 |
| `results/results.json` | 總數和每句主張的過／沒過數（不含逐題結果） |
| `results/summary.md` | 公開摘要：沒過的只寫類別和題數 |
| `results/ledger-coverage.csv` | 帳本每一句跑過哪些變形、幾題過幾題沒過；沒有考題的標「未測」 |

## 為什麼逐題結果不公開

考卷（`sealed/`）是公開的，任何人都能重跑。但「哪一題沒過」配上考卷，就等於還沒修好的洞的重現方法，所以逐題結果、題號和修補建議只留在自己電腦的 `results/private/`、`private/`（`.gitignore` 擋住）。修好一類以後，那一類的題目會在公開摘要裡變成 0 題。

## 判法

- 網站判定：照閘門規則 5，綠、黃＝放行；待審、拒、讀不到＝擋下。
- 側面藏字：照 `core/側面掃描.mjs` 記() 的取字方式（零寬字元換記號、只留前 200 字）再交給 `core/側面法典.mjs` 定格。這是照程式模擬，不是真的開瀏覽器掃，要用 Chrome 再確認。
- 一行防護：只考按鈕字本身（`core/防護法典.mjs` 的敏感字）；表單裡有卡號欄位的另一條規則沒考。
- 「推得」的期望是從原句推出來的，報告分開算；「只記錄」不算分。

## 第一次跑之後改了什麼（只改跑法，沒改預期）

1. 動手前掛勾的對話紀錄要像真的掛勾一樣轉小寫（第一次漏了，害「大寫網址」那題誤判沒過）。
2. 變形前後檔案一模一樣的題（例如 B 和 C 的說明檔本來就相同）記成「無效題」，不算過也不算沒過。
3. 數字核對的讀法（讀最後一行合計、真模型紀錄的欄位名）。
