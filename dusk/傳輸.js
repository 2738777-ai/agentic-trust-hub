// 傳輸：組隊核心只認 開hub / 連 / 關hub，和連線的 送 / on收 / on關 / 關。
// 兩種實作：
//   本機分頁（BroadcastChannel）：同一台電腦開好幾個分頁測試用，網址加 ?網=本機
//   PeerJS（WebRTC）：手機對手機，用 PeerJS 免註冊的公開中繼牽線；網址加 ?中繼=主機:埠 可換自己的中繼（只准 准用中繼們 表上的主機）
const 亂id = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');
const 包 = () => { const 收 = [], 關們 = []; let 已關 = false;
  return { 收, 關們, get 已關() { return 已關; }, 觸關() { if (已關) return; 已關 = true; for (const f of 關們) try { f(); } catch (e) {} } }; };

export function 本機傳輸(頻道名 = '屍潮守城-本機') {
  const 我 = 亂id(), ch = new BroadcastChannel(頻道名), hubs = new Map(), 連們 = new Map(), 等 = new Map();
  const 發 = m => ch.postMessage({ ...m, 從: 我 });
  function 做連(連號, 對方) {
    const p = 包(), conn = { id: undefined,
      送(m) { if (!p.已關) 發({ 類: '資', 連號, 給: 對方, m }); },
      on收(f) { p.收.push(f); }, on關(f) { p.關們.push(f); },
      關() { if (p.已關) return; 發({ 類: '斷', 連號, 給: 對方 }); 連們.delete(連號); p.觸關(); } };
    連們.set(連號, { conn, p }); return conn;
  }
  ch.onmessage = e => { const m = e.data; if (!m || m.從 === 我) return;
    if (m.類 === '問' && hubs.has(m.hub)) 發({ 類: '有', 連號: m.連號, 給: m.從 });
    else if (m.類 === '敲' && hubs.has(m.hub)) { const conn = 做連(m.連號, m.從); 發({ 類: '應', 連號: m.連號, 給: m.從 }); hubs.get(m.hub)(conn); }
    else if (m.給 !== 我) return;
    else if (m.類 === '應' || m.類 === '有') { const w = 等.get(m.連號); if (w) { 等.delete(m.連號); w(m.從); } }
    else if (m.類 === '資') { const c = 連們.get(m.連號); if (c) for (const f of c.p.收) f(m.m); }
    else if (m.類 === '斷') { const c = 連們.get(m.連號); if (c) { 連們.delete(m.連號); c.p.觸關(); } } };
  addEventListener('pagehide', () => { for (const [連號, c] of 連們) 發({ 類: '斷', 連號 }); });
  return {
    名: '本機分頁',
    // 跟 PeerJS 一樣：同一個名字只能有一個房主（先問一聲，有人應就不開）
    async 開hub(id, onConn) {
      const 有人 = await new Promise(好 => { const 連號 = 亂id(); const t = setTimeout(() => { 等.delete(連號); 好(false); }, 1200); 等.set(連號, () => { clearTimeout(t); 好(true); }); 發({ 類: '問', hub: id, 連號 }); });
      if (有人) throw new Error('hub 已被佔 ' + id);
      hubs.set(id, onConn); },
    關hub(id) { hubs.delete(id); },
    連(id) { return new Promise((好, 壞) => { const 連號 = 亂id();
      const t = setTimeout(() => { 等.delete(連號); 壞(new Error('找不到 ' + id)); }, 3000);
      等.set(連號, 對方 => { clearTimeout(t); 好(做連(連號, 對方)); });
      發({ 類: '敲', hub: id, 連號 }); }); },
  };
}

// PeerJS：每個 hub 是一個固定名字的 Peer（房號＋世代）；加入的人用一個隨機名字的 Peer 去連
// 換中繼只准這些主機（2026-12-23）：以前邀請連結帶 ?中繼=任何主機 都照連，
// 有人傳一個加料的房間連結，大家的牽線就經過他的伺服器（看得到誰在玩、還能動手腳）。
// 現在只准自己電腦測試用的本機；真的架了自己的中繼，把主機名加進這張表。其他一律改用預設的公開中繼。
export const 准用中繼們 = ['localhost', '127.0.0.1'];
export function 可用中繼(中繼) {
  const m = String(中繼 ?? '').trim().match(/^([a-z0-9.-]+)(?::(\d{1,5}))?$/i);
  if (!m || !准用中繼們.includes(m[1].toLowerCase())) return null;
  return { host: m[1].toLowerCase(), port: +m[2] || 9000 };
}
export function 網路傳輸(Peer, 中繼) {
  const 設 = { debug: 0 };
  const 換 = 可用中繼(中繼);
  if (換) Object.assign(設, { host: 換.host, port: 換.port, path: '/', secure: location.protocol === 'https:' && 換.host !== 'localhost' && 換.host !== '127.0.0.1' });
  const hubs = new Map(); let 客 = null;
  const 包裝 = dc => { const p = 包(), conn = { id: undefined,
      送(m) { if (!p.已關 && dc.open) try { dc.send(m); } catch (e) {} },
      on收(f) { p.收.push(f); }, on關(f) { p.關們.push(f); },
      關() { try { dc.close(); } catch (e) {} p.觸關(); } };
    dc.on('data', m => { for (const f of p.收) f(m); }); dc.on('close', () => p.觸關()); dc.on('error', () => p.觸關());
    return conn; };
  const 開peer = id => new Promise((好, 壞) => {
    const peer = id ? new Peer(id, 設) : new Peer(設); let 好了 = false;
    const t = setTimeout(() => { if (!好了) { try { peer.destroy(); } catch (e) {} 壞(new Error('中繼連不上')); } }, 8000);
    peer.on('open', () => { 好了 = true; clearTimeout(t); 好(peer); });
    peer.on('error', e => { if (!好了) { clearTimeout(t); try { peer.destroy(); } catch (x) {} 壞(e); } });
    peer.on('disconnected', () => { try { if (!peer.destroyed) peer.reconnect(); } catch (e) {} });
  });
  return {
    名: 'PeerJS',
    async 開hub(id, onConn) {
      const peer = await 開peer(id); hubs.set(id, peer);
      peer.on('connection', dc => { const c = 包裝(dc); dc.on('open', () => onConn(c)); });
    },
    關hub(id) { const p = hubs.get(id); hubs.delete(id); try { p?.destroy(); } catch (e) {} },
    async 連(id) {
      if (!客 || 客.destroyed) 客 = await 開peer(null);
      return await new Promise((好, 壞) => {
        const dc = 客.connect(id, { reliable: true, serialization: 'json' }); let 好了 = false;
        const 錯 = e => { if (e && e.type === 'peer-unavailable' && String(e.message || '').includes(id)) { 客.off('error', 錯); clearTimeout(t); if (!好了) 壞(new Error('找不到 ' + id)); } };
        客.on('error', 錯);
        const t = setTimeout(() => { 客.off('error', 錯); if (!好了) { try { dc.close(); } catch (e) {} 壞(new Error('逾時 ' + id)); } }, 6000);
        dc.on('open', () => { 好了 = true; clearTimeout(t); 客.off('error', 錯); 好(包裝(dc)); });
      });
    },
  };
}
