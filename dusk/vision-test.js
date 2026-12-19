// Optional menu experiment. Reuse the game's art, never touch a run or its save.
export function openVision() {
  const modal = document.createElement('dialog');
  modal.setAttribute('aria-label', '餘光盲測');
  modal.style.cssText = 'border:0;padding:0;margin:auto;width:100%;max-width:540px;height:100%;max-height:100%;background:#10151e;color:#f6f5ef;overflow:hidden';
  const root = document.createElement('div');
  modal.append(root);
  const ui = root.attachShadow({mode:'open'});
  ui.innerHTML = `
    <style>
    :host{display:block;height:100%;font:16px/1.55 system-ui,sans-serif;color:#f7f5ee}
    *{box-sizing:border-box}
    main{height:100%;position:relative;isolation:isolate;display:flex;flex-direction:column;justify-content:space-between;padding:max(12px,env(safe-area-inset-top)) 16px max(18px,env(safe-area-inset-bottom))}
    canvas,.veil{position:absolute;inset:0;width:100%;height:100%;z-index:-2;pointer-events:none}
    .veil{z-index:-1;background:linear-gradient(#081020aa,transparent 24%,transparent 69%,#0b101af2)}
    header,footer{display:flex;gap:12px;align-items:center;justify-content:space-between}
    header{font-weight:700;font-variant-numeric:tabular-nums;text-shadow:0 1px 6px #000}
    button{font:inherit;font-weight:700;cursor:pointer;color:inherit;padding:10px 16px;border-radius:14px;border:1px solid #ffffff4a;background:#101620d9;touch-action:manipulation}
    button:active{transform:scale(.97)}
    article{margin:auto 0;max-height:calc(100% - 60px);overflow-y:auto;touch-action:pan-y;padding:20px;background:#101620f5;border:1px solid #ffffff32;border-radius:22px;box-shadow:0 12px 40px #0005}
    h2,p{margin:0 0 12px}h2{font-size:23px}p{color:#d5dce4}b{color:#ffbf67}
    article button{display:block;width:100%;background:#ffbf67;color:#271d12;margin-top:10px;min-height:48px}
    article button.alt{background:#253343;color:#fff}
    small{display:block;font-size:14px;color:#bdc8d5}
    footer button{flex:1;min-height:64px;font-size:22px;background:#172435e8}
    output{display:block;text-align:center;text-shadow:0 1px 6px #000;font-weight:700;margin:0 0 10px}
    i{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);font:32px/1 system-ui;text-shadow:0 0 5px #000}
    table{width:100%;font-size:15px;margin-bottom:12px;border-collapse:collapse;font-variant-numeric:tabular-nums}
    td,th{padding:6px 0;text-align:right;border-bottom:1px solid #ffffff20}th:first-child{text-align:left;color:#bac8d7}
    [hidden]{display:none!important}
    </style>
    <main>
      <canvas></canvas><canvas hidden></canvas><div class="veil"></div>
      <header><span>餘光盲測</span><button id="exit">退出</button></header>
      <article>準備屍潮中…</article>
      <section hidden><i>＋</i><output>盯著準星，找橘背心</output>
        <footer><button id="left">← 左邊</button><button id="right">右邊 →</button></footer>
      </section>
    </main>`;
  const q = s => ui.querySelector(s);
  const [base, patch] = ui.querySelectorAll('canvas');
  const card = q('article'), panel = q('section'), label = q('span');
  let raf, running = false, current, index, order, results, cues, active, start, frames, feedbackUntil;
  let w, h, cx, cy, ground, crowd, atlas, road, city, ready = false;
  const stage = q('main');
  const exit = () => modal.close();
  q('#exit').onclick = exit;
  function stop() {
    running = false;
    cancelAnimationFrame(raf);
    panel.hidden = true;
    card.hidden = false;
  }
  modal.onclose = () => {
    stop();
    document.removeEventListener('visibilitychange', interrupt);
    modal.remove();
  };
  document.body.append(modal);
  modal.showModal();
  document.addEventListener('visibilitychange', interrupt);
  function interrupt() {
    if (running && document.hidden) retry('切到背景，這輪重新計時');
  }
  function message(title, body, action, fn) {
    stop();
    label.textContent = '屍潮守城　／　餘光盲測';
    card.innerHTML = `<h2>${title}</h2>${body}<button>${action}</button>`;
    card.querySelector('button').onclick = fn;
    card.scrollTop = 0;
  }
  function retry(why) {
    message(why, '<p>保留已完成的輪次，這輪不計分。</p>', '重跑這輪', begin);
  }
  function image(src) {
    const img = new Image();
    img.src = src;
    return img.decode().then(() => img).catch(() => null);
  }
  async function load() {
    card.textContent = '準備屍潮中…';
    [atlas, road, city] = await Promise.all(['horde-v2.webp','road2.jpg','skyline.png'].map(image));
    if (!modal.open) return;
    if (!atlas || atlas.width !== 1600 || atlas.height !== 2000)
      return message('屍潮圖載入失敗','<p>確認網路後再試一次。</p>','重新載入',load);
    cacheSprites();
    ready = true;
    setup(false);
    paint(0, null);
    message('眼睛看中間，餘光抓活屍',
      '<p>兩輪各 10 秒。盯著中央準星，看到<b>橘背心活屍</b>從哪邊衝來，就按那一邊。每隻只算第一次。</p><p>每輪 5 隻。順序隨機，最後才揭曉畫質。</p><small>手機畫面測試，不開相機、不存戰績。</small>',
      '開始第一輪', reset);
    const example = document.createElement('canvas');
    example.width=100; example.height=200; example.style.cssText='float:right;width:50px;height:100px;margin:0 0 4px 10px';
    example.getContext('2d').drawImage(atlas,800,1600,200,400,0,0,100,200);
    card.querySelector('p').prepend(example);
  }
  // Decode and resample the WebP once. Avoid scaling a 3.2 MP source per zombie.
  const sprites = new Map();
  function cacheSprites() {
    for (const row of [0,3,4]) for (let col=0;col<8;col++) {
      if(row===4 && col!==4)continue;
      const levels=[48,128,256,400].map(size=>{
        const tile=document.createElement('canvas');
        tile.width=size/2;tile.height=size;
        const g=tile.getContext('2d');
        g.imageSmoothingQuality='high';
        g.drawImage(atlas,200*col,400*row,200,400,0,0,tile.width,tile.height);
        return tile;
      });
      sprites.set(row*8+col, levels);
    }
  }
  function setup(reduced) {
    const scale = Math.min(2, devicePixelRatio || 1);
    w = Math.max(4, 4*Math.round(stage.clientWidth*scale/4));
    h = Math.max(4, 4*Math.round(stage.clientHeight*scale/4));
    cx = Math.round(w*.27); cy = Math.round(h*.27);
    base.width = reduced ? w/2 : w; base.height = reduced ? h/2 : h;
    patch.hidden = !reduced;
    patch.width = w-2*cx; patch.height = h-2*cy;
    patch.style.cssText = `left:${cx/w*100}%;top:${cy/h*100}%;width:${patch.width/w*100}%;height:${patch.height/h*100}%`;
    // Both modes draw the same cached street and the same moving crowd.
    ground = document.createElement('canvas');
    ground.width=w; ground.height=h;
    const g = ground.getContext('2d');
    const horizon = .31*h;
    const sky=g.createLinearGradient(0,0,0,horizon);
    ['#162345','#533e65','#ef8465','#ffcc87'].forEach((c,i)=>sky.addColorStop(i/3,c));
    g.fillStyle=sky;g.fillRect(0,0,w,h);
    if(city)g.drawImage(city,490,0,1280,512,0,horizon-w*.4,w,w*.4);
    if(road)g.drawImage(road,0,horizon,w,h-horizon);
    const fog=g.createLinearGradient(0,horizon,0,h);
    fog.addColorStop(0,'#d68a72');fog.addColorStop(.18,'#362c3b88');fog.addColorStop(1,'#131e2ac9');
    g.fillStyle=fog;g.fillRect(0,horizon,w,h);
    g.strokeStyle='#f9c67955';
    for(const side of [-1,1]) for(let i=1;i<=9;i++){
      const d=(i/10)**2;
      g.lineWidth=1+w*.014*d;g.beginPath();
      g.moveTo(w*(.5+side*.39*d),horizon+.69*h*d);
      g.lineTo(w*(.5+side*.44*d),horizon+.78*h*d);g.stroke();
    }
    let seed=391;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    if(reduced) {
      const half=document.createElement('canvas');
      half.width=w/2;half.height=h/2;
      half.getContext('2d').drawImage(ground,0,0,w/2,h/2);
      ground.half=half;
    }
    crowd=Array.from({length:128},(_,i)=>({x:rand(),z:rand(),phase:rand()*6.28,col:i%8,row:i%3?0:3}));
  }
  function paint(t, target) {
    for(const z of crowd) z.d=((z.z+t*.000042)%1)**2;
    crowd.sort((a,b)=>a.d-b.d);
    function layer(canvas,x0,y0,s) {
      const g=canvas.getContext('2d');
      g.setTransform(1,0,0,1,0,0);
      g.drawImage(s===1?ground:ground.half,-x0,-y0);
      g.setTransform(s,0,0,s,-x0,-y0);
      function draw(x,y,height,col,row) {
        if(x0 && (x+height/4<cx||x-height/4>w-cx||y<cy||y-height>h-cy)) return;
        g.fillStyle='#06091470';g.beginPath();g.ellipse(x,y,height*.19,height*.036,0,0,Math.PI*2);g.fill();
        const size=height*s;
        const tile=sprites.get(row*8+col)[size<=48?0:size<=128?1:size<=256?2:3];
        g.drawImage(tile,x-height/4,y-height,height/2,height);
      }
      const unit=Math.min(w*1.65,h);
      for(const z of crowd) {
        const d=z.d;
        const x=w*(.5+(z.x-.5)*(.97+d*1.4)+.004*Math.sin(z.phase+t*.006));
        const y=h*(.334+.6*d);
        const size=unit*(.034+.218*d)*(1+.018*Math.sin(t*.012+z.phase));
        if(x<-size*.25||x>w+size*.25)continue;
        g.globalAlpha=.42+.58*Math.sqrt(d);draw(x,y,size,z.col,z.row);
      }
      g.globalAlpha=1;
      if(target) {
        const f=Math.max(0,Math.min(1,(t-target.at)/1250));
        draw(w*(.5+target.side*(.421-.126*f)), h*(.55+.17*f)+Math.sin(20*f)*unit*.006,
          unit*(.16+.113*f),4,4);
      }
    }
    layer(base,0,0,base.width/w);
    if(!patch.hidden)layer(patch,cx,cy,1);
  }
  function reset() {
    index=0; order=Math.random()<.5?[true,false]:[false,true]; results=[];
    const first=Math.random()<.5?1:-1;
    cues=[0,1].map(i=>{
      const sides=[-1,-1,1,1,first];
      for(let j=4;j>0;j--){const k=Math.floor(Math.random()*(j+1));[sides[j],sides[k]]=[sides[k],sides[j]];}
      return sides.map((side,j)=>({side,at:700+j*1870+Math.random()*350}));
    });
    begin();
  }
  function begin() {
    if(!ready || !modal.open)return;
    setup(order[index]);
    const width=stage.clientWidth, height=stage.clientHeight;
    current={reduced:order[index],rt:[],wrong:0,early:0,
      pixels:base.width*base.height+(patch.hidden?0:patch.width*patch.height),full:w*h};
    panel.hidden=false;card.hidden=true;
    q('output').textContent='盯著準星，找橘背心';
    running=true;active=null;start=null;frames=0;feedbackUntil=0;
    const trials=cues[index].map(c=>({...c}));
    function tick(now){
      if(!running || !modal.open)return;
      if(stage.clientWidth!==width || stage.clientHeight!==height) return retry('畫面尺寸改變了');
      if(start===null)start=now;
      const t=now-start;
      if(t>=10000){
        current.fps=Math.round(frames*1000/(now-start));
        results.push(current);index++;
        if(index===1)message('第一輪完成','<p>一樣看準星，橘背心出現時按左或右。</p>','開始第二輪',begin);
        else reveal();
        return;
      }
      frames++;
      active=trials.find(c=>t>=c.at && t<c.at+1250);
      paint(t,active && !active.answered ? active : null);
      if(active && active.shown===undefined)active.shown=performance.now();
      const title='第 '+(index+1)+' / 2 輪　'+Math.ceil((10000-t)/1000)+' 秒';
      if(label.textContent!==title)label.textContent=title;
      if(feedbackUntil && now>=feedbackUntil){q('output').textContent='盯著準星，找橘背心';feedbackUntil=0;}
      raf=requestAnimationFrame(tick);
    }
    raf=requestAnimationFrame(tick);
  }
  function answer(side){
    if(!running || start===null || active?.answered)return;
    const now=performance.now();
    let msg='太早了';
    if(!active)current.early++;
    else {
      active.answered=true;
      if(side===active.side) {current.rt.push(Math.max(0,Math.round(now-active.shown)));msg='抓到了';}
      else {current.wrong++;msg='另一邊';}
    }
    q('output').textContent=msg;feedbackUntil=now+340;
  }
  for(const [btn,side] of [[q('#left'),-1],[q('#right'),1]]){
    btn.onpointerdown=e=>{if(e.isPrimary && e.button===0)answer(side);};
    btn.onclick=e=>{if(e.detail===0)answer(side);};
  }
  modal.onkeydown=e=>{
    e.stopPropagation();
    if(running && ['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();if(!e.repeat)answer(e.key==='ArrowLeft'?-1:1);
    }
  };
  modal.onkeyup=e=>e.stopPropagation();
  function reveal(){
    const [full,light]=[...results].sort((a,b)=>Number(a.reduced)-Number(b.reduced));
    const saving=Math.round(100*(1-light.pixels/light.full));
    const rt=r=>r.rt.length?Math.round(r.rt.reduce((a,b)=>a+b,0)/r.rt.length)+' ms':'—';
    const rows=[['出現順序',r=>'第 '+(results.indexOf(r)+1)+' 輪'],['答對',r=>r.rt.length+' / 5'],
      ['按錯方向',r=>r.wrong],['漏看',r=>5-r.rt.length-r.wrong],['提早按',r=>r.early],
      ['答對平均反應',rt],['平均幀率',r=>r.fps+' FPS'],['每幀畫布像素',r=>Math.round(r.pixels/1000)+'k']];
    message('兩輪結果',`<table><thead><tr><th>項目</th><th>全畫質</th><th>中心清晰</th></tr></thead>
      <tbody>${rows.map(([k,f])=>'<tr><th>'+k+'</th><td>'+f(full)+'</td><td>'+f(light)+'</td></tr>').join('')}</tbody></table>
      <p>中心清晰版的場景畫布每幀少 <b>${saving}%</b> 像素。</p>
      <small>固定中央區域，周邊長寬各減半。這是 2D 屍潮測試，幀率由本機量測。像素差不能換算成省電量或正式 3D 戰鬥效能。</small>`,'回守城選單',exit);
    const again=document.createElement('button');
    again.className='alt';again.textContent='再測一次';again.onclick=reset;card.append(again);
  }
  load();
  return modal;
}
