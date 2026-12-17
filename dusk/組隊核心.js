// 組隊核心：確定性 lockstep（只傳指令）。房主封拍、大家照拍走；座位照 座位.mjs（組隊表.json）。
// 不碰畫面、不碰真的網路：傳輸和時鐘由外面給，所以沙盒能用假網路測、手機用真網路玩，同一份程式。
import { 新房, 處理, 真人名單, 套座位事件, 技值, 階值, 勤值 } from './座位.js';

const 可收類 = new Set(['去', '打', '換武', '丟', '補血', '修']);
const 數 = v => (typeof v === 'number' && Number.isFinite(v)) ? Math.round(v * 100) / 100 : 0;
// 房主只收合法指令，而且「誰」一律改成送的人自己的座位（不能替別人開槍）
export function 清指令(cs, 座) {
  const 出 = [];
  if (!Array.isArray(cs)) return 出;
  for (const c of cs.slice(0, 12)) {
    if (!c || !可收類.has(c.類)) continue;
    const d = { 類: c.類, 誰: 座 };
    if (c.類 === '去' || c.類 === '丟') { d.x = 數(c.x); d.y = 數(c.y); }
    if (c.類 === '打') d.屍 = Number.isInteger(c.屍) ? c.屍 : -1;
    if (c.類 === '換武') d.武 = String(c.武 || '').slice(0, 4);
    if (c.類 === '修') d.門 = Number.isInteger(c.門) ? c.門 : -1;
    出.push(d);
  }
  return 出;
}
// 同一座位一拍內：「去」只留最後一個，其他照順序
function 合併(舊, 新) { const 去 = 新.filter(c => c.類 === '去').pop(); return [...舊.filter(c => !(去 && c.類 === '去')), ...新.filter(c => c.類 !== '去' || c === 去)]; }
const 拷座 = 座 => 座.map(s => ({ 狀: s.狀, 主: s.主, 名: s.名, 皮: s.皮, 伴: s.伴 || '', 技: 技值(s.技), 階: 階值(s.階), 勤: 勤值(s.勤) }));

export class 組隊 {
  constructor({ 表, 組表, 引擎, 傳輸, 我id, 名, 皮, 伴, 技, 階, 勤, 現在, 回報 }) {
    Object.assign(this, { 表, 組表, 引擎, 傳輸, 我id, 名, 皮, 伴: 伴 || '', 技: 技值(技), 階: 階值(階), 勤: 勤值(勤), 現在, 回報: 回報 || (() => {}) });
    this.房號 = null; this.世代 = 0; this.是房主 = false; this.局 = null; this.局號 = 0; this.拍們 = []; this.座 = null; this.名單 = null; this.觀戰數 = 0; this.房主id = null;
    this.連 = new Map(); this.主連 = null; this.聽 = new Map(); this.上次聽主 = 0; this.我的令 = []; this.累 = 0; this.不同步 = null; this.雜表 = new Map(); this.狀態 = '沒開';
    this.交接 = null; this.交接等 = []; this.等補到 = 0; this.缺要過 = -1;
  }
  get 我座() { return this.座 ? this.座.findIndex(s => s.主 === this.我id && s.狀 === '真人') : -1; }
  get 局中() { return !!(this.局 && !this.局.結束); }
  hub名(世代) { return `sc-${this.房號}-${世代}`; }
  秒() { return this.現在() / 1000; }

  // ══ 房主 ══
  // 選項.等人：開了房先不開打，等房主按開始（12-17 吉士：像麻將三缺一，先開房等人）
  // 選項.世代們：換樓層重開同一個房號時，舊的名字可能還沒放掉，依序試
  async 開房(房號, 開局設定, 選項 = {}) {
    this.房號 = 房號; this.房 = 新房(this.組表); this.開局設定 = 開局設定;
    const 世代們 = 選項.世代們 || [0]; let 錯 = null;
    for (const g of 世代們) { this.世代 = g; try { await this.當房主(); 錯 = null; break; } catch (e) { 錯 = e; } }
    if (錯) throw 錯;
    this.房事(處理(this.組表, this.房, { 類: '加入', 玩家: this.我id, 名: this.名, 皮: this.皮, 伴: this.伴, 技: this.技, 階: this.階, 勤: this.勤 }, this.秒()));
    if (!選項.等人) this.開新局(開局設定);
  }
  // 房主換樓層：大家一起換頁、再回到同一個房號（換頁的事交給畫面那邊）
  換景(景) { if (!this.是房主 || this.局中) return false; this.廣播({ t: '換景', 景 }); return true; }
  async 當房主() {
    await this.傳輸.開hub(this.hub名(this.世代), conn => this.有人連(conn));
    this.是房主 = true; this.主連 = null; this.房主id = this.我id; this.狀態 = '房主'; this.回報('角色', { 房主: true, 世代: this.世代 });
  }
  // 座位改了：局中＝放進下一拍（大家同一拍套用）；局外＝直接改、發名單
  房事(改) {
    if (!改.length) return;
    if (this.局中) this.待事.push(...改);
    else this.座 = 拷座(this.房.座);
    this.名單 = 拷座(this.房.座); this.觀戰數 = this.房.觀戰.length;
    this.廣播({ t: '名單', 座: this.名單, 觀戰數: this.觀戰數, 房主: this.我id });
    this.回報('名單', this.名單);
  }
  開新局(開局設定) {
    if (!this.是房主) return;
    this.局號++; this.開局設定 = 開局設定 || this.開局設定; this.種子 = ((Math.floor(this.現在()) * 7919 + this.局號 * 104729) & 0x7fffffff) || 1;
    this.座 = 拷座(this.房.座); this.座0 = 拷座(this.房.座);
    this.拍們 = []; this.待令 = new Map(); this.待事 = []; this.起時 = this.現在(); this.雜表.clear(); this.不同步 = null;
    this.建局(); this.廣播({ t: '局', ...this.局訊(0) }); this.回報('開局', { 局號: this.局號 });
  }
  局訊(從) { return { 局號: this.局號, 種子: this.種子, 設定: this.開局設定, 座0: this.座0, 從, 拍: this.拍們.slice(從), 世代: this.世代, 房主: this.我id }; }
  廣播(m) { for (const c of this.連.values()) c.送(m); }
  有人連(conn) {
    conn.on收(m => this.房主收(conn, m));
    conn.on關(() => { if (conn.id && this.連.get(conn.id) === conn) { this.連.delete(conn.id); this.房事(處理(this.組表, this.房, { 類: '掉線', 玩家: conn.id }, this.秒())); } });
  }
  // 換帶上場的倖存者名字（P3）：只是畫面上的名牌，不進引擎、不改座位狀態；房主改好再發名單
  // 技（技能編號）跟著伴一起送：下一局開局時照「座0」裡的技進引擎（這局已經開了就不改，四台才會一樣）
  // 階（武器庫裝了哪幾把普通）也一樣：下一局開局照座0進引擎
  // 勤（庇護所內勤的勤碼）也一樣：下一局開局照座0進引擎，每個人的內勤加給全隊
  改伴(伴, 技 = -1, 階 = this.階, 勤 = this.勤) {
    this.伴 = String(伴 || '').slice(0, 8); this.技 = 技值(技); this.階 = 階值(階); this.勤 = 勤值(勤);
    if (this.是房主) this.設伴(this.我id, this.伴, this.技, this.階, this.勤); else this.主連?.送({ t: '伴', 伴: this.伴, 技: this.技, 階: this.階, 勤: this.勤 });
  }
  設伴(id, 伴, 技 = -1, 階 = 0, 勤 = 0) {
    const p = this.房.玩家[id]; if (!p) return; p.伴 = 伴; p.技 = 技值(技); p.階 = 階值(階); p.勤 = 勤值(勤);
    for (const s of this.房.座) if (s.主 === id) { s.伴 = 伴; s.技 = p.技; s.階 = p.階; s.勤 = p.勤; }
    for (const w of this.房.觀戰) if (w.主 === id) { w.伴 = 伴; w.技 = p.技; w.階 = p.階; w.勤 = p.勤; }
    this.名單 = 拷座(this.房.座); this.廣播({ t: '名單', 座: this.名單, 觀戰數: this.房.觀戰.length, 房主: this.我id }); this.回報('名單', this.名單);
  }
  房主收(conn, m) {
    if (!m || typeof m !== 'object' || !this.是房主) return;
    const id = conn.id; if (id) this.聽.set(id, this.現在());
    if (m.t === 'hi') {
      const 新id = String(m.id || '').slice(0, 40); if (!新id || 新id === this.我id) return;
      const 舊 = this.連.get(新id); if (舊 && 舊 !== conn) 舊.關();
      conn.id = 新id; this.連.set(新id, conn); this.聽.set(新id, this.現在()); this.交接等 = this.交接等.filter(x => x !== 新id);
      // 交接後：對方手上的拍子比我多，先跟他要（同一個房主封的，一定是同一串的前段）
      if (this.局 && m.局號 === this.局號 && m.有拍 > this.拍們.length) { conn.送({ t: '要拍', 從: this.拍們.length }); this.等補到 = this.現在() + 3000; }
      const 從 = (m.局號 === this.局號 && m.有拍 >= 0) ? Math.min(m.有拍, this.拍們.length) : 0;
      if (this.局) conn.送({ t: '局', ...this.局訊(從), 結束: !!this.局.結束 });   // 還在等人、沒開打：不送局
      const 名 = String(m.名 || '玩家').slice(0, 12), 皮 = Number.isInteger(m.皮) ? m.皮 : -1, 伴 = String(m.伴 || '').slice(0, 8), 技 = 技值(m.技), 階 = 階值(m.階), 勤 = 勤值(m.勤);
      this.房事(處理(this.組表, this.房, { 類: this.房.玩家[新id] ? '回來' : '加入', 玩家: 新id, 名, 皮, 伴, 技, 階, 勤 }, this.秒()));
      conn.送({ t: '名單', 座: 拷座(this.房.座), 觀戰數: this.房.觀戰.length, 房主: this.我id });
    } else if (m.t === '令') {
      if (!id || m.局號 !== this.局號) return;
      const k = this.房.座.findIndex(s => s.主 === id && s.狀 === '真人'); if (k < 0) return;
      this.待令.set(k, 合併(this.待令.get(k) || [], 清指令(m.cs, k)));
    } else if (m.t === '對') {
      const 我的 = this.雜表.get(m.拍); if (我的 && m.局號 === this.局號 && 我的 !== m.雜) { this.不同步 = { 拍: m.拍, 誰: id }; this.回報('不同步', this.不同步); }
    } else if (m.t === '補拍') {
      if (m.局號 === this.局號 && Array.isArray(m.拍) && m.從 === this.拍們.length) { for (const b of m.拍) this.拍們.push(b); this.起時 = this.現在() - this.拍們.length * 100; this.回報('補拍', m.拍.length); }
      this.等補到 = 0;
    } else if (m.t === '缺') {
      if (m.局號 === this.局號 && Number.isInteger(m.從) && m.從 <= this.拍們.length) conn.送({ t: '局', ...this.局訊(m.從) });
    } else if (m.t === '伴') { if (id) this.設伴(id, String(m.伴 || '').slice(0, 8), 技值(m.技), 階值(m.階), 勤值(m.勤));
    } else if (m.t === '走') { if (id) { this.連.delete(id); conn.關(); this.房事(處理(this.組表, this.房, { 類: '離開', 玩家: id }, this.秒())); } }
  }
  封拍() {
    const T = this.拍們.length, cs = [];
    if (this.我的令.length) { const k = this.房.座.findIndex(s => s.主 === this.我id && s.狀 === '真人'); if (k >= 0) this.待令.set(k, 合併(this.待令.get(k) || [], 清指令(this.我的令, k))); this.我的令 = []; }
    for (const k of [...this.待令.keys()].sort((a, b) => a - b)) { const c = this.待令.get(k); if (c.length) cs.push([k, ...c]); }
    this.待令.clear();
    const b = [T, cs, this.待事.splice(0)]; this.拍們.push(b); this.廣播({ t: '拍', 局號: this.局號, b });
  }

  // ══ 加入的人 ══
  async 加入(房號) {
    this.房號 = 房號; this.是房主 = false; this.狀態 = '連線中';
    for (let g = 0; g < 4; g++) { try { await this.連房主(g); return true; } catch (e) {} }
    this.狀態 = '找不到房間'; this.回報('找不到房間', {}); return false;
  }
  async 連房主(世代) {
    const conn = await this.傳輸.連(this.hub名(世代));
    this.世代 = 世代; this.主連 = conn; this.上次聽主 = this.現在(); this.狀態 = '已連上'; this.交接 = null;
    conn.on收(m => { if (this.主連 === conn) this.客收(m); });
    conn.on關(() => { if (this.主連 === conn) this.上次聽主 = -1e9; });
    conn.送({ t: 'hi', id: this.我id, 名: this.名, 皮: this.皮, 伴: this.伴, 技: this.技, 階: this.階, 勤: this.勤, 局號: this.局號, 有拍: this.局 ? this.拍們.length : -1 });
    this.回報('角色', { 房主: false, 世代 });
  }
  客收(m) {
    if (!m || typeof m !== 'object' || this.是房主) return;
    this.上次聽主 = this.現在();
    if (m.房主) this.房主id = m.房主;
    if (m.t === '局') {
      if (m.局號 !== this.局號 || !this.局 || m.從 === 0) {   // 新的一局（或手上的接不上）：從頭建
        this.局號 = m.局號; this.種子 = m.種子; this.開局設定 = m.設定; this.座0 = m.座0; this.座 = 拷座(m.座0); this.拍們 = []; this.雜表.clear(); this.建局(); this.回報('開局', { 局號: this.局號 });
      }
      if (m.從 === this.拍們.length) for (const b of m.拍) this.拍們.push(b);
      this.世代 = m.世代 ?? this.世代; this.缺要過 = -1;
    } else if (m.t === '拍') {
      if (m.局號 !== this.局號) return;
      if (m.b[0] === this.拍們.length) this.拍們.push(m.b);
      else if (m.b[0] > this.拍們.length && this.缺要過 !== this.拍們.length) { this.缺要過 = this.拍們.length; this.主連?.送({ t: '缺', 局號: this.局號, 從: this.拍們.length }); }
    }
    else if (m.t === '名單') { this.名單 = m.座; this.觀戰數 = m.觀戰數; if (!this.局中) this.座 = 拷座(m.座); this.回報('名單', m.座); }
    else if (m.t === '換景') { if (typeof m.景 === 'string') this.回報('換景', m.景.slice(0, 8)); }
    else if (m.t === '要拍') { this.主連?.送({ t: '補拍', 局號: this.局號, 從: m.從, 拍: this.拍們.slice(m.從) }); }
  }

  // ══ 每台都一樣：照拍走 ══
  建局() {
    this.局 = this.引擎.新局(this.表, { ...this.開局設定, 真人: 真人名單(this.座), 技能: (this.座0 || []).map(s => s && s.主 ? 技值(s.技) : -1), 武階: (this.座0 || []).map(s => s && s.主 ? 階值(s.階) : 0), 內勤: (this.座0 || []).map(s => s && s.主 ? 勤值(s.勤) : 0) }, this.種子); this.局.種子用 = this.種子; this.累 = 0;
  }
  走拍(b) {
    const { 走一步, 機器人想, 雜湊 } = this.引擎, 局 = this.局;
    for (const ev of b[2]) 套座位事件(this.座, ev);
    局.設定.真人 = 真人名單(this.座);
    const 指令 = 機器人想(局);
    for (const [k, ...cs] of b[1]) for (const c of cs) 指令.push({ ...c, 誰: k });
    走一步(局, 指令);
    if (局.步 % 10 === 0) { const h = 雜湊(局); this.雜表.set(局.步, h); if (this.雜表.size > 300) this.雜表.delete(this.雜表.keys().next().value); if (!this.是房主) this.主連?.送({ t: '對', 局號: this.局號, 拍: 局.步, 雜: h }); }
    if (b[2].length) this.回報('座位', this.座);
    if (局.結束) { if (!this.是房主 && this.名單) this.座 = 拷座(this.名單); this.回報('結束', 局.結束); }
  }
  送我的指令(cs) { if (!this.局中 || this.我座 < 0 || !cs.length) return; if (this.是房主) this.我的令.push(...cs); else this.主連?.送({ t: '令', 局號: this.局號, cs }); }
  離開() { if (!this.是房主) this.主連?.送({ t: '走' }); }
  get 追趕中() { return !this.是房主 && this.局 && this.拍們.length - this.局.步 > 60; }

  // 每個畫面呼叫一次；回傳這畫面走了幾步
  每畫面(dt) {
    const 現 = this.現在(), 斷 = this.組表.心跳.斷線秒 * 1000; let 走 = 0;
    // 手機切到別的 App 回來（畫面停了好幾秒）：房主＝有人在就讓位重新加入、沒人就當作暫停；加入的人＝先試著連回原房主
    const 停了 = this.上次畫面 ? 現 - this.上次畫面 : 0; this.上次畫面 = 現;
    if (停了 <= 斷) this.上次連數 = this.是房主 ? this.連.size : 0;
    if (停了 > 斷 && this.房號) {
      if (this.是房主) { if (this.上次連數 || this.連.size) { this.上次連數 = 0; this.降級(); return 0; } this.起時 += 停了; for (const id of this.聽.keys()) this.聽.set(id, 現); }
      else if (this.主連 && !this.交接) { this.房主掉了(); }
    }
    if (!this.上次心 || 現 - this.上次心 > this.組表.心跳.間隔秒 * 1000) { this.上次心 = 現; if (this.是房主) this.廣播({ t: '心' }); else this.主連?.送({ t: '心' }); }
    if (this.是房主) {
      for (const [id, c] of this.連) if (現 - (this.聽.get(id) || 0) > 斷) { this.連.delete(id); c.關(); this.房事(處理(this.組表, this.房, { 類: '掉線', 玩家: id }, this.秒())); }
      for (const id of this.交接等) if (!this.連.has(id) && 現 - (this.聽.get(id) || 0) > 斷) { this.交接等 = this.交接等.filter(x => x !== id); this.房事(處理(this.組表, this.房, { 類: '掉線', 玩家: id }, this.秒())); }
      if (this.房.座.some(s => s.狀 === '代打')) this.房事(處理(this.組表, this.房, { 類: '逾時' }, this.秒()));
      if (this.等補到 && 現 > this.等補到) this.等補到 = 0;
      if (this.局中 && !this.等補到) {
        while (this.局.步 < this.拍們.length && this.局中) { this.走拍(this.拍們[this.局.步]); 走++; }
        const 該 = Math.floor((現 - this.起時) / 100); let n = 0;
        while (this.拍們.length <= 該 && n++ < 10 && this.局中) { this.封拍(); this.走拍(this.拍們[this.局.步]); 走++; }
      }
    } else {
      if (this.主連 && 現 - this.上次聽主 > 斷 && !this.交接) this.房主掉了();
      if (this.交接) this.交接步(現);
      if (this.局中) {
        const 欠 = this.拍們.length - this.局.步;
        if (欠 > 3) { const n = Math.min(欠, 欠 > 60 ? 300 : 10); for (let i = 0; i < n && this.局中; i++) { this.走拍(this.拍們[this.局.步]); 走++; } this.累 = 0; }
        else { this.累 += dt; while (this.累 >= 0.1 && this.局.步 < this.拍們.length && this.局中) { this.累 -= 0.1; this.走拍(this.拍們[this.局.步]); 走++; } if (this.局.步 >= this.拍們.length) this.累 = Math.min(this.累, 0.1); }
      }
    }
    return 走;
  }

  // ══ 房主掉線：在線真人裡座位號最小的接手（照組隊表.房主.掉線換人）══
  房主掉了() {
    const 舊 = this.主連; this.主連 = null; try { 舊?.關(); } catch (e) {}
    const 座 = this.座 || [];
    const 候選 = 座.filter(s => s.狀 === '真人' && s.主 && s.主 !== this.房主id).map(s => s.主);
    // i = -1：先試連回原來的房主（可能只是我自己斷一下）；連不上才照座位順序換人
    this.交接 = { 候選, i: -1, 起: this.現在(), 試中: false, 上次試: 0, 段起: this.現在(), 基代: this.世代 };
    this.狀態 = '連線不穩，重新連線中'; this.回報('房主掉線', { 候選 });
  }
  交接步(現) {
    const x = this.交接;
    if (x.i >= x.候選.length) { this.交接 = null; this.狀態 = '房間沒了'; this.回報('房間沒了', {}); return; }
    const 世代 = x.i < 0 ? x.基代 : x.基代 + 1 + x.i;
    if (x.i >= 0 && x.候選[x.i] === this.我id) { this.交接 = null; this.接手(世代); return; }
    if (現 - x.段起 > (x.i < 0 ? 3000 : 4000)) { x.i++; x.段起 = 現; if (x.i === 0) this.狀態 = '房主掉線，換人中'; return; }
    if (!x.試中 && 現 - x.上次試 > 500) {
      x.試中 = true; x.上次試 = 現;
      this.連房主(世代).catch(() => {}).finally(() => { x.試中 = false; });
    }
  }
  // 房主切出去太久：大家已經換了房主。關掉自己的房，去後面的世代找新房主；都找不到就自己接著當
  async 降級() {
    const 我代 = this.世代;
    for (const c of this.連.values()) try { c.關(); } catch (e) {}
    this.連.clear(); this.是房主 = false; this.傳輸.關hub?.(this.hub名(我代)); this.狀態 = '重新連線中'; this.回報('降級', {});
    // 回來的那一下手機常常很忙（堆著的訊息一次湧進來），多試幾輪再決定自己當房主
    for (let 輪 = 0; 輪 < 3; 輪++) for (let g = 我代 + 1; g < 我代 + 5; g++) { try { await this.連房主(g); return; } catch (e) {} }
    await this.接手(我代 + 1);
  }
  async 接手(世代) {
    // 用手上的座位重建房：真人＝在線、代打＝離線；原房主＝掉線
    const 舊主id = this.房主id;
    this.世代 = 世代; this.房 = 新房(this.組表);
    this.座.forEach((s, k) => { this.房.座[k] = { ...s, 掉時: s.狀 === '代打' ? this.秒() : 0 }; if (s.主) this.房.玩家[s.主] = { 名: s.名, 皮: s.皮, 伴: s.伴 || '', 技: 技值(s.技), 階: 階值(s.階), 勤: 勤值(s.勤), 在線: s.狀 === '真人' }; });
    this.待令 = new Map(); this.待事 = []; this.我的令 = [];   // 雜表留著：同一串拍子，接著對帳
    this.起時 = this.現在() - this.拍們.length * 100;
    try { await this.當房主(); }
    catch (e) { this.回報('接手撞到', { 世代 }); try { await this.連房主(世代); } catch (e2) { this.狀態 = '房間沒了'; this.回報('房間沒了', {}); } return; }   // 別人先接了：當他的客人
    if (舊主id && this.房.玩家[舊主id]) this.房事(處理(this.組表, this.房, { 類: '掉線', 玩家: 舊主id }, this.秒()));
    this.交接等 = Object.keys(this.房.玩家).filter(id => id !== this.我id && this.房.玩家[id].在線);
    for (const id of this.交接等) this.聽.set(id, this.現在());
    this.回報('接手房主', { 世代 });
  }
}
