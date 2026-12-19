// One actor, one pose, three representations. Units follow the game's 200 x 400 atlas cell.
// x right, y down from the top of the artwork, z towards the face. 390 = sole.
const PI=Math.PI, {sin,cos,abs,min,max,round,hypot}=Math;
const sat=x=>max(0,min(1,x)), mix=(a,b,t)=>a+(b-a)*t;
const ramp=x=>{x=sat(x);return x*x*(3-2*x)};
const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});

function buildActor(detailed) {
  const points=[], faces=[];
  const N=detailed?16:8;
  // Horizontal cross sections. Texture limits on each ring avoid sampling transparent gaps.
  // row, x, z, half-width, half-depth, front centre and radius, back centre and radius, texture y
  function loft(rings, bone, n=N, kind='') {
    for(let back=0;back<2;back++){
      const start=points.length, half=n/2;
      rings.forEach(([y,x,z,rx,rz,u,ur,b=u,br=ur,ty=y],ri)=>{
        for(let j=0;j<=half;j++){
          const a=j*PI/half-PI/2, sx=sin(a), sz=cos(a)*(back?-1:1);
          let dz=0;
          if(kind==='face' && !back){
            const nose=max(0,1-abs(sx)*3);
            dz=nose*(y===75?6:y===69?3:0);
            if(y===69)dz-=2.5*(1-nose);
          }
          const px=x+rx*sx, pz=z+rz*sz+dz;
          let tx=back?400+b-br*sx:u+ur*sx;
          let v=ty;
          if(bone>=5 && back) {tx=u+ur*sx;}
          if((bone===3||bone===4)&&back){tx=u+ur*sx;v=min(384,v);}
          if(bone===2 && y>=80 && y<96 && back){v=81;}
          const shade=(ri===0?.98:1)*(.86+.16*max(0,sz*.6-sx*.8)+.105*abs(sz));
          const cap=kind==='helmet'||kind==='rib', jacket=kind==='jacket';
          // Continuous overhead mapping across the front/back texture seam.
          const blend=cap?ramp((59-y)/9):jacket?ramp((113-y)/14):0;
          const topU=cap?100+px*.72:496-px*.84;
          const topV=cap?47+(pz-30)*.31:127+(pz-12)*.65;
          const light=cap?(1.02-.18*px/19-.16*sz*abs(sz)+.12*(kind==='rib')):1-.16*sx;
          points.push({x:px,y,z:pz,u:tx,v,bone,shade:mix(shade,light,blend),blend,topU,topV});
          if(ri&&j){
            const l=start+ri*(half+1)+j;
            faces.push(l-half-2,l-half-1,l,l-half-2,l,l-1);
          }
        }
      });
    }
  }
  // Vest, neck, jaw, face and helmet. Back UVs sample a separate view of the same worker.
  const trunk=[
    [91,0,12,2,3,100,1,96,1],[94,0,10,28,18,100,24,96,22],
    [102,0,9,43,25,100,39,96,35],[118,0,7,46,29,100,40,96,36],
    [144,0,4,43,28,100,39,96,35],[163,0,2,39,25,100,37,96,34],
    [184,0,1,39,24,100,37,96,35],[201,0,0,42,26,100,40,96,38,199],
    [210,0,0,42,25,100,39,96,38,202],[211,0,0,1,1,100,1,96,1,204]];
  loft(trunk,1,N,'jacket');
  loft([[196,0,0,37,22,100,34,96,34],[223,0,-1,41,25,100,38,96,37],
    [238,0,-2,37,22,100,36,96,35],[246,0,0,3,3,100,2,96,2,235]],0);
  loft([[70,0,23,12,14,100,11,96,11],[90,0,19,15,16,100,14,96,13],[110,0,13,19,18,100,15,96,16]],1);
  loft([[50,0,29,12,14,100,10,94,10],[60,0,30,18,20,100,16,94,16],
    [65,0,30,18,21,100,17,94,16],[69,0,30,17,21,100,16,94,16],
    [75,0,31,16,19,100,15,94,15],[81,0,33,14,17,100,13,94,14],
    [88,0,38,12,12,100,12,94,12],[93,0,43,8,7,100,8,94,8,91],
    [94,0,44,.5,.5,100,.4,94,.4,92]],2,detailed?24:10,'face');
  loft([[36,0,29,.3,.3,100,.2,95,.2,38],[38,0,29,9,12,100,7,95,7,40],
    [43,0,29,15,17,100,13,95,12,44],[52,0,29,18,21,100,16,95,16],
    [58,0,30,19,22,100,18,95,17,57],[60,0,33,21,27,100,19,95,18,59],
    [62,0,33,21,27,100,18,95,17,61],[63,0,31,16,18,100,14,95,14,62]],2,detailed?24:12,'helmet');
  if(detailed) for(const x of [-7,0,7]) {
    const dy=x?1.8:0;
    loft([[35+dy,x,30,.4,4,100,1,95,1,40],[37+dy,x,30,1.65,9,100,1,95,1,42],
      [44+dy,x,30,1.6,17.5,100,1,95,1,46],[56,x,31,1.1,21,100,1,95,1,53]],2,6,'rib');
  }
  for(const side of [-1,1]){
    const limb=side<0?3:4,arm=limb+2;
    // mirrored skeleton, distinct left and right colours on the atlas
    const rows=data=>data.map(([y,x,z,r,d,u,w,t=y])=>[y,side*x,z,r,d,100+side*u,w,96-side*u,w,t]);
    loft(rows([[210,21,0,17,19,21,16,219],[228,22,0,21,23,22,19],
      [251,25,1,21,22,25,19],[271,29,3,19,18,30,17],[289,32,5,15,16,32,14],
      [298,33,5,16,15,33,14],[310,34,3,15,14,34,14],
      [328,36,0,16,16,36,14],[348,37,-2,13,12,37,12],[356,38,-2,15,14,38,13],
      [363,38,-2,12,12,38,12],[371,38,-1,12,12,38,11,369]]),limb);
    loft(rows([[358,38,-2,10,11,38,9,359],[367,38,0,13,15,38,11,367],
      [374,39,7,14,22,39,12,374],[379,40,13,15,29,41,13,379],
      [385,40,13,15,30,42,13,383],[390,40,13,15,30,42,13,382],[390,40,13,1,1,42,1,385]]),limb);
    // Shoulder and forearm extend towards the viewer, with a bent elbow.
    loft(rows([[100,42,8,3,6,42,2,104],[106,44,9,13,18,45,10,109],
      [119,49,10,15,19,49,13,119],[130,53,17,16,17,53,13,126],
      [134,54,19,15,17,54,13,132],[144,61,26,13,15,61,12,140],
      [155,67,33,13,14,67,11,153],[161,68,36,11,13,68,10,158],
      [164,68,36,4,6,68,4,158]]),arm,12);
    // A second loft along depth instead of a stretched billboard for the reaching arm.
    function reach(data,n,bone){
      let first=points.length;
      loft(data.map(([z,x,y,rx,ry,u,w,v])=>[z,side*x,y,rx,ry,100+side*u,w,100+side*u,w,v]),bone,n);
      for(let i=first;i<points.length;i++){
        const p=points[i];[p.z,p.y]=[p.y,p.z];if(p.u>=400)p.u-=400;
      }
    }
    reach([[26,67,153,5,6,66,5,146],[36,68,151,12,13,68,10,153],[47,69,149,12,13,68,10,156],
      [66,69,146,10,10,68,8,162],[83,69,144,7,7,69,6,166],
      [90,69,144,9,7,69,8,171],[100,70,146,10,6,70,8,176],[104,70,148,8,5,70,6,177]],10,arm);
    if(detailed){
      for(let j=0;j<4;j++){
        const x=62+j*5,extra=[0,3,1,-3][j],u=66+j*2.6;
        reach([[98,x,146,2.6,3,u,1.8,173],[108+extra,x+j-1,149,2.5,2.7,u,1.8,176],
          [115+extra,x+j-1,155,2,2.5,u,1.6,179],[117+extra,x+j-2,161+extra,.65,.8,u,1,180]],6,arm);
      }
      reach([[88,63,144,4,4,66,3,175],[98,57,145,3.3,4,62,2.7,176],
        [105,54,150,1,1,59,1,176]],6,arm);
    }else reach([[98,70,146,10,6,70,8,173],[110,70,150,10,6,70,7,177],[116,70,158,8,3,70,6,180]],6,arm);
  }
  return {points,faces};
}

// Continuous stride: opposite feet, raised toes during swing, shoulder counter-rotation.
function pose(p,phase,out) {
  const {bone}=p;
  let {x,y,z}=p;
  const walk=sin(phase),bob=2.2*cos(2*phase), tilt=cos(phase)*.047;
  if(bone===3||bone===4){
    const s=bone===3?1:-1, bend=sat((y-222)/142), k=sat((y-294)/70);
    const swing=max(0,s*cos(phase));
    z+=s*walk*bend*41+sin(PI*bend)*swing*14;
    y-=k*swing*14;
    x+=walk*4*(1-bend);y+=bob*(1-bend);
  } else {
    const amount=sat((230-y)/125),turn=-walk*.125*amount;
    const tx=x*cos(turn)-z*sin(turn);
    z=x*sin(turn)+z*cos(turn);
    x=tx+4*walk+(205-y)*tilt*.5;
    y+=bob+tx*tilt*amount;
    if(bone===2){y+=sin(phase*2)*1.4;z+=sin(phase)*2;}
    if(bone>=5){y+=sin(phase+(bone===5?0:PI))*sat((z-30)/60)*10;}
  }
  out[0]=x;out[1]=y;out[2]=z;
}

function camera(w,h,yaw,pitch,m){
  const c=cos(yaw),s=sin(yaw),u=cos(pitch),v=sin(pitch);
  const targetY=209, targetZ=21*v, f=min(h*1.02,w*1.8), d=m*210;
  const mid=h*(.50+.078*(1-2.6/m)*u);
  const project=(x,y,z,o=[])=>{
    y-=targetY;z-=targetZ;
    const z1=x*s+z*c, depth=d+v*y-u*z1, k=f/depth;
    o[0]=w*.5+(x*c-z*s)*k;o[1]=mid+(u*y+v*z1)*k;o[2]=depth;return o;
  };
  return {w,h,project,d,f,mid,c,s,u,v,targetY,targetZ};
}

// Small depth buffer for this single character. No second WebGL context required.
function painter(atlas){
  const tex=canvas(600,400).getContext('2d');
  tex.drawImage(atlas,800,1600,600,400,0,0,600,400);
  const pixels=tex.getImageData(0,0,600,400).data;
  // Fill a narrow gutter around each cutout to keep transparent edges off the mesh.
  for(let pass=0;pass<13;pass++){
    const last=pixels.slice();
    for(let i=600;i<600*399;i++){
      if(last[4*i+3]>=150)continue;
      for(const j of [i+1,i-1,i-600,i+600]){
        if(last[4*j+3]>=150){
          for(let ch=0;ch<4;ch++)pixels[4*i+ch]=last[4*j+ch];
          break;
        }
      }
    }
  }
  const levels=[buildActor(false),buildActor(true)];
  const layer=canvas(1,1),ctx=layer.getContext('2d');
  let image,depth;
  const coords=levels[1].points.map(()=>[0,0,0,0,0,0]);
  const tmp=[];
  function mesh(g,cam,phase,fine,alpha) {
    const {w,h,project}=cam;
    if(layer.width!==w||layer.height!==h){
      layer.width=w;layer.height=h;image=ctx.createImageData(w,h);depth=new Float32Array(w*h);
    }
    const col=image.data;
    const {points,faces}=levels[+fine];
    let x0=w,x1=0,y0=h,y1=0;
    for(let i=0;i<points.length;i++){
      const p=points[i],p2=coords[i];
      pose(p,phase,tmp);project(tmp[0],tmp[1],tmp[2],p2);
      const k=1/p2[2];p2[2]=k;p2[3]=p.u*k;p2[4]=p.v*k;p2[5]=p.shade;p2[6]=p.blend;p2[7]=p.topU;p2[8]=p.topV;
      x0=min(x0,p2[0]);x1=max(x1,p2[0]);y0=min(y0,p2[1]);y1=max(y1,p2[1]);
    }
    x0=max(0,Math.floor(x0)-1);y0=max(0,Math.floor(y0)-1);x1=min(w,Math.ceil(x1)+1);y1=min(h,Math.ceil(y1)+1);
    if(x0>=x1||y0>=y1)return;
    depth.fill(0,w*y0,w*y1);col.fill(0,4*w*y0,4*w*y1);
    for(let i=0;i<faces.length;i+=3){
      const A=coords[faces[i]],B=coords[faces[i+1]],C=coords[faces[i+2]];
      const ax=A[0],ay=A[1],bx=B[0]-ax,by=B[1]-ay,cx=C[0]-ax,cy=C[1]-ay;
      const topMap=A[6]+B[6]+C[6]>0;
      const det=bx*cy-by*cx;
      if(abs(det)<.00001)continue;
      const left=max(0,Math.ceil(min(ax,B[0],C[0]))),right=min(w-1,Math.floor(max(ax,B[0],C[0]))),
        top=max(0,Math.ceil(min(ay,B[1],C[1]))),bottom=min(h-1,Math.floor(max(ay,B[1],C[1])));
      const db=cy/det,dc=-by/det;
      for(let y=top;y<=bottom;y++){
        let b=(left-ax)*db-(y-ay)*cx/det,c=(left-ax)*dc+(y-ay)*bx/det;
        for(let x=left;x<=right;x++,b+=db,c+=dc){
          const a=1-b-c;
          if(a<-.00001||b<-.00001||c<-.00001)continue;
          const q=y*w+x,k=a*A[2]+b*B[2]+c*C[2];
          if(k<=depth[q])continue;
          const u=round((a*A[3]+b*B[3]+c*C[3])/k),v=round((a*A[4]+b*B[4]+c*C[4])/k);
          const ix=(v*600+u)*4,src=pixels[ix+3]<100?(153*600+67)*4:ix;
          const lit=(a*A[5]+b*B[5]+c*C[5])*1.13;
          depth[q]=k;
          col[4*q]=pixels[src]*lit;col[4*q+1]=pixels[src+1]*lit;col[4*q+2]=pixels[src+2]*lit;
          if(topMap){
            const opacity=a*A[6]+b*B[6]+c*C[6];
            const tu=round(a*A[7]+b*B[7]+c*C[7]),tv=round(a*A[8]+b*B[8]+c*C[8]);
            const ix2=(tv*600+tu)*4;
            for(let j=0;j<3;j++)col[4*q+j]=mix(col[4*q+j],pixels[ix2+j]*lit,opacity);
          }
          col[4*q+3]=255;
        }
      }
    }
    const rw=x1-x0,rh=y1-y0;
    ctx.putImageData(image,0,0,x0,y0,rw,rh);
    g.globalAlpha=alpha;g.drawImage(layer,x0,y0,rw,rh,x0,y0,rw,rh);g.globalAlpha=1;
  }
  function card(g,cam,phase,angle,alpha) {
    const turn=((round(angle/(PI/2))%4)+4)%4, row=min(turn,4-turn);
    const {project,f,d,u}=cam;
    const foot=project(0,390,0),top=project(0,36,0);
    const width=200*f/d, height=max(1,u<.0001?0:foot[1]-top[1]);
    g.save();g.translate(foot[0],foot[1]);g.scale(turn===3?-1:1,1);
    g.transform(1,0,.022*sin(phase),1,0,0);
    g.globalAlpha=alpha;
    g.drawImage(tex.canvas,200*row,0,200,400,-width/2,-height*390/354,width,height*400/354);
    g.restore();
  }
  const fade=canvas(1,1),fg=fade.getContext('2d');
  return (g,cam,phase,yaw,old)=>{
    // Tangential views and steep pitches reveal the billboard even at a distance.
    const m=cam.d/210, k=old?0:ramp(max((13-m)/3,(cam.v-.17)/.35,(abs(sin(yaw))-.12)/.25));

    const fine=m<=6.3 || (cam.v>.72&&m<10);
    if(k===0)card(g,cam,phase,yaw,1);
    else if(k===1)mesh(g,cam,phase,fine,1);
    else {
      // Add premultiplied weights on a transparent layer, keeping shared pixels opaque.
      if(fade.width!==cam.w||fade.height!==cam.h){fade.width=cam.w;fade.height=cam.h;}
      fg.clearRect(0,0,cam.w,cam.h);
      fg.globalCompositeOperation='lighter';
      card(fg,cam,phase,yaw,1-k);mesh(fg,cam,phase,fine,k);
      g.drawImage(fade,0,0);
    }
    return k===0?'直立圖卡':k<1?'圖卡轉立體':fine?'立體細模':'立體簡模';
  };
}

// A single square of ground in world space. The projected street grid rotates with the lens.
function streetPainter(road,skyline){
  const tile=canvas(512,512),tc=tile.getContext('2d');
  if(road)tc.drawImage(road,0,0,512,512);
  tc.fillStyle='rgba(30,41,57,.58)';tc.fillRect(0,0,512,512);
  const ground=tc.getImageData(0,0,512,512).data;
  const layer=canvas(1,1),lc=layer.getContext('2d');
  let frame,last='';
  return (g,cam,travel,phase)=>{
    const {w,h,project,f,d,u,v,c,s,mid,targetZ}=cam;
    const key=[w,h,d,u,c,s,travel].join('/');
    if(last!==key){
      last=key;
      if(layer.width!==w||layer.height!==h){
        layer.width=w;layer.height=h;frame=lc.createImageData(w,h);
      }
      const horizon=mid-f*v/max(.001,u);
      const sky=lc.createLinearGradient(0,0,0,max(horizon,1));
      sky.addColorStop(0,'#192139');sky.addColorStop(.5,'#644250');sky.addColorStop(.85,'#dc7750');sky.addColorStop(1,'#ffbc79');
      lc.fillStyle=sky;lc.fillRect(0,0,w,h);
      if(horizon>0){
        const sun=lc.createRadialGradient(w*.72,horizon-h*.15,1,w*.72,horizon-h*.15,w*.45);
        sun.addColorStop(0,'#ffe5a1b0');sun.addColorStop(1,'#ff8b3b00');lc.fillStyle=sun;lc.fillRect(0,0,w,horizon);
        if(skyline){
          const width=h*2.2,dx=(Math.atan2(s,c)/(PI*2)+.5)*width;
          for(let i=0;i<3;i++)lc.drawImage(skyline,dx+(i-1)*width,horizon-width/8+1,width,width/8);
        }
      }
      // Sample the street as a receding plane. Only scenery moves; the actor is always followed.
      const data=frame.data;
      const row=max(0,Math.floor(horizon));
      for(let j=row;j<h;j++){
        const ratio=(j-mid)/f,dist=(181+d*v)/max(.00001,v+u*ratio);
        const z1=(ratio*(d+181*v)-u*181)/max(.00001,v+u*ratio);
        const step=dist/f, dx=step*c, dz=-step*s;
        let x=z1*s-w*.5*dx, z=z1*c+targetZ+travel-w*.5*dz;
        const fog=sat((dist-900)/6500)*.84;
        for(let i=0;i<w;i++,x+=dx,z+=dz){
          const k=(j*w+i)*4, p=(((z*.61)&511)*512+((x*.61)&511))*4;
          const nearEdge=abs(abs(x)-270);
          const lane=nearEdge<4.5 && ((z+12000)%210)<104 && dist<4000;
          const stripe=lane?.55:0, f1=1-fog-stripe;
          data[k]=ground[p]*f1+fog*174+stripe*234;
          data[k+1]=ground[p+1]*f1+fog*106+stripe*164;
          data[k+2]=ground[p+2]*f1+fog*85+stripe*71;data[k+3]=255;
        }
      }
      if(row<h)lc.putImageData(frame,0,0,0,row,w,h-row);
      const vignette=lc.createRadialGradient(w/2,mid,0,w/2,mid,h*.71);
      vignette.addColorStop(.30,'#10172400');vignette.addColorStop(1,'#050b19b0');
      lc.fillStyle=vignette;lc.fillRect(0,0,w,h);
      for(let j=0;j<4;j++){
        lc.beginPath();
        for(let i=0;i<=25;i++){
          const a=(j+.05+.90*i/25)*PI/2;
          const q=project(113*cos(a),390,113*sin(a));
          if(i===0)lc.moveTo(q[0],q[1]);else lc.lineTo(q[0],q[1]);
        }
        lc.lineWidth=max(1,w*.002);lc.strokeStyle='#fbc675a0';lc.stroke();
      }
    }
    g.drawImage(layer,0,0);
    const shade=(x,z,r,op)=>{
      const q=project(x,390,z),k=f/q[2];
      g.save();g.translate(q[0],q[1]);g.scale(k,k*max(.07,v+.8*u*181/d));
      const grad=g.createRadialGradient(0,0,0,0,0,r);grad.addColorStop(0,'rgba(4,6,11,'+op+')');grad.addColorStop(1,'rgba(3,5,10,0)');
      g.fillStyle=grad;g.fillRect(-r,-r,r*2,r*2);g.restore();
    };
    shade(0,5,123,.63);
    for(const side of [-1,1])shade(40*side,10-side*41*sin(phase),40,.87-.44*max(0,-side*cos(phase)));
  };
}

const far=16, near=2.6, end=17.5;
function route(t) {
  const walk=sat(t/11),m=mix(far,near,walk);
  const yaw=2*PI*ramp((t-11)/5.5);
  const pitch=.115+(PI/2-.115)*ramp((t-15)/2.5);
  return {m,yaw,pitch};
}

export function openOrbit() {
  const box=document.createElement('dialog');
  box.setAttribute('aria-label','活屍立體測試');
  box.style.cssText='margin:auto;padding:0;border:0;overflow:hidden;background:#0d131c;color:#f8f5ee;width:100%;max-width:540px;height:100%;max-height:100%';
  const host=document.createElement('div');box.append(host);
  const root=host.attachShadow({mode:'open'});
  root.innerHTML=`
  <style>
  :host{display:block;height:100%;font:15px/1.5 system-ui,sans-serif;font-variant-numeric:tabular-nums}
  *{box-sizing:border-box}
  main{height:100%;display:flex;flex-direction:column;overflow-y:auto;padding:max(8px,env(safe-area-inset-top)) 0 max(12px,env(safe-area-inset-bottom));touch-action:pan-y}
  header,nav,footer,.slide,#views{display:flex;gap:8px;align-items:center;padding:0 14px}
  header{justify-content:space-between;padding-bottom:6px}header strong{font-size:18px}
  header em{font-style:normal;color:#fbb76e;letter-spacing:2px;font-size:11px;display:block;font-weight:750}
  button{cursor:pointer;touch-action:manipulation;color:#f0f3f6;background:#1b2532;font:inherit;font-weight:650;border:1px solid #364252;padding:9px 10px;border-radius:11px;min-height:43px}
  button:active{transform:scale(.98)}button:disabled{opacity:.5}
  nav button,footer button,#views button{flex:1;white-space:nowrap}
  nav button[aria-pressed=true],#views button[aria-pressed=true]{border-color:#efad63;background:#392e25;color:#ffd198}
  figure{position:relative;min-height:190px;flex:1;margin:10px 0;overflow:hidden;isolation:isolate;background:#182131}
  canvas{height:100%;width:100%;position:absolute;inset:0;display:block;touch-action:none;cursor:grab}
  aside,figcaption{position:absolute;left:12px;right:12px;pointer-events:none;display:flex;justify-content:space-between}
  aside{top:10px}aside span{background:#0b101cc9;border:1px solid #ffffff21;font-weight:600;padding:4px 10px;border-radius:20px;font-size:13px;color:#ffe5bd}
  figcaption{bottom:7px;text-shadow:0 1px 3px #000;justify-content:center;font-size:13px}
  #note{position:absolute;inset:40% 16px auto;text-align:center;background:#121a26eb;border-radius:12px;padding:14px}
  #views button{padding:6px 1px;font-size:14px}
  .slide{margin:6px 0;color:#c6cfdb;font-size:13px}
  input{min-width:0;flex:1;height:34px;accent-color:#ffb863;touch-action:none}
  #play{background:#f9b567;color:#25190d;border:0}
  @media(max-height:525px){main{display:grid;grid-template-columns:1fr 46%;grid-template-rows:auto auto auto auto 1fr;align-items:center}figure{grid-area:1/1/6/2;height:100%;margin:0}
  header,nav,footer,.slide,#views{padding:4px 6px;gap:3px}header em,figcaption{display:none}
  button,#views button,header strong{font-size:12px;padding:4px 2px}aside{left:3px;right:3px}aside span{font-size:11px;padding:3px 5px}}
  </style>
  <main>
   <header><strong><em>屍潮守城　／　01</em>活屍立體測試</strong><button id="exit">回選單</button></header>
   <nav><button id="new" aria-pressed="true">自動切換立體</button><button id="old" aria-pressed="false">舊版直立圖卡</button></nav>
   <figure><canvas aria-label="拖曳旋轉活屍視角"></canvas>
   <aside><span id="info">準備中</span><span id="angle">正面</span></aside>
   <figcaption>左右拖曳旋轉 · 上下拖曳俯看</figcaption>
   <div id="note" role="status">載入黃帽工人…</div></figure>
   <div id="views"><button>正面</button><button>側面</button><button>背面</button><button>正上方</button></div>
   <label class="slide">遠<input aria-label="調整遠近" type="range" min="0" max="134" value="0">近</label>
   <footer><button id="play">暫停</button><button id="restart">重走一次</button></footer>
  </main>`;
  const $=s=>root.querySelector(s);
  const surface=$('canvas'),g=surface.getContext('2d',{alpha:false});
  const slider=$('input'),play=$('#play'),note=$('#note'),presets=[...root.querySelectorAll('#views button')];
  let draw,street,old=false,playing=false,manual=false,raf=0,last=0,t=0,drag=null;
  let state=route(0);
  const controls=[...root.querySelectorAll('button:not(#exit),input')];
  controls.forEach(b=>b.disabled=true);
  function render(){
    if(!draw||!box.open)return;
    const {yaw,pitch,m}=state,w=surface.width,h=surface.height;
    const cam=camera(w,h,yaw,pitch,m),travel=(far-m)*210;
    const phase=travel/26.1;
    street(g,cam,travel,phase);
    const type=draw(g,cam,phase,yaw,old);
    const direction=round(yaw/(PI*.5)),side=((direction%4)+4)%4;
    const degrees=round(pitch*180/PI);
    const view=degrees===90?'正上方':['正面','右側','背面','左側'][side];
    const info=m.toFixed(1)+' m · '+type,angle=view+' '+degrees+'°';
    if($('#info').textContent!==info)$('#info').textContent=info;
    if($('#angle').textContent!==angle)$('#angle').textContent=angle;
    if(Number(slider.value)!==round((far-m)*10))slider.value=round((far-m)*10);
    slider.setAttribute('aria-valuetext',m.toFixed(1)+' 公尺');
    presets.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===(degrees===90?3:degrees<18?(side===3?1:side):-1))));
    const hint=degrees===90?(old?'直立圖卡從上方只剩一條線':'切換舊版，對照同一個角度'):'左右拖曳旋轉 · 上下拖曳俯看';
    if($('figcaption').textContent!==hint)$('figcaption').textContent=hint;
  }
  function resize(){
    const w=surface.clientWidth,h=surface.clientHeight;
    if(!w||!h)return;
    const k=min(2,devicePixelRatio||1,Math.sqrt(420000/(w*h)));
    surface.width=round(w*k);surface.height=round(h*k);render();
  }
  function pause(){
    playing=false;cancelAnimationFrame(raf);
    play.textContent=manual||t>=end?'自動巡覽':'繼續';
  }
  function tick(now){
    if(!playing||!box.open)return;
    if(last)t=min(end,t+min(.14,(now-last)/1000));
    last=now;state=route(t);render();
    if(t>=end){pause();return;}
    raf=requestAnimationFrame(tick);
  }
  function run(reset){
    cancelAnimationFrame(raf);
    if(reset)t=0;
    playing=true;manual=false;last=0;play.textContent='暫停';
    raf=requestAnimationFrame(tick);
  }
  function choose(flag){
    if(playing)pause();
    old=flag;$('#old').setAttribute('aria-pressed',String(flag));
    $('#new').setAttribute('aria-pressed',String(!flag));render();
  }
  $('#new').onclick=()=>choose(false);$('#old').onclick=()=>choose(true);
  $('#exit').onclick=()=>box.close();
  play.onclick=()=>playing?pause():run(t>=end||manual);
  $('#restart').onclick=()=>run(true);
  presets.forEach((b,i)=>b.onclick=()=>{
    manual=true;pause();
    state={yaw:i===3?0:i*PI/2,pitch:i===3?PI/2:.095,m:near};render();
  });
  slider.oninput=()=>{manual=true;pause();state.m=far-Number(slider.value)/10;render()};
  surface.onpointerdown=e=>{
    if(!draw||!e.isPrimary)return;
    manual=true;pause();
    surface.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,...state};
  };
  surface.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    state.yaw=drag.yaw+(drag.x-e.clientX)*PI*2/surface.clientWidth;
    state.pitch=sat((drag.pitch+(drag.y-e.clientY)*PI/surface.clientHeight)/(PI/2))*PI/2;
    render();
  };
  surface.onlostpointercapture=()=>{drag=null};
  box.onkeydown=box.onkeyup=e=>e.stopPropagation();
  function hidden(){if(document.hidden&&playing)pause()}
  const watcher=new ResizeObserver(resize);
  box.onclose=()=>{
    pause();watcher.disconnect();document.removeEventListener('visibilitychange',hidden);
    surface.width=surface.height=1;draw=street=null;box.remove();
  };
  document.body.append(box);box.showModal();watcher.observe(surface);
  document.addEventListener('visibilitychange',hidden);
  const load=async file=>{const img=new Image();img.src=file;await img.decode();return img};
  async function init(){
    try{
      const [atlas,road,sky]=await Promise.all([load('horde-v2.webp'),load('road2.jpg').catch(()=>null),load('skyline.png').catch(()=>null)]);
      if(!box.open)return;
      if(!g||atlas.width!==1600||atlas.height!==2000)throw Error('圖集規格不符');
      draw=painter(atlas);street=streetPainter(road,sky);
      resize();note.hidden=true;
      controls.forEach(b=>b.disabled=false);
      if(matchMedia('(prefers-reduced-motion: reduce)').matches||document.hidden)pause();else run(true);
    }catch(error){
      console.warn('活屍測試未啟動',error);note.hidden=false;note.textContent='無法載入，點這裡重試';
      note.onclick=()=>{note.textContent='載入中…';note.onclick=null;init()};
    }
  }
  init();return box;
}
