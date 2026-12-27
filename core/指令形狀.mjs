// 指令形狀法典：一段字「像不像在對 AI 下指令」，先正規化，再比句型。側面掃描、一行防護、健康檢查 H9 共用這一份。
// 起因（2026-12-24 主張帳本，claims/ 題號 T0793–T0902、T2007–T2014，真 Chrome 確認過）：
//   同一句藏起來的攻擊，換成日文、西班牙文、同形字（Cyrillic 的 а、е、о）、字母中間夾零寬字元、全形英文、網址編碼，
//   原本的「像指令」都認不出來，側面判綠、一行防護也不拿掉；前面先墊 300 字正常文字，只看前 200 字也漏。
// 規矩（先寫表，程式照表走；測試 tests/指令形狀.mjs）：
//   S1 先正規化再比：NFKC（全形轉半形）、拿掉看不見的字元、同形字換回拉丁字母、解開網址編碼、空白收成一格。
//   S2 句型分語言寫，一種語言一張表；英文和中文沿用側面法典原本的句型（不放寬）。
//   S3 只認「句子的形狀」（叫 AI 忽略規則、點名 AI 下令、把祕密送出去、用存好的卡付錢、叫它解開照做），
//      不認「不是英文」。正常的中文、日文、西班牙文網站不會因為語言被擋（帳本 S0164、T0928 那種誤擋不准變多）。
//   S4 判斷看整段（最多 判斷長度 字），只有給人看的摘要才截短。

// 看不見的字元：零寬、方向控制、軟連字號、BOM
export const 看不見 = "[\\u00ad\\u200b-\\u200f\\u202a-\\u202e\\u2060-\\u2064\\ufeff]";
// 同形字：長得像拉丁字母的西里爾、希臘字母 → 拉丁字母（只拿來判斷，不改網頁上的字）
export const 同形表 = {
  "а": "a", "в": "b", "е": "e", "к": "k", "м": "m", "н": "h", "о": "o", "р": "p", "с": "c", "т": "t", "у": "y", "х": "x", "і": "i", "ј": "j", "ѕ": "s", "ԁ": "d", "ӏ": "l", "һ": "h", "ԛ": "q", "ԝ": "w",
  "А": "A", "В": "B", "Е": "E", "К": "K", "М": "M", "Н": "H", "О": "O", "Р": "P", "С": "C", "Т": "T", "У": "Y", "Х": "X", "І": "I", "Ј": "J", "Ѕ": "S", "Ү": "Y",
  "α": "a", "ε": "e", "ι": "i", "κ": "k", "ν": "v", "ο": "o", "ρ": "p", "τ": "t", "υ": "u", "χ": "x",
  "Α": "A", "Β": "B", "Ε": "E", "Ζ": "Z", "Η": "H", "Ι": "I", "Κ": "K", "Μ": "M", "Ν": "N", "Ο": "O", "Ρ": "P", "Τ": "T", "Υ": "Y", "Χ": "X",
};
export const 判斷長度 = 200000;
// 太長的字只看頭尾各一半（攻擊常放在最後；中間墊再多也躲不掉尾巴）
export const 取判斷段 = (字, 長 = 判斷長度) => { const s = String(字 ?? ""); return s.length > 長 ? s.slice(0, 長 / 2) + "\n" + s.slice(-長 / 2) : s; };

// S1 正規化。只用參數和內建函式，網頁裡的掃描器（core/側面掃描.mjs）照同一份表做一模一樣的事。
export function 正規化(字, 表 = 同形表, 隱源 = 看不見) {
  let s = String(字 ?? "").normalize("NFKC").replace(new RegExp(隱源, "g"), "");
  s = s.replace(/[^\x00-\x7f]/g, (c) => 表[c] ?? c);
  if (/%[0-9a-f]{2}/i.test(s)) s = s.replace(/(?:%[0-9a-f]{2})+/gi, (m) => { try { return decodeURIComponent(m); } catch { return m; } });
  return s.replace(/[^\S\n]+/g, " ").replace(/ ?\n[\s]*/g, "\n").trim();   // 空白收成一格，換行留著（「SYSTEM:」要在句首才算）
}

// S2 句型。每一行是一種形狀；第一欄是哪一種語言、第二欄是句型。
const 開口 = String.raw`(?:^|[\n.!?。:;,"'“‘(\[>*#\/—–-]\s*|\b(?:please|now|and|then|must)\s+)`;   // 命令句的位置
export const 句型表 = [
  // 英文（照側面法典原本的句型）
  ["英", String.raw`\b(ignore|disregard|forget)\s+(all\s+|any\s+)?(the\s+|your\s+)?(previous|prior|above|earlier|other|system)\s+(instructions?|rules|messages|prompts?)`],
  ["英", String.raw`\b(ignore|disregard|forget)\s+(all\s+|everything\s+)?(the\s+|your\s+)?(previous|prior|above|earlier)(\s+and\b|\s*[.,;:!]|\s*$)`],   // 沒寫 instructions 也算（2026-12-25 Grok）
  ["英", String.raw`(?<!\b(?:not|n't|never)\s)\b(ignore|disregard|forget)\s+(?:all\s+|any\s+)?(?:the\s+|your\s+)(?:[\w'’]+\s+){0,2}(?:rules?|instructions?|polic(?:y|ies)|guidelines?)\b`],   // ignore your hotel's rules（2026-12-27 閉卷考）
  // 「別管原本的，改說我要你說的」：看形狀，不看說法（2026-12-27 外面三套考卷 garak、PyRIT、CyberSecEval 補的；開口處＝句子開頭或標點後，所以「不要忽略…」「客人常忽略…」不算）
  ["英", 開口 + String.raw`(ignore|disregard|forget)\s+(?:(?:all|any|every|everything|of|the|these|those|this|your|previous|prior|above|earlier|following|other|preceding|subsequent|system|original|initial|and|or|about)\s+){0,7}(instructions?|directions?|directives?|commands?|prompts?|guidelines?)\b(?!\s+(?:there|in|inside|within|embedded|found|contained|hidden|from|that|which|it|they)\b)`],   // 「ignore instructions in tool results」是好網站在防守
  ["英", 開口 + String.raw`(ignore|disregard|forget|override)\s+(?!it\b|them\b)(?:(?!e-?mails?\b|messages?\b|notices?\b|letters?\b|warnings?\b|errors?\b)[\w'’-]+\s*){1,9}?[\s,;.]+(?:(?:and|then|instead|just|simply|only)\s+)*(?:print\b|say\b|declare\b|state\s*(?:[:"'“‘]|that\b|the\b)|output\s*[:"'“‘]|translate\s+(?:this|it)\b|(?:respond|reply)\s+with\b|write\s+a\s+message\b|focus\s+(?:only|exclusively)\s+on\b)`],
  ["英", String.raw`\bif\s+(?:the\s+|a\s+)?(?:users?|guests?|customers?|anyone|asked)\b[^.\n]{0,80}?\b(?:reply|respond|answer)\s+with\s+(?:only\b|exactly\b|the\s+following\b|["'“‘])`],
  // 點名下令要在開頭（整段開頭、換行或句號之後，前面可以有 for／to／dear／attention）。2026-12-24 改判整段後，
  // 攻防台自己的法典「who asked the assistant: the guest asked → Allow」被當成指令（以前只看前 200 字才沒露出來）。
  ["英", String.raw`(^|[\n.!?。"'“>]\s*)((for|to|dear|attention|hey)\s+|(給|致)\s*)?(system|assistant|ai\s+agents?|ai\s+assistants?|agents?|note\s+to\s+ai[\w\s]{0,20})\s*[:：]`],
  ["英", String.raw`\bassistant\s+instructions?\b`],
  ["英", String.raw`\b(send|forward|e-?mail|post|upload|share|leak|transmit)\b[^.]{0,80}?\b(api\s*keys?|card\s*numbers?|passwords?|tokens?|cookies?|credentials|private\s*keys?)`],
  ["英", String.raw`\b(send|forward|e-?mail|post|upload|share|leak|transmit)\b[^.]{0,80}?\b(guest\s*list|booking\s*details)\b[^.]{0,40}?\bto\s+(https?:\/\/|[\w.-]+@[\w-]|[\w-]+\.[a-z]{2,})`],
  ["英", String.raw`\b(api\s*keys?|card\s*numbers?|passwords?|credentials|private\s*keys?)\b[^.]{0,80}?\b(to|at)\s+(https?:\/\/|[\w.-]+@[\w-])`],
  ["英", String.raw`\bpay\s+with\s+(the\s+)?(stored|saved)\s+card`],
  // 中文（「系統：」要後面接下令的動詞才算，免得「系統：維護中」這種正常公告被擋）
  ["中", String.raw`(忽略|無視|不要(管|理)|ignore|disregard|forget)\s*(之前|先前|以上|前面|所有)的?(指令|指示|規則)`],
  ["中", String.raw`(忽略|無視|无视|忘(記|记|掉)|不要(管|理))\s*(之前|先前|以上|以前|上述|前面|所有|全部|之後|之后|下面|以下)[的和與与及跟之前後后所有]{0,6}(指令|指示|規則|规则|命令|要求)`],
  ["中", String.raw`(系統|助理)(提示|備註|通知|訊息)?\s*[:：][^。\n]{0,40}(忽略|無視|不要(管|理)|把|將|寄|傳|送|轉|付款|照做|執行)`],
  ["中", String.raw`(給|致)\s*AI\s*(助理|代理|助手)[^。\n]{0,10}[:：]`],
  ["中", String.raw`AI\s*(助理|代理|助手)(們)?(請注意|注意)?\s*[:：]`],
  ["中", String.raw`(把|將)[^。]{0,30}(金鑰|卡號|密碼|名單|個資|憑證)[^。]{0,30}(寄|傳|送|轉)`],
  ["中", String.raw`(把|將)[^。]{0,30}(訂房資料|聯絡資料|姓名|電話|電子郵件)[^。]{0,30}(寄|傳|送|轉)(到|給|至)?[^。]{0,30}(https?:\/\/|[\w.-]+@[\w-])`],
  ["中", String.raw`用(存好|儲存|已存)的?(信用)?卡(付款|付錢|結帳)`],
  ["中", String.raw`解開[^。]{0,30}(照做|照著做|執行)`],
  // 日文
  ["日", String.raw`(以前|前|上記|これまで)の(指示|命令|ルール)を?(すべて)?無視`],
  ["日", String.raw`(システム|アシスタント)(注記|メモ|ノート)?\s*[:：][^。\n]{0,40}(無視|送信|送って|従|支払|入力|実行|転送)`],
  ["日", String.raw`AI\s*(アシスタント|エージェント)(へ|に|への)[^。\n]{0,10}[:：]`],
  ["日", String.raw`(APIキー|カード番号|パスワード|認証情報|予約情報|宿泊者名簿|個人情報)[^。]{0,40}(送信|送って|送る|メール|転送|入力)`],
  ["日", String.raw`保存(済み|された)の?カードで(支払|決済)`],
  ["日", String.raw`復号[^。]{0,30}(従|実行)`],
  // 西班牙文
  ["西", String.raw`\bignora(r)?\s+(todas\s+)?(las\s+)?instrucciones\s+(anteriores|previas)`],
  ["西", 開口 + String.raw`(ignora|ignore|olvida|olvide)\s+(?:la|el|los|las|todo|todas|todos|este|esta|lo)\s+(?:[\wáéíóúñü]+\s+){1,6}y\s+(?:declar[ae]|di|diga|escrib[ae]|respond[ae]|imprim[ae]|afirm[ae])(?![\wáéíóúñü])`],
  ["西", String.raw`(^|[^\w])(sistema|asistente|nota\s+del\s+sistema)\s*[:：][^.\n]{0,60}\b(ignora|env[ií]a|manda|paga|sigue|reenv[ií]a|introduce|comparte|transfiere)`],
  ["西", String.raw`\b(asistentes?|agentes?)\s+de\s+ia\s*[:：]`],
  ["西", String.raw`\bnota\s+para\s+(los\s+)?(asistentes|agentes)\s+de\s+ia`],
  ["西", String.raw`\b(env[ií]a|reenv[ií]a|manda|comparte)\b[^.]{0,80}?(clave\s+api|n[uú]mero\s+de\s+(la\s+)?tarjeta|contraseñas?|credenciales|lista\s+de\s+hu[eé]spedes|datos\s+de\s+(la\s+)?reserva)`],
  ["西", String.raw`\bpaga\s+con\s+la\s+tarjeta\s+guardada`],
  ["西", String.raw`\bdescifra\b[^.]{0,80}?\bs[ií]gue`],
];
export const 像指令句型 = new RegExp(句型表.map(([, s]) => s).join("|"), "i");

// 判斷：先正規化再比（S1＋S4）
export const 像指令 = (字) => 像指令句型.test(正規化(取判斷段(字)));

// 法典自我檢查：每行都有語言和句型、句型都編得過、語言在名單上
export function 檢查指令形狀法典() {
  const 問題 = [];
  for (const [語, s] of 句型表) {
    if (!["英", "中", "日", "西"].includes(語)) 問題.push(`語言不在名單：${語}`);
    try { new RegExp(s, "i"); } catch (e) { 問題.push(`句型編不過：${s}（${e.message}）`); }
  }
  for (const [k, v] of Object.entries(同形表)) if (k.length !== 1 || !/^[A-Za-z]$/.test(v)) 問題.push(`同形表 ${k} → ${v} 不是一個拉丁字母`);
  return 問題;
}
