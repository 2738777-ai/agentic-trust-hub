// 大廳：大家開的房間清單放在一台手機上（大廳主）。先試著連大廳主；沒有人當，就自己當。
// 大廳主走了，連著的人會發現斷線，再搶著當，一兩秒內又有新的大廳主，開房的人下一次報告就回到清單上。
// 用的是組隊同一個傳輸（公開中繼牽線、免註冊）。規則（誰能改、多久過期、怎麼排）全在 大廳法.js。
import * as 法 from './大廳法.js';

export class 大廳 {
  constructor({ 傳輸, 組表, 景們, 現在, 回報 = () => {} }) {
    this.傳輸 = 傳輸; this.規 = { ...組表.大廳, 座位數: 組表.座位數 }; this.景們 = 景們; this.現在 = 現在; this.回報 = 回報;
    this.狀態 = '沒開'; this.是主 = false; this.主連 = null; this.表 = 法.新表(); this.客們 = new Set();
    this.我房 = null; this.上次報 = -1e9; this.上次問 = -1e9; this.上次聽 = 0; this.看中 = false; this.列 = []; this.有列 = false;
    this.試中 = false; this.下次試 = 0; this.失敗 = 0; this.關了 = false;
  }
  秒() { return this.現在() / 1000; }
  開始() { if (this.狀態 === '沒開') { this.狀態 = '找大廳中'; this.下次試 = 0; } }
  看(要) { this.看中 = !!要; if (要) { this.開始(); this.上次問 = -1e9; } }
  // 房主每次報告自己的房；null＝收掉
  報房(房) {
    const 舊 = this.我房; if (JSON.stringify(舊) === JSON.stringify(房 || null)) return;   // 沒變：照原本的間隔報就好
    this.我房 = 房 ? { ...房 } : null;
    if (!房 && 舊) { if (this.是主) 法.下架(this.表, 舊.房號, '我'); else this.主連?.送({ t: '收', 房號: 舊.房號 }); }
    if (房) { this.開始(); this.上次報 = -1e9; }
  }
  關() { this.關了 = true; this.報房(null); try { this.主連?.關(); } catch (e) {} if (this.是主) this.傳輸.關hub?.(this.規.名); this.狀態 = '沒開'; }

  async 試一次() {
    this.試中 = true;
    try {
      try { const c = await this.傳輸.連(this.規.名); if (this.關了) { c.關(); return; } this.接上(c); return; } catch (e) {}
      try { await this.傳輸.開hub(this.規.名, c => this.有客(c)); if (this.關了) { this.傳輸.關hub?.(this.規.名); return; }
        this.是主 = true; this.狀態 = '大廳主'; this.失敗 = 0; this.回報('大廳主', {}); this.上次報 = -1e9; return; } catch (e) {}
      this.失敗++; this.狀態 = this.失敗 >= 3 ? '連不上' : '找大廳中';
      this.下次試 = this.現在() + 800 + Math.random() * 1500;
    } finally { this.試中 = false; }
  }
  接上(c) {
    this.主連 = c; this.是主 = false; this.狀態 = '已連上'; this.失敗 = 0; this.上次聽 = this.現在(); this.上次報 = -1e9; this.上次問 = -1e9;
    c.on收(m => { if (this.主連 !== c || !m || typeof m !== 'object') return; this.上次聽 = this.現在();
      if (m.t === '列' && Array.isArray(m.房們)) { this.列 = m.房們.slice(0, this.規.最多房).map(r => 法.清報(r, this.規, this.景們)).filter(Boolean); this.有列 = true; this.回報('列', this.列); } });
    c.on關(() => { if (this.主連 !== c) return; this.主連 = null; this.狀態 = '找大廳中'; this.下次試 = this.現在() + 300 + Math.random() * 1200; this.回報('大廳斷了', {}); });
    this.回報('連上大廳', {});
  }
  有客(c) {
    const 源 = 'c' + Math.random().toString(36).slice(2, 10); this.客們.add(c);
    c.on收(m => { if (!m || typeof m !== 'object') return; const 時 = this.秒();
      if (m.t === '報') 法.收報(this.表, m.房, 源, 時, this.規, this.景們);
      else if (m.t === '收') 法.下架(this.表, String(m.房號 || ''), 源);
      if (m.t === '報' || m.t === '問') c.送({ t: '列', 房們: 法.列(this.表, 時, this.規) }); });
    c.on關(() => { this.客們.delete(c); 法.斷線(this.表, 源); });
  }
  // 每隔一下叫一次（畫面那邊用計時器）
  每拍() {
    if (this.關了 || this.狀態 === '沒開') return;
    const 現 = this.現在(), 規 = this.規;
    if (!this.是主 && !this.主連) { if (!this.試中 && 現 >= this.下次試) this.試一次(); return; }
    if (this.是主) {
      const 時 = this.秒();
      if (this.我房 && 現 - this.上次報 > 規.報間隔秒 * 1000) { this.上次報 = 現; 法.收報(this.表, this.我房, '我', 時, 規, this.景們); }
      法.清過期(this.表, 時, 規);
      const 新列 = 法.列(this.表, 時, 規);
      if (JSON.stringify(新列) !== JSON.stringify(this.列) || !this.有列) { this.列 = 新列; this.有列 = true; this.回報('列', this.列); }
      return;
    }
    // 連著大廳主：報房、看清單時問；太久沒聲音就當它走了
    if (this.我房 && 現 - this.上次報 > 規.報間隔秒 * 1000) { this.上次報 = 現; this.主連.送({ t: '報', 房: this.我房 }); }
    if (this.看中 && 現 - this.上次問 > 規.問間隔秒 * 1000) { this.上次問 = 現; this.主連.送({ t: '問' }); }
    if ((this.看中 || this.我房) && 現 - this.上次聽 > 規.過期秒 * 1000) { try { this.主連.關(); } catch (e) {} }
  }
}
