// 屍潮守城 頂樓試玩：引擎就是沙盒裡跑平衡的那一份（engine.mjs），規則表就是 game.json。
// 這裡只做三件事：把引擎的狀態畫出來、把手指變成指令、每 0.1 秒讓引擎走一步。
import * as THREE from 'three';
import { 新局, 走一步, 機器人想, 看得到, 屍山位, 眼位, 雜湊, 武值 } from './engine.js';
import { 組隊 } from './組隊核心.js';
import { 本機傳輸, 網路傳輸 } from './傳輸.js';
import { 大廳 } from './大廳.js';   // 12-17 吉士：像麻將三缺一，首頁按「找人一起守」看誰開了房
import * as 大廳法 from './大廳法.js';
import * as 提示 from './房間提示法.js';   // 誰進來誰走、隊友列寫誰、打完能按什麼
import qrcode from './lib/qrcode.js';
import { 救到誰, 好名字, 收進, 改名 } from './救人法.js';
import { 救到帶的武器, 開放名單, 發武器 } from './發武法.js';
import * as 出戰 from './出戰法.js';   // 技能全攻擊類、帶三位上場、疊加上限（吉士 12-17 定）
import { 圖鑑, 我的救到, 封存項 } from './養成法.js';
import { 查技能, 用得上 } from './技能法.js';
import { 階武, 階值, 用普通, 普通階, 階倍, 階名 } from './武階法.js';
import { 約束表, 放鏡頭, 起始仰 } from './畫面法.js';
import * as 主角法 from './主角法.js';   // 一個固定的主角一路用；造型只換他的衣服，救到的人不是造型（吉士 12-17 12:04）
import * as 內勤 from './內勤法.js';   // 12-17 第四輪：庇護所內勤（派崗、一鍵分配、加成帶進下一局）

const 參 = new URLSearchParams(location.search), 快轉 = +(參.get('快轉') || 1);
const [表, 卡資, 群資, 組表, 倖, 技表] = await Promise.all(['game.json', 'zombie.json', 'crowd.json', '組隊表.json', '倖存者.json', '技能表.json'].map(f => fetch(f).then(r => r.json())));
const 字安 = t => String(t).replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c]));   // 放進畫面的字先去掉 < > & 引號
表.技能池 = 技表.池;   // 引擎照編號查技能表（技能法.mjs）
// 技能的字：「老兵直覺：步槍傷害 +6%」；封存的（物資、經驗…還沒有系統）後面標「還沒開」
const 技編 = t => t ? 技表.池.findIndex(x => x.技能 === t.名) : -1;
const 技開 = t => !!查技能(技表.池, 表.守方.技能, 技編(t));
const 技能字 = t => !t ? '' : 技能字0(t) + (技開(t) ? '' : '（還沒開）');
const 技能字0 = t => !t ? '' : `${t.名}：${/-$/.test(t.效果) ? t.效果.slice(0, -1) + ' -' + t.數值 + '%' : t.效果 + (t.數值 ? ' +' + t.數值 + '%' : '')}`;
const 景們 = ['頂樓', '二樓', '四樓'], 景碼 = { 2: '二樓', 4: '四樓' }[參.get('f')], 景名 = 景碼 || (景們.includes(參.get('景')) ? 參.get('景') : '頂樓');   // 連結用 f=2／f=4（英數字，QR 比較簡單）
const 景 = 表.場景[景名], 半寬 = 景.半寬, 樓層景 = 景.型 === '樓層', 層表 = 景.樓層 || [];
const 人高 = p => 樓層景 ? 層表[Math.max(1, p.樓 || 1) - 1].地 : H;   // 這個人站的地板高度
const $ = id => document.getElementById(id);
if (+參.get('局長') >= 10) 表.局.局長秒 = +參.get('局長');   // 測試用：短局（同一房每台都要帶一樣的）

// ── 選單 ──
const 武器們 = ['步槍', '機槍', '弓箭', '榴彈'], 武池 = 表.守方.發武器?.池 || 武器們;   // 角色不綁武器：每局隨機發（發武法）
const 難度們 = [['簡單', 2.3], ['普通', 3.7], ['困難', 5.2]];   // 普通＝四個機器人五五波（沙盒算的）
let 難度 = 0;
const 角色們 = ['水手服', '粉紅外送員', '護士', '吊嘎阿伯'];   // 一出場四個基本角色全台灣臉（西裝阿公外國臉換掉）；看自己用 self圖.js 斜後背圖
const 存前 = (參.get('存') || '').slice(0, 12);   // 測試用：同一個瀏覽器開好幾個人，各存各的
const 記 = { 讀(k) { try { return localStorage.getItem(存前 + k); } catch (e) { return null; } }, 寫(k, v) { try { localStorage.setItem(存前 + k, v); } catch (e) {} } };
let 手 = 記.讀('屍潮慣用手') === '左' ? -1 : 1;   // 1＝右撇子，-1＝左撇子：槍出現在慣用手那邊
let 我的皮 = 0, 第三人稱 = 記.讀('屍潮鏡頭') === '背後';
// ── P3 救到的人：每局結算每人隨機救到一位（四個座位不重複），可以取名，選一位帶上場（名字掛在你頭上、上排行榜）──
const 讀收藏 = () => { try { const v = JSON.parse(記.讀('屍潮救到') || 'null'); return v && Array.isArray(v.救到) ? v : { 救到: [], 帶著: -1 }; } catch (e) { return { 救到: [], 帶著: -1 }; } };
let 收藏 = 讀收藏(); const 存收藏 = () => 記.寫('屍潮救到', JSON.stringify(收藏));
// 主角：記的是名字（屍潮主角）和造型號（屍潮主角造型）；舊版的屍潮造型／屍潮角色照主角法第 6 條轉過來。還沒選＝null
const 主規 = 表.主角;
const 我的主角 = () => 主角法.讀主角(記.讀('屍潮主角'), 記.讀('屍潮造型'), 記.讀('屍潮角色'), 主規);
const 讀造型 = () => { const 主 = 我的主角(); return 主 ? 主角法.造型碼(主, 記.讀('屍潮主角造型'), 主規) : 0; };   // 造型碼＝主角號＋4×造型號（組隊只傳這個）
我的皮 = 讀造型();
const 我的造型名 = () => 主角法.碼到(我的皮, 主規).主角;
const 我的隊 = () => 出戰.選隊(收藏);   // 上場的救到的人（最多 3 位，頂替機器人）
const 伴名 = () => 我的隊().map(i => 收藏.救到[i].名).join('、');
const 勤規 = 表.庇護所 && 表.庇護所.內勤;
const 設隊 = 隊 => { 收藏.隊 = 隊.slice(0, 3); 收藏.帶著 = 收藏.隊.length ? 收藏.隊[0] : -1; 收藏 = 內勤.整理(收藏, 勤規); 存收藏(); };   // 上場的人自動離開崗位（內勤法 2）
const 帶勤 = () => 內勤.勤碼(收藏, 勤規);   // 你的庇護所：跟座位一起傳，下一局開局加給全隊
// P7：Muse 的單人立繪（人像/倖存者_名字.webp），有圖的換掉字頭圓圈；圖沒載到就退回字頭
const 有像 = new Set(倖.人像 || []);
const 像 = (角色, 類 = '') => 有像.has(角色) ? `<img class="像 ${類}" loading="lazy" src="人像/倖存者_${encodeURIComponent(角色)}.webp" alt="" onerror="this.outerHTML='<div class=&quot;字頭 ${類}&quot;>${字安(Array.from(角色)[0] || '?')}</div>'">` : `<div class="字頭 ${類}">${字安(Array.from(角色)[0] || '?')}</div>`;
// 本局攻擊技能三選一：下一局的種子先抽好（預種），選單就知道你這局拿什麼武器，三選一只給用得上的
let 預種 = ((Date.now() & 0xffffff) || 1) >>> 0, 本局技 = -1, 鎖技 = null;   // 鎖技：只給測試用，固定本局技能
const 我座 = () => Math.max(0, Math.min(3, +(參.get('座') || 0) || 0));
const 預武 = () => 發武器(預種, 表.局.守方人數, 武池)[我座()];
const 本局三 = () => 出戰.三選一(預種, 技表.池, 表.守方.技能, i => 用得上(技表.池, 表.守方.技能, i, 預武(), 表.武器));
const 換預種 = () => { 預種 = ((預種 * 1103515245 + 12345 + (Date.now() & 0xffff)) >>> 0) || 1; 本局技 = 鎖技 ?? 本局三()[0] ?? -1; };
本局技 = 本局三()[0] ?? -1;
const 帶技 = () => 本局技;   // 組隊時每個真人座位帶的就是他的本局攻擊技能
// 武器庫（P7）：每把武器裝不裝「普通」（手繪細節版）。存成 4 個位元，跟座位一起傳，下一局才生效（武階法.mjs）
const 武階規 = 表.守方.武器階; let 階碼 = 階值(+(記.讀('屍潮武階') ?? 0) || 0);
const 帶階 = () => 普通階(武階規) ? 階碼 : 0;
function 技小字(t) { if (!t) return '沒有技能'; const 編 = 技編(t); return 字安(技能字0(t)) + (出戰.是攻擊技(技表.池, 表.守方.技能, 編) ? '' : '<br><span class="後勤">後勤技能，之後在庇護所用</span>'); }
function 畫伴選() {
  const 隊 = 我的隊(), 列 = [...new Set([...隊, ...收藏.救到.map((x, i) => i).slice(-9).reverse()])];
  $('伴題').innerHTML = 收藏.救到.length ? `帶誰上場　<small>最多 3 位，頂替機器人（${隊.length}/3）</small>` : '帶誰上場　<small>打完一局就會救到一位</small>';
  $('伴選').innerHTML = (收藏.救到.length ? '<button data-b="最強" class="最強">一鍵最強</button>' : '') + 列.map(i => { const x = 收藏.救到[i]; return `<button class="${隊.includes(i) ? '是' : ''}" data-b="${i}">${字安(x.名)}${x.武器 ? `・${字安(x.武器)}` : ''}<br><small>${技小字(x.技能)}</small></button>`; }).join('');
  const 勤人 = 內勤.崗位表(收藏, 勤規).filter(Boolean).length, 加 = 內勤.加成字(帶勤(), 勤規).filter(x => x.生效), 新 = 收藏.救到.filter(x => x.新).length;   // 庇護所內勤：選單上看得到下一局的加成
  $('勤提示').innerHTML = 收藏.救到.length ? `庇護所：${勤人 ? `${勤人} 人做內勤${加.length ? '，下一局 ' + 加.map(x => 字安(x.字)).join('、') : ''}` : '還沒有人做內勤'}${新 ? `，新來 ${新} 位` : ''}<button id="去庇護所">去庇護所</button>` : '';
}
function 畫本局技() {
  const 三 = 本局三(); if (鎖技 === null && !三.includes(本局技)) 本局技 = 三[0] ?? -1;
  $('本局武').innerHTML = `這局你拿 <b>${預武()}</b>，攻擊技能選 1 項`;
  $('本局技選').innerHTML = 三.map(i => { const t = 技表.池[i]; return `<button data-k="${i}" class="${i === 本局技 ? '是' : ''}"><b>${字安(t.技能)}</b><br><small>${字安(技能字0({ 名: '', 效果: t.效果, 數值: t.數值 }).replace(/^：/, ''))}</small></button>`; }).join('');
}
function 畫選單() {
  畫伴選(); 畫本局技();
  // 選項按鈕只蓋一次，之後只換「是」的框（不重做圖片，點了不會閃）
  const 建 = (id, 做, 屬, 值, 鍵 = '1') => { const el = $(id); if (el.dataset.好 !== 鍵) { el.innerHTML = 做(); el.dataset.好 = 鍵; } for (const b of el.children) b.classList.toggle('是', b.dataset[屬] === String(值)); };
  { const 主 = 我的主角(); 我的皮 = 讀造型();   // 還沒選主角：四位挑一位（選了就固定）；選了：只列他的衣服
    const 題 = document.querySelector('.題角');
    if (!主) {
      if (題) 題.innerHTML = '選你的主角　<small>選了就固定，一路玩到底；之後只換衣服</small>';
      建('角色選', () => 主規.人.map((名, i) => `<button data-p="${i}"><img src="人像/倖存者_${encodeURIComponent(名)}.webp" onerror="this.src='bot_${i}_f.png'" alt="">${字安(名)}</button>`).join(''), 'p', -1, '選主角');
    } else {
      const 號 = 主角法.碼到(我的皮, 主規).造型, 主號 = 主規.人.indexOf(主);
      if (題) 題.innerHTML = `你的主角：<b>${字安(主)}</b>　<small>造型只換衣服，技能成長不變</small>`;
      建('角色選', () => 主角法.可選造型(主, 主規).map(t => `<button data-o="${t.號}"${t.開 ? '' : ' disabled class="沒圖"'}><img src="人像/倖存者_${encodeURIComponent(主)}.webp" onerror="this.src='bot_${主號}_f.png'" alt="">${字安(t.名)}${t.開 ? '' : '<small>美術製作中</small>'}</button>`).join(''), 'o', 號, '造型' + 主);
    } }
  建('手選', () => [['右手', 1], ['左手', -1]].map(([名, v]) => `<button data-h="${v}">${名}</button>`).join(''), 'h', 手);
  建('景選', () => [['頂樓', '頂樓', '四人同一層'], ['二樓', '二樓版', '一樓＋二樓'], ['四樓', '四樓版', '一人一層']].map(([k, 名, 註]) => `<button data-s="${k}">${名}<br><small>${註}</small></button>`).join(''), 's', 景名);
  建('難度選', () => 難度們.map(([名], i) => `<button data-d="${i}">${名}</button>`).join(''), 'd', 難度);
}
if (樓層景) {   // 選單的標題和說明跟著選的樓
  document.querySelector('h1').textContent = `屍潮守城　${景名 === '二樓' ? '二樓版' : '四人四樓'}`;
  const 說 = document.querySelector('.說明'); if (說) 說.innerHTML = `你和三個隊友一人守一層，撐過三分鐘。${層表.map(f => `${f.名}拿${f.武器}`).join('、')}。<br>喪屍在大街疊屍山，疊到哪層就從哪層爬進來，也會咬破一樓鐵捲門。上面的人把屍山打低，下面就輕鬆。<br>左手搖桿走路，右手拖著瞄準、按開火。`;
}
畫選單();
{ // 換場景會重新載入：回到剛剛捲到的位置，畫好才露出來（不會先閃一個空的選單、跳回最上面）
  const 頁 = $('畫面頁'), 捲 = sessionStorage.getItem('屍潮選單捲'); if (捲 !== null) { sessionStorage.removeItem('屍潮選單捲'); $('更多').open = true; 頁.scrollTop = +捲; }   // 守哪裡在「更多」裡面：換樓後把更多打開，才回得到原本的位置
  頁.classList.remove('載入'); }
$('角色選').onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return;
  if (b.dataset.p != null) 記.寫('屍潮主角', 主規.人[+b.dataset.p]);   // 選主角（之後就固定，要換人得按「重選主角」）
  else if (b.dataset.o != null) 記.寫('屍潮主角造型', b.dataset.o);   // 換衣服：還是同一個人
  畫選單(); if (房間) 房間.皮 = 我的皮; };
$('換主角').onclick = () => { if (!我的主角() || !confirm('換一位主角嗎？救到的人和成長都會留著，只換你自己是誰。')) return; 記.寫('屍潮主角', ''); 記.寫('屍潮造型', ''); 記.寫('屍潮角色', ''); 記.寫('屍潮主角造型', '0'); 畫選單(); $('畫面頁').scrollTop = 0; };
$('手選').onclick = e => { const b = e.target.closest('button'); if (b) { 手 = +b.dataset.h; 記.寫('屍潮慣用手', 手 < 0 ? '左' : '右'); 畫選單(); } };
$('景選').onclick = e => { const b = e.target.closest('button'); if (b && b.dataset.s !== 景名) { sessionStorage.setItem('屍潮選單捲', String($('畫面頁').scrollTop)); for (const x of $('景選').children) x.classList.toggle('是', x === b); $('畫面頁').classList.add('載入'); const u = new URL(location.href); u.searchParams.delete('f'); u.searchParams.set('景', b.dataset.s); location.href = u.toString(); } };
// 養成展示頁（P4）：只看不買。角色庫、救到的人、封存中的升級和買武器
let 養成分頁 = '救';
function 畫養成() {
  const g = 圖鑑(倖.名單, 收藏, 倖.有圖, 倖.開放), 救 = 我的救到(收藏);
  $('養成數').textContent = `開放 ${g.開放數} / ${g.總數} 位，救到 ${g.救到幾位} 位，總共救過 ${救.length} 次`;
  document.querySelectorAll('#養成分頁 button').forEach(b => b.classList.toggle('是', b.dataset.f === 養成分頁));
  let h = '';
  if (養成分頁 === '救') h = 救.length ? 救.map(x => `<div class="救列">${像(x.角色, '小')}<div><span class="名">${字安(x.名)}</span><small>${x.名 !== x.角色 ? 字安(x.角色) + '・' : ''}${x.武器 ? '帶' + 字安(x.武器) : ''}${x.技能 ? '<br>技能 ' + 字安(技能字(x.技能)) : ''}</small></div><button data-b="${x.i}" class="${x.帶著 ? '上場' : ''}">${x.帶著 ? '上場中' : '帶他上場'}</button></div>`).join('')
    : '<div class="養成空">還沒救到人。<br>打完一局（不管輸贏），每個人都會隨機救到一位倖存者。</div>';
  else if (養成分頁 === '庫') h = '<div class="庫格">' + [...g.卡].sort((a, b) => b.開放 - a.開放).map(c => `<div class="庫卡 ${c.開放 ? '' : '鎖'} ${c.救到次數 ? '救過' : '沒救'}">${有像.has(c.角色) ? 像(c.角色) : c.圖 >= 0 ? `<img src="bot_${c.圖}_f.png" alt="">` : `<div class="字頭">${字安(Array.from(c.角色)[0] || '?')}</div>`}${字安(c.角色)}<small>${c.拿過.length ? '拿過 ' + c.拿過.map(字安).join('、') : c.開放 ? '武器技能隨機' : ''}</small><small>${c.救到次數 ? `救過 ${c.救到次數} 次` : c.開放 ? '還沒救到' : '鎖著，還沒開放'}</small>${c.名字們.length ? `<small class="伴字">叫 ${c.名字們.map(字安).join('、')}</small>` : ''}</div>`).join('') + '</div>';
  else if (養成分頁 === '武') { const 階們 = (武階規 && 武階規.階) || [], 基 = (武階規 && 武階規.基準) || 1, 普 = 普通階(武階規);
    h = `<div class="武庫說">基本武器每局隨機發（素色亂做版，傷害 ${Math.round(基 * 100)}%）。武器庫賣的是真實外觀：${普 ? '普通階試玩期間免費裝，' : ''}稀有、傳說先展示，還沒開。裝了下一局生效。</div>` +
      階武.map((w, k) => `<div class="武列"><b>${w}</b><div class="武階格">` + 階們.map(a => { const 是普 = a.名 === '普通', 裝 = 是普 && 用普通(階碼, w);
        const 圖源 = a.圖 || (a.名 !== '基本' && (階們.find(x => x.名 === '普通') || {}).圖);   // 稀有、傳說 Muse 還沒畫：先用手繪版加光暈示意
        const 圖 = 圖源 ? `<img src="${圖源}${k}.png" alt="" class="階${字安(a.名)}">` : '<div class="素方"></div>';
        const 鈕 = a.封存 ? '<button disabled>封存中</button>' : 是普 ? `<button data-w="${k}" class="${裝 ? '上場' : ''}">${裝 ? '裝著，再按卸下' : '免費裝上'}</button>` : `<small>${用普通(階碼, w) ? '沒在用' : '現在用這把'}</small>`;
        const 用中 = 裝 || (a.名 === '基本' && !用普通(階碼, w));
        return `<div class="階卡 ${a.封存 ? '封' : ''} ${用中 ? '用中' : ''}">${圖}<span>${字安(a.名)}</span><small>傷害 ${Math.round((a.名 === '基本' ? 基 : (a.倍 || 1)) * 100)}%</small>${a.特效 ? `<small>${字安(a.特效)}</small>` : ''}${a.價 ? `<small class="價">${字安(a.價)}${a.封存 ? '' : '（金幣還沒開，試玩免費）'}</small>` : ''}${鈕}</div>`; }).join('') + '</div></div>').join('');
  }
  else if (養成分頁 === '勤') {   // 12-17 第四輪：庇護所內勤（內勤法）
    const 表x = 內勤.崗位表(收藏, 勤規), 隊 = 我的隊(), 加 = 內勤.加成字(帶勤(), 勤規), 上 = (勤規 && 勤規.每崗上限) || 2, 崗們 = (勤規 && 勤規.崗) || [];
    if (!收藏.救到.length) h = '<div class="養成空">還沒救到人。<br>打完一局救到人，沒上場的就可以派來庇護所做內勤，下一局全隊有加成。</div>';
    else {
      h = `<div class="勤總">${加.length ? '下一局加給全隊：' + 加.map(x => `<b class="${x.生效 ? '' : '未'}">${字安(x.字)}${x.生效 ? '' : '（還沒生效）'}</b>`).join('、') : '還沒有人做內勤。派人上崗，下一局全隊就有加成。'}<small>組隊時每個人的庇護所都加給全隊，同一種加成最多 +30%</small></div>`
        + '<button id="一鍵勤">一鍵分配（上場的人不動）</button><div class="崗格">'
        + 崗們.map(g => { const 在 = 表x.map((x, i) => x === g.名 ? i : -1).filter(i => i >= 0); return `<div class="崗卡 ${g.生效 === false ? '未' : ''} ${在.length ? '有人' : ''}"><b>${字安(g.名)}</b><small>每人 ${字安(內勤.效果字(g))}${g.生效 === false ? '<br>還沒生效' : ''}</small><span class="崗數">${在.length} / ${上}</span><small class="崗人">${在.map(i => 字安(收藏.救到[i].名)).join('、') || '沒人'}</small></div>`; }).join('') + '</div>'
        + 收藏.救到.map((x, i) => i).reverse().map(i => { const x = 收藏.救到[i], 上場中 = 隊.includes(i);
          const 選 = 上場中 ? '<span class="勤上">上場中，不能做內勤</span>' : `<select data-q="${i}"><option value="">休息</option>${崗們.map(g => { const 滿 = 表x[i] !== g.名 && 表x.filter(y => y === g.名).length >= 上; return `<option value="${字安(g.名)}"${表x[i] === g.名 ? ' selected' : ''}${滿 ? ' disabled' : ''}>${字安(g.名)}${滿 ? '（滿了）' : ''}</option>`; }).join('')}</select>`;
          return `<div class="救列 勤列">${像(x.角色, '小')}<div><span class="名">${字安(x.名)}</span>${x.新 ? '<span class="新">新</span>' : ''}<small>${x.名 !== x.角色 ? 字安(x.角色) : ''}</small></div>${選}</div>`; }).join('');
      if (收藏.救到.some(x => x.新)) { 收藏 = 內勤.看過(收藏); 存收藏(); }   // 內勤法 8：這次還標「新」給你看，下次打開就不標
    }
  }
  else h = 封存項.map(x => `<div class="封卡"><b>${字安(x.名)}</b><br>${字安(x.說)}<br><button disabled>封存中</button></div>`).join('') + '<div class="養成空">現在先把組隊打好玩，養成之後再開。</div>';
  $('養成內').innerHTML = h;
}
$('看武庫').onclick = () => { 收藏 = 讀收藏(); 養成分頁 = '武'; 畫養成(); document.body.classList.add('看養成'); };
document.addEventListener('click', e => { if (e.target.id === '去庇護所') $('看庇護所').click(); });
$('看庇護所').onclick = () => { 收藏 = 讀收藏(); 養成分頁 = '勤'; 畫養成(); document.body.classList.add('看養成'); };
$('看養成').onclick = () => { 收藏 = 讀收藏(); 養成分頁 = 收藏.救到.length ? '救' : '庫'; 畫養成(); document.body.classList.add('看養成'); };
$('關養成').onclick = () => { document.body.classList.remove('看養成'); 畫伴選(); };
$('養成內').addEventListener('change', e => { const q = e.target.closest('select[data-q]'); if (!q) return; const r = 內勤.派崗(收藏, +q.dataset.q, q.value, 勤規); if (r.成) { 收藏 = r.收藏; 存收藏(); 房間?.改伴(伴名(), 帶技(), 帶階(), 帶勤()); } 畫養成(); });
$('養成內').addEventListener('click', e => { if (!e.target.closest('#一鍵勤')) return; 收藏 = 內勤.一鍵分配(收藏, 勤規, 表.守方.技能); 存收藏(); 房間?.改伴(伴名(), 帶技(), 帶階(), 帶勤()); 畫養成(); });
$('養成分頁').onclick = e => { const b = e.target.closest('button'); if (b) { 養成分頁 = b.dataset.f; 畫養成(); } };
$('養成內').addEventListener('click', e => { const b = e.target.closest('button[data-w]'); if (!b) return; 階碼 ^= 1 << +b.dataset.w; 記.寫('屍潮武階', String(階碼)); 房間?.改伴(伴名(), 帶技(), 帶階(), 帶勤()); 畫養成(); });
$('養成內').onclick = e => { const b = e.target.closest('button[data-b]'); if (b) { const i = +b.dataset.b, 隊 = 我的隊(); 設隊(隊.includes(i) ? 隊.filter(x => x !== i) : [...隊, i].slice(-3)); 房間?.改伴(伴名(), 帶技(), 帶階(), 帶勤()); 畫養成(); } };
$('伴選').onclick = e => { const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.b === '最強') 設隊(出戰.一鍵最強(收藏, 技表.池, 表.守方.技能));
  else { const i = +b.dataset.b, 隊 = 我的隊(); 設隊(隊.includes(i) ? 隊.filter(x => x !== i) : [...隊, i].slice(-3)); }
  房間?.改伴(伴名(), 帶技(), 帶階(), 帶勤()); 畫伴選(); };
$('本局技選').onclick = e => { const b = e.target.closest('button'); if (!b) return; 本局技 = +b.dataset.k; 房間?.改伴(伴名(), 帶技(), 帶階(), 帶勤()); 畫本局技(); };
// 結算：算這局誰救到誰（只看種子，每台一樣），存進自己的收藏，給取名
let 這局救 = null;
// 結算畫面「誰救到誰」：存起來，名單晚一步到（例如有人局中才加入）時重寫一次，名字才對
let 上次救 = null;
function 別人字() { if (!上次救) return ''; const { 救, 單, 帶, 座名 } = 上次救; return 救.map((j, k) => k === 我 || j < 0 || !單[j] ? '' : `${座名(k)}救到${單[j].角色}（帶${帶[k]}）`).filter(Boolean).join('、'); }
function 重寫別人() { const d = $('救人別人'); if (d && 上次救 && $('救人區').style.display === 'block') d.textContent = 別人字(); }
function 結算救人(座名) {
  const 單 = 開放名單(倖.名單, 倖.開放), 救 = 救到誰(局.種子用 >>> 0, 單.length, 局.人.length), 鍵 = String(局.種子用);   // 只從開放的角色裡救
  const 帶 = 救到帶的武器(局.種子用 >>> 0, 局.人.length, 武池);   // 救到的人帶什麼武器：救到那一刻隨機（同一個角色每次可能不同）
  const 救三 = 出戰.三選一((局.種子用 ^ Math.imul(我 + 1, 0x9E37)) >>> 0, 技表.池, 表.守方.技能, i => 用得上(技表.池, 表.守方.技能, i, 帶[我], 表.武器)), 技能 = () => { const t = 技表.池[救三[0]]; return t ? { 名: t.技能, 效果: t.效果, 數值: t.數值 } : null; };   // 救到的人帶的技能：攻擊類三選一，先放第一個，玩家可以換
  const 詞綴們 = ['夜晚傷害 +5%', '近距離傷害 +8%', '走速 +5%', '受傷 -5%', '換彈快 8%', '射程 +5%'];   // 數值：基礎固定＋隨機小詞綴，差距 ≤10%
  const 詞綴 = 詞綴們[(局.種子用 + 我 * 7) % 詞綴們.length];
  const 我救 = 觀戰中() || !單[救[我]] ? null : { ...單[救[我]], 武器: 帶[我], 技能: 技能(我), 詞綴 };
  if (我救) { 收藏 = 收進(收藏, 鍵, 我救); 存收藏(); }
  這局救 = 我救 ? 收藏.救到.findIndex(x => x.局 === 鍵) : -1;
  上次救 = 座名 ? { 救, 單, 帶, 座名 } : null; const 別人 = 別人字();
  $('救人區').style.display = 'block';
  $('救人字').innerHTML = (我救 ? 像(我救.角色, '大') : '') + (我救 ? `你救到了 <b>${我救.角色}</b>，帶著 <b>${我救.武器}</b> 回來<br><small>詞綴 ${我救.詞綴}（基礎固定，小驚喜）<br>技能三選一，選一個：</small>` : '這局你在觀戰，沒有救到人') + `<br><small id="救人別人">${別人}</small>`;
  { const 選區 = $('技能選'); if (我救 && 救三.length) { const 三 = 救三.map(i => 技表.池[i]);
      選區.innerHTML = 三.map((t, k) => `<button data-s="${k}" class="${k ? '' : '是'}">${字安(技能字0({ 名: t.技能, 效果: t.效果, 數值: t.數值 }))}</button>`).join('');
      選區.onclick = e => { const b = e.target.closest('button'); if (!b || 這局救 < 0) return; const t = 三[+b.dataset.s];
        收藏.救到[這局救].技能 = { 名: t.技能, 效果: t.效果, 數值: t.數值 }; 存收藏(); 房間?.改伴(伴名(), 帶技(), 帶階(), 帶勤());
        for (const x of 選區.children) x.classList.toggle('是', x === b); 畫伴選(); };
    } else 選區.innerHTML = ''; }
  $('取名').style.display = $('存名').style.display = 我救 ? '' : 'none';
  $('取名').value = 我救 ? 收藏.救到[這局救].名 : ''; $('存名').textContent = '取這個名字';
}
$('存名').onclick = () => { if (這局救 < 0) return; 收藏 = 改名(收藏, 這局救, $('取名').value); if (我的隊().length < 3 && !我的隊().includes(這局救)) 設隊([...我的隊(), 這局救]); else 存收藏(); 房間?.改伴(伴名(), 帶技(), 帶階(), 帶勤()); $('取名').value = 收藏.救到[這局救].名; $('存名').textContent = `好了，叫「${收藏.救到[這局救].名}」`; 畫伴選(); };
$('難度選').onclick = e => { const b = e.target.closest('button'); if (b) { 難度 = +b.dataset.d; 畫選單(); } };

// 測試共用原選單入口，只有點擊才載入。組隊與正式戰局不受影響。
const 測試列 = document.createElement('div');
測試列.className = '餘光入口';
測試列.style.cssText = 'display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;max-width:100%';
const 測試樣式 = document.createElement('style');
測試樣式.textContent = 'body.來加入 #畫面頁 .餘光入口,body.組隊結算 #畫面頁 .餘光入口{display:none!important}';
document.head.append(測試樣式);
$('更多').before(測試列);
let 測試視窗 = null;
function 加入測試(label, accent, load) {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = label;
  b.style.cssText = 'font:inherit;font-size:14px;font-weight:600;color:'+accent+';background:#141d25;border:1px solid '+accent+'99;border-radius:24px;padding:10px 11px;min-height:44px;cursor:pointer';
  測試列.append(b);
  b.onclick = async () => {
    if (測試視窗?.open || !測試列.getClientRects().length) return;
    b.disabled = true;
    try {
      const open = await load();
      if (b.getClientRects().length && !document.querySelector('dialog[open]')) {
        測試視窗 = open();
        測試視窗.addEventListener('close', () => { 測試視窗 = null; }, { once:true });
      }
    } catch (error) {
      console.warn(label + '載入失敗', error);
      b.textContent = '載入失敗，請重新整理';
    } finally { b.disabled = false; }
  };
}
加入測試('實景防空', '#82dcff', async () => (await import('./sky-test.js?v=1')).openSky);
加入測試('活屍立體測試', '#ffc37a', async () => (await import('./orbit-test.js?v=2')).openOrbit);
加入測試('餘光盲測', '#a4f4df', async () => (await import('./vision-test.js')).openVision);

// ── 三維 ──
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true }); }
catch (e) {
  Object.assign($('錯').style, {display:'flex', flexDirection:'column', gap:'12px'});
  $('錯').append(測試列); // 測試都支援沒有 WebGL 的環境。
  throw e;
}
let 解析 = 1.2; const 設解析 = () => { renderer.setPixelRatio(Math.min(devicePixelRatio, 解析)); renderer.setSize(innerWidth, innerHeight); };
設解析(); renderer.domElement.style.touchAction = 'none'; document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(), 霧色 = new THREE.Color(0x9a6e78); scene.fog = new THREE.FogExp2(霧色, 0.0045);
// ── 特效（Muse補）：彈道線、友軍火光、榴彈爆炸、命中閃光。只看局不改局，負擔在手機GPU但量小，跟自動畫質走 ──
const 特效們 = [];
function 加特效(物件, 壽命) { 物件.frustumCulled = false; scene.add(物件); 特效們.push({ 物件, 壽命, 總: 壽命 }); }
function 彈道(起, 終, 色) {
  const g = new THREE.BufferGeometry().setFromPoints([起, 終]);
  const m = new THREE.LineBasicMaterial({ color: 色, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
  加特效(new THREE.Line(g, m), 0.09);
  const 頭 = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
  頭.position.copy(終); 加特效(頭, 0.12);
}
// 爆炸（12-17 第二版）：白閃、火球、往外推的衝擊環、飛散碎片、往上飄的煙、地上焦痕、低音轟、近的震鏡頭。全部只動畫面
// 爆炸的形狀只做一次、大家共用（每次爆炸都新做形狀，手機會卡）；同時很多爆炸時只畫閃光、火球、衝擊環、焦痕
let 爆形 = null, 爆時 = [];
function 爆炸(位, 範 = 3) {
  if (!爆形) 爆形 = { 閃: new THREE.SphereGeometry(0.5, 12, 10), 球: new THREE.SphereGeometry(0.5, 14, 12), 柱: new THREE.CylinderGeometry(0.25, 0.6, 1, 10, 1, true), 心: new THREE.SphereGeometry(0.4, 10, 8), 環: new THREE.RingGeometry(0.75, 1, 40), 塊: new THREE.BoxGeometry(0.16, 0.16, 0.16), 煙: new THREE.SphereGeometry(0.6, 10, 8), 焦: new THREE.CircleGeometry(1, 18) };
  const 今 = performance.now(); 爆時 = 爆時.filter(t => 今 - t < 600); 爆時.push(今); const 輕 = 爆時.length > 3;
  const 加 = (geo, 色, 不透, 壽, 設 = {}) => { const m = new THREE.Mesh(爆形[geo], new THREE.MeshBasicMaterial({ color: 色, transparent: true, opacity: 不透, blending: 設.疊 === false ? THREE.NormalBlending : THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.position.copy(位); Object.assign(m.userData, { 不透, 共: true }, 設.資 || {}); 加特效(m, 壽); return m; };
  加('閃', 0xffffff, 1, 0.12, { 資: { 長: 範 * 0.6 } });                     // 白閃
  加('球', 0xff6a10, 0.95, 0.7, { 疊: false, 資: { 長: 範 * 0.75 } }).position.y += 0.6;   // 火球（長到約範圍七成五；不用疊加，亮天空下也看得到）
  if (!輕) { const 柱 = 加('柱', 0xffb040, 0.9, 0.5, { 資: { 長: 範 * 0.9, 柱: true } }); 柱.position.y += 範 * 0.45; }   // 往上衝的火柱（只往上長，不變胖）
  加('心', 0xffe06a, 1, 0.3, { 資: { 長: 範 * 0.35 } }).position.y += 0.6;     // 火心
  const 環 = 加('環', 0xffc070, 0.9, 0.5, { 資: { 長: 範 } }); 環.rotation.x = -Math.PI / 2; 環.position.y = 位.y + 0.08;   // 衝擊環推到爆炸範圍那一圈
  if (!輕) for (let i = 0; i < 14; i++) { const 角 = i / 14 * Math.PI * 2 + Math.random() * 0.4, 快 = 4 + Math.random() * 6;
    加('塊', i % 3 ? 0x2a2018 : 0xff9a3a, 1, 0.9 + Math.random() * 0.4, { 疊: i % 3 !== 0 ? false : undefined, 資: { 速: new THREE.Vector3(Math.cos(角) * 快, 5 + Math.random() * 6, Math.sin(角) * 快) } }); }
  if (!輕) for (let i = 0; i < 3; i++) 加('煙', 0x4a423c, 0.32, 1.3 + i * 0.25, { 疊: false, 資: { 長: 2.2 + i * 0.4, 速: new THREE.Vector3((Math.random() - 0.5) * 1.2, 1.4 + i * 0.5, (Math.random() - 0.5) * 1.2) } }).position.y += 0.8;
  const 焦 = 加('焦', 0x120d0a, 0.7, 6, { 疊: false, 資: { 焦: true } }); 焦.scale.setScalar(範 * 0.55); 焦.rotation.x = -Math.PI / 2; 焦.position.y = 位.y + 0.04; 焦.renderOrder = 1;
  轟(範 >= 4 ? 1.2 : 0.8);
  if (局 && 局.人[我]) { const h = 局.人[我], d = Math.hypot(位.x - h.x, 位.z + h.y); if (d < 28) 震 = Math.max(震, (範 >= 4 ? 0.6 : 0.4) * (1 - d / 28)); }   // 近的爆炸震鏡頭（只動畫面）
}
// 拋物線：起點到終點，中間拱起「峰」公尺（預知線、手榴彈飛行、榴彈彈道共用）
const 弧點 = (起, 終, 峰, u) => new THREE.Vector3(起.x + (終.x - 起.x) * u, 起.y + (終.y - 起.y) * u + 4 * 峰 * u * (1 - u), 起.z + (終.z - 起.z) * u);
function 弧線(起, 終, 峰, 色, 壽) { const 點 = []; for (let i = 0; i <= 24; i++) 點.push(弧點(起, 終, 峰, i / 24));
  const 線 = new THREE.Line(new THREE.BufferGeometry().setFromPoints(點), new THREE.LineBasicMaterial({ color: 色, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })); 加特效(線, 壽); }
// ── 爽點（12-17 組裝）：連殺浮字、血池、爆炸震、命中標。全部只看局、只動畫面，不碰引擎（lockstep 不受影響） ──
let 前彈 = [null, null, null, null], 震 = 0, 連殺 = { 數: 0, 時: 0, 前殺: 0 }, 前死 = new Set(), 血池數 = 0;
const 血材 = new THREE.MeshBasicMaterial({ color: 0x4a0606, transparent: true, opacity: 0.8, depthWrite: false });
function 血池(x, y, z) { if (血池數 > 40) return; const m = new THREE.Mesh(new THREE.CircleGeometry(0.55 + Math.random() * 0.35, 14), 血材.clone()); m.rotation.x = -Math.PI / 2; m.position.set(x, y + 0.03, z); m.renderOrder = 1; 血池數++; m.userData.血 = 1; 加特效(m, 9); }
function 爽點每畫面(dt) {
  if (!局) return;
  const h = 局.人[我], 字 = $('連殺字'), 今 = performance.now() / 1000;
  if (h && h.殺 > 連殺.前殺) { 連殺.數 = 今 - 連殺.時 < 2.5 ? 連殺.數 + (h.殺 - 連殺.前殺) : h.殺 - 連殺.前殺; 連殺.時 = 今; 連殺.前殺 = h.殺;
    if (連殺.數 >= 3) { 字.textContent = `連殺 ×${連殺.數}`; 字.style.opacity = 1; 字.style.fontSize = Math.min(54, 30 + 連殺.數 * 1.5) + 'px'; } }
  if (今 - 連殺.時 > 1.4) 字.style.opacity = 0;
  局.屍.forEach((z, i) => { if (z.死 && !前死.has(i)) { 前死.add(i); 血池(z.x, z.上 ? 人高({ 樓: z.樓 }) : 0, -z.y); } });
  $('命中標').style.opacity = 命中閃 > 0 ? 1 : 0;
  震 = Math.max(0, 震 - dt * 1.2);
}
let 特效慢 = 1;   // 測試截圖用：把特效放慢（軟體算圖一格很久，不放慢拍不到火球）
function 特效每畫面(dt) { dt *= 特效慢;
  for (let i = 特效們.length - 1; i >= 0; i--) { const e = 特效們[i]; e.壽命 -= dt;
    if (e.壽命 <= 0) { scene.remove(e.物件); if (!e.物件.userData.共) e.物件.geometry?.dispose(); e.物件.material?.dispose(); if (e.物件.userData.血) 血池數--; 特效們.splice(i, 1); continue; }
    const r = e.壽命 / e.總; if (e.物件.material) e.物件.material.opacity = e.物件.userData.血 ? Math.min(0.8, r * 3) : Math.min(e.物件.userData.不透 ?? 0.95, r * 1.4);
    const u = e.物件.userData;
    if (u.焦) e.物件.material.opacity = Math.min(0.7, r * 4);
    if (u.速) { e.物件.position.addScaledVector(u.速, dt); if (e.物件.geometry?.type === 'BoxGeometry') { u.速.y -= 18 * dt; if (e.物件.position.y < 0.05) { e.物件.position.y = 0.05; u.速.multiplyScalar(0.3); } e.物件.rotation.x += dt * 9; } }
    if (u.長) { const k = 1 + (u.長 - 1) * Math.sqrt(1 - r); if (u.柱) e.物件.scale.set(1 + (k - 1) * 0.3, k, 1 + (k - 1) * 0.3); else e.物件.scale.setScalar(k); }   // 新爆炸：照壽命長到「長」倍就停（不會越滾越大）
    else if (e.物件.geometry?.type === 'SphereGeometry') e.物件.scale.multiplyScalar(1 + dt * 4); }
  if (!局 || 局.結束) return;
  局.人.forEach((p, k) => {
    if (前彈[k] !== null && p.彈 < 前彈[k] && !p.倒 && !p.死) {
      const 起 = new THREE.Vector3(p.x, 人高(p) + 1.35, -p.y);
      let 終 = null, 近 = 1e9;
      if (p.武 === '榴彈' && p.爆位) { const q = 屍畫位.get(p.爆位[2]); 終 = q ? new THREE.Vector3(q[0], q[1] - 1, q[2]) : new THREE.Vector3(p.爆位[0], 0, -p.爆位[1]); }   // 榴彈：炸在引擎選的目標腳下
      else for (const [i, [x, y, z]] of 屍畫位) { const d = Math.hypot(x - p.x, z + p.y); if (d < 近) { 近 = d; 終 = new THREE.Vector3(x, y, z); } }
      if (!終) 終 = 起.clone().add(new THREE.Vector3(0, -0.2, -18));
      if (p.武 === '榴彈') { 弧線(起, 終, Math.max(1.5, 起.distanceTo(終) * 0.12), k === 我 ? 0xffb35a : 0x7ac7ff, 0.35); 爆炸(終, 武值(局, p).範圍); }
      else 彈道(起, 終, k === 我 ? 0xffd27a : 0x7ac7ff);
    }
    前彈[k] = p.彈;
  });
}

const cam = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 1500);
addEventListener('resize', () => { 設解析(); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); });
const 載 = new THREE.TextureLoader();
const 貼 = (f, rx = 1, ry = rx) => { const t = 載.load(f); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t; };
{ const t = 載.load('sky_dusk.jpg'); t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping; scene.background = t; }
scene.add(new THREE.HemisphereLight(0xffd2b8, 0x3e3048, 1.75));   // 黃昏：天空暖、地面反光帶紫
const 日 = new THREE.DirectionalLight(0xffb27a, 1.9); 日.position.set(-90, 45, 40); scene.add(日);   // 夕陽從西邊低低照過來
// 地面：Muse 第二批的老柏油路（一張 12 公尺見方，鋪滿整片）
const 地 = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshLambertMaterial({ map: 貼('road2.jpg', 250) })); 地.rotation.x = -Math.PI / 2; scene.add(地);

// 一排連棟透天：我家在中間（x=0），隔壁兩棟一樣四層樓，屍山才翻得過來
let 種子 = 5; const 亂 = () => (種子 = (種子 * 16807) % 2147483647) / 2147483647;
function 立面(樓數, 磚) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64 * 樓數 + 24; const g = c.getContext('2d');
  g.fillStyle = 磚; g.fillRect(0, 0, c.width, c.height);
  for (let y = 0; y < c.height; y += 6) { g.fillStyle = 'rgba(0,0,0,0.05)'; g.fillRect(0, y, c.width, 1); }
  const 一樓高 = 88;
  for (let f = 1; f < 樓數; f++) { const 底 = c.height - 一樓高 - (f - 1) * 64 - 10;
    g.fillStyle = '#5d6a73'; g.fillRect(36, 底 - 40, 184, 30); g.strokeStyle = '#2c3236'; g.lineWidth = 2;
    for (let x = 40; x < 220; x += 12) { g.beginPath(); g.moveTo(x, 底 - 40); g.lineTo(x, 底 - 10); g.stroke(); }
    g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, 底, c.width, 3); }
  g.fillStyle = '#9aa1a6'; g.fillRect(28, c.height - 一樓高 + 8, 200, 一樓高 - 8);
  g.fillStyle = 'rgba(0,0,0,0.16)'; for (let y = c.height - 一樓高 + 12; y < c.height; y += 5) g.fillRect(28, y, 200, 2);
  g.fillStyle = '#c33'; g.fillRect(60, c.height - 一樓高 - 6, 136, 12);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const 磚色 = ['#e8e2d6', '#d9c7a8', '#cfd4d6', '#e3d2bf', '#c9b79c', '#dcdcd2', '#d4c4b0'];
// 美術：Muse 畫的透天厝立面 4 張、頂樓地板、女兒牆（圖都在雲端硬碟「廢墟補給／Muse美術」）
const 立面圖 = [1, 2, 3, 4].map(i => 貼(`facade${i}.jpg`)), 地板圖 = 貼('roof_floor.jpg', 2), 矮牆圖 = 貼('parapet.jpg', 2.3, 1);
const 側底圖 = 貼('sidewall2.jpg');   // Muse 換皮批：手繪側牆（已驗證無縫）
const 塔圖 = 貼('tower.jpg', 2, 1), 塔材 = new THREE.MeshLambertMaterial({ map: 塔圖 });   // Muse 換皮批：生鏽水塔，換掉頂樓前景素色箱子
const 室牆圖 = 貼('inwall.jpg'); 室牆圖.wrapS = 室牆圖.wrapT = THREE.MirroredRepeatWrapping;   // Muse 換皮批：樓層室內磁磚鐵窗牆（原圖不無縫，用鏡像接）
const 立面材 = 立面圖.map(t => new THREE.MeshLambertMaterial({ map: t })), 頂材 = new THREE.MeshLambertMaterial({ map: 地板圖 }), 矮牆材 = new THREE.MeshLambertMaterial({ map: 矮牆圖 });
const H = 景.樓高;
if (樓層景) 蓋樓層屋();
else for (let i = -3; i <= 3; i++) {
  const 高 = 景.建築[i + 3].高, cx = i * 10;   // 房子高度照規則表（引擎算視線也用同一張表）
  const 側圖 = 側底圖.clone(); 側圖.repeat.set(2, 高 / 5); const 側材 = new THREE.MeshLambertMaterial({ map: 側圖 }), 前材 = 立面材[(i + 3) % 4], 後材 = 立面材[(i + 5) % 4];
  const 樓 = new THREE.Mesh(new THREE.BoxGeometry(10, 高, 10), [側材, 側材, 頂材, 側材, 前材, 後材]); 樓.position.set(cx, 高 / 2, 0); scene.add(樓);
  const 牆材 = 矮牆材;
  for (const [w, d, x, z] of [[10, 0.25, 0, -4.9], [10, 0.25, 0, 4.9], [0.25, 10, -4.9, 0], [0.25, 10, 4.9, 0]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.1, d), 牆材); m.position.set(cx + x, 高 + 0.55, z); scene.add(m); }
  const 桶 = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.5, 16), 塔材); 桶.position.set(cx - 3, 高 + 2.15, -3); scene.add(桶);
  const 架 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, 1.6), new THREE.MeshLambertMaterial({ color: 0x55504a, wireframe: true })); 架.position.set(cx - 3, 高 + 0.7, -3); scene.add(架);
  const 梯圖 = 側底圖.clone(); 梯圖.repeat.set(0.5, 0.5); const 梯 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.6, 2.4), new THREE.MeshLambertMaterial({ map: 梯圖 })); 梯.position.set(cx + 3, 高 + 1.3, 3.2); scene.add(梯);
  if (Math.abs(i) > 1 && 亂() < 0.6) { const 鐵 = new THREE.Mesh(new THREE.BoxGeometry(6, 2.6, 5), new THREE.MeshLambertMaterial({ map: 塔圖, color: [0xffffff, 0xcfe8d6, 0xf2d0c8][Math.floor(亂() * 3)] })); 鐵.position.set(cx - 1, 高 + 1.3, -1.5); scene.add(鐵); }
}
// 樓層版的房子：骨架而已（之後交給美術），樓板、後牆、側牆、正面每層一個窗洞，一樓鐵捲門
function 蓋樓層屋() {
  const 頂 = 層表[層表.length - 1].地, 全高 = 頂 + 0.2, 牆 = 側底圖.clone(); 牆.repeat.set(2, 全高 / 5);
  const 牆材 = new THREE.MeshLambertMaterial({ map: 牆 }), 板材 = new THREE.MeshLambertMaterial({ color: 0x8a847a }), 框材 = new THREE.MeshLambertMaterial({ color: 0xb9b2a6 });
  const 塊 = (w, h, d, x, y, z, m = 牆材) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y + h / 2, z); scene.add(o); return o; };
  for (const ox of [-10, 10]) { const 樓 = new THREE.Mesh(new THREE.BoxGeometry(10, 全高 + 3, 10), [牆材, 牆材, 頂材, 牆材, 立面材[ox > 0 ? 0 : 1], 立面材[2]]); 樓.position.set(ox, (全高 + 3) / 2, 0); scene.add(樓); }
  塊(10, 全高, 0.3, 0, 0, -5);   // 後牆（畫面 z=-5，模擬 y=+5）
  for (const sx of [-5, 5]) 塊(0.3, 全高, 10, sx, 0, 0);
  for (const f of 層表) if (f.地 > 0) 塊(10, 0.25, 10, 0, f.地 - 0.25, 0, 板材);
  塊(10, 0.1, 10, 0, 0, 0, 板材);
  // 室內牆（Muse 換皮批）：每層後牆、兩側牆朝裡那面各貼一片，高度一層樓
  層表.forEach((f, k) => { const 頂板 = k + 1 < 層表.length ? 層表[k + 1].地 - 0.25 : f.地 + 1.1, 高 = 頂板 - f.地 - 0.1; if (高 <= 0.3) return;
    const 片 = (w, x, z, ry) => { const t = 室牆圖.clone(); t.repeat.set(w / (高 * 2), 1); const o = new THREE.Mesh(new THREE.PlaneGeometry(w, 高), new THREE.MeshLambertMaterial({ map: t })); o.position.set(x, f.地 + 0.1 + 高 / 2, z); o.rotation.y = ry; scene.add(o); };
    片(9.7, 0, -4.84, 0); 片(9.7, -4.84, 0, Math.PI / 2); 片(9.7, 4.84, 0, -Math.PI / 2); });
  // 正面（向大街，畫面 z=+5）：每層窗台 1 公尺、窗洞到 2.6 公尺、上面是牆
  層表.forEach((f, k) => {
    const 下一 = k + 1 < 層表.length ? 層表[k + 1].地 : f.地 + 1.1;
    if (k + 1 === 層表.length && f.地 > 0) { 塊(10, 1.1, 0.25, 0, f.地, 4.95); return; }   // 頂樓：女兒牆
    if (f.地 === 0) {   // 一樓：整面牆，只留鐵捲門那格
      塊(5.5, 下一, 0.3, -2.25, 0, 5); 塊(0.9, 下一, 0.3, 4.55, 0, 5); 塊(2.0, 下一 - 2.6, 0.3, 3.1, 2.6, 5);
    } else { 塊(10, 1.0, 0.3, 0, f.地, 5, 框材); 塊(10, 下一 - f.地 - 2.6, 0.3, 0, f.地 + 2.6, 5); }
  });
  const 梯 = 景.樓梯口; for (const f of 層表) 塊(1.6, 0.05, 1.6, 梯[0], f.地 + 0.01, -梯[1], new THREE.MeshLambertMaterial({ color: 0x3a3a3a }));   // 樓梯口（喪屍從這裡上樓）
}
const 鐵捲門mesh = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.3, 0.12), new THREE.MeshLambertMaterial({ color: 0x9aa1a6 }));
if (樓層景) { const g = 景.入口.findIndex(e => e.名 === '鐵捲門'); if (g >= 0) { const [x] = 景.入口[g].位置; 鐵捲門mesh.position.set(x, 0.65, 5); scene.add(鐵捲門mesh); } }
// 我家頂樓：中間堆物資（被吃光就輸）、樓梯間的門
const 物資圖 = 塔圖.clone(); 物資圖.repeat.set(0.5, 0.5);   // Muse 換皮批：前景的素色箱子換成生鏽鐵皮（水塔貼圖），保留一點原本的顏色好分辨
const 物資 = new THREE.Group(); for (let k = 0; k < 6; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.5), new THREE.MeshLambertMaterial({ map: 物資圖, color: [0xfff0e0, 0xf0fff0, 0xe8f0ff][k % 3] })); b.position.set((k % 3 - 1) * 0.75, 0.25 + Math.floor(k / 3) * 0.5, 0); 物資.add(b); }
if (樓層景) 物資.position.set(景.庫位[0], 層表[層表.length - 1].地, -景.庫位[1]); else 物資.position.set(0, H, 0); scene.add(物資);
const 頂門mesh = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2, 0.06), new THREE.MeshLambertMaterial({ color: 0x6a4a35 })); 頂門mesh.position.set(3, H + 1, 1.98); if (!樓層景) scene.add(頂門mesh);
// 遠方：Muse 第二批的台南天際線剪影，圍成一圈（不吃霧，才看得到黃昏逆光的輪廓）
{ const t = 載.load('skyline.png'); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(4, 1);
  const 圈 = new THREE.Mesh(new THREE.CylinderGeometry(380, 380, 76, 96, 1, true), new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.5, side: THREE.BackSide, fog: false }));
  圈.position.y = 38; scene.add(圈); }

// ── 喪屍卡（著色器裡的名字只能用英文字母）──
const 霧碼 = `float f = 1.0 - exp(-uFogDensity * uFogDensity * vDepth * vDepth); gl_FragColor = vec4(mix(c.rgb * vTint, uFogColor, clamp(f, 0.0, 1.0)), 1.0);
      #include <colorspace_fragment>`;
const 共用 = () => ({ uTime: { value: 0 }, uFogColor: { value: 霧色 }, uFogDensity: { value: scene.fog.density } });
// 8 欄 × 5 列。普通屍的正、側、背、倒地同欄，特殊屍在末列各占四格。
// 兩批共用同一張圖。舊站若還沒同步到新圖，才改讀原本的兩張 PNG。
const 舊屍圖 = { value: false };
function 設屍圖(t) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const 卡圖 = 設屍圖(載.load('horde-v2.webp', undefined, undefined, () => {
  舊屍圖.value = true;
  卡材.uniforms.uMap.value = 設屍圖(載.load('zombie4.png'));
  倒材.uniforms.uMap.value = 設屍圖(載.load('fall4.png'));
}));
const [卡寬, 卡高] = [0.95, 1.9];
const 屍圖碼 = `
  uniform bool uLegacy;
  float oldType(float t) { return t < 8.0 ? mod(t, 2.0) : t - 6.0; }
  vec2 atlas(float t, float row, vec2 st) {
    vec2 cell = t < 8.0 ? vec2(t, row) : vec2((t - 8.0) * 4.0 + row, 4.0);
    return (vec2(cell.x, 4.0 - cell.y) + st) / vec2(8.0, 5.0);
  }`;
// 一般屍的配色依編號固定，正側背、倒地都一樣。遮罩只落在衣服，保留臉和鞋。
const 衣色碼 = `
  attribute float aDye;
  varying vec4 vCloth;
  varying vec2 vBounds;
  void cloth(vec2 st) {
    vec3 dye = aDye < 0.5 ? vec3(1.0) : aDye < 1.5 ? vec3(0.29,0.69,0.99) :
               aDye < 2.5 ? vec3(0.99,0.45,0.41) : vec3(0.53,0.58,0.56);
    vCloth = vec4(dye, st.y);
    vBounds = vec2(st.x, aType == 4.0 ? 1.0 : 0.0);
  }`;
const 衣色片 = `
  varying vec4 vCloth;
  varying vec2 vBounds;
  vec3 dyeCloth(vec3 base) {
    // 吊嘎露出的手臂和小腿保留原色。
    float tank = vBounds.y;
    float weight = smoothstep(0.29 + 0.16 * tank, 0.43 + 0.13 * tank, vCloth.w) * (1.0 - smoothstep(0.69, 0.81, vCloth.w));
    weight *= 1.0 - smoothstep(0.26 - 0.11 * tank, 0.47 - 0.20 * tank, abs(vBounds.x - 0.5));
    return mix(base, base * vCloth.rgb, weight * (0.77 - 0.37 * tank));
  }`;
const 卡材 = new THREE.ShaderMaterial({ uniforms: { uMap: { value: 卡圖 }, uLegacy: 舊屍圖, ...共用() },
  vertexShader: `attribute vec3 aPos; attribute float aYaw; attribute float aPhase; attribute float aSize; attribute float aPose; attribute float aTint; attribute float aType;
    uniform float uTime; varying vec2 vUv; varying float vDepth; varying vec3 vTint;
    ${屍圖碼} ${衣色碼}
    void main() {
      cloth(uv);
      vec3 rt = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
      float rel = atan(cameraPosition.x - aPos.x, cameraPosition.z - aPos.z) - aYaw;
      float k = mod(floor(rel / 1.570796 + 0.5), 4.0);
      bool side = k == 1.0 || k == 3.0;
      bool normalKind = aType < 8.0 && !uLegacy;
      float seed = fract(aPhase * 7.37);
      float pace = uTime * (2.3 + 1.5 * seed) + aPhase;
      float sway = aPose > 0.5 ? 0.105 : 0.03 + seed * 0.034;
      float width = normalKind ? (side ? 1.25 : 1.09) * (0.93 + 0.14 * fract(aPhase * 5.13)) : 1.0;
      float height = normalKind ? 0.96 + 0.08 * fract(aPhase * 3.67) : 1.0;
      // 以腳掌為支點，擺動上身，鞋底不跟著整張卡上下飄。
      float lift = (position.y - 0.033) * (height - 0.017 * abs(sin(pace)));
      vec3 wp = aPos + (rt * (position.x * width + sin(pace) * sway * uv.y) + vec3(0.0, lift, 0.0)) * aSize;
      bool mirror = side ? k == 3.0 : (normalKind && aPhase > 3.141593);
      vec2 st = vec2(mirror ? 1.0 - uv.x : uv.x, uv.y);
      vUv = uLegacy ? (vec2(k, 3.0 - oldType(aType)) + uv) / 4.0 : atlas(aType, min(k, 4.0 - k), st);
      float light = normalKind ? 0.85 + 0.40 * fract(aPhase * 2.45) : 1.0;
      vTint = aTint > 0.5 ? vec3(1.5, 0.7, 0.6) : mix(vec3(0.61, 0.64, 0.72), vec3(1.46, 1.23, 1.04), uv.y) * light;
      vec4 mv = viewMatrix * vec4(wp, 1.0); vDepth = -mv.z; gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `uniform sampler2D uMap; uniform vec3 uFogColor; uniform float uFogDensity; varying vec2 vUv; varying float vDepth; varying vec3 vTint;
    ${衣色片}
    void main() { vec4 c = texture2D(uMap, vUv); if (c.a < 0.5) discard; c.rgb = dyeCloth(c.rgb); ${霧碼} }` });

const 容量 = 6000, 緩 = { aDye: new Float32Array(容量), aPos: new Float32Array(容量 * 3), aYaw: new Float32Array(容量), aPhase: new Float32Array(容量), aSize: new Float32Array(容量), aPose: new Float32Array(容量), aTint: new Float32Array(容量), aType: new Float32Array(容量) };
const 底 = new THREE.PlaneGeometry(卡寬, 卡高); 底.translate(0, 卡高 / 2, 0);
const 屍幾何 = new THREE.InstancedBufferGeometry(); 屍幾何.index = 底.index; 屍幾何.attributes.position = 底.attributes.position; 屍幾何.attributes.uv = 底.attributes.uv;
for (const [名, 陣] of Object.entries(緩)) { const a = new THREE.InstancedBufferAttribute(陣, 名 === 'aPos' ? 3 : 1); a.setUsage(THREE.DynamicDrawUsage); 屍幾何.setAttribute(名, a); }
屍幾何.instanceCount = 0;
const 屍群 = new THREE.Mesh(屍幾何, 卡材); 屍群.frustumCulled = false; scene.add(屍群);
// 近處接地陰影獨立一批，共用站立屍的位置，不為每隻建立物件。
const 屍影幾何 = new THREE.InstancedBufferGeometry();
屍影幾何.index = 底.index;
for (const 名 of ['position', 'uv', 'aPos', 'aSize', 'aPose']) 屍影幾何.setAttribute(名, 屍幾何.attributes[名]);
屍影幾何.instanceCount = 0;
const 屍影材 = new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
  vertexShader: `attribute vec3 aPos; attribute float aSize; attribute float aPose;
    varying vec2 vPoint; varying float vFade;
    void main() {
      vPoint = uv * 2.0 - 1.0;
      float d = distance(cameraPosition, aPos);
      vFade = 1.0 - smoothstep(17.0, 32.0, d);
      if (aPose == 1.0 || vFade <= 0.0) { gl_Position = vec4(2.0,2.0,2.0,1.0); return; }
      vec3 wp = aPos + vec3(vPoint.x * 0.62 * aSize, 0.016, -vPoint.y * 0.51 * aSize);
      gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
    }`,
  fragmentShader: `varying vec2 vPoint; varying float vFade;
    void main() {
      float a = 1.0 - smoothstep(0.05, 1.0, dot(vPoint,vPoint));
      gl_FragColor = vec4(0.018,0.009,0.015,0.72 * a * vFade);
    }` });
const 屍影 = new THREE.Mesh(屍影幾何, 屍影材); 屍影.frustumCulled = false; scene.add(屍影);

// 倒地卡順時針轉了 90 度排入直格，在這裡把 UV 轉回來。
const 倒材 = new THREE.ShaderMaterial({ uniforms: { uMap: { value: 卡圖 }, uLegacy: 舊屍圖, ...共用() },
  vertexShader: `attribute vec3 aPos; attribute float aYaw; attribute float aType; attribute float aSize; varying vec2 vUv; varying float vDepth; varying vec3 vTint;
    ${屍圖碼} ${衣色碼}
    void main() { cloth(vec2(uv.y, 1.0 - uv.x));
      float c = cos(aYaw), s = sin(aYaw); vec2 p = position.xy * aSize;
      vec3 wp = aPos + vec3(p.x * c - p.y * s, 0.04, p.x * s + p.y * c);
      vUv = uLegacy ? vec2((oldType(aType) + uv.x) / 4.0, uv.y) : atlas(aType, 3.0, vec2(uv.y, 1.0 - uv.x)); vTint = vec3(1.0);
      vec4 mv = viewMatrix * vec4(wp, 1.0); vDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform sampler2D uMap; uniform vec3 uFogColor; uniform float uFogDensity; varying vec2 vUv; varying float vDepth; varying vec3 vTint;
    ${衣色片}
    void main() { vec4 c = texture2D(uMap, vUv); if (c.a < 0.5) discard; c.rgb = dyeCloth(c.rgb); ${霧碼} }` });
const 倒容量 = 800, 倒緩 = { aDye: new Float32Array(倒容量), aPos: new Float32Array(倒容量 * 3), aYaw: new Float32Array(倒容量), aType: new Float32Array(倒容量), aSize: new Float32Array(倒容量) };
const 倒幾何 = new THREE.InstancedBufferGeometry(); { const b = new THREE.PlaneGeometry(2.0, 1.0); 倒幾何.index = b.index; 倒幾何.attributes.position = b.attributes.position; 倒幾何.attributes.uv = b.attributes.uv; }
for (const [名, 陣] of Object.entries(倒緩)) { const a = new THREE.InstancedBufferAttribute(陣, 名 === 'aPos' ? 3 : 1); a.setUsage(THREE.DynamicDrawUsage); 倒幾何.setAttribute(名, a); }
倒幾何.instanceCount = 0; const 倒群 = new THREE.Mesh(倒幾何, 倒材); 倒群.frustumCulled = false; scene.add(倒群);
// 遠方屍海（只畫，裝飾）
const 群圖 = 載.load('crowd2.png'); 群圖.colorSpace = THREE.SRGBColorSpace;
const 群材 = new THREE.ShaderMaterial({ uniforms: { uMap: { value: 群圖 }, ...共用() },
  vertexShader: `attribute vec3 aPos; attribute float aVar; attribute float aPhase; uniform float uTime; varying vec2 vUv; varying float vDepth; varying vec3 vTint;
    void main() { vec3 rt = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0])); vec3 wp = aPos + rt * position.x + vec3(0.0, position.y, 0.0);
      float fr = mod(floor(aPhase + uTime * 5.0), 4.0); vUv = vec2((fr + uv.x) / 4.0, 1.0 - (aVar + 1.0) / 4.0 + uv.y / 4.0); vTint = vec3(1.0);
      vec4 mv = viewMatrix * vec4(wp, 1.0); vDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform sampler2D uMap; uniform vec3 uFogColor; uniform float uFogDensity; varying vec2 vUv; varying float vDepth; varying vec3 vTint;
    void main() { vec4 c = texture2D(uMap, vUv); if (c.a < 0.5) discard; ${霧碼} }` });
{ const 點 = []; for (let i = 0; i < 300; i++) { const 遠 = 110 + 亂() * 220, 角 = (亂() < 0.5 ? 0 : Math.PI) + (亂() - 0.5) * 0.9; 點.push([Math.cos(角) * 遠, 0, Math.sin(角) * 遠 * 0.6 + 12]); }
  const [群寬, 群高] = 群資.卡公尺, b = new THREE.PlaneGeometry(群寬, 群高); b.translate(0, 群高 / 2, 0);
  const g = new THREE.InstancedBufferGeometry(); g.index = b.index; g.attributes.position = b.attributes.position; g.attributes.uv = b.attributes.uv;
  g.setAttribute('aPos', new THREE.InstancedBufferAttribute(new Float32Array(點.flat()), 3)); g.setAttribute('aVar', new THREE.InstancedBufferAttribute(new Float32Array(點.map(() => Math.floor(亂() * 4))), 1));
  g.setAttribute('aPhase', new THREE.InstancedBufferAttribute(new Float32Array(點.map(() => 亂() * 4)), 1)); g.instanceCount = 點.length;
  const m = new THREE.Mesh(g, 群材); m.frustumCulled = false; scene.add(m); }

// 隊友（Muse 的機器人倖存者）：一張正面、一張背面，跟著相機轉；手上的武器另外一張，照他拿的武器換
const 皮武 = ['步槍', '機槍', '弓箭', '榴彈'];   // 0 水手服、1 粉紅外送員、2 護士、3 吊嘎阿伯
const 皮圖 = 皮武.map((_, i) => ['f', 'b'].map(面 => { const t = 載.load(`bot_${i}_${面}.png`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }));
const 自己圖 = (window.自己圖資 || []).map(row => (Array.isArray(row) ? row : [row]).map(s => { const t = 載.load(s); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }));   // 斜後背持械圖 4角色×4武器（步槍/機槍/弓箭/榴彈），上帝視角跟 HUD/第一人稱同步
const 槍圖 = 皮武.map((_, i) => { const t = 載.load(`gun_${i}.png`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; });
const 槍長 = [1.15, 0.95, 0.85, 0.95], 槍比 = [4.45, 1.67, 2.12, 2.75];
// 武器庫「普通」階：Muse 手繪四件（去背）。隊友手上、你的第一人稱都換這張；基本階照舊
const 繪圖 = 皮武.map((_, i) => { const t = 載.load(`gunh_${i}.png`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; });
const 繪寸 = [[1.2, 0.26], [1.0, 0.48], [0.5, 0.83], [0.95, 0.41]];   // 寬、高（公尺）：照圖的長寬比
const 拿手繪 = p => !!普通階(表.守方.武器階) && 用普通(p.階, p.武);
function 做人() {
  const g = new THREE.Group();
  const 身 = new THREE.Mesh(new THREE.PlaneGeometry(1.31, 1.75), new THREE.MeshBasicMaterial({ map: 皮圖[0][0], alphaTest: 0.5, side: THREE.DoubleSide, color: 0xf2dcd0 })); 身.position.y = 0.875; g.add(身);
  const 槍 = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: 槍圖[0], alphaTest: 0.5, side: THREE.DoubleSide, color: 0xf2dcd0 })); g.add(槍);
  const 影 = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false })); 影.rotation.x = -Math.PI / 2; 影.position.y = 0.02; 影.scale.set(1, 0.45, 1); g.add(影);
  scene.add(g); return { g, 身, 槍, 影, 皮: -1 }; }
const 隊友 = [0, 1, 2, 3].map(做人), 自己 = 做人(); 自己.g.visible = false;
const 投點 = new THREE.Vector3();
function 蓋準星(x, y, z) {   // 隊友身體（寬 0.9、高 1.75 公尺）投到畫面上，有沒有碰到準星周圍的淨空圈
  const W = innerWidth, H = innerHeight, R = 約束表.準星淨空 * W, 準 = $('準星').getBoundingClientRect(), cx = (準.left + 準.right) / 2, cy = (準.top + 準.bottom) / 2;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, 前 = 0; cam.updateMatrixWorld();
  const rx = Math.cos(偏), rz = -Math.sin(偏);
  for (const [sx, sy] of [[-0.45, 0], [0.45, 0], [-0.45, 1.75], [0.45, 1.75]]) { 投點.set(x + rx * sx, y + sy, z + rz * sx).project(cam); if (投點.z > 1) continue; 前++;
    const px = (投點.x + 1) / 2 * W, py = (1 - 投點.y) / 2 * H; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); }
  if (!前) return false;
  const qx = Math.max(x0, Math.min(cx, x1)), qy = Math.max(y0, Math.min(cy, y1)); return (qx - cx) ** 2 + (qy - cy) ** 2 < R * R;
}
const 立繪們 = new Map();
function 擺隊友(t, p, 指定皮, 是自己) {
  const 皮 = 指定皮 ?? (p.皮 ?? Math.max(0, 皮武.indexOf(p.武)));
  if (t.皮 !== 皮) { t.皮 = 皮; t.槍.userData.武 = null; }
  let gx = p.x, gz = -p.y;
  if (!是自己 && 局 && 局.人[我] && 局.人[我] !== p) {   // 隊友跟你站同一個點：畫的時候往旁邊挪開到 1.6 公尺，免得跟你疊成一個半透明分身（只改畫面，引擎位置不動）
    const m = 局.人[我], ddx = p.x - m.x, ddy = p.y - m.y, dd = Math.hypot(ddx, ddy);
    if (dd < 1.6 && 人高(m) === 人高(p)) { const rx = Math.cos(偏), rz = -Math.sin(偏), 邊 = (ddx * rx + -ddy * rz) >= 0 ? 1 : -1, 推 = 1.6 - Math.abs(ddx * rx + -ddy * rz); gx += rx * 邊 * 推; gz += rz * 邊 * 推; }
  }
  t.g.position.set(gx, 人高(p), gz);
  t.g.rotation.set(0, Math.atan2(cam.position.x - gx, cam.position.z - gz), 0);    // 永遠面向相機（只轉左右）
  const 朝 = Math.hypot(p.x, p.y) > 0.5 ? [p.x, -p.y] : [0, 1];                     // 隊友面向外面（守的那面牆）
  const 看到背 = 是自己 || 朝[0] * (gx - cam.position.x) + 朝[1] * (gz - cam.position.z) > 0;   // 相機在他後面 → 看到背面（看自己時鏡頭永遠在背後）
  const 主身 = 主角法.身體(皮, 主規), 自圖 = 自己圖[主身.基本] && 自己圖[主身.基本][Math.max(0, 皮武.indexOf(p.武))];   // 造型只換衣服：身體永遠是主角那個人
  const 用自己圖 = (是自己 || 看到背) && !(p.倒 > 0) && 自圖;   // 自己與背對鏡頭的隊友：斜後背持械圖照現在武器換，舊槍部件藏掉
  const 身 = 用自己圖 ? null : 主身;
  t.身.material.map = 用自己圖 ? 自圖 : 皮圖[身.基本][看到背 ? 1 : 0];
  t.身.scale.set(用自己圖 ? 0.82 : 1, 1, 1); t.身.userData.人 = 主身.基本;   // 立繪比 3D 身體圖窄一點，不拉胖   // 圖本身全身 1.75 公尺高；寬照圖比例收窄不拉胖（試玩版放大 1.28 的等效呈現）
  t.影.material.opacity = 是自己 ? 0.45 : 0.25;
  const 繪 = 拿手繪(p), 槍鍵 = p.武 + (繪 ? '繪' : '');
  if (t.槍.userData.武 !== 槍鍵) { const w = Math.max(0, 皮武.indexOf(p.武)); t.槍.material.map = 繪 ? 繪圖[w] : 槍圖[w]; t.槍.userData.武 = 槍鍵; t.槍.material.needsUpdate = true; }   // 手上的槍跟著現在拿的武器（普通階換手繪）
  const dx = gx - cam.position.x, dz = gz - cam.position.z, d = Math.hypot(dx, dz);
  cam.getWorldDirection(前向); const 夾 = Math.acos(Math.max(-1, Math.min(1, (dx * 前向.x + dz * 前向.z) / (d * Math.hypot(前向.x, 前向.z) + 1e-6))));
  const 擋 = !是自己 && (d < 3.5 || (夾 < 0.32 && d < 12 && 蓋準星(gx, 人高(p), gz)));   // 隊友真的蓋到準星那一圈才變半透明（照畫面約束表的準星淨空）                                  // 離你不到 3.5 公尺，或站在準星前面 → 變半透明，不擋你打
  for (const m of [t.身.material, t.槍.material]) { m.transparent = 擋; m.opacity = 擋 ? 0.28 : 1; m.depthWrite = !擋; m.alphaTest = 擋 ? 0.05 : 0.5; m.needsUpdate = m.userData.擋 !== 擋; m.userData.擋 = 擋; }
  const 倒 = p.倒 > 0; t.身.rotation.x = 倒 ? -Math.PI / 2 : 0; t.身.position.y = 倒 ? 0.06 : 0.875;
  t.身.material.color.set(倒 || p.被抓 >= 0 ? 0xff8a7a : 0xf2dcd0);
  const 邊 = 是自己 ? 手 : 1, w = Math.max(0, 皮武.indexOf(p.武));   // 自己照慣用手；隊友都右手
  t.槍.visible = !倒 && !用自己圖; t.槍.position.set((看到背 ? 0.28 : 0.08) * 邊, 1.02, 看到背 ? -0.06 : 0.06); t.槍.rotation.z = (看到背 ? 0.25 : -0.18) * 邊;
  if (繪) t.槍.scale.set(繪寸[w][0] * 邊, 繪寸[w][1], 1); else t.槍.scale.set(槍長[w] * 邊, 槍長[w] / 槍比[w], 1);   // 左手就左右翻
}

// ── 模擬座標 ↔ 畫面座標：模擬 x 東、y 北；畫面 x 東、z 往南為正（z = -y）──
let 局 = null, 我 = 0;
const 入口 = () => 局.入口;
const 顯名表 = { 南牆: '大街那面', 北牆: '後巷那面', 東邊隔壁: '左鄰居', 西邊隔壁: '右鄰居', 一樓鐵捲門: '樓下鐵捲門', 頂樓門: '樓梯門' };
const 顯名 = e => 顯名表[e.名] || e.名;
// 屍山的畫法：每面牆往外的方向、沿牆的方向、頂端高度
function 牆資(g) {
  const e = 局.入口[g], [mx, my] = e.門口;
  const 法 = e.鄰棟 ? [0, Math.sign(my)] : e.方向;          // 隔壁的屍山貼著店面（往街那面）
  return { 底x: mx - 法[0] * 0.8, 底z: -(my - 法[1] * 0.8), 外x: 法[0], 外z: -法[1], 沿x: 法[1], 沿z: 法[0], 頂: H };
}
const 屍畫位 = new Map();   // 喪屍編號 → [x, 高, z]（瞄準用）
const 死畫 = new Map();   // 喪屍編號 → 死的時間（只是畫面：倒下、沉下去，不會一下子不見）
let 死畫局 = null;
const 摔 = new Map();   // 喪屍編號 → [開始掉的高度, 開始時間]（只是畫面，規則在引擎）
// 固定用引擎編號決定外觀，別用每幀重新壓縮的繪圖序號，也不消耗遊戲亂數。
function 外觀碼(i) {
  let x = Math.imul(i + 1, 0x9e3779b1);
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  return (x ^ (x >>> 13)) >>> 0;
}
// 每八個編號發完一輪再換順序，交界處也避開相同款。特殊屍保留專屬外觀。
const 屍款 = new Uint8Array(容量);
for (let 起 = 0; 起 < 容量; 起 += 8) {
  for (let j = 0; j < 8; j++) {
    const k = 起 + 外觀碼(起 + j + 137) % (j + 1);
    屍款[起 + j] = 屍款[k]; 屍款[k] = j;
  }
  if (起 && 屍款[起] === 屍款[起 - 1]) [屍款[起], 屍款[起 + 1]] = [屍款[起 + 1], 屍款[起]];
}
const 種 = (z, i) => z.類 === '撞門' ? 9 : z.類 === '抓人' ? 8 : 屍款[i % 容量];
const 衣色 = (型, i) => 型 >= 8 ? 0 : (外觀碼(i) >>> 3) & 3;
// 追人欄位會保留上次的目標。人已撤回或走遠時，回到原來朝向入口的畫法。
function 屍朝向(z) {
  if (z.上) return Math.atan2(-z.x, z.y);
  const h = 局.人[z.追];
  if (h && z.狀 === '走' && !h.死 && !(h.倒 > 0 || h.到 > 0)) {
    const 在街 = 樓層景 ? (h.樓 || 1) === 1 && h.y < -半寬 : Math.hypot(h.x, h.y) > (表.基地.半徑 || 半寬);
    if (在街 && Math.hypot(h.x - z.x, h.y - z.y) < (表.守方.引屍?.半徑 ?? 28)) return Math.atan2(h.x - z.x, z.y - h.y);
  }
  const [gx, gy] = 局.入口[z.門].門口;
  return Math.atan2(gx - z.x, z.y - gy);
}
function 更新喪屍(now) {
  屍畫位.clear(); let n = 0, 倒n = 0;
  if (死畫局 !== 局) { 死畫.clear(); 死畫局 = 局; }   // 換一局：上一局的死屍不帶過來
  for (const [i, t] of 死畫) if (now - t > 3000 && !(局.屍[i] && 局.屍[i].死)) 死畫.delete(i);   // 編號被新喪屍重用
  const 放 = (x, y, zz, 朝, 大, 姿, 色, i, 型) => { if (n >= 容量) return; 緩.aPos[n * 3] = x; 緩.aPos[n * 3 + 1] = y; 緩.aPos[n * 3 + 2] = zz; 緩.aYaw[n] = 朝; 緩.aSize[n] = 大; 緩.aPose[n] = 姿; 緩.aPhase[n] = (外觀碼(i) >>> 8) * (Math.PI * 2 / 16777216); 緩.aTint[n] = 色; 緩.aType[n] = 型; 緩.aDye[n] = 衣色(型, i); n++; };
  for (let i = 0; i < 局.屍.length; i++) {
    const z = 局.屍[i];
    if (z.死 && !z.室內 && z.狀 !== '爬樓' && z.狀 !== '堆' && !z.上) {   // 剛死在街上的：躺下來 1.2 秒，再花 0.6 秒沉進地面
      let t0 = 死畫.get(i); if (t0 === undefined) { t0 = now; 死畫.set(i, t0); }
      const 過 = (now - t0) / 1000;
      if (過 < 1.8 && 倒n < 倒容量) { 倒緩.aPos[倒n * 3] = z.x; 倒緩.aPos[倒n * 3 + 1] = 過 > 1.2 ? -(過 - 1.2) * 0.6 : 0; 倒緩.aPos[倒n * 3 + 2] = -z.y; 倒緩.aYaw[倒n] = (i * 2.399) % 6.283; 倒緩.aType[倒n] = 種(z, i); 倒緩.aDye[倒n] = 衣色(倒緩.aType[倒n], i); 倒緩.aSize[倒n] = z.類 === '撞門' ? 1.2 : z.類 === '抓人' ? 1.08 : 1; 倒n++; }
      摔.delete(i); continue;
    }
    if (z.死 || z.狀 === '爬樓' || (z.室內 && !z.上)) { 摔.delete(i); continue; }
    const 大 = z.類 === '撞門' ? 1.2 : z.類 === '抓人' ? 1.08 : 1, 色 = z.抓 >= 0 ? 1 : 0;
    if (z.狀 === '堆') {                                    // 屍山：位置照引擎的積木格子
      const [x, y, 高] = 屍山位(局, z.門, z.層, z.欄), e = 局.入口[z.門], 法 = e.鄰棟 ? [0, Math.sign(e.門口[1])] : e.方向;
      放(x, 高, -y, Math.atan2(-法[0], 法[1]), 大, 1, 色, i, 種(z, i)); 屍畫位.set(i, [x, 高 + 1.0, -y]);
      摔.set(i, [高, -1]); continue;
    }
    let y = z.上 ? (樓層景 ? 層表[Math.max(1, z.樓 || 1) - 1].地 : H) : 0;
    const 記 = 摔.get(i);
    if (z.狀 === '暈' && 記) {                              // 剛從屍山摔下來：照重力往下掉
      if (記[1] < 0) 記[1] = now;
      const t = (now - 記[1]) / 1000; y = Math.max(0, 記[0] - 4.9 * t * t);
      if (y <= 0 && 倒n < 倒容量) {                           // 落地了：換成躺在地上的圖，暈完（引擎說「走」）才站起來
        倒緩.aPos[倒n * 3] = z.x; 倒緩.aPos[倒n * 3 + 1] = 0; 倒緩.aPos[倒n * 3 + 2] = -z.y; 倒緩.aYaw[倒n] = (i * 2.399) % 6.283; 倒緩.aType[倒n] = 種(z, i); 倒緩.aDye[倒n] = 衣色(倒緩.aType[倒n], i); 倒緩.aSize[倒n] = 大; 倒n++;
        屍畫位.set(i, [z.x, 0.3, -z.y]); continue;
      }
    } else if (z.狀 !== '暈') 摔.delete(i);
    const x = z.x, zz = -z.y;
    const 朝 = 屍朝向(z);
    放(x, y, zz, 朝, 大, z.抓 >= 0 ? 2 : z.狀 === '暈' ? 1 : 0, 色, i, 種(z, i)); 屍畫位.set(i, [x, y + 1.0 * 大, zz]);
  }
  屍影幾何.instanceCount = 屍幾何.instanceCount = n; for (const a of Object.values(屍幾何.attributes)) if (a.isInstancedBufferAttribute) a.needsUpdate = true;
  倒幾何.instanceCount = 倒n; for (const a of Object.values(倒幾何.attributes)) if (a.isInstancedBufferAttribute) a.needsUpdate = true;
}

// ── 操作（手機射擊遊戲的標準）：左手＝搖桿走路；右手拖＝瞄準；右手按＝開火、換武器；點牆名＝自動走過去 ──
let 至少一發 = false;   // 手指點太快（比引擎一步 0.1 秒還短）也要開出一槍
let 偏 = Math.PI, 仰 = -0.25, 搖 = null, 搖向 = [0, 0], 看指 = null, 開火中 = false, 開火指 = null;
const 搖桿 = $('搖桿'), 搖點 = 搖桿.firstElementChild;
const 畫布 = renderer.domElement;
畫布.addEventListener('pointerdown', e => {
  啟聲();
  if (e.clientX < innerWidth * 0.45 && !搖) { 搖 = { id: e.pointerId, x: e.clientX, y: e.clientY }; 搖桿.style.display = 'block'; 搖桿.style.left = (e.clientX - 55) + 'px'; 搖桿.style.top = (e.clientY - 55) + 'px'; }   // 左手：手指按哪裡，搖桿就出現在哪裡
  else if (!看指) 看指 = { id: e.pointerId, x: e.clientX, y: e.clientY, 左: false };
  畫布.setPointerCapture(e.pointerId);
});
const 放手 = e => { if (搖 && e.pointerId === 搖.id) { 搖 = null; 搖向 = [0, 0]; 搖桿.style.display = 'none'; } if (看指 && e.pointerId === 看指.id) 看指 = null; };
畫布.addEventListener('pointerup', 放手); 畫布.addEventListener('pointercancel', 放手);
畫布.addEventListener('pointermove', e => {
  if (搖 && e.pointerId === 搖.id) { let dx = e.clientX - 搖.x, dy = e.clientY - 搖.y; const L = Math.hypot(dx, dy), M = 50; if (L > M) { dx *= M / L; dy *= M / L; } 搖向 = [dx / M, dy / M]; 搖點.style.left = (35 + dx) + 'px'; 搖點.style.top = (35 + dy) + 'px'; }
  if (看指 && e.pointerId === 看指.id) { const 細 = 看指.左 ? 0.75 : 1; 轉頭((e.clientX - 看指.x) * 細, (e.clientY - 看指.y) * 細); 看指.x = e.clientX; 看指.y = e.clientY; }
});
const 轉頭 = (dx, dy) => { dx *= (局?.人[我]?.加?.轉頭 || 1); 偏 -= dx * 0.005;   // 足尖旋轉（轉頭速度）：只在自己手機，不進引擎
  仰 = Math.max(-1.35, Math.min(0.6, 仰 - dy * 0.004)); };
let 自動 = true, 前往 = -1;
const 自動鈕 = $('自動'); const 畫自動 = () => { 自動鈕.textContent = 自動 ? '自動開火\n開' : '自動開火\n關'; 自動鈕.classList.toggle('開', 自動); }; 畫自動();
自動鈕.addEventListener('pointerdown', e => { 自動 = !自動; 畫自動(); e.preventDefault(); });
$('屍山').addEventListener('pointerdown', e => { const r = e.target.closest('[data-g]'); if (r && 局) { 前往 = +r.dataset.g; e.preventDefault(); } });
// 每個入口：站哪裡、面向哪裡、低頭多少（三維方向 x, z）
function 站法(g) {
  const e = 局.入口[g];
  if (樓層景) {
    // 一樓正面整面是牆，只有鐵捲門那格開著：一樓的人點正面屍山，就站到鐵捲門口、斜看屍山（不然眼前是一整片牆）
    const 門e = (局.人[我].樓 || 1) === 1 && e.型 !== '門' && 局.入口.find(q => q.型 === '門');
    if (門e) { const 位 = [門e.門口[0], -半寬 + 1.0]; return { 位, 向: [(e.門口[0] - 門e.門口[0]) / 8, 1], 仰: 到位仰(e, 位, false) }; }
    const 位 = [e.門口[0], -半寬 + 1.0]; return { 位, 向: [0, 1], 仰: 到位仰(e, 位, false) }; }
  if (e.鄰棟) return { 位: e.守站, 向: [Math.sign(e.守站[0]), 0.45], 仰: 到位仰(e, e.守站, true) };
  if (e.室內) return { 位: [e.站位[0], e.站位[1] + 2.5], 向: [0, 1], 仰: -0.15 };   // 站位是喪屍上來的落腳點、貼著門板：守的人往後站 2.5 公尺，看得到整扇門（只改走去哪、怎麼看）
  const [dx, dy] = e.方向; return { 位: e.站位, 向: [dx, -dy], 仰: 到位仰(e, e.站位, e.型 === '門') };
}
// 走到那面牆時往下看多少：照畫面法的起始仰，用眼睛真的高度和喪屍真的位置算（只改畫面）
function 遠近點(e, 看山) {
  const 出 = 局.表.屍出生, R = 出.距離 + (出.隨機加遠 || 0) / 2, h = 局.人[我], 程 = 武值(局, h).射程;
  const 顧門 = e.型 === '門' && !e.鄰棟 && !e.室內;   // 顧門：遠點是門前射程六成那段街（跟 到位量 同一個定義）
  const 遠 = 顧門 ? [e.門口[0] + e.方向[0] * 程 * 0.6, e.門口[1] + e.方向[1] * 程 * 0.6] : [e.方向[0] * R, e.方向[1] * R];
  return { 遠, 近: 看山 ? e.門口 : null, 程 };
}
function 到位仰(e, 位, 看山) {
  const h = 局.人[我], [ex, ey, eh] = 眼位(局, { ...h, x: 位[0], y: 位[1] }), { 遠, 近, 程 } = 遠近點(e, 看山);
  const 遠距 = Math.hypot(遠[0] - ex, 遠[1] - ey), 近距 = 近 ? Math.hypot(近[0] - ex, 近[1] - ey) : 程 * 約束表.近點比;
  return 起始仰(eh, 遠距, 近距, 看山);
}
const 鏡頭鈕 = $('鏡頭'); const 畫鏡頭 = () => { 鏡頭鈕.textContent = 第三人稱 ? '看前面' : '看自己'; 鏡頭鈕.classList.toggle('開', 第三人稱); }; 畫鏡頭();
鏡頭鈕.addEventListener('pointerdown', e => { 第三人稱 = !第三人稱; 記.寫('屍潮鏡頭', 第三人稱 ? '背後' : '前面'); 畫鏡頭(); e.preventDefault(); e.stopPropagation(); });
const 換武區 = $('換武');
換武區.addEventListener('pointerdown', e => { const b = e.target.closest('[data-hw]'); if (b && 局 && !局.結束) { 啟聲(); 待送.push({ 類: '換武', 誰: 我, 武: b.dataset.hw }); } e.preventDefault(); e.stopPropagation(); });
function 畫換武() { if (!局) return; 換武區.style.display = 樓層景 || 局.表.守方.換武器?.開 === false ? 'none' : ''; const 武 = 局.人[我].武; for (const b of 換武區.children) b.classList.toggle('拿', b.dataset.hw === 武); }
const 火 = $('開火');
火.addEventListener('pointerdown', e => { 啟聲(); 開火中 = true; 至少一發 = true; 開火指 = { id: e.pointerId, x: e.clientX, y: e.clientY }; 火.classList.add('按'); 火.setPointerCapture(e.pointerId); e.preventDefault(); });
火.addEventListener('pointermove', e => { if (開火指 && e.pointerId === 開火指.id) { 轉頭((e.clientX - 開火指.x) * 0.6, (e.clientY - 開火指.y) * 0.6); 開火指.x = e.clientX; 開火指.y = e.clientY; } });
const 停火 = () => { 開火中 = false; 開火指 = null; 火.classList.remove('按'); };
火.addEventListener('pointerup', 停火); 火.addEventListener('pointercancel', 停火);
// 電腦測試用鍵盤
const 鍵 = {}; addEventListener('keydown', e => { 鍵[e.key] = true; if (e.key === ' ') 開火中 = true; }); addEventListener('keyup', e => { 鍵[e.key] = false; if (e.key === ' ') 開火中 = false; });
const 待送 = [];
let 引屍中 = false;
$('衝出去').addEventListener('pointerdown', e => { if (!局) return; const h = 局.人[我]; 引屍中 = !引屍中;
  $('衝出去').innerHTML = 引屍中 ? '撤回<br>一樓' : '衝出去<br>引屍！';
  待送.push({ 類: '去', 誰: 我, x: 引屍中 ? h.x : 3.3, y: 引屍中 ? -11 : -4 }); 前往 = -1;
  e.preventDefault(); e.stopPropagation(); });
// 手榴彈（12-17 第三版）：按住＝畫預知線（拋物線＋落地圈），按住拖可以轉頭瞄；放開就丟到準星落點。打死喪屍隨機掉、撿到才有，0 顆時按鈕變灰按了沒反應
let 預知中 = false, 彈指 = null, 前雷 = null, 撿雷數 = 0;   // 前雷／撿雷數：畫面用，顆數變多就在按鈕上跳「+1」
const 彈鈕 = $('手榴彈');
彈鈕.addEventListener('pointerdown', e => { if (!局 || 局.結束) return; 啟聲(); if (!(局.人[我] && 局.人[我].包.手榴彈 > 0)) { e.preventDefault(); e.stopPropagation(); return; } 預知中 = true; 彈指 = { id: e.pointerId, x: e.clientX, y: e.clientY }; 彈鈕.classList.add('按'); try { 彈鈕.setPointerCapture(e.pointerId); } catch (_) {} e.preventDefault(); e.stopPropagation(); });
彈鈕.addEventListener('pointermove', e => { if (彈指 && e.pointerId === 彈指.id) { 轉頭((e.clientX - 彈指.x) * 0.6, (e.clientY - 彈指.y) * 0.6); 彈指.x = e.clientX; 彈指.y = e.clientY; } });
function 丟手榴彈() { if (!局 || 局.結束) return false; const 點 = 落點('手榴彈'); if (!點) return false; 待送.push({ 類: '丟', 誰: 我, x: 點.x, y: 點.y }); return true; }
彈鈕.addEventListener('pointerup', e => { if (預知中) 丟手榴彈(); 預知中 = false; 彈指 = null; 彈鈕.classList.remove('按'); });
彈鈕.addEventListener('pointercancel', () => { 預知中 = false; 彈指 = null; 彈鈕.classList.remove('按'); });
addEventListener('keydown', e => { if (e.key === 'g' && !e.repeat) 預知中 = true; }); addEventListener('keyup', e => { if (e.key === 'g') { 丟手榴彈(); 預知中 = false; } });
// 落點：準星對到喪屍就落在牠腳下；沒對到就落在準星看到的地面；超過射程沿同方向拉回（引擎也會再拉一次）
const 落向 = new THREE.Vector3();
function 落點(種) {
  const h = 局.人[我]; if (!h) return null;
  const 程 = 種 === '手榴彈' ? 局.表.守方.手榴彈.射程 : 武值(局, h).射程, 目 = 瞄準();
  let x, y, 有 = false;
  if (目 >= 0) { x = 局.屍[目].x; y = 局.屍[目].y; 有 = true; }
  else { cam.getWorldDirection(落向); const 平 = Math.hypot(落向.x, 落向.z) || 1;
    if (落向.y < -0.02) { const t = -cam.position.y / 落向.y; x = cam.position.x + 落向.x * t; y = -(cam.position.z + 落向.z * t); }
    else { x = h.x + 落向.x / 平 * 程; y = h.y - 落向.z / 平 * 程; } }
  const d = Math.hypot(x - h.x, y - h.y); if (d > 程) { x = h.x + (x - h.x) / d * 程; y = h.y + (y - h.y) / d * 程; }   // 榴彈也一樣拉回來打（12-17 第三輪：不會再「打不出去」）
  return { x, y, 有, 目 };
}
// 預知線：按住手榴彈時畫（橘線＋5 公尺落地圈）；拿榴彈時一直畫（對到喪屍落在牠腳下，沒對到就落在準星指的地面，一樣會炸）
const 預線 = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 25 }, () => new THREE.Vector3())), new THREE.LineDashedMaterial({ color: 0xffa040, dashSize: 0.6, gapSize: 0.35, transparent: true, opacity: 0.95, depthTest: false }));
const 預圈 = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthTest: false }));
const 預面 = new THREE.Mesh(new THREE.CircleGeometry(0.8, 40), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthTest: false })); 預圈.add(預面);   // 圈裡淡淡塗滿：遠的時候也看得出炸到哪
預線.frustumCulled = 預圈.frustumCulled = false; 預線.renderOrder = 預圈.renderOrder = 9; 預圈.rotation.x = -Math.PI / 2; 預線.visible = 預圈.visible = false;
scene.add(預線); scene.add(預圈);
let 預狀 = null;   // 測試用：最後一次畫的預知線
const 右向 = new THREE.Vector3(), 上向 = new THREE.Vector3(0, 1, 0);
function 手起點() { cam.getWorldDirection(落向); 右向.crossVectors(落向, 上向).normalize(); return cam.position.clone().addScaledVector(右向, 0.45 * 手).addScaledVector(上向, -0.35).addScaledVector(落向, 0.6); }
function 畫預知() {
  const h = 局 && !局.結束 && !觀戰中() ? 局.人[我] : null, 種 = h ? (預知中 ? '手榴彈' : h.武 === '榴彈' ? '榴彈' : null) : null;
  預線.visible = 預圈.visible = !!種; 預狀 = null; if (!種) return;
  const 點 = 落點(種); if (!點) { 預線.visible = 預圈.visible = false; return; }
  const q = 點.目 >= 0 ? 屍畫位.get(點.目) : null, 地 = q ? q[1] - 1 : 0;
  const 起 = 手起點(), 終 = new THREE.Vector3(點.x, 地 + 0.1, -點.y), 峰 = Math.max(1.2, 起.distanceTo(終) * (種 === '手榴彈' ? 0.2 : 0.1));   // 從慣用手那邊出手，畫出來才看得到彎
  const pos = 預線.geometry.attributes.position; for (let i = 0; i <= 24; i++) { const v = 弧點(起, 終, 峰, i / 24); pos.setXYZ(i, v.x, v.y, v.z); } pos.needsUpdate = true; 預線.computeLineDistances();
  const 色 = 0xffa040; 預線.material.color.setHex(色); 預圈.material.color.setHex(色); 預面.material.color.setHex(色); 預線.material.opacity = 0.95;
  const 範 = 種 === '手榴彈' ? 局.表.守方.手榴彈.範圍 : 武值(局, h).範圍; 預圈.scale.setScalar(範); 預圈.position.copy(終);
  預狀 = { 種, x: 點.x, y: 點.y, 有: 點.有, 範, 色 };
}
// 飛行中的手榴彈：照引擎的 局.飛彈 畫在拋物線上；從清單消失＝落地，畫大爆炸
const 飛彈畫 = new Map();
function 畫飛彈() {
  const 在 = new Set();
  if (局) for (const b of 局.飛彈 || []) { 在.add(b.號); let o = 飛彈畫.get(b.號);
    if (!o) { const p = 局.人[b.誰]; const m = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshBasicMaterial({ color: 0x3a4a2a })); m.frustumCulled = false; scene.add(m);
      o = { m, 起: b.誰 === 我 ? 手起點() : new THREE.Vector3(b.sx, 人高(p) + 1.35, -b.sy), 終: new THREE.Vector3(b.x, 0.15, -b.y) }; 飛彈畫.set(b.號, o); }
    const 總 = 局.表.守方.手榴彈.飛行秒, u = Math.min(1, 1 - b.剩 / 總); o.m.position.copy(弧點(o.起, o.終, Math.max(1.2, o.起.distanceTo(o.終) * 0.2), u)); }
  for (const [號, o] of 飛彈畫) if (!在.has(號)) { scene.remove(o.m); o.m.geometry.dispose(); o.m.material.dispose(); 飛彈畫.delete(號); if (局 && !局.結束) 爆炸(o.終, 局.表.守方.手榴彈.範圍); }
}
$('急救').onclick = () => 待送.push({ 類: '補血', 誰: 我 });
$('修門').onclick = () => { const g = 可修門(); if (g >= 0) 待送.push({ 類: '修', 誰: 我, 門: g }); };
function 可修門() { const h = 局.人[我]; for (let g = 0; g < 局.入口.length; g++) { const e = 局.入口[g]; if (e.型 !== '門' || !e.可修 || 局.門血[g] <= 0 || 局.門血[g] >= e.血max) continue; if (Math.hypot(h.x - e.站位[0], h.y - e.站位[1]) < 3) return g; } return -1; }

// 瞄準：準星方向上、引擎說「看得到」的喪屍裡，角度最小的那隻
const 前向 = new THREE.Vector3(), 臨 = new THREE.Vector3();
let 太遠 = 0;   // 準星對到的喪屍在射程外（給畫面提示用）
function 瞄準() {
  cam.getWorldDirection(前向); const h = 局.人[我], 射程 = 武值(局, h).射程; let 最 = -1, 最角 = 1e9, 遠角 = 1e9; 太遠 = 0;   // 技能「瞄準範圍」會讓射程變長
  for (const [i, [x, y, z]] of 屍畫位) {
    臨.set(x - cam.position.x, y - cam.position.y, z - cam.position.z); const d = 臨.length(); if (d > 射程 + 40) continue;
    const 角 = 臨.angleTo(前向), 容 = 自動 ? Math.atan(0.9 / d) + 0.03 : Math.atan(0.55 / d) + 0.012; if (角 > 容) continue;
    const s = 局.屍[i]; if (!s) continue;   // 換局的那一格：畫面位置還是上一局的
    const 平距 = Math.hypot(s.x - h.x, s.y - h.y);       // 引擎用平面距離算射程，這裡跟它一樣
    if (平距 > 射程) { if (角 < 遠角) { 遠角 = 角; 太遠 = Math.round(平距); } continue; }
    if (角 >= 最角 || !看得到(局, h, s)) continue; 最角 = 角; 最 = i;
  }
  if (最 >= 0) 太遠 = 0;
  return 最;
}

// 聲音：開槍「砰」、命中「噗」（用瀏覽器內建聲音合成，不用下載）
let 聲 = null; const 啟聲 = () => { if (!聲) try { 聲 = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} };
function 轟(大 = 1) { if (!聲) return; const t = 聲.currentTime, n = 聲.createBufferSource(), 長 = Math.floor(聲.sampleRate * 0.7), b = 聲.createBuffer(1, 長, 聲.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < 長; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / 長, 2); n.buffer = b; const f = 聲.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; const g = 聲.createGain(); g.gain.value = 0.6 * 大; n.connect(f).connect(g).connect(聲.destination); n.start(t); }
function 砰(大 = 1) { if (!聲) return; const t = 聲.currentTime, n = 聲.createBufferSource(), b = 聲.createBuffer(1, 2400, 聲.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); n.buffer = b; const g = 聲.createGain(); g.gain.value = 0.25 * 大; n.connect(g).connect(聲.destination); n.start(t); }

// ── 開局、每 0.1 秒走一步 ──
// 開局時大字告訴你這局拿到什麼（角色不綁武器，每局隨機）
let 報武時 = 0, 報過局 = null;
function 報武器() { if (!局 || 觀戰中() || 報過局 === 局) return; 報過局 = 局; const el = $('發武字'), w = 局.人[我].武, 編 = (局.設定.技能 || [])[我], t = 技表.池[編];
  const 技字 = 查技能(技表.池, 表.守方.技能, 編) ? `<br><small>技能 ${字安(技能字0({ 名: t.技能, 效果: t.效果, 數值: t.數值 }))}${用得上(技表.池, 表.守方.技能, 編, w, 表.武器) ? '' : '（這局拿的不是那把，用不上）'}</small>` : '';
  const 階字 = 武階規 && 武階規.開 !== false ? `<br><small>${拿手繪(局.人[我]) ? '普通（手繪細節版）' : '基本（素色）'}，傷害 ${Math.round(階倍(武階規, 局.人[我].階, w) * 100)}%</small>` : '';
  el.innerHTML = `你是 <b>${字安(我的造型名())}</b>，這局拿到 <b>${w}</b>${階字}${技字}`; el.style.opacity = 1; clearTimeout(報武時); 報武時 = setTimeout(() => { el.style.opacity = 0; }, 技字 ? 3600 : 2600); }
function 定角色(局) { if (房間 && 房間.我座 < 0) return; if (!我的主角()) 記.寫('屍潮主角', 主規.人[0]);   // 沒選就開打：第一位就是你的主角，之後固定
  if (局 && 局.人[我]) 局.人[我].皮 = 我的皮; }   // 主角固定一路用，造型只換衣服（只是畫面記號，引擎不看）
function 開局() {
  const 種 = 預種;   // 選單先抽好的種子：你看到的武器和三選一就是這局的
  我 = 我座();   // 測試用：?座=1 就自己坐 2 號位（樓層版＝守二樓）
  const 上場 = 我的隊().map(i => 收藏.救到[i]), 座數 = 表.局.守方人數;
  const 技能 = 出戰.座位技能(我, 座數, 本局技, 上場.map(x => 技編(x.技能)), 技表.池, 表.守方.技能);   // 你＝本局技；上場的救到的人＝他自己的技能（攻擊類才算）
  const 隊 = 樓層景 ? '隨機' : 出戰.座位武器(我, 發武器(種, 座數, 武池), 上場.map(x => x.武器), 武池);   // 上場的人用他帶回來的那把
  const 武階 = [0, 0, 0, 0]; 武階[我] = 帶階();   // 武器庫裝的「普通」只算你自己，機器人拿基本
  const 內勤碼 = new Array(座數).fill(0); 內勤碼[我] = 帶勤();   // 你的庇護所內勤加給全隊（內勤法 7）
  局 = 新局(表, { 場景: 景名, 控屍: '混合', 守法: '自由走位', 腦袋: '聰明', 調: 難度們[難度][1], 武器: 隊, 真人: [我], 技能, 武階, 內勤: 內勤碼 }, 種); 局.種子用 = 種; 定角色(局);
  局.隊名 = new Array(座數).fill(''); { let j = 0; for (let k = 0; k < 座數 && j < 上場.length; k++) if (k !== 我) 局.隊名[k] = 上場[j++].名; }
  連殺 = { 數: 0, 時: 0, 前殺: 0 }; 前死 = new Set(); 前雷 = null; 換預種();
  偏 = Math.PI; 仰 = -0.25; $('畫面頁').style.display = 'none'; 累 = 0;
  前往 = 樓層景 ? 我的窗(局) : 局.入口.findIndex(e => e.名 === '南牆');   // 一開場就走到大街那面、探頭，先看清楚方向
  錄 = { 版: 表版, 種子: 局.種子用, 難度, 調: 難度們[難度][1], 隊: 局.人.map(h => h.武), 技能, 武階, 內勤: 內勤碼, 我, 段: [] }; 報武器();
}
// ── 錄影：同一個種子＋同一串指令，引擎一定跑出同一局（重播驗分數、給機器人學）──
const 表版 = (() => { let h = 2166136261 >>> 0; for (const ch of JSON.stringify(表)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(16); })();
let 錄 = null;
function 錄下(步, cs) { const t = JSON.stringify(cs), 末 = 錄.段[錄.段.length - 1];
  if (末 && 末[2] === t && 末[0] + 末[1] === 步) 末[1]++; else 錄.段.push([步, 1, t]); }
$('開始').onclick = () => { 啟聲(); 開局(); };
$('開始').addEventListener('click', () => { $('救人區').style.display = 'none'; });
let 累 = 0, 上次 = performance.now(), 命中閃 = 0, 我殺 = 0;
function 一步() {
  const 指令 = 機器人想(局), n0 = 指令.length;
  指令.push(...我的指令());
  錄下(局.步, 指令.slice(n0));
  走一步(局, 指令);
  if (待查) { const z = 局.屍[待查.目]; if (z.死 || z.血 < 待查.前血) 命中閃 = 0.15; 待查 = null; }
}
// 我的手指 → 指令（一個人玩時每步直接用；組隊時每 0.1 秒送給房主，房主封進下一拍）
function 我的指令() {
  const h = 局.人[我], 指令 = [];
  // 走路：搖桿方向轉成相機朝向的前後左右
  let [jx, jy] = 搖向; if (鍵.w) jy = -1; if (鍵.s) jy = 1; if (鍵.a) jx = -1; if (鍵.d) jx = 1;
  if (jx || jy) 前往 = -1;
  if (前往 >= 0) {                                    // 點了右上角的牆名：自動走過去，到了就轉向那面牆、低頭
    const 法 = 站法(前往), d = Math.hypot(法.位[0] - h.x, 法.位[1] - h.y);
    if (d < 0.35) { 偏 = Math.atan2(-法.向[0], -法.向[1]); 仰 = 法.仰; 前往 = -1; 指令.push({ 類: '去', 誰: 我, x: h.x, y: h.y }); }
    else 指令.push({ 類: '去', 誰: 我, x: 法.位[0], y: 法.位[1] });
  } else if (jx || jy) { const fx = -Math.sin(偏), fz = -Math.cos(偏), rx = Math.cos(偏), rz = -Math.sin(偏); const vx = fx * -jy + rx * jx, vz = fz * -jy + rz * jx;
    指令.push({ 類: '去', 誰: 我, x: h.x + vx * 2, y: h.y - vz * 2 }); }
  else 指令.push({ 類: '去', 誰: 我, x: h.x, y: h.y });
  const 按著 = 開火中 || 至少一發;
  if (!按著 && !自動) 太遠 = 0;
  const 目0 = (按著 || 自動) && h.冷 <= 0 && h.彈 > 0 && !h.倒 && h.被抓 < 0 ? 瞄準() : -1;
  if ((按著 || 目0 >= 0) && h.冷 <= 0 && h.彈 > 0 && !h.倒 && h.被抓 < 0) {
    至少一發 = false;
    const 目 = 目0, 前殺 = h.殺;
    if (目 >= 0) { 指令.push({ 類: '打', 誰: 我, 屍: 目 }); 待查 = { 前殺, 前血: 局.屍[目].血, 目 }; }
    else if (按著 && 局.表.武器[h.武].效果 === '爆炸') { const 點 = 落點('榴彈'); 指令.push(點 ? { 類: '打', 誰: 我, 屍: -1, x: Math.round(點.x * 100) / 100, y: Math.round(點.y * 100) / 100 } : { 類: '打', 誰: 我, 屍: -1 }); }   // 榴彈沒對到喪屍：打到準星指的地面（12-17 第三輪）
    else if (按著) 指令.push({ 類: '打', 誰: 我, 屍: -1 });   // 按著開火但沒對到能打的：照樣開槍（打空、扣子彈）
    砰(h.武 === '榴彈' ? 1.6 : 1); 後座 = 1; 閃光 = 0.06;
  }
  指令.push(...待送.splice(0));
  for (const c of 指令) { if (c.x != null) c.x = Math.round(c.x * 100) / 100; if (c.y != null) c.y = Math.round(c.y * 100) / 100; }
  return 指令;
}
let 待查 = null;
const 狀態 = $('狀態'), 屍山字 = $('屍山'), 警告 = $('警告'), 準星 = $('準星'), 彈字 = $('彈');
function 介面() {
  const h = 局.人[我], 剩 = Math.max(0, 表.局.局長秒 - 局.時);
  const 條 = (v, 色 = '#6fcf6f') => `<span class="條"><i style="width:${Math.max(0, Math.min(1, v)) * 100}%;background:${色}"></i></span>`;
  狀態.innerHTML = `<b>${Math.floor(剩 / 60)}:${String(Math.floor(剩 % 60)).padStart(2, '0')}</b>　擊殺 ${h.殺}<br>血 ${條(h.血 / (h.血max || 表.守方.血), h.血 < 40 ? '#e05a4a' : '#6fcf6f')}　物資 ${條(局.庫血 / 表.基地.庫血, '#e0b04a')}`
;
  // 右上角的牆名列表只建一次，之後只改箭頭和長條（每格重建會讓手指點不到）
  if (屍山字.dataset.局 !== String(局.亂)) {
    屍山字.dataset.局 = String(局.亂);
    屍山字.innerHTML = 局.入口.map((e, g) => `<div data-g="${g}"><span class="箭"></span> ${顯名(e)} <span class="條"><i></i></span></div>`).join('') + '<div class="小">點一下就自動走過去</div>';
  }
  局.入口.forEach((e, g) => {
    const 列 = 屍山字.children[g], 比 = e.型 === '牆' ? 局.堆[g] / e.爬高 : 局.門血[g] / e.血max, 色 = e.型 === '牆' ? (比 > 0.7 ? '#e05a4a' : '#c9a24a') : '#7aa7e0';
    列.firstElementChild.textContent = 箭頭(g); const i = 列.lastElementChild.firstElementChild; i.style.width = Math.max(0, Math.min(1, 比)) * 100 + '%'; i.style.background = 色;
    列.style.background = 前往 === g ? '#ffffff33' : '';
  });
  const 危g = 局.入口.map((e, g) => g).filter(g => 局.入口[g].型 === '牆' && 局.堆[g] / 局.入口[g].爬高 >= 0.7);
  警告.textContent = (樓層景 && (h.樓 || 1) === 1 && h.y < -半寬) ? '屍群盯上你了！' : h.倒 > 0 ? '你倒了！等隊友來扶' : h.被抓 >= 0 ? '被抓住了！等隊友開槍救你' : 危g.length ? 危g.map(g => `${箭頭(g)} ${顯名(局.入口[g])}`).join('　') + ' 的屍山快到頂了！' : 樓層景 ? 樓層警告(h) : 局.屍.some(z => !z.死 && z.上) ? '有喪屍爬上頂樓了！' : '';
  畫換武();
  { const 位 = 局.人.map((p, k) => k === 我 ? null : (樓層景 ? `${層表[(p.樓 || 1) - 1].名}` : '頂樓')).filter(Boolean);
    const 計 = {}; 位.forEach(v => 計[v] = (計[v] || 0) + 1);
    $('隊友位').textContent = (房間 && 房間.座 ? 提示.隊友字(房間.座, 我, 局.人.map(p => 樓層景 ? 層表[(p.樓 || 1) - 1].名 : '頂樓')) : '隊友 ' + Object.entries(計).map(([k, v]) => `${k}×${v}`).join('・')) + (樓層景 && 局.人.every(p => (p.樓 || 1) === 1) ? '　⚠全員一樓，樓上沒人守' : ''); }
  彈字.innerHTML = (h.彈 > 0 ? `${h.武}　${h.彈}／${表.武器[h.武].彈匣}` : `${h.武}　換彈中…`) ;   // 12-17：拿掉「太遠了」那行字（擋畫面）；打不到看預知線／準星就知道
  { const 顆 = h.包.手榴彈; 彈鈕.style.display = 'flex'; 彈鈕.classList.toggle('冷', 顆 <= 0); const 字 = `手榴彈<br>${顆}`; if (彈鈕.innerHTML !== 字) 彈鈕.innerHTML = 字;   // 顯示幾顆，0 顆變灰
    if (前雷 !== null && 顆 > 前雷) { 彈鈕.classList.remove('撿'); void 彈鈕.offsetWidth; 彈鈕.dataset.加 = `+${顆 - 前雷}`; 彈鈕.classList.add('撿'); 撿雷數++; } 前雷 = 顆; if (顆 <= 0 && 預知中) { 預知中 = false; 彈指 = null; 彈鈕.classList.remove('按'); } }
  $('急救').style.display = h.包.急救包 > 0 ? 'flex' : 'none'; $('急救').textContent = `急救 ${h.包.急救包}`;
  $('修門').style.display = h.包.修門包 > 0 && 可修門() >= 0 ? 'flex' : 'none';
  準星.classList.toggle('中', 命中閃 > 0);
}
function 我的窗(局) { return (局.人[我].樓 || 1) === 1 ? 局.入口.findIndex(e => e.型 === '門') : 局.入口.findIndex(e => e.型 === '牆'); }   // 一樓守鐵捲門，樓上守屍山那面窗
function 樓層警告(h) { const 有 = new Set(); for (const z of 局.屍) if (!z.死 && z.樓 > 0 && z.狀 !== '爬樓') 有.add(z.樓);
  return 有.has(h.樓) ? `喪屍爬進你這層（${層表[h.樓 - 1].名}）了！` : 有.size ? [...有].sort().map(f => 層表[f - 1].名).join('、') + ' 有喪屍' : ''; }
// 那面牆在我的哪個方向：前↑ 後↓ 左← 右→
function 箭頭(g) {
  const h = 局.人[我], 位 = 站法(g).位, tx = 位[0] - h.x, tz = -(位[1] - h.y);
  if (Math.hypot(tx, tz) < 1.2) return '●';
  const fx = -Math.sin(偏), fz = -Math.cos(偏), rx = Math.cos(偏), rz = -Math.sin(偏), 角 = Math.atan2(tx * rx + tz * rz, tx * fx + tz * fz) * 180 / Math.PI;
  return Math.abs(角) < 45 ? '↑' : Math.abs(角) > 135 ? '↓' : 角 > 0 ? '→' : '←';
}
// 小地圖：大街永遠在上面，我是白色箭頭
const 圖 = $('地圖'), 筆 = 圖.getContext('2d');
function 畫地圖() {
  const W = 圖.width, s = W / 26, cx = W / 2, cy = W / 2, 到圖 = (x, y) => [cx - x * s, cy + y * s];   // 面向大街：東在左、北在下
  筆.clearRect(0, 0, W, W); 筆.fillStyle = '#0009'; 筆.fillRect(0, 0, W, W);
  筆.fillStyle = '#5a4a3a'; 筆.fillRect(0, 到圖(0, -6.5)[1] - 6 * s, W, 12 * s * 0.5);                       // 大街
  筆.fillStyle = '#ffffffcc'; 筆.font = `${Math.round(W / 11)}px sans-serif`; 筆.textAlign = 'center'; 筆.fillText('大街', cx, 到圖(0, -9)[1] + 4);
  for (const ox of [-10, 10]) { const [x, y] = 到圖(ox + 5, -5); 筆.strokeStyle = '#888'; 筆.strokeRect(x, y, 10 * s, 10 * s); 筆.fillStyle = '#aaa'; 筆.fillText(ox > 0 ? '左鄰' : '右鄰', 到圖(ox, 0)[0], 到圖(0, -1)[1]); }
  const [rx, ry] = 到圖(5, -5); 筆.fillStyle = '#c8c1b455'; 筆.fillRect(rx, ry, 10 * s, 10 * s);
  局.入口.forEach((e, g) => { if (e.型 !== '牆') return; const 比 = Math.min(1, 局.堆[g] / e.爬高); 筆.strokeStyle = 比 > 0.7 ? '#ff5a4a' : 比 > 0.3 ? '#e0b04a' : '#6fcf6f'; 筆.lineWidth = 2 + 比 * 4;
    const [a, b] = e.鄰棟 ? [[e.門口[0] - 4, e.門口[1] + 0.8], [e.門口[0] + 4, e.門口[1] + 0.8]] : e.方向[0] ? [[e.方向[0] * 5, -5], [e.方向[0] * 5, 5]] : [[-5, e.方向[1] * 5], [5, e.方向[1] * 5]];
    const p = 到圖(...a), q = 到圖(...b); 筆.beginPath(); 筆.moveTo(...p); 筆.lineTo(...q); 筆.stroke(); });
  筆.fillStyle = '#ff5a4a'; for (const z of 局.屍) if (!z.死 && z.上) { const [x, y] = 到圖(z.x, z.y); 筆.fillRect(x - 1.5, y - 1.5, 3, 3); }
  筆.fillStyle = '#ff8a7a88'; let k = 0; for (const z of 局.屍) { if (z.死 || z.上 || z.狀 === '堆' || z.室內 || z.狀 === '爬樓') continue; const [x, y] = 到圖(z.x, z.y); if (x < 0 || y < 0 || x > W || y > W) continue; 筆.fillRect(x - 1, y - 1, 2, 2); if (++k > 400) break; }
  局.人.forEach((p, i) => { if (i === 我 || p.死) return; const [x, y] = 到圖(p.x, p.y); 筆.fillStyle = p.倒 > 0 ? '#ff5a4a' : '#5a9cff'; 筆.font = 'bold 13px sans-serif'; 筆.fillText((p.樓 || 1) > 1 || !樓層景 ? '▲' : '●', x, y + 4); });
  const h = 局.人[我], [x, y] = 到圖(h.x, h.y), fx = -Math.sin(偏), fz = -Math.cos(偏), ax = -fx, ay = -fz;   // 三維前方 → 地圖方向
  筆.save(); 筆.translate(x, y); 筆.rotate(Math.atan2(ax, -ay)); 筆.fillStyle = '#fff'; 筆.beginPath(); 筆.moveTo(0, -7); 筆.lineTo(5, 5); 筆.lineTo(-5, 5); 筆.closePath(); 筆.fill(); 筆.restore();
}
function 結束() {
  if (房間) return 組隊結束();
  const h = 局.人[我], r = 局.結束;
  $('結果').innerHTML = `<b style="font-size:20px;color:${r.贏 ? '#8fd18f' : '#ff7b6b'}">${r.贏 ? '撐過三分鐘！' : '失敗：' + r.因}</b><br>這局 ${算分({ 殺: h.殺, 難度, 贏: r.贏 })} 分　你殺了 ${h.殺} 隻，全隊 ${局.計.殺} 隻；爬上頂樓 ${局.計.爬上來} 隻，從樓梯上來 ${局.計.走樓梯上來} 隻`;
  $('開始').textContent = '再來一局'; $('畫面頁').style.display = 'flex'; 畫選單(); 結算救人(null);
  上榜({ 殺: h.殺, 全隊: 局.計.殺, 武: h.武, 難度, 贏: r.贏 ? 1 : 0, 秒: Math.round(局.時), 伴: 伴名() });
}
// ── 排行榜：同一台手機、同一個暱稱，留最好的一局（跟零號街區一樣，不用登入）──
// 分數＝你殺的 × 難度倍（簡單 1、普通 1.5、困難 2）＋撐過 300
// 後端照順序挑：一、公開榜（排行榜設定.js 填了 Supabase 網址和公開金鑰，放在公開網址時用）；二、Claude 頁面的資料庫；三、只記在這台手機
const 難度倍 = [1, 1.5, 2], 算分 = r => Math.round(r.殺 * 難度倍[r.難度] + (r.贏 ? 300 : 0));
const 存 = 記;
const 裝置 = 存.讀('屍潮裝置') || (() => { const v = Array.from(crypto.getRandomValues(new Uint8Array(9)), b => b.toString(16).padStart(2, '0')).join(''); 存.寫('屍潮裝置', v); return v; })();
let 榜 = null, 榜列 = [];
$('名字').value = (() => { try { return sessionStorage.getItem('屍潮這頁名'); } catch (e) { return null; } })() || 存.讀('屍潮名字') || '';
$('名字').onchange = () => 存.寫('屍潮名字', $('名字').value.trim().slice(0, 12));
function 畫榜(註) {
  const 表格 = $('榜單'); 表格.textContent = '';
  if (註 != null) $('榜註').textContent = 註;
  榜列.forEach((d, i) => { const 列 = document.createElement('div'); 列.className = 'row' + (d.我 ? ' 我' : '');
    [String(i + 1), (d.名 || '玩家') + (d.伴 ? '・' + d.伴 : ''), String(d.分), `${d.武}・${難度們[d.難度] ? 難度們[d.難度][0] : ''}`, d.贏 ? '撐過' : '倒地'].forEach(t => { const c = document.createElement('span'); c.textContent = t; 列.appendChild(c); });
    表格.appendChild(列); });
  if (!榜列.length && 榜) { const 空 = document.createElement('div'); 空.className = '空'; 空.textContent = '還沒有人上榜，打一局就是第一名'; 表格.appendChild(空); }
}
// 公開榜：Supabase 的網址介面（公開金鑰本來就是給網頁用的；資料表只准新增、不准改刪）
function 公開後端(網址, 金鑰) {
  const 頭 = { apikey: 金鑰, Authorization: 'Bearer ' + 金鑰, 'Content-Type': 'application/json' };
  const 送 = (表名, 資料) => fetch(`${網址}/rest/v1/${表名}`, { method: 'POST', headers: { ...頭, Prefer: 'return=minimal' }, body: JSON.stringify(資料) }).then(r => { if (!r.ok) throw new Error(r.status); });
  return {
    名: '公開榜',
    async 讀() { const r = await fetch(`${網址}/rest/v1/rank_best?select=device,name,score,kills,weapon,diff,win,buddy&order=score.desc&limit=30`, { headers: 頭 }); if (!r.ok) throw new Error(r.status);
      return (await r.json()).map(d => ({ 名: d.name, 分: d.score, 殺: d.kills, 武: d.weapon, 難度: d.diff, 贏: d.win, 伴: d.buddy || '', 我: d.device === 裝置 })); },
    async 寫(列, 錄影) { await 送('scores', { device: 裝置, name: 列.名, score: 列.分, kills: 列.殺, team_kills: 列.全隊, weapon: 列.武, diff: 列.難度, win: 列.贏, seconds: 列.秒, rules: 表版, ...(列.伴 ? { buddy: 列.伴 } : {}) });
      try { await 送('replays', { device: 裝置, name: 列.名, score: 列.分, rules: 表版, data: 錄影 }); } catch (e) {} },
  };
}
// Claude 頁面的資料庫：要登入 Claude、而且被設成可以編輯才寫得進去
function 頁面後端(db, 我id) {
  return {
    名: 'Claude 頁面',
    讀: () => db.collection('rank').orderBy('score', 'desc').limit(30).get().then(s => s.docs.map(d => ({ ...d.data(), 我: d.id === 我id }))),
    async 寫(列, 錄影) { if (!我id) throw new Error('沒登入');
      const 舊 = await db.doc('rank/' + 我id).get(); if (舊.exists && (舊.data().分 || 0) >= 列.分) return;
      await db.doc('replay/' + 我id).set({ ...錄影, 分: 列.分 }); await db.doc('rank/' + 我id).set({ ...列, score: 列.分, 版: 表版, 時: Date.now() }); },
  };
}
async function 讀榜(註) {
  if (!榜) return;
  try { 榜列 = await Promise.race([榜.讀(), new Promise((_, 拒) => setTimeout(() => 拒(new Error('逾時')), 10000))]); 畫榜(註 ?? '同一台手機、同一個暱稱，留最好的一局'); }
  catch (e) { 畫榜('排行榜暫時連不上，等一下按「更新」'); }
}
$('更新榜').onclick = () => 讀榜();
(async () => {
  const 自己最好 = +(存.讀('屍潮最好') || 0); if (自己最好) $('榜註').textContent = `這台手機的最好成績：${自己最好} 分`;
  const 設 = await import('./排行榜設定.js').then(m => m.公開榜).catch(() => null);
  if (設 && 設.網址 && 設.公開金鑰) 榜 = 公開後端(設.網址.replace(/\/$/, ''), 設.公開金鑰);
  else { const db = window.claude && await window.claude.use('db'), u = window.claude && await window.claude.use('user');
    if (db) 榜 = 頁面後端(db, u ? await u.id() : null); }
  if (!榜) { $('榜註').textContent = (自己最好 ? `這台手機的最好成績：${自己最好} 分。` : '') + '這裡沒有連上排行榜'; return; }
  讀榜();
})();
async function 上榜(r) {
  const 分 = 算分(r), 名 = ($('名字').value.trim() || '玩家').slice(0, 12);
  if (分 > +(存.讀('屍潮最好') || 0)) 存.寫('屍潮最好', String(分));
  if (!榜) return;
  try { await 榜.寫({ 名, 分, ...r }, { ...錄, 結果: r }); await 讀榜(`這局 ${分} 分，已送上排行榜`); }
  catch (e) { 畫榜(榜.名 === 'Claude 頁面' ? '這裡要登入 Claude 而且可以編輯，才存得進排行榜' : '這局沒有存到排行榜，網路不穩'); }
}
// 自動畫質：太卡就降解析度
let 幀 = 0, 幀起 = performance.now();
// ── 右手的武器（第一人稱）：另外一個小場景，畫在最上層，不會插進牆裡 ──
const 槍景 = new THREE.Scene(); 槍景.add(new THREE.HemisphereLight(0xffd8c0, 0x3e3048, 1.9));
{ const l = new THREE.DirectionalLight(0xffb27a, 1.5); l.position.set(-1, 1.2, 0.6); 槍景.add(l); }
const 槍架 = new THREE.Group(); 槍景.add(槍架);
const 材 = c => new THREE.MeshLambertMaterial({ color: c });
const 鐵 = 材(0x2b2d31), 深鐵 = 材(0x1b1c1f), 木 = 材(0x6b4428), 手套 = 材(0x3a3128), 綠 = 材(0x4a5a3a);
function 塊(g, w, h, d, m, x, y, z, rx = 0) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.x = rx; g.add(o); return o; }
function 管(g, r, l, m, x, y, z, 軸 = 'z') { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 14), m); if (軸 === 'z') o.rotation.x = Math.PI / 2; o.position.set(x, y, z); g.add(o); return o; }
const 槍們 = {}, 口位 = {};
{ const g = new THREE.Group();   // 步槍：木托、長槍管、彈匣
  塊(g, 0.055, 0.07, 0.42, 鐵, 0, 0, 0); 管(g, 0.012, 0.36, 深鐵, 0, 0.012, -0.38); 塊(g, 0.05, 0.085, 0.22, 木, 0, -0.025, 0.3);
  塊(g, 0.04, 0.05, 0.2, 木, 0, -0.03, -0.24); 塊(g, 0.03, 0.11, 0.05, 深鐵, 0, -0.08, -0.03, 0.2); 塊(g, 0.02, 0.03, 0.08, 深鐵, 0, 0.05, -0.05);
  塊(g, 0.075, 0.06, 0.11, 手套, 0, -0.07, -0.2); 塊(g, 0.07, 0.07, 0.1, 手套, 0.01, -0.07, 0.12);
  槍們.步槍 = g; 口位.步槍 = [0, 0.012, -0.57]; }
{ const g = new THREE.Group();   // 機槍：粗機匣、散熱套管、彈鼓
  塊(g, 0.085, 0.1, 0.5, 鐵, 0, 0, 0); 管(g, 0.03, 0.4, 深鐵, 0, 0.01, -0.44); 管(g, 0.014, 0.12, 深鐵, 0, 0.01, -0.69);
  管(g, 0.07, 0.06, 深鐵, 0, -0.09, -0.02, 'x').rotation.z = Math.PI / 2; 塊(g, 0.06, 0.09, 0.22, 深鐵, 0, -0.01, 0.33);
  塊(g, 0.085, 0.06, 0.11, 手套, 0, -0.08, -0.22); 塊(g, 0.08, 0.075, 0.1, 手套, 0.01, -0.08, 0.14);
  槍們.機槍 = g; 口位.機槍 = [0, 0.01, -0.76]; }
{ const g = new THREE.Group();   // 弓箭：豎在左前方的弓（像「(」），弦拉直，箭搭在弦上往前指
  const R = 0.42, 半 = 0.62, cx = 0.3; const 弓 = new THREE.Mesh(new THREE.TorusGeometry(R, 0.014, 8, 36, 半 * 2), 木); 弓.rotation.z = Math.PI - 半; 弓.position.set(cx, 0, 0); g.add(弓);
  const 端x = cx - R * Math.cos(半), 端y = R * Math.sin(半);
  const 弦 = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(端x, 端y, 0), new THREE.Vector3(端x + 0.05, 0, 0.06), new THREE.Vector3(端x, -端y, 0)]), new THREE.LineBasicMaterial({ color: 0xe8e0d0 })); g.add(弦);
  const 箭 = new THREE.Group(); 管(箭, 0.006, 0.6, 木, 0, 0, -0.27); const 頭 = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.06, 8), 深鐵); 頭.rotation.x = -Math.PI / 2; 頭.position.set(0, 0, -0.6); 箭.add(頭);
  塊(箭, 0.002, 0.03, 0.06, 材(0xb84a3a), 0, 0.012, 0.0); 箭.position.set(端x + 0.05, 0, 0.06); 箭.rotation.y = 0.18; g.add(箭);
  塊(g, 0.07, 0.11, 0.07, 手套, cx - R, 0, 0);   // 握弓的手
  槍們.弓箭 = g; 口位.弓箭 = [0, 0, -0.5]; }
{ const g = new THREE.Group();   // 榴彈發射器：粗短的炮管
  管(g, 0.045, 0.34, 綠, 0, 0, -0.12); 管(g, 0.05, 0.03, 深鐵, 0, 0, -0.3); 塊(g, 0.06, 0.07, 0.22, 深鐵, 0, -0.035, 0.14);
  塊(g, 0.03, 0.1, 0.04, 深鐵, 0, -0.09, 0.03, 0.25); 塊(g, 0.075, 0.06, 0.1, 手套, 0, -0.08, -0.16); 塊(g, 0.07, 0.07, 0.09, 手套, 0.01, -0.1, 0.06);
  槍們.榴彈 = g; 口位.榴彈 = [0, 0, -0.32]; }
for (const g of Object.values(槍們)) { g.visible = false; 槍架.add(g); }
// 第一人稱的「普通」階：一張手繪圖斜斜擺在慣用手那邊（槍口朝前），基本階還是上面那些素色方塊
const 繪槍們 = {}; 皮武.forEach((w, i) => { const g = new THREE.Group(), [寬, 高] = 繪寸[i];
  const m = new THREE.Mesh(new THREE.PlaneGeometry(寬 * 0.34, 高 * 0.34), new THREE.MeshLambertMaterial({ map: 繪圖[i], alphaTest: 0.5, side: THREE.DoubleSide }));
  g.add(m); g.userData.面 = m; g.visible = false; 槍架.add(g); 繪槍們[w] = g; });
const 火光 = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); 槍架.add(火光); 火光.visible = false;
let 後座 = 0, 閃光 = 0, 晃 = 0;
function 擺槍(dt) {
  const h = 局 && 局.人[我], 武 = h ? h.武 : '步槍', 繪 = !!h && 拿手繪(h), 看得見 = !!局 && !局.結束 && !看自己中 && !觀戰中() && !(h && (h.倒 > 0 || h.死));
  for (const [k, g] of Object.entries(槍們)) g.visible = k === 武 && !繪 && 看得見;
  for (const [k, g] of Object.entries(繪槍們)) g.visible = k === 武 && 繪 && 看得見;
  const g = (繪 ? 繪槍們 : 槍們)[武]; if (!g) return;
  後座 = Math.max(0, 後座 - dt * 9); 閃光 -= dt;
  const 換中 = h && h.彈 <= 0 ? 1 : 0, 走中 = h && Math.hypot(h.去x - h.x, h.去y - h.y) > 0.3 ? 1 : 0; 晃 += dt * (走中 ? 9 : 2);
  const 擺 = Math.sin(晃) * (走中 ? 0.012 : 0.004);
  const 弓 = 武 === '弓箭';
  g.position.set(((弓 ? -0.11 : 0.17) + 擺) * 手, (弓 ? -0.12 : -0.14) - 換中 * 0.16 + Math.abs(擺) * 0.6, (弓 ? -0.5 : -0.5) + 後座 * 0.07);
  g.rotation.set(後座 * 0.12 - 換中 * 0.5 + (弓 ? 0.08 : 0), (弓 ? -0.2 : 0.18) * 手, 換中 * 0.3 * 手); if (弓 && !繪) g.scale.setScalar(0.55);
  if (繪) { const 面 = g.userData.面;   // 手繪圖的槍口在圖的右邊：轉成往前、略朝準星；左撇子鏡像；弓箭立在前面
    if (弓) { g.position.set((-0.12 + 擺) * 手, -0.1 - 換中 * 0.16, -0.5 + 後座 * 0.05); 面.rotation.set(0, 0.9 * 手, 0); 面.scale.set(手, 1, 1); }
    else { g.position.set((0.2 + 擺) * 手, -0.15 - 換中 * 0.16 + Math.abs(擺) * 0.6, -0.5 + 後座 * 0.05); 面.rotation.set(0.05, 2.25 * 手, -0.12 * 手); const 大 = 武 === '步槍' ? 1.35 : 1; 面.scale.set(手 * 大, 大, 1); } }
  const [mx, my, mz] = 繪 ? [-0.09, 0.03, -0.13] : 口位[武]; 火光.position.set(g.position.x + mx * 手, g.position.y + my, g.position.z + mz);
  火光.visible = 閃光 > 0 && 武 !== '弓箭'; 火光.scale.setScalar(武 === '榴彈' ? 1.8 : 武 === '機槍' ? 1.2 : 1);
  槍架.position.copy(cam.position); 槍架.quaternion.copy(cam.quaternion);
}
// ── 看自己的鏡頭（只管畫面）：照 畫面法.js 的「畫面約束表」。牆、天花板、箱子先收成盒子，鏡頭不准進到離它們 0.25 公尺以內 ──
let 看自己中 = false, 上次看自己 = false, 擋盒 = null;
const 肩 = { 距: 4.0, 側: 0.72, 高: 0.65 };   // 側移收一點：自己不被左緣切掉（教學：右手人在左下、切掉不超過一半）   // 鏡頭在頭後 4 公尺、慣用手那邊 1 公尺、高 0.65 公尺：自己落在畫面左下（右手）、不蓋準星和喪屍來的方向
// 第一人稱的眼睛如果剛好落在門板、柱子這種薄東西裡面：往最近的那一邊推出去（只動鏡頭，人在引擎裡的位置不變）
function 推出盒(v) {
  if (!擋盒) 收擋盒();
  for (const { o, b } of 擋盒) { if (!o.visible || !b.containsPoint(v)) continue;
    const 選 = [[v.x - b.min.x, 'x', b.min.x - 0.06], [b.max.x - v.x, 'x', b.max.x + 0.06], [v.z - b.min.z, 'z', b.min.z - 0.06], [b.max.z - v.z, 'z', b.max.z + 0.06]].sort((a, c) => a[0] - c[0])[0];
    if (選[0] < 0.6) v[選[1]] = 選[2]; }
}
// 第一人稱準星前面不到 1.5 公尺就是牆或門板（貼著看，整片牆蓋滿畫面）：鏡頭往後退一點，最多 1.5 公尺，後面有牆就不退（只動鏡頭）
function 退一步(v) {
  const c仰 = Math.cos(仰), F = [-Math.sin(偏) * c仰, Math.sin(仰), -Math.cos(偏) * c仰], fx = -Math.sin(偏), fz = -Math.cos(偏);
  const 前 = 撞([v.x, v.y, v.z], [v.x + F[0], v.y + F[1], v.z + F[2]]); if (!(前 < 約束表.準星視距)) return;
  const 後 = 撞([v.x, v.y, v.z], [v.x - fx, v.y, v.z - fz]) - 約束表.鏡頭離牆 - 0.05;
  const 退 = Math.min(1.5, 約束表.準星視距 - 前, 後); if (退 > 0) { v.x -= fx * 退; v.z -= fz * 退; }
}
function 收擋盒() {
  擋盒 = []; scene.updateMatrixWorld(true);
  for (const o of scene.children) { if (!o.isMesh || o.isInstancedMesh || !o.geometry) continue; o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z) > 200) continue;
    const b = new THREE.Box3().setFromObject(o); if (b.isEmpty()) continue; b.expandByScalar(0.02); 擋盒.push({ o, b, 寬: b.clone().expandByScalar(約束表.鏡頭離牆 + 0.03) }); }
}
const 射 = new THREE.Ray(), 撞點 = new THREE.Vector3(), 起v = new THREE.Vector3(), 向v = new THREE.Vector3();
function 撞(起, 終, 長) {   // 從頭往鏡頭方向，多遠會進到「離牆 0.25 公尺」的範圍；沒撞到回傳 Infinity
  if (!擋盒) 收擋盒();
  起v.set(起[0], 起[1], 起[2]); 向v.set(終[0] - 起[0], 終[1] - 起[1], 終[2] - 起[2]).normalize(); 射.set(起v, 向v);
  let 近 = Infinity;
  for (const { o, b, 寬 } of 擋盒) { if (!o.visible) continue; const 盒 = 寬.containsPoint(起v) ? b : 寬; if (盒.containsPoint(起v)) continue;
    if (射.intersectBox(盒, 撞點)) { const d = 撞點.distanceTo(起v); if (d < 近) 近 = d; } }
  const 地 = 起[1] - 0.3; if (向v.y < -1e-6) 近 = Math.min(近, 地 / -向v.y * 1);   // 地面（大地板太大不收成盒子）
  return 近 + 約束表.鏡頭離牆;   // 放鏡頭() 會再減掉離牆距離
}
function 肩鏡頭(h) {
  const 頭 = [h.x, 人高(h) + 1.5, -h.y], c仰 = Math.cos(仰);
  const F = [-Math.sin(偏) * c仰, Math.sin(仰), -Math.cos(偏) * c仰], R = [Math.cos(偏), 0, -Math.sin(偏)];
  const U = [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]];
  const 點 = (距, 側, 高) => [0, 1, 2].map(i => 頭[i] - F[i] * 距 + R[i] * 側 + U[i] * 高);
  const 結 = 放鏡頭(頭, [點(肩.距, 肩.側 * 手, 肩.高), 點(肩.距, 肩.側 * 手, 肩.高 + 0.5), 點(肩.距, -肩.側 * 手, 肩.高)], 撞);
  return 結.看自己 ? 結.位 : null;
}
function 夾鏡頭(h) {   // 平滑移動中途也不准穿牆：從頭拉線到現在的鏡頭，撞到就停在撞點前
  const 頭 = [h.x, 人高(h) + 1.5, -h.y], c = [cam.position.x, cam.position.y, cam.position.z], d = Math.hypot(c[0] - 頭[0], c[1] - 頭[1], c[2] - 頭[2]);
  const 碰 = 撞(頭, c, d + 約束表.鏡頭離牆) - 約束表.鏡頭離牆; if (碰 < d) { const k = Math.max(0, 碰) / d; cam.position.set(頭[0] + (c[0] - 頭[0]) * k, 頭[1] + (c[1] - 頭[1]) * k, 頭[2] + (c[2] - 頭[2]) * k); return Math.max(0, 碰); }
  return d;
}
function 畫(now) {
  // 只暫停選單背後的渲染，不干預進行中的戰局與連線。
  if (測試視窗?.open && !房間 && (!局 || 局.結束)) { 上次 = 幀起 = now; 幀 = 0; return; }
  const dt = Math.min(0.1, (now - 上次) / 1000); 上次 = now;
  if (房間) 組隊每畫面(dt);
  else if (局 && !局.結束) {
    累 += dt * 快轉; while (累 >= 局.dt && !局.結束) { 一步(); 累 -= 局.dt; }
    if (局.結束) 結束();
  }
  if (局) {
    更新喪屍(now); 命中閃 -= dt; 特效每畫面(dt); 爽點每畫面(dt); 畫預知(); 畫飛彈();
    const h = 局.人[我];
    // 相機：站在自己的位置；走到牆邊就探頭出去（才看得到牆腳的屍山）
    const [ex, ey, eh] = 眼位(局, h);   // 眼睛位置跟引擎算視線用的同一個（看得到＝打得到）
    看自己中 = false;
    if (第三人稱 && !(h.倒 > 0)) {        // 第三人稱：照「畫面約束表」繞著肩膀轉的鏡頭，撞牆就換角度或拉近，太擠就改回第一人稱
      const 位 = 肩鏡頭(h);
      if (位) { 臨.set(位[0], 位[1], 位[2]); if (!上次看自己) cam.position.copy(臨); else cam.position.lerp(臨, 0.3); 看自己中 = 夾鏡頭(h) >= 約束表.鏡頭最近;
        // 看自己時，眼睛正前方看得到的地方（最多 15 公尺、跟眼睛一樣高），鏡頭也要看得到（站在屋裡從門口看出去，門框會擋住外面那段街）：擋住就改回第一人稱
        if (看自己中) { const 眼看 = Math.min(15, 撞([ex, eh, -ey], [ex - Math.sin(偏), eh, -ey - Math.cos(偏)]) - 約束表.鏡頭離牆 - 0.3), 前 = [ex - Math.sin(偏) * 眼看, eh, -ey - Math.cos(偏) * 眼看], 長 = Math.hypot(前[0] - 臨.x, 前[1] - 臨.y, 前[2] - 臨.z); if (撞([臨.x, 臨.y, 臨.z], 前) - 約束表.鏡頭離牆 < 長) 看自己中 = false; } }
    }
    if (!看自己中) { 臨.set(ex, h.倒 > 0 ? 人高(h) + 0.4 : eh, -ey); 推出盒(臨); 退一步(臨); if (上次看自己) cam.position.copy(臨); else cam.position.lerp(臨, 0.25); }
    上次看自己 = 看自己中;
    cam.rotation.order = 'YXZ'; cam.rotation.set(仰, 偏, 0);
    自己.g.visible = 看自己中 && !h.死 && !觀戰中(); if (自己.g.visible) 擺隊友(自己, h, 我的皮, true);
    局.人.forEach((p, k) => { const t = 隊友[k]; t.g.visible = k !== 我 && !p.死; if (!t.g.visible) return; 擺隊友(t, p, 座皮(k)); });
    擺名牌();
    物資.scale.setScalar(0.4 + 0.6 * Math.max(0, 局.庫血 / 表.基地.庫血));
    頂門mesh.visible = 局.門血[局.入口.findIndex(e => e.室內)] > 0;
    if (樓層景) { const g = 局.入口.findIndex(e => e.型 === '門'); 鐵捲門mesh.visible = 局.門血[g] > 0; }
    介面(); 畫地圖();
  } else if (樓層景) { cam.position.set(-1.2, 層表[層表.length - 1].地 + 1.6, 3.5); cam.rotation.order = 'YXZ'; cam.rotation.set(-0.45, 0, 0); } else { cam.position.set(1.5, H + 1.6, 4.3); cam.rotation.order = 'YXZ'; cam.rotation.set(-0.3, Math.PI - 0.5, 0); }
  卡材.uniforms.uTime.value = 群材.uniforms.uTime.value = now / 1000;
  const 震x = 震 > 0 ? (Math.random() - 0.5) * 震 : 0, 震y = 震 > 0 ? (Math.random() - 0.5) * 震 : 0; cam.position.x += 震x; cam.position.y += 震y;
  renderer.render(scene, cam); cam.position.x -= 震x; cam.position.y -= 震y;
  擺槍(dt); renderer.autoClear = false; renderer.clearDepth(); renderer.render(槍景, cam); renderer.autoClear = true;
  幀++; if (now - 幀起 > 2000) { const f = 幀 * 1000 / (now - 幀起); 幀 = 0; 幀起 = now; if (f < 40 && 解析 > 0.6) { 解析 -= 0.2; 設解析(); } else if (f > 58 && 解析 < 1.4) { 解析 += 0.1; 設解析(); } }
}
// ══ 組隊：揪朋友守城（P1 無腦組隊）══
// 房主每 0.1 秒封一拍（大家的指令＋座位變動），每台照拍跑同一個引擎；只傳指令，不傳畫面。
let 房間 = null, 發令累 = 0, 上次去 = null, 已結 = false, 看座 = 0;
const 網址參 = new URLSearchParams(location.search), 進房號 = (網址參.get('r') || 網址參.get('房') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
const 玩家id = (() => { try { let v = sessionStorage.getItem('屍潮玩家'); if (!v) { v = Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(16).padStart(2, '0')).join(''); sessionStorage.setItem('屍潮玩家', v); } return v; } catch (e) { return Math.random().toString(16).slice(2, 14); } })();
function 做傳輸() {
  if (網址參.get('網') === '本機') return 本機傳輸();
  if (!window.peerjs || !window.peerjs.Peer) throw new Error('連線元件沒載入');
  return 網路傳輸(window.peerjs.Peer, 網址參.get('中繼'));
}
const 觀戰中 = () => !!房間 && 房間.我座 < 0;
function 座皮(k) {   // 真人座：用他自己選的角色；機器人座：照武器（跟以前一樣）
  if (房間 && 房間.座) { const s = 房間.座[k]; if (s && s.主 && s.皮 >= 0) return s.皮; }
  let 皮 = Math.max(0, 皮武.indexOf(局.人[k].武)); const 我身 = 主角法.身體(我的皮, 主規).基本; if (!房間 && k !== 我 && 皮 === 我身) 皮 = [0, 1, 2, 3].filter(x => x !== 我身)[k % 3]; return 皮;
}
const 名牌們 = [0, 1, 2, 3].map(() => { const d = document.createElement('div'); d.className = '名牌'; $('介面').appendChild(d); return d; });
const 投 = new THREE.Vector3();
function 擺名牌() {
  局.人.forEach((p, k) => { const d = 名牌們[k], s = 房間 ? 房間.座 && 房間.座[k] : (局.隊名 && 局.隊名[k] ? { 狀: '救到', 名: 局.隊名[k] } : null);
    if (k === 我 || p.死 || !s) { d.style.display = 'none'; return; }
    投.set(p.x, 人高(p) + 2.05, -p.y).project(cam);
    if (投.z > 1 || Math.abs(投.x) > 1.1 || Math.abs(投.y) > 1.1) { d.style.display = 'none'; return; }
    const 伴值 = 房間 ? ((房間.名單 || []).find(x => x.主 && x.主 === s.主) || s).伴 : '', 伴 = 伴值 ? `・${伴值}` : '', 字 = s.狀 === '救到' ? `${s.名}・${p.武}` : s.狀 === '真人' ? s.名 + 伴 : s.狀 === '代打' ? `${s.名}${伴}（機器人代打）` : '機器人';
    if (d.textContent !== 字) d.textContent = 字; d.classList.toggle('機', s.狀 !== '真人' && s.狀 !== '救到');
    d.style.display = 'block'; d._x = (投.x + 1) / 2 * innerWidth; d._y = (1 - 投.y) / 2 * innerHeight; });
  // 兩個名牌疊在一起（例如一個在樓上一個在樓下）：後面的往下挪一行，才看得清楚
  const 有 = 名牌們.filter(d => d.style.display !== 'none').sort((a, b) => a._y - b._y);
  for (let i = 1; i < 有.length; i++) for (let j = 0; j < i; j++) if (Math.abs(有[i]._x - 有[j]._x) < 90 && Math.abs(有[i]._y - 有[j]._y) < 24) 有[i]._y = 有[j]._y + 24;
  for (const d of 有) { d.style.left = d._x + 'px'; d.style.top = d._y + 'px'; }
}
let 換頁中 = false;
function 組隊每畫面(dt) {
  if (換頁中) return;
  if (房間.局 && 房間.局 !== 局) 進新局();
  if (!局) { 房間.每畫面(dt); return; }
  我 = 房間.我座 >= 0 ? 房間.我座 : 看座; 定角色(局);   // 中途才拿到座位的也換上自己的造型
  document.body.classList.toggle('觀戰', 觀戰中());
  if (房間.我座 >= 0 && !局.結束) 報武器();   // 中途接手座位的人也看得到這局拿什麼
  if (!局.結束 && 房間.我座 >= 0 && !房間.追趕中) {
    發令累 += dt;
    if (發令累 >= 0.1) { 發令累 = 0;
      let 原 = []; try { 原 = 我的指令(); } catch (e) { console.error('指令錯誤', e && e.stack || e); }   // 手指這邊出錯，也不能讓房間停下來
      const cs = 原.filter(c => { if (c.類 !== '去') return true; const 同 = 上次去 && Math.abs(上次去[0] - c.x) < 0.02 && Math.abs(上次去[1] - c.y) < 0.02; 上次去 = [c.x, c.y]; return !同; });
      房間.送我的指令(cs); }
  }
  房間.每畫面(dt);
  if (待查 && 局.屍[待查.目] && (局.屍[待查.目].死 || 局.屍[待查.目].血 < 待查.前血)) { 命中閃 = 0.15; 待查 = null; }
  if (觀戰中()) { const 有 = 房間.座.findIndex(s => s.狀 === '真人'); 看座 = 有 >= 0 ? 有 : 0; }
  if (局.結束 && !已結) { 已結 = true; 我 = 房間.我座 >= 0 ? 房間.我座 : 看座; 結束(); }   // 這一畫面中途才拿到座位的，用新的座位結算
  if (局.結束) { const 鈕 = $('開始'), 字 = 房間.是房主 ? '再來一局' : '等房主開下一局…'; if (鈕.textContent !== 字) { 鈕.textContent = 字; 鈕.disabled = !房間.是房主; } }   // 中途換了房主也跟著變
  畫房間();
}
function 進新局() {
  const 他景 = 房間.局.設定.場景 || '頂樓';
  if (他景 !== 景名) { const u = new URL(location.href); u.searchParams.delete('f'); u.searchParams.set('景', 他景); if (!u.searchParams.get('r') && 房間.房號) u.searchParams.set('r', 房間.房號); location.replace(u.toString()); 換頁中 = true; return; }   // 房主開的是別的樓：用那個樓重新進來
  局 = 房間.局; 屍畫位.clear(); 摔.clear(); 已結 = false; 上次去 = null; 發令累 = 0; 待送.length = 0; 待查 = null;
  我 = 房間.我座 >= 0 ? 房間.我座 : 0; 定角色(局);   // 先知道自己坐哪，再把你選的造型放上去
  偏 = Math.PI; 仰 = -0.25; 前往 = 樓層景 ? 我的窗(局) : 局.入口.findIndex(e => e.名 === '南牆');
  $('畫面頁').style.display = 'none'; 房頁.style.display = 'none'; document.body.classList.remove('組隊結算'); 錄 = null; 報武器();
}
// 結算時誰是誰：真人寫名字；斷線由機器人代打的也是真人，照樣寫他的名字（以前寫成「機器人」）
const 人座名 = s => s && (s.狀 === '真人' || s.狀 === '代打') && s.名 ? s.名 : '機器人';
function 組隊結束() {
  const h = 局.人[我], r = 局.結束, 難 = Math.max(0, 難度們.findIndex(d => d[1] === 局.設定.調));
  const 隊名 = 房間.座.map((s, k) => `${人座名(s)} ${局.人[k].殺}`).join('、');
  $('結果').innerHTML = `<b style="font-size:20px;color:${r.贏 ? '#8fd18f' : '#ff7b6b'}">${r.贏 ? '全隊撐過三分鐘！' : '失敗：' + r.因}</b><br>` +
    (觀戰中() ? '' : `你殺了 ${h.殺} 隻　這局 ${算分({ 殺: h.殺, 難度: 難, 贏: r.贏 })} 分<br>`) + `全隊 ${局.計.殺} 隻（${隊名}）`;
  document.body.classList.add('組隊結算');
  $('開始').textContent = 房間.是房主 ? '再來一局' : '等房主開下一局…'; $('開始').disabled = !房間.是房主;
  $('畫面頁').style.display = 'flex'; 結算救人(k => 人座名((房間.名單 || [])[k]?.主 ? 房間.名單[k] : 房間.座[k]));
  if (!觀戰中()) 上榜({ 殺: h.殺, 全隊: 局.計.殺, 武: h.武, 難度: 難, 贏: r.贏 ? 1 : 0, 秒: Math.round(局.時), 伴: 伴名() });
}
// ── 房間面板：房號、QR、連結、四個座位 ──
const 房頁 = $('房間頁');
function 房連結() { const u = new URL(location.href); u.search = ''; u.searchParams.set('r', 房間.房號); for (const k of ['網', '中繼', '存']) if (網址參.get(k)) u.searchParams.set(k, 網址參.get(k)); if (景名 !== '頂樓') u.searchParams.set('f', 景名 === '二樓' ? '2' : '4'); return u.toString(); }
let 畫過房 = '';
function 畫房間(強制) {
  if (!房間) return;
  const 座字 = (房間.名單 || 房間.座 || []).map((s, k) => `<div class="座 ${s.狀 === '真人' ? '人' : ''}">${k + 1} 號位　${s.狀 === '真人' ? s.名 + (s.主 === 玩家id ? '（你）' : '') : s.狀 === '代打' ? s.名 + '（斷線，機器人代打）' : '機器人'}</div>`).join('');
  const 狀 = 房間.是房主 ? '你是房主' : 房間.狀態 === '已連上' ? '已加入' : 房間.狀態;
  const 鍵 = 座字 + 狀 + 房間.觀戰數 + (房間.不同步 ? 1 : 0);
  $('房狀').textContent = `${狀}${房間.觀戰數 ? `　${房間.觀戰數} 人排隊等空位` : ''}${房間.不同步 ? '　⚠ 畫面跟房主對不上' : ''}`;
  $('邀請').style.display = 'flex';
  const 鈕 = 提示.房間鈕(房間.是房主, !!房間.局, !!房間.局?.結束), 鈕鍵 = JSON.stringify(鈕) + 景名;
  if (!強制 && 鍵 + 鈕鍵 === 畫過房) return; 畫過房 = 鍵 + 鈕鍵;
  $('座位們').innerHTML = 座字;
  $('房景題').style.display = $('房景').style.display = 鈕.選景 ? '' : 'none';
  $('房景').innerHTML = 鈕.選景 ? 景們.map(k => `<button data-s="${k}" class="${k === 景名 ? '是' : ''}">${景顯名[k]}</button>`).join('') : '';
  $('房開始').style.display = 鈕.開始 ? '' : 'none'; $('房開始').textContent = 鈕.開始; $('房開始').disabled = !鈕.可開;
  $('房等').style.display = 鈕.等字 ? '' : 'none'; $('房等').textContent = 鈕.等字;
  $('收起房').style.display = 房間.局 && !房間.局.結束 ? '' : 'none';
}
const 景短名 = { 頂樓: '頂樓', 二樓: '二樓版', 四樓: '四樓版' };
const 景顯名 = { 頂樓: '頂樓（四人同一層）', 二樓: '二樓版', 四樓: '四樓版（一人一層）' };
// 房主按開始／再來一局
function 房開打() { if (!房間 || !房間.是房主 || (局 && !局.結束) || 房間.局中) return; document.body.classList.remove('組隊結算'); 房頁.style.display = 'none'; 房間.開新局(); }
$('房開始').onclick = () => { 啟聲(); 房開打(); };
// 房主換樓層：大家一起換頁、回到同一個房號（換頁才換得了整棟樓）
$('房景').onclick = e => { const b = e.target.closest('button'); if (!b || !房間 || !房間.是房主 || b.dataset.s === 景名) return;
  if (!房間.換景(b.dataset.s)) return;
  sessionStorage.setItem('屍潮重開房', JSON.stringify({ 號: 房間.房號, 時: Date.now() }));
  換頁中 = true; 收廳房(); setTimeout(() => { const u = new URL(location.href); u.search = ''; for (const k of ['網', '中繼', '存']) if (網址參.get(k)) u.searchParams.set(k, 網址參.get(k)); u.searchParams.set('景', b.dataset.s); location.replace(u.toString()); }, 400); };   // 等一下讓「換景」送出去
$('離房').onclick = () => { try { 房間?.離開(); } catch (e) {} 收廳房(); 換頁中 = true; const u = new URL(location.href); u.search = ''; for (const k of ['網', '中繼', '存']) if (網址參.get(k)) u.searchParams.set(k, 網址參.get(k)); if (景名 !== '頂樓') u.searchParams.set('景', 景名); location.href = u.toString(); };
$('回房間').onclick = () => { if (房間) 開房間頁(); };
// ── 進出提示：誰進來、誰走了，跳一行字 ──
let 上個名單 = null;
function 說進出(話們) { for (const x of 話們) { const d = document.createElement('div'); d.className = x.類; d.textContent = x.字; $('進出字').appendChild(d);
  setTimeout(() => { d.style.opacity = 0; }, 6000); setTimeout(() => d.remove(), 6500); } }   // 留 6 秒：吉士說有人進來不知道是誰
// ── 大廳：房主把房間報上清單；找房間的人看清單 ──
let 廳 = null;
function 要廳() { if (!廳) { try { 廳 = new 大廳({ 傳輸: 做傳輸(), 組表, 景們, 現在: () => performance.now(), 回報: (類, x) => { 組隊日誌.push([Math.round(performance.now()), '大廳' + 類, '']); if (類 === '列') 畫大廳(); } }); } catch (e) { return null; } } return 廳; }
function 收廳房() { try { 廳?.報房(null); 廳?.每拍(); } catch (e) {} }
setInterval(() => { if (!廳) return;
  if (房間 && 房間.是房主 && 房間.房號 && !換頁中) { const 座 = 房間.名單 || 房間.座 || []; 廳.報房({ 房號: 房間.房號, 主名: 房間.名, 景: 景名, 真人: 座.filter(s => s.狀 === '真人').length, 空位: 座.filter(s => s.狀 === '機器人').length, 局中: 房間.局中 }); }
  else if (廳.我房 && !換頁中) 廳.報房(null);
  廳.每拍(); if (大廳頁.style.display === 'flex') 畫大廳(); }, 500);
const 大廳頁 = $('大廳頁');
function 開大廳() { const h = 要廳(); 大廳頁.style.display = 'flex'; $('廳名').value = (記.讀('屍潮名字') || $('名字').value) ? 我名() : ''; if (!h) { $('廳狀').textContent = '這個瀏覽器連不上，只能自己玩'; return; } h.看(true); 畫大廳(); }
let 畫過廳 = '';
function 畫大廳() {
  if (!廳) return; const 列 = 廳.列 || [], 狀 = 廳.狀態;
  const 狀字 = !廳.有列 ? (狀 === '連不上' ? '連不上房間清單（網路不穩）。可以自己開一間，用 LINE 把連結傳給朋友。' : '找房間中…') : 列.length ? `有 ${列.length} 間房` : '';
  const 鍵 = 狀字 + JSON.stringify(列); if (鍵 === 畫過廳) return; 畫過廳 = 鍵;
  $('廳狀').textContent = 狀字;
  $('廳列').innerHTML = 廳.有列 && !列.length ? '<div class="廳空">目前沒人開房<br><small>按下面「自己開一間」，房間就會出現在這裡，別人打開也看得到</small></div>'
    : 列.map(r => { const t = 大廳法.房字(r, 景短名); return `<div class="廳房"><div><b>${字安(t.題)}</b><small>${字安(t.註)}</small><small>${字安(t.狀)}</small></div><button data-r="${r.房號}" data-s="${r.景}" ${大廳法.可加入(r) ? '' : 'disabled'}>${t.鈕}</button></div>`; }).join('');
}
function 要名字() { const 名 = ($('廳名').value || '').trim().slice(0, 12); if (!名) { $('廳名').focus(); $('廳名').placeholder = '先輸入暱稱'; return ''; } 記名(名); $('名字').value = 名; return 名; }
$('廳列').onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled || !要名字()) return;
  sessionStorage.setItem('屍潮自動加入', JSON.stringify({ 號: b.dataset.r, 時: Date.now() }));
  const u = new URL(location.href); u.search = ''; u.searchParams.set('r', b.dataset.r); for (const k of ['網', '中繼', '存']) if (網址參.get(k)) u.searchParams.set(k, 網址參.get(k)); if (b.dataset.s !== '頂樓') u.searchParams.set('景', b.dataset.s); location.href = u.toString(); };
$('關大廳').onclick = () => { 大廳頁.style.display = 'none'; 廳?.看(false); };
$('開一間').onclick = () => { if (!要名字()) return; 大廳頁.style.display = 'none'; 廳?.看(false); 開一間(); };
function 開房間頁() {
  const 連 = 房連結(); $('房號').textContent = 房間.房號; $('房連').textContent = 連;
  const q = qrcode(0, 'M'); q.addData(連); q.make(); $('房QR').innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  房頁.style.display = 'flex'; 畫房間(true);
  const 打中 = 局 && !局.結束 && 房間.局 === 局; 房頁.classList.toggle('等人', !打中); if (!打中 && !document.body.classList.contains('組隊結算')) $('畫面頁').style.display = 'none';
}
$('收起房').onclick = () => { 房頁.style.display = 'none'; };
$('邀請').addEventListener('pointerdown', e => { 開房間頁(); e.preventDefault(); e.stopPropagation(); });
$('複製連').onclick = async () => { try { await navigator.clipboard.writeText(房連結()); $('複製連').textContent = '已複製'; } catch (e) { $('複製連').textContent = '請長按上面的網址複製'; } setTimeout(() => $('複製連').textContent = '複製連結', 2000); };
$('LINE分享').onclick = () => { const 字 = `來頂樓一起守城！點連結輸入暱稱就能加入：${房連結()}`; if (navigator.share) navigator.share({ text: 字 }).catch(() => {}); else open('https://line.me/R/share?text=' + encodeURIComponent(字), '_blank'); };
// 這一頁的暱稱另外記在分頁裡：同一台電腦開兩頁時，換頁後不會被另一頁的名字蓋掉
function 記名(名) { 記.寫('屍潮名字', 名); try { sessionStorage.setItem('屍潮這頁名', 名); } catch (e) {} }
function 我名() { let v = null; try { v = sessionStorage.getItem('屍潮這頁名'); } catch (e) {} return (v || 記.讀('屍潮名字') || '玩家').slice(0, 12); }
function 新房間() {
  return new 組隊({ 表, 組表, 引擎: { 新局, 走一步, 機器人想, 雜湊 }, 傳輸: 做傳輸(), 我id: 玩家id, 名: 我名(), 皮: 我的皮, 伴: 伴名(), 技: 帶技(), 階: 帶階(), 勤: 帶勤(), 現在: () => performance.now(),
    回報: (類, x) => { 組隊日誌.push([Math.round(performance.now()), 類, 類 === '名單' || 類 === '座位' ? '' : JSON.stringify(x ?? '').slice(0, 80)]); if (組隊日誌.length > 300) 組隊日誌.shift();
      if (類 === '開局' || 類 === '名單' || 類 === '角色') 畫房間(); if (類 === '名單') { 重寫別人(); 說進出(提示.進出(上個名單, x, 玩家id)); 上個名單 = x; } if (類 === '房間沒了') 顯示加入錯('房主離開了，房間關掉了');
      if (類 === '換景') 跟著換景(x); } });
}
// 房主換了樓層：記下房號，換頁以後自動加回去
function 跟著換景(景) { if (!景們.includes(景) || 換頁中) return; 換頁中 = true;
  sessionStorage.setItem('屍潮自動加入', JSON.stringify({ 號: 房間.房號, 時: Date.now() }));
  const u = new URL(location.href); u.search = ''; u.searchParams.set('r', 房間.房號); for (const k of ['網', '中繼', '存']) if (網址參.get(k)) u.searchParams.set(k, 網址參.get(k)); if (景 !== '頂樓') u.searchParams.set('景', 景); location.replace(u.toString());
}
const 組隊日誌 = window.組隊日誌 = [];   // 出問題時看這裡（開發者工具輸入 組隊日誌）
const 房碼字 = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
$('揪朋友').onclick = () => { 啟聲(); const 名 = ($('名字').value || '').trim(); if (名) 記名(名.slice(0, 12)); 開大廳(); };
// 開房：先等人（像麻將三缺一），沒來的位子機器人坐；房主按開始才開打。換樓層重開時用同一個房號
async function 開一間(舊號) {
  $('揪朋友').disabled = true; $('揪朋友').textContent = '開房中…';
  try {
    房間 = 新房間(); 上個名單 = null;
    const 號 = 舊號 || Array.from(crypto.getRandomValues(new Uint8Array(4)), b => 房碼字[b % 房碼字.length]).join('');
    await 房間.開房(號, { 場景: 景名, 控屍: '混合', 守法: '自由走位', 腦袋: '聰明', 調: 難度們[難度][1], 武器: '隨機' }, { 等人: true, 世代們: 舊號 ? [0, 1, 2, 3, 0, 1] : [0] });
    要廳(); 開房間頁();
    if (舊號) $('房狀').textContent = `換到${景顯名[景名]}了，朋友馬上回來`;
  } catch (e) { 房間 = null; $('揪朋友').disabled = false; $('揪朋友').textContent = '找人一起守'; $('結果').textContent = '開房失敗：連不上配對伺服器（' + (e.message || e) + '）'; $('畫面頁').style.display = 'flex'; }
}
$('開始').addEventListener('click', e => { if (房間) { e.stopImmediatePropagation(); 房開打(); } }, true);
// ── 點朋友的連結進來：輸入暱稱、選角色、加入 ──
function 顯示加入錯(字) { $('加入錯').textContent = 字; $('加入錯').style.display = 'block'; $('自己開').style.display = 'block'; $('畫面頁').style.display = 'flex'; $('加入').disabled = false; $('加入').textContent = '再試一次'; }
if (進房號) {
  document.body.classList.add('來加入'); $('加入題').textContent = `加入朋友的房間　${進房號}`;
  $('暱稱').value = 我名() === '玩家' && !記.讀('屍潮名字') ? '' : 我名();
  $('加入').onclick = () => 加入一次();
  async function 加入一次(安靜) {
    const 名 = $('暱稱').value.trim().slice(0, 12); if (!名) { $('暱稱').focus(); $('暱稱').placeholder = '先輸入暱稱'; return false; }
    啟聲(); 記名(名); $('名字').value = 名; $('加入').disabled = true; $('加入').textContent = '連線中…'; $('加入錯').style.display = 'none';
    try { 上個名單 = null; 房間 = 新房間(); const 好 = await 房間.加入(進房號); if (!好) { 房間 = null; if (!安靜) 顯示加入錯('找不到這個房間，可能房主已經關掉了。可以請朋友再傳一次連結，或自己開一局。'); return false; } if (!房間.局) 開房間頁(); return true; }
    catch (e) { 房間 = null; if (!安靜) 顯示加入錯('連不上：' + (e.message || e)); return false; }
  }
  $('自己開').onclick = () => { location.href = location.pathname; };
  // 從房間清單點進來、或房主換了樓層：名字已經有了，自動加入；房主可能還在換頁，多試幾次
  const 自 = (() => { try { const v = JSON.parse(sessionStorage.getItem('屍潮自動加入') || 'null'); sessionStorage.removeItem('屍潮自動加入'); return v; } catch (e) { return null; } })();
  if (自 && 自.號 === 進房號 && Date.now() - 自.時 < 60000 && $('暱稱').value.trim()) (async () => {
    const 開 = Date.now(); $('加入題').textContent = `回到朋友的房間　${進房號}…`;
    while (Date.now() - 開 < 40000) { if (await 加入一次(true)) return; await new Promise(r => setTimeout(r, 1000)); }
    顯示加入錯('找不到這個房間，可能房主已經關掉了。可以請朋友再傳一次連結，或自己開一局。');
  })();
}
// 房主換了樓層、換頁回來：用同一個房號重開
{ const 重 = (() => { try { const v = JSON.parse(sessionStorage.getItem('屍潮重開房') || 'null'); sessionStorage.removeItem('屍潮重開房'); return v; } catch (e) { return null; } })();
  if (重 && !進房號 && Date.now() - 重.時 < 60000 && /^[A-Z0-9]{4,6}$/.test(重.號)) setTimeout(() => 開一間(重.號), 300); }
addEventListener('pagehide', () => { try { 房間?.離開(); } catch (e) {} });
// 一個畫面出錯不能讓整個遊戲停住（three.js 的畫面迴圈遇到錯誤就不會再叫下一格）
let 錯次 = 0;
renderer.setAnimationLoop(now => { try { 畫(now); } catch (e) { if (錯次++ < 5) { console.error('畫面錯誤', e && e.stack || e); (window.組隊日誌 || []).push([Math.round(now), '畫面錯誤', String(e && e.stack || e).slice(0, 300)]); } } });
// 沙盒測試用：讓機器人手指幫你轉頭瞄準最近的喪屍
window.測試 = {
  開局: (w, d = 1) => { 難度 = d; 開局(); },
  武值: (局, h, w) => 武值(局, h, w),
  局: () => 局, 慣用手: v => { 手 = v; }, 鏡頭: v => { 第三人稱 = !!v; 畫鏡頭(); }, 隊友狀態: () => 隊友.map(t => [+t.身.material.opacity.toFixed(2), t.g.visible]), 錄: () => 錄, 算分, 瞄準: () => 瞄準(), 相機: () => [cam.position.x, cam.position.y, cam.position.z], 畫位: i => 屍畫位.get(i),
  看向: (i) => { const p = 屍畫位.get(i); if (!p) return false; const dx = p[0] - cam.position.x, dy = p[1] - cam.position.y, dz = p[2] - cam.position.z; 偏 = Math.atan2(-dx, -dz); 仰 = Math.atan2(dy, Math.hypot(dx, dz)); return true; },
  倒數: () => 倒幾何.instanceCount,
  候選: () => [...屍畫位.keys()].filter(i => 看得到(局, 局.人[我], 局.屍[i])),
  開火: v => { 開火中 = v; }, 走: (x, y) => { 搖向 = [x, y]; }, 前往: g => { 前往 = g; }, 設視角: (a, b) => { 偏 = a; 仰 = b; }, 視角: () => [偏, 仰], 自動: v => { 自動 = v; 畫自動(); },
};
window.測試.房間 = () => 房間; window.測試.看隊友 = k => { const p = 局.人[k]; const dx = p.x - cam.position.x, dz = -p.y - cam.position.z, dy = 人高(p) + 1 - cam.position.y; 偏 = Math.atan2(-dx, -dz); 仰 = Math.atan2(dy, Math.hypot(dx, dz)); 前往 = -1; 自動 = false; }; window.測試.雜湊 = () => 局 && 雜湊(局); window.測試.我 = () => 我; window.測試.送 = c => 待送.push(c); window.測試.槍x = () => { const 武 = 局?.人[我]?.武; return 槍們[武] ? 槍們[武].position.x : null; }; window.測試.手 = () => 手; window.測試.收藏 = () => 收藏; window.測試.養成 = () => ({ 數: $('養成數').textContent, 列: [...document.querySelectorAll('#養成內 .救列 .名, #養成內 .庫卡, #養成內 .封卡')].map(d => d.textContent), 封鈕: [...document.querySelectorAll('#養成內 .封卡 button')].map(b => b.disabled) }); window.測試.隊友皮 = () => 隊友.map(t => t.皮); window.測試.名牌 = () => 名牌們.map(d => d.style.display === 'none' ? '' : d.textContent);
window.測試.手繪 = () => ({ 第一人稱: Object.entries(繪槍們).filter(([, g]) => g.visible).map(([k]) => k), 方塊: Object.entries(槍們).filter(([, g]) => g.visible).map(([k]) => k), 隊友: 隊友.map(t => t.g.visible ? t.槍.userData.武 : null), 階碼: 帶階() });   // P7 武器庫實測用
window.測試.瞄準 = () => { const i = 瞄準(); return { i, 太遠 }; };
window.測試.造型 = () => ({ 碼: 我的皮, 名: 我的造型名(), 主角: 我的主角(), 套: 主角法.碼到(我的皮, 主規).造型, 局皮: 局?.人[我]?.皮, 題: document.querySelector(".題角")?.textContent || "", 可: [...document.querySelectorAll("#角色選 button")].map(b => ({ 人: b.dataset.p ?? null, 套: b.dataset.o ?? null, 字: b.textContent, 是: b.classList.contains("是"), 關: b.disabled })) }); window.測試.身人 = k => (k === 我 ? 自己 : 隊友[k])?.身.userData.人; window.測試.身圖 = k => { const t = k === 我 ? 自己 : 隊友[k]; return decodeURIComponent(t?.身.material.map?.image?.src || ""); };
window.測試.特效慢 = v => { 特效慢 = v; }; window.測試.爆 = (x, y, 範 = 5) => 爆炸(new THREE.Vector3(x, 0, -y), 範);
window.測試.預知 = v => { if (v !== undefined) 預知中 = v; return 預狀; }; window.測試.丟 = () => 丟手榴彈(); window.測試.飛彈畫 = () => 飛彈畫.size; window.測試.特效數 = () => 特效們.length; window.測試.彈字 = () => 彈字.textContent; window.測試.雷鈕 = () => ({ 字: 彈鈕.innerText.replace(/\s+/g, ' '), 灰: 彈鈕.classList.contains('冷'), 顯示: getComputedStyle(彈鈕).display, 撿雷數, 按住: 預知中 });
window.測試.看屍 = i => { const q = 屍畫位.get(i); if (!q) return false; const [x, y, z] = q, dx = x - cam.position.x, dz = z - cam.position.z, dy = y - cam.position.y; 偏 = Math.atan2(-dx, -dz); 仰 = Math.atan2(dy, Math.hypot(dx, dz)); 前往 = -1; 自動 = false; return true; };
window.測試.設本局技 = i => { 鎖技 = i; 本局技 = i; 房間?.改伴(伴名(), 帶技(), 帶階(), 帶勤()); };
window.測試.內勤 = () => ({ 表: 內勤.崗位表(收藏, 勤規), 碼: 帶勤(), 隊: 我的隊(), 新: 收藏.救到.filter(x => x.新).length, 隊加: 局 ? 局.隊加 : null, 設定: 局 && 局.設定 ? 局.設定.內勤 : null, 雷: 局 && 局.人[我] ? 局.人[我].包.手榴彈 : null, 門: 局 ? 局.入口.map(e => e.血max) : null });
window.測試.出戰 = () => ({ 預種, 本局技, 三: 本局三(), 預武: 預武(), 隊: 我的隊(), 連殺: 連殺.數, 血池: 血池數, 震, 技能: 局 && 局.設定 ? 局.設定.技能 : null });   // 12-17 爽點驗收用
window.準備好 = true;

// ── 畫面約束量測（測試用，只讀畫面，不改遊戲）──
{
  const 盒們 = () => { if (!window.__擋盒) { const 盒 = []; scene.updateMatrixWorld(true); for (const o of scene.children) { if (!o.isMesh || o.isInstancedMesh || !o.geometry) continue; o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z) > 200) continue; const b = new THREE.Box3().setFromObject(o); if (b.isEmpty()) continue; b.expandByScalar(0.02); 盒.push(b); } window.__擋盒 = 盒; } return window.__擋盒; };
  const 實快 = new Map();
  const 實框 = t => { const im = t && t.image; if (!im || !im.width) return null; if (實快.has(im)) return 實快.get(im);
    const c = document.createElement('canvas'), n = 128; c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, n, n); const d = x.getImageData(0, 0, n, n).data;
    let a = n, b = n, e = -1, f = -1; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (d[(j * n + i) * 4 + 3] > 127) { a = Math.min(a, i); e = Math.max(e, i); b = Math.min(b, j); f = Math.max(f, j); }
    const r = e < 0 ? [0.5, 0.5, 0.5, 0.5] : [a / n, 1 - (f + 1) / n, (e + 1) / n, 1 - b / n]; 實快.set(im, r); return r; };
  window.測試.畫面量 = () => {
    const W = innerWidth, H = innerHeight, h = 局 && 局.人[我], c = cam.position.clone(); cam.updateMatrixWorld(true);
    const 頭 = h ? new THREE.Vector3(h.x, 人高(h) + 1.5, -h.y) : c.clone();
    let 在內 = c.y < 0.05, 被擋 = false, 最近 = Infinity; const 線 = new THREE.Ray(頭, c.clone().sub(頭).normalize()), 離頭 = c.distanceTo(頭), 點 = new THREE.Vector3();
    for (const b of 盒們()) { if (b.containsPoint(c)) 在內 = true; 最近 = Math.min(最近, b.distanceToPoint(c));
      if (離頭 > 0.05 && !b.containsPoint(頭) && 線.intersectBox(b, 點) && 點.distanceTo(頭) < 離頭) 被擋 = true; }
    let 框 = null;
    if (自己.g.visible) { const 角 = []; 自己.g.updateMatrixWorld(true); 自己.g.traverse(o => { if (!o.isMesh || !o.visible || !o.geometry) return; let p = o.parent, 見 = true; while (p) { if (!p.visible) 見 = false; p = p.parent; } if (!見) return; o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox.clone(), 實 = 實框(o.material && o.material.map);
        if (實) { const w = bb.max.x - bb.min.x, h = bb.max.y - bb.min.y; bb.min.x = bb.min.x + 實[0] * w; bb.max.x = bb.min.x + (實[2] - 實[0]) * w; const y0 = bb.min.y; bb.min.y = y0 + 實[1] * h; bb.max.y = y0 + 實[3] * h; }
        for (let i = 0; i < 8; i++) { const v = new THREE.Vector3(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).applyMatrix4(o.matrixWorld).project(cam); if (v.z < 1) 角.push([(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]); } });
      if (角.length) 框 = [Math.min(...角.map(a => a[0])), Math.min(...角.map(a => a[1])), Math.max(...角.map(a => a[0])), Math.max(...角.map(a => a[1]))]; }
    const 收 = (sel) => [...document.querySelectorAll(sel)].filter(e => { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.05 || !e.textContent.trim() && e.tagName !== 'CANVAS' && !e.classList.contains('鈕')) return false; let p = e.parentElement; while (p) { const q = getComputedStyle(p); if (q.display === 'none' || q.visibility === 'hidden') return false; p = p.parentElement; } const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1; }).map(e => { const r = e.getBoundingClientRect(); return { 名: e.id || e.className || e.tagName, 框: [r.left, r.top, r.right, r.bottom] }; });
    const 準 = $('準星').getBoundingClientRect();
    return { 寬: W, 高: H, 準: [(準.left + 準.right) / 2, (準.top + 準.bottom) / 2], 第三人稱: 自己.g.visible, 要看自己: 第三人稱, 角色框: 框, 鏡頭: { 在擋物內: 在內, 視線被擋: 被擋, 最近距: 最近, 離頭 }, 介面: 收('#介面 > :not(#準星):not(#搖桿):not(#發武字):not(#警告):not(#彈)'), 提示: 收('#發武字, #警告, #彈'), 相機: [c.x, c.y, c.z], 人: h ? [h.x, h.y, h.樓 || 1] : null };
  };
}
// ── 到位畫面量測（測試用）：剛走到一面牆時，喪屍出現的遠點、快打到你的近點、地平線，各落在畫面幾分之幾高 ──
window.測試.到位量 = g => {
  const e = 局.入口[g], h = 局.人[我], H = innerHeight; cam.updateMatrixWorld(true);
  const 投 = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(cam); return v.z < 1 && v.z > -1 ? (1 - v.y) / 2 : null; };
  const 出 = 局.表.屍出生, R = 出.距離 + (出.隨機加遠 || 0) / 2, 程 = 武值(局, h).射程, [ex, ey] = 眼位(局, h);
  const 看山 = !樓層景 && (e.鄰棟 || e.型 === '門') && !e.室內;
  const 顧門 = e.型 === '門' && !e.鄰棟 && !e.室內;   // 顧門（頂樓往下看樓下的門、樓層版一樓守鐵捲門）：要看得到門前射程內那一段街，不是 60 公尺外喪屍出生的地方
  const 遠 = 顧門 ? [e.門口[0] + e.方向[0] * 程 * 0.6, e.門口[1] + e.方向[1] * 程 * 0.6] : [e.方向[0] * R, e.方向[1] * R];   // 從頂樓顧樓下的門：要看得到門前射程內那一段街
  const 遠y = 投(遠[0], 0, -遠[1]);
  const 近 = 看山 ? e.門口 : [ex + e.方向[0] * 程 * 約束表.近點比, ey + e.方向[1] * 程 * 約束表.近點比];
  const 近y = 投(近[0], 0, -近[1]);
  const f = new THREE.Vector3(); cam.getWorldDirection(f); f.y = 0; f.normalize();
  const 地平線y = 投(cam.position.x + f.x * 1000, cam.position.y, cam.position.z + f.z * 1000);
  if (!擋盒) 收擋盒();
  const 先撞 = (向) => { const r = new THREE.Ray(cam.position.clone(), 向.clone().normalize()), q = new THREE.Vector3(); let d = Infinity, 物 = null;
    for (const { o, b } of 擋盒) { if (!o.visible || b.containsPoint(cam.position)) continue; if (r.intersectBox(b, q)) { const k = q.distanceTo(cam.position); if (k < d) { d = k; 物 = o.geometry.type + '@' + o.position.toArray().map(v => +v.toFixed(1)).join(','); } } } return [d, 物]; };
  const 視 = new THREE.Vector3(); cam.getWorldDirection(視); const [準距, 準物] = 先撞(視);
  let 遠擋 = false, 遠物 = null; if (!e.室內) { 遠擋 = true; for (const 高 of [0.8, 1.6]) { const 到 = new THREE.Vector3(遠[0], 高, -遠[1]).sub(cam.position); const [d, 物] = 先撞(到); if (d >= 到.length()) 遠擋 = false; else 遠物 = 物; } if (!遠擋) 遠物 = null; }   // 遠處的喪屍：身體（0.8 公尺）和頭（1.6 公尺）都被擋才算擋住
  return { 室內: !!e.室內, 可陡: 看山, 仰: 仰, 遠點y: e.室內 ? null : 遠y, 近點y: e.室內 ? null : 近y, 地平線y, 準星視距: 準距 === Infinity ? 999 : +準距.toFixed(2), 準物, 遠點被擋: 遠擋, 遠物, 相機: cam.position.toArray().map(v => +v.toFixed(2)), 看自己: 自己.g.visible };
};
window.測試.盒查 = () => { const c = cam.position; const 出 = []; scene.updateMatrixWorld(true); for (const o of scene.children) { if (!o.isMesh || o.isInstancedMesh || !o.geometry) continue; const bb = new THREE.Box3().setFromObject(o); if (bb.containsPoint(c)) 出.push({ 類: o.geometry.type, 參: o.geometry.parameters, 位: o.position.toArray().map(v => +v.toFixed(2)), 盒: [bb.min.toArray().map(v => +v.toFixed(2)), bb.max.toArray().map(v => +v.toFixed(2))], 見: o.visible, 材: o.material && o.material.side }); } return JSON.stringify({ 相機: c.toArray(), 出 }); };
