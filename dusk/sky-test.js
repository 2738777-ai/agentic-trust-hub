// Camera is a local <video> under a transparent canvas. Only synthetic targets enter game logic.
const {PI,sin,cos,min,max,hypot,abs,round}=Math, rad=PI/180, clamp=(x,a,b)=>max(a,min(b,x));
const ROUND=30, MAG=18;
function axes(a,b,g,screen){
  a*=rad;b*=rad;g*=rad;screen*=rad;
  // Back-camera direction and the screen's horizontal / vertical axes in device coordinates.
  const x=[cos(a)*cos(g)-sin(a)*sin(b)*sin(g),sin(a)*cos(g)+cos(a)*sin(b)*sin(g),-cos(b)*sin(g)];
  const y=[-sin(a)*cos(b),cos(a)*cos(b),sin(b)];
  const z=[-cos(a)*sin(g)-sin(a)*sin(b)*cos(g),-sin(a)*sin(g)+cos(a)*sin(b)*cos(g),-cos(b)*cos(g)];
  return [x.map((v,i)=>v*cos(screen)-y[i]*sin(screen)),y.map((v,i)=>v*cos(screen)+x[i]*sin(screen)),z];
}
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function shift(origin,now){
  if(!origin||!now)return [0,0];
  const f=origin[2],d=max(.32,dot(f,now[2]));
  return [dot(f,now[0])/d,-dot(f,now[1])/d];
}
function poly(g,color,...v){
  g.beginPath();g.moveTo(v[0],v[1]);
  for(let i=2;i<v.length;i+=2)g.lineTo(v[i],v[i+1]);
  g.closePath();g.fillStyle=color;g.fill();
}
function disc(g,x,y,w,h,fill){
  g.fillStyle=fill;g.beginPath();g.ellipse(x,y,w,h,0,0,PI*2);g.fill();
}
function grad(g,x,y,u,v,...colors){
  const l=g.createLinearGradient(x,y,u,v);
  colors.forEach((c,i)=>l.addColorStop(i/(colors.length-1),c));return l;
}
function glow(g,x,y,r,c){
  const l=g.createRadialGradient(x,y,0,x,y,r);
  l.addColorStop(0,'#fff9d5');l.addColorStop(.18,c);l.addColorStop(1,'rgba(255,110,23,0)');
  disc(g,x,y,r,r,l);
}
function hangar(g,w,h){
  const x=w*.5,y=h*.45;
  g.fillStyle=grad(g,0,0,0,h,'#172034','#587082','#acc4be','#526572','#18243b');g.fillRect(0,0,w,h);
  function line(x1,y1,x2,y2,col,s){
    g.strokeStyle=col;g.lineWidth=s;g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();
  }
  const a=min(w,h)*.205,b=a*.66;
  g.fillStyle=grad(g,0,y-b,0,y+b,'#518bb1','#ffc598','#c6815e');
  g.fillRect(x-a,y-b,2*a,b*2);
  for(let i=0;i<29;i++){
    g.fillStyle=i%3?'#465668':'#364a5d';
    const height=b*(.19+.44*abs(sin(i*27.5)));
    g.fillRect(x-a+2*a*i/29,y+b-height,2*a/29+1,height);
  }
  for(const s of [-1,1]){
    const u=x+s*a;
    poly(g,'#1b2b3a',u,y-b,x+s*5*w,y-b*5*w/a,x+s*5*w,y+b*5*w/a,u,y+b);
    for(let i=0;i<14;i++){
      const k=1.24**i,j=1.24**(i+1),r=x+s*k*a,p=x+s*j*a;
      poly(g,i%2?'#445563':'#354b5b',r,y-b*k*.91,p,y-b*j*.91,p,y+b*j*.91,r,y+b*k*.91);
      poly(g,'#192b37',r,y-b*k*.42,p,y-b*j*.42,p,y+b*j*.62,r,y+b*k*.62);
      line(r,y-b*k,r,y+b*k,'#1a2934',3*k);
      line(r,y-b*k*.77,p,y-b*j*.77,'#c6f7ff',k*1.5);
      line(r,y+b*k*.85,p,y+b*j*.85,'#feae58',k);
      if(s===-1)line(x-s*a*k*.88,y-b*k,x+s*a*k*.88,y-b*k,'#293948',k*3);
      line(x+s*a*k*.26,y-b*k,x+s*a*k*.63,y-b*k,'#e2f9ff',k*1.8);
      line(x-a*k,y+b*k,x+a*k,y+b*k,'#1e304250',k*.5);
      line(x+s*a*k*.65,y+b*k,x+s*a*j*.65,y+b*j,'#d5a56c',k*1.4);
    }
  }
  const v=g.createRadialGradient(x,y,a*.6,x,y,max(w,h)*.54);
  v.addColorStop(0,'#07152400');v.addColorStop(1,'#040912ac');g.fillStyle=v;g.fillRect(0,0,w,h);
}
function drone(g,x,y,size,t,hit){
  g.save();g.translate(x,y);g.rotate(.11*sin(t*3));g.scale(size/105,size/105);
  const shell=grad(g,0,-21,0,19,'#f2fcff','#91bbd0','#214769','#0b1528','#040c15');
  for(const s of [-1,1]){
    for(const k of [-1,1]){
      const rx=s*(k<0?29:43),ry=k<0?-15:0;
      g.save();g.translate(rx,ry);
      poly(g,'#101c2c',-rx,-ry,2,-6,3,1,-rx,9-ry);
      g.fillStyle='#111d2e';g.fillRect(-6,-8,12,12);
      g.fillStyle='#61f9ff';g.fillRect(-5,-4,10,2);
      disc(g,0,-9,22,4,'#abf2ff65');
      disc(g,0,-9,22*abs(sin(t*43+k)),1.8,'#253446');
      disc(g,0,-9,3.8,2,'white');g.restore();
    }
    poly(g,'#101623',s*9,8,s*19,22,s*26,22,s*24,19,s*21,19,s*15,7);
  }
  poly(g,hit?'#fff':shell,-26,-4,-17,-15,17,-15,26,-4,18,12,7,17,-8,17,-19,11);
  poly(g,'#0c172a',-22,-3,0,1,22,-3,15,8,0,14,-15,8);
  disc(g,0,4,10,10,'#668297');disc(g,0,4,8,8,'#121426');
  glow(g,0,4,18,hit?'#fff':'#ff542c');disc(g,0,4,3,3,'#fffdc4');
  g.restore();
}
function blaster(g,x,y,h,kick,flash,rounds=MAG){
  g.save();g.translate(x,y+kick*h*.024);g.scale(h/510,h/510);
  const steel=grad(g,-90,0,90,0,'#0b121e','#566271','#1a2430','#0c131b','#58636e','#0b101a');
  const glove=grad(g,-120,80,-68,215,'#485162','#202732','#0c121b');
  if(flash){
    glow(g,0,10,88,'#ffa51f');
    for(let i=0;i<9;i++){
      g.rotate(PI*2/9);poly(g,'#ffe488c0',-4,10,3,-34-(i%3)*15,6,8);
    }
  }
  for(const s of [1,-1]){
    g.save();g.scale(s,1);
    poly(g,glove,36,90,69,103,90,153,175,243,260,650,42,650);
    for(let i=0;i<4;i++){
      const u=90+i*23;
      poly(g,glove,21,u,53,u+2,72,u+17,65,u+32,24,u+20);
      poly(g,'#83909955',23,u+2,54,u+4,69,u+17,53,u+9);
    }
    g.restore();
  }
  poly(g,steel,-20,32,20,32,78,246,80,650,-80,650,-78,246);
  poly(g,'#293443',-16,28,16,28,49,190,-49,190);
  for(let i=0;i<9;i++){
    const u=32+9*i+i*i*.76,d=14+u*.17;
    poly(g,'#080f17',-d,u,d,u,d+2,u+5,-d-2,u+5);
    poly(g,'#8396a6',-d,u,d,u,d,u+1,-d,u+1);
  }
  poly(g,steel,-71,228,-53,107,-39,89,39,89,53,107,71,228,63,650,-63,650);
  poly(g,'#0c121d',-39,103,39,103,47,187,36,202,-36,202,-47,187);
  poly(g,'#293443',-32,112,32,112,37,181,-37,181);
  for(let i=0;i<5;i++){g.fillStyle='#0c1520';g.fillRect(-25,124+i*9,50,4)}
  for(const s of [-1,1]){
    poly(g,'#d68739',s*49,127,s*54,130,s*61,178,s*54,175);
    disc(g,s*43,209,5,5,'#9aaab6');disc(g,s*43,209,3.5,3.5,'#25303b');
  }
  // Rear housing, charge indicator, sling and side grips.
  for(const s of [-1,1]){
    g.save();g.scale(s,1);
    poly(g,'#0a1018',59,162,76,171,91,257,84,490,60,490);
    poly(g,'#454e56',65,177,70,187,82,252,75,254);
    for(let i=0;i<5;i++){
      const yy=164+i*17;
      poly(g,grad(g,78,yy,112,yy+17,'#0b111a','#3b4244','#111924'),67,yy,104+i*8,yy+9,114+i*9,yy+24,70,yy+15);
    }
    poly(g,'#486075',71,292,85,280,67,488,57,497);
    g.restore();
  }
  poly(g,'#0a1017',-58,227,-45,218,45,218,58,227,52,290,40,302,-40,302,-52,290);
  g.fillStyle='#203844';g.fillRect(-39,236,78,42);
  g.fillStyle=rounds<5?'#ff9156':'#75fbe9';g.textAlign='center';g.font='bold 25px monospace';
  g.fillText(String(rounds).padStart(2,'0'),0,264);
  for(let i=0;i<6;i++){
    g.fillStyle=i*3<rounds?'#66ebda':'#37444e';g.fillRect(-38+13*i,283,10,4);
    g.fillStyle='#121b23';g.fillRect(-44,319+i*12,88,5);
  }
  g.fillStyle='#121c28';g.fillRect(-45,39,90,15);
  g.strokeStyle='#101b26';g.lineWidth=8;g.beginPath();g.roundRect(-40,-33,80,76,17);g.stroke();
  g.strokeStyle='#9ab4c3';g.lineWidth=1.5;g.stroke();
  g.fillStyle='#88daff13';g.fill();
  g.fillStyle='#4fffee';g.fillRect(-32,44,9,3);g.fillRect(23,44,9,3);
  g.restore();
}

export function openSky(){
  const box=document.createElement('dialog'),host=document.createElement('div');
  box.setAttribute('aria-label','實景防空');
  box.style.cssText='padding:0;margin:0;width:100%;height:100%;max-width:none;max-height:none;border:0;overflow:hidden;background:#0b121c;color:#fff';
  box.append(host);
  const root=host.attachShadow({mode:'open'});
  root.innerHTML=`
  <style>
    :host{display:block;height:100%;color:#f7fbff;font:16px/1.5 system-ui,sans-serif;font-variant-numeric:tabular-nums}
    *{box-sizing:border-box} [hidden]{display:none!important}
    main{isolation:isolate;position:relative;height:100%;overflow:hidden;touch-action:none}
    video,canvas{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;touch-action:none}
    video{z-index:-1;pointer-events:none}
    button{font:inherit;font-weight:700;color:inherit;background:#091421dd;border:1px solid #ffffff52;min-height:44px;border-radius:13px;cursor:pointer;padding:9px 14px;touch-action:none}
    button:active{filter:brightness(1.35);transform:scale(.97)}
    header,.pad,.tools{position:absolute;display:flex;gap:8px;align-items:center;justify-content:space-between;left:max(12px,env(safe-area-inset-left));right:max(12px,env(safe-area-inset-right));pointer-events:none}
    header{top:max(12px,env(safe-area-inset-top))} button{pointer-events:auto}
    #score,#mode,#tip{background:#091421cf;padding:7px 12px;border-radius:12px;font-weight:700}
    #score{font-size:16px}#mode{font-size:13px;color:#8bf7ff}
    .pad{bottom:max(19px,env(safe-area-inset-bottom));align-items:flex-end}
    .tools{justify-content:flex-start;top:calc(max(12px,env(safe-area-inset-top)) + 53px)}
    .tools button{font-size:14px;padding:6px 11px}
    #fire{font-size:22px;border-radius:50%;background:#bf491fdd;border:2px solid #ffcb90;box-shadow:inset 0 0 0 5px #5414084d,0 3px 16px #0003;width:108px;height:108px;user-select:none}
    #fire.active{background:#e87c36;transform:scale(.96)}
    #reload{font-size:17px;min-width:94px}
    #tip{position:absolute;top:25%;left:50%;transform:translateX(-50%);font-size:15px;text-align:center;max-width:93%;width:max-content;pointer-events:none;color:#ffdda9}
    article{position:absolute;bottom:max(16px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);width:min(430px,94%);max-height:calc(100% - 100px);border:1px solid #ffffff30;background:linear-gradient(155deg,#142534f7,#08101cf7);padding:19px;border-radius:22px;box-shadow:0 20px 60px #0006;overflow:auto;touch-action:pan-y}
    article b{font-size:13px;letter-spacing:.12em;color:#91f1eb}
    h2{font-size:25px;margin:3px 0 8px}p{margin:0 0 10px;color:#e2eaf3}
    small{display:block;color:#b1c3d1;font-size:13px}
    article button{display:block;width:100%;margin-top:10px;min-height:48px;touch-action:manipulation}
    #live{color:#281709;background:#ffbc70;border:none}
    @media(max-height:520px){article{right:14px;left:auto;bottom:9px;transform:none;max-height:calc(100% - 74px);padding:12px;width:min(46%,410px);font-size:14px}
      h2{font-size:19px}article button{min-height:42px;margin-top:6px;padding:6px}header{top:6px}#fire{width:80px;height:80px;font-size:18px}.pad{bottom:10px}
      #tip{font-size:13px;top:18%;max-width:55%}.tools{top:58px;flex-direction:column;align-items:flex-start}}
  </style>
  <main>
    <video muted playsinline autoplay hidden></video><canvas aria-label="拖曳瞄準虛擬無人機"></canvas>
    <header><span id="score">屍潮守城</span><span id="mode">實景防空</span><button id="back">回選單</button></header>
    <div class="tools" hidden><button id="center">重置準星</button><button id="motion">體感關</button><button id="pause">結束</button></div>
    <span id="tip" role="status" hidden></span>
    <div class="pad" hidden><button id="reload">換彈</button><button id="fire">開火</button></div>
    <article>
      <b>空中攔截　／　30 秒</b>
      <h2>實景防空</h2><p id="intro"></p>
      <small>後鏡頭只在手機上預覽，不錄影、不上傳。請原地遊玩，避開人群和私人空間。</small>
      <button id="live">開啟後鏡頭實戰</button>
      <button id="practice">先玩練習場 · 不開相機</button>
    </article>
  </main>`;
  const $=s=>root.querySelector(s), surface=$('canvas'),video=$('video'),g=surface.getContext('2d');
  const bg=document.createElement('canvas'),b=bg.getContext('2d');
  const label=(el,txt)=>{if(el.textContent!==txt)el.textContent=txt};
  let w,h,dpr,unit,scale,raf,epoch=0,stream=null,stage='intro',live=false,gyro=false;
  let nowAxes=null,reference=null,originAngle,ac=null;
  let aimX=0,aimY=0,drag=null,trigger=null,clock=0,previous,points=0,ammo=MAG,kills=0,shots=0,hits=0;
  let kick=0,fireAt=0,reloading=0,flash=0,mark=0,streak=0,lastKill=-9,tipTo=0;
  const targets=[],bits=[];
  function size(){
    w=surface.clientWidth;h=surface.clientHeight;if(!w||!h)return;
    dpr=min(devicePixelRatio||1,1.7,Math.sqrt(920000/(w*h)));
    unit=min(w,h);scale=min(max(unit,h*.67),unit*1.4);
    surface.width=round(w*dpr);surface.height=round(h*dpr);
    g.setTransform(dpr,0,0,dpr,0,0);
    bg.width=surface.width;bg.height=surface.height;b.setTransform(dpr,0,0,dpr,0,0);
    hangar(b,w,h);
    if(stage!=='play')preview();
  }
  function preview(){
    g.drawImage(bg,0,0,w,h);
    drone(g,w*.5,h*.27,min(unit*.40,192),1.4,false);
    blaster(g,w*.5,h*.50,min(w*1.2,h*.92),0,false);
  }
  function release(){
    const old=stream;stream=null;
    if(old)for(const track of old.getTracks()){track.onended=null;track.stop()}
    video.pause();video.srcObject=null;video.hidden=true;
    removeEventListener('deviceorientation',sense);
    reference=nowAxes=null;gyro=false;
  }
  function cleanup(){
    epoch++;cancelAnimationFrame(raf);stage='stopped';unhold();release();
    if(ac){ac.close().catch(()=>{});ac=null}
  }
  function menu(title,desc,waiting=false){
    cleanup();stage=waiting?'wait':'intro';
    $('.tools').hidden=$('.pad').hidden=$('#tip').hidden=true;
    $('article').hidden=false;$('article').scrollTop=0;
    label($('#score'),'屍潮守城');label($('#mode'),'實景防空');
    label($('h2'),title);label($('#intro'),desc);
    $('#practice').hidden=$('#live').hidden=waiting;
    preview();
  }
  function say(txt,duration=1.6){
    label($('#tip'),txt);$('#tip').hidden=false;tipTo=clock+duration;
  }
  function recenter(){
    reference=nowAxes;aimX=aimY=0;drag=null;
  }
  function sense(e){
    if(!gyro||stage!=='play'||![e.alpha,e.beta,e.gamma].every(Number.isFinite))return;
    const angle=window.screen?.orientation?.angle??window.orientation??0;
    nowAxes=axes(e.alpha,e.beta,e.gamma,angle);
    if(!reference||originAngle!==angle){originAngle=angle;reference=nowAxes}
    label($('#motion'),'體感開');
  }
  function listen(){
    gyro=true;label($('#motion'),'體感待測');
    addEventListener('deviceorientation',sense);
  }
  async function toggle(){
    if(gyro){gyro=false;removeEventListener('deviceorientation',sense);nowAxes=null;recenter();label($('#motion'),'體感關');say('拖曳畫面瞄準');return}
    const n=epoch;
    try{
      const api=window.DeviceOrientationEvent;
      if(!api || (api.requestPermission&&await api.requestPermission()!=='granted'))throw Error();
      if(n!==epoch||stage!=='play')return;
      recenter();listen();say('小幅轉動手機，也可以拖曳');
    }catch{if(n===epoch)say('無法使用體感，請拖曳瞄準')}
  }
  function audio(){
    if(ac)return;
    try{ac=new (window.AudioContext||window.webkitAudioContext)();ac.resume().catch(()=>{})}catch{}
  }
  function cue(from,to,vol,dur){
    if(!ac||ac.state!=='running')return;
    const t=ac.currentTime,o=ac.createOscillator(),a=ac.createGain();
    o.type='triangle';o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(to,t+dur);
    a.gain.setValueAtTime(vol,t);a.gain.exponentialRampToValueAtTime(.0001,t+dur);
    o.connect(a);a.connect(ac.destination);o.start(t);o.stop(t+dur+.01);
  }
  function spawn(i){
    const pattern=[[0,0],[-.23,-.11],[.26,.04],[-.16,.16],[.18,-.16],[.03,.12],[-.28,.01],[.25,-.13]];
    const [x,y]=pattern[i%pattern.length];
    targets.push({x,y,id:i,life:2,born:clock,lastHit:-2});
  }
  function begin(camera){
    live=camera;stage='play';reference=nowAxes=null;recenter();
    clock=shots=hits=points=streak=kills=fireAt=kick=reloading=0;flash=mark=-1;lastKill=-9;
    ammo=MAG;bits.length=targets.length=0;spawn(0);spawn(1);spawn(2);
    $('article').hidden=true;$('.tools').hidden=$('.pad').hidden=false;
    label($('#mode'),live?'實景':'練習場');label($('#motion'),'體感關');
    $('#motion').hidden=!window.DeviceOrientationEvent;
    if(live&&window.DeviceOrientationEvent&&!window.DeviceOrientationEvent.requestPermission)listen();
    say(gyro?'轉動手機或拖曳瞄準，按住開火':'拖曳畫面瞄準，按住開火',3.2);
    previous=performance.now();raf=requestAnimationFrame(tick);
  }
  async function camera(){
    if(stage!=='intro')return;
    menu('正在連接後鏡頭','請在瀏覽器允許使用相機。',true);
    const token=epoch;
    try{
      const media=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{exact:'environment'},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30}}});
      if(token!==epoch||!box.open||document.hidden){media.getTracks().forEach(track=>track.stop());return}
      stream=media;
      const track=media.getVideoTracks()[0];
      track.onended=()=>{if(media===stream)menu('鏡頭已中斷','可重新授權或改玩練習場。')};
      video.muted=true;video.srcObject=media;video.hidden=false;
      await video.play();
      if(token===epoch&&box.open&&!document.hidden)begin(true);
    }catch(e){
      if(token===epoch&&box.open)menu('後鏡頭未啟用',e?.name==='NotAllowedError'?'相機權限未開啟。可用手機 Chrome 開啟原網址，或直接玩練習場。':'請確認後鏡頭可用且未被其他程式占用。也可以直接玩練習場。');
    }
  }
  function reload(){
    if(reloading||ammo>=MAG||stage!=='play')return;
    reloading=clock+.95;cue(245,100,.09,.1);
  }
  function unhold(){trigger=null;drag=null;$('#fire').classList.remove('active')}
  function shoot(){
    if(clock<fireAt||reloading||!ammo)return;
    shots++;ammo--;fireAt=clock+.144;kick=1;flash=clock+.064;
    cue(216,45,.14,.105);
    if(!ammo)reload();
    let pick=null,best=1;
    for(const z of targets){
      const d=hypot(z.sx/(z.size*.47),z.sy/(z.size*.34));
      if(Number.isFinite(d)&&d<best){pick=z;best=d}
    }
    if(!pick)return;
    hits++;pick.lastHit=clock;mark=clock+.115;pick.life--;
    const dead=!pick.life;
    for(let i=0;i<(dead?24:7);i++){
      const a=Math.random()*PI*2,s=unit*(.12+Math.random()*.46);
      bits.push({x:pick.sx,y:pick.sy,vx:cos(a)*s,vy:sin(a)*s,life:.17+Math.random()*.29});
    }
    if(dead){
      targets.splice(targets.indexOf(pick),1);
      streak=clock-lastKill<2.3?streak+1:1;lastKill=clock;kills++;
      const add=100+25*min(6,streak-1);points+=add;
      say((streak>1?streak+' 連擊':'攔截成功')+'　+'+add,.75);
      cue(480,1250,.085,.18);spawn(kills+2);
    }
  }
  function tick(now){
    if(stage!=='play'||!box.open)return;
    const dt=max(0,(now-previous)/1000);previous=now;clock+=dt;
    if(clock>=ROUND){
      const rate=shots?round(100*hits/shots):0;
      menu('攔截 '+kills+' 架　'+points+' 分','發射 '+shots+' 次，命中率 '+rate+'%。鏡頭已關閉，可再挑戰一局。');return;
    }
    if(gyro&&!nowAxes&&clock>2)label($('#motion'),'等待體感');
    if(reloading && clock>=reloading){ammo=MAG;reloading=0;cue(150,390,.06,.09)}
    const [mx,my]=shift(reference,nowAxes);
    const dx=aimX+mx*scale*1.17,dy=aimY+my*scale*1.17;
    g.clearRect(0,0,w,h);
    if(!live)g.drawImage(bg,-.11*w+clamp(dx*.18,-.11*w,.11*w),-.11*h+clamp(dy*.18,-.11*h,.11*h),w*1.22,h*1.22);
    const cx=w/2,cy=h*.46;
    g.save();g.translate(cx,cy);
    let nearest=null,dist=Infinity;
    for(const z of targets){
      const t=clock-z.born;
      z.sx=dx+unit*(z.x+.087*sin(t*(.92+kills*.013)+z.id*1.1));
      z.sy=dy+unit*(z.y+.047*sin(t*1.35+z.id*1.5));
      z.size=unit*(.215+.042*cos(t*1.5+z.id));
      const d=hypot(z.sx,z.sy);
      if(d<dist){dist=d;nearest=z}
    }
    if(trigger!==null)shoot();
    for(const z of targets){
      if(z.sx===undefined)continue;
      drone(g,z.sx,z.sy,z.size,clock+z.id,z.lastHit+.105>clock);
      if(z.life===1)disc(g,z.sx,z.sy-z.size*.31,4,4,'#ffc163');
    }
    if(dist>unit*.36 && nearest){
      const a=Math.atan2(nearest.sy,nearest.sx);
      g.save();g.rotate(a);g.translate(unit*.285,0);
      poly(g,'#ffde8d',14,0,-5,-10,0,0,-5,10);g.restore();
    }
    for(let i=bits.length-1;i>=0;i--){
      const p=bits[i];p.life-=dt;if(p.life<=0){bits.splice(i,1);continue}
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=unit*dt*.69;
      g.globalAlpha=min(1,p.life*6);g.strokeStyle=i%2?'#ffb02b':'#fffbd9';g.lineWidth=2.5;
      g.beginPath();g.moveTo(p.x,p.y);g.lineTo(p.x+p.vx*.039,p.y+p.vy*.039);g.stroke();
    }
    g.globalAlpha=1;
    kick*=Math.exp(-dt*17);
    const weapon=min(h*.95,w*1.28);
    blaster(g,0,(reloading?sin((reloading-clock)*PI/.95)*h*.18:0)+sin(clock*3)*1.1,weapon,kick,clock<flash,ammo);
    disc(g,0,0,4,4,'#230912');disc(g,0,0,2.7,2.7,'#ff5f41');
    if(clock<mark){
      g.strokeStyle='#fffaaf';g.lineWidth=3;
      for(let i=0;i<4;i++){
        g.beginPath();g.moveTo(6,6);g.lineTo(13,13);g.stroke();g.rotate(PI/2);
      }
    }
    g.restore();
    label($('#score'),Math.ceil(ROUND-clock)+' 秒　'+kills+' 架　'+points+' 分');
    label($('#reload'),reloading?'換彈中…':ammo+' / '+MAG+'　換彈');
    if(clock>=tipTo)$('#tip').hidden=true;
    raf=requestAnimationFrame(tick);
  }
  surface.onpointerdown=e=>{
    if(stage!=='play'||drag)return;
    surface.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  };
  surface.onpointermove=e=>{
    if(!drag||e.pointerId!==drag.id)return;
    aimX=clamp(aimX+e.clientX-drag.x,-unit*.57,unit*.57);
    aimY=clamp(aimY+e.clientY-drag.y,-unit*.57,unit*.57);drag.x=e.clientX;drag.y=e.clientY;
  };
  surface.onlostpointercapture=()=>drag=null;
  const fire=$('#fire');
  fire.onpointerdown=e=>{
    if(trigger!==null||stage!=='play')return;
    audio();trigger=e.pointerId;fire.setPointerCapture(trigger);fire.classList.add('active');
    // A short tap may start and finish between two frames.
    if(targets.every(z=>Number.isFinite(z.sx)))shoot();
  };
  const up=e=>{if(e.pointerId===trigger){trigger=null;fire.classList.remove('active')}};
  fire.onpointerup=fire.onpointercancel=fire.onlostpointercapture=up;
  fire.onclick=e=>{if(!e.detail&&stage==='play')shoot()};
  $('#reload').onclick=reload;
  $('#center').onclick=()=>{recenter();say('已回到正前方')};
  $('#motion').onclick=toggle;
  $('#live').onclick=camera;
  $('#practice').onclick=()=>{if(stage==='intro'){audio();begin(false)}};
  $('#back').onclick=()=>{cleanup();box.close()};
  function interrupt(){
    if(stage==='play'||stage==='wait')menu('這局已停止','已關閉相機。選擇實景或練習場，重新開始 30 秒。');
  }
  $('#pause').onclick=interrupt;
  const visibility=()=>{if(document.hidden)interrupt()};
  const watcher=new ResizeObserver(size);
  document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',interrupt);
  window.addEventListener('blur',unhold);
  box.onkeydown=box.onkeyup=e=>e.stopPropagation();
  box.addEventListener('cancel',cleanup);
  box.onclose=()=>{
    cleanup();watcher.disconnect();
    document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',interrupt);
    window.removeEventListener('blur',unhold);box.remove();
  };
  document.body.append(box);box.showModal();watcher.observe(surface);size();
  menu('實景防空','拖曳畫面，把無人機對準紅點。按住開火，命中兩次擊落一架。實景模式可用手機轉向瞄準。');
  return box;
}
