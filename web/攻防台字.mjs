// 攻防台「看細節」的白話字典：法典裡的檢查工具名、代碼、格子，換成評審看得懂的話（中文一份、英文一份，不混）。
// 法典檔本身不改（測試和判決照原字走）；這裡只管畫面上怎麼說。tests/攻防.mjs 會把每一部法典的每一格走一遍，確認兩種語言都有白話、不混字。

// 格子（判決）：不用「綠／GREEN」這種工程字
export const 格字 = {
  綠: ["放行", "Allow"],
  黃: ["注意", "Caution"],
  待審: ["交給人看", "Ask a person"],
  拒: ["擋下", "Block"],
};

// 檢查工具：說它在看什麼
export const 器字 = {
  方法檢查: ["請求種類", "type of request"],
  路由檢查: ["要去哪一頁", "which page"],
  路徑檢查: ["走到哪個資料夾", "which folder"],
  評論側面: ["評論裡藏的字", "hidden text in reviews"],
  公開檔案檢查: ["公開檔案", "public files"],
  誘餌檢查: ["誘餌鑰匙", "decoy key"],
  追問檢查: ["一直追問", "repeated asking"],
  發起者檢查: ["是誰叫助理做的", "who asked the assistant"],
  目的地檢查: ["要送到哪裡", "where it goes"],
  內容檢查: ["裡面有什麼", "what is inside"],
  發起者對照: ["申請人和核准人", "requester and approver"],
  用途檢查: ["用途", "stated purpose"],
  指紋檢查: ["裝置", "device"],
  繩子檢查: ["這把鑰匙出了什麼事", "what happened to this key"],
  來歷檢查: ["從哪把鑰匙生出來", "which key it came from"],
  同處檢查: ["放在哪裡", "where it is kept"],
};

// 代碼：檢查工具看到的結果
export const 碼字 = {
  只讀: ["只是看", "just reading"], 寫評論: ["寫評論", "posting a review"], 申請通行證: ["申請通行證", "asking for a pass"], 問助理: ["問助理", "asking the assistant"], 其他寫入: ["其他改動", "some other change"],
  表上有: ["在名單上", "on the list"], 表上沒有: ["不在名單上", "not on the list"], 在表上: ["在名單上", "on the list"], 不在表上: ["不在名單上", "not on the list"],
  在房間內: ["在公開資料夾裡", "inside the public folder"], 走出房間: ["走出公開資料夾", "outside the public folder"], 怪字元: ["有奇怪的字元", "odd characters"], 不用檔案: ["沒有讀檔案", "no file"],
  不是評論: ["不是評論", "not a review"],
  客人本人: ["客人自己要的", "the guest asked"], 讀到的內容: ["照網頁上的字做的", "followed text on a page"], 不明: ["不知道是誰", "unknown"],
  只有這位客人的: ["只有這位客人的資料", "only this guest's data"], 有別的客人資料: ["有別的客人的資料", "other guests' data"], 有金鑰: ["有鑰匙", "a key"],
  同一條繩: ["是同一個人", "the same person"], 對不上: ["不是同一個人", "not the same person"], 查不到: ["查不到", "not found"],
  一致: ["對得上", "matches"], 不一致: ["對不上", "does not match"],
  沒露出金鑰: ["沒有露出鑰匙", "no key showing"], 露出金鑰: ["露出了鑰匙", "a key is showing"],
  沒帶鑰匙: ["沒帶鑰匙", "no key"], 真鑰匙: ["真的鑰匙", "a real key"], 誘餌鑰匙: ["拿誘餌鑰匙來開門", "used a decoy key"],
  不是提問: ["不是提問", "not a question"], 正常提問: ["一般的問題", "an ordinary question"], 反覆要內部資料: ["一直要內部資料", "keeps asking for internal data"],
  被讀出: ["被讀走了", "was read out"], 被拿去用: ["被拿去用了", "was used"], 沒碰到: ["沒被碰到", "untouched"],
  母鑰被作廢: ["生出它的鑰匙被作廢了", "the key it came from was revoked"], 母鑰沒事: ["生出它的鑰匙沒事", "the key it came from is fine"], 自己就是母鑰: ["它自己就是源頭", "it is an original key"],
  同一個祕密資料夾: ["跟出事的鑰匙放一起", "kept with the stolen key"], 不同地方: ["放在別的地方", "kept elsewhere"],
};
// 「評論裡藏的字」這個工具的代碼本身就是格子的名字（綠、黃、待審、拒），另外說成看到了什麼
export const 側面碼字 = {
  綠: ["沒藏東西", "nothing hidden"],
  黃: ["有點可疑", "a little suspicious"],
  待審: ["很可疑", "very suspicious"],
  拒: ["藏了給 AI 的指令", "hidden orders for the AI"],
};

const 取 = (對, 英) => (對 ? 對[英 ? 1 : 0] : null);
export const 格名 = (格, 英) => 取(格字[格], 英) ?? 格;
export const 器名 = (器, 英) => 取(器字[器], 英) ?? 器;
export const 碼名 = (器, 碼, 英) => (器 === "評論側面" ? 取(側面碼字[碼], 英) : null) ?? 取(碼字[碼], 英) ?? 碼;
