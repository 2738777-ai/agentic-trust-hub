// 屍潮守城 頂樓試玩：引擎就是沙盒裡跑平衡的那一份（engine.mjs），規則表就是 game.json。
// 這裡只做三件事：把引擎的狀態畫出來、把手指變成指令、每 0.1 秒讓引擎走一步。
import * as THREE from 'three';
import { 新局, 走一步, 機器人想, 看得到, 屍山位, 眼位 } from './engine.js';

const 參 = new URLSearchParams(location.search), 快轉 = +(參.get('快轉') || 1);
const [表, 卡資, 群資] = await Promise.all(['game.json', 'zombie.json', 'crowd.json'].map(f => fetch(f).then(r => r.json())));
const 景 = 表.場景.頂樓, 半寬 = 景.半寬;
const $ = id => document.getElementById(id);

// ── 選單 ──
const 武器們 = ['步槍', '機槍', '弓箭', '榴彈'], 說 = { 步槍: '打弱點三倍', 機槍: '射很快', 弓箭: '穿一排', 榴彈: '炸一團' };
const 難度們 = [['簡單', 2.3], ['普通', 3.7], ['困難', 5.2]];   // 普通＝四個機器人五五波（沙盒算的）
let 我的武器 = '步槍', 難度 = 0;
const 角色們 = ['水手服', '套裝高跟鞋', '護士', '西裝阿公'];   // 跟 bot_0～3 一樣的順序（Muse 機器人皮膚）
const 記 = { 讀(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, 寫(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
let 手 = 記.讀('屍潮慣用手') === '左' ? -1 : 1;   // 1＝右撇子，-1＝左撇子：槍出現在慣用手那邊
let 我的皮 = Math.min(3, Math.max(0, +(記.讀('屍潮角色') ?? 0) || 0)), 第三人稱 = 記.讀('屍潮鏡頭') === '背後';
function 畫選單() {
  $('武器選').innerHTML = 武器們.map(w => `<button class="${w === 我的武器 ? '是' : ''}" data-w="${w}">${w}<br><small>${說[w]}</small></button>`).join('');
  $('角色選').innerHTML = 角色們.map((名, i) => `<button class="${i === 我的皮 ? '是' : ''}" data-c="${i}"><img src="bot_${i}_f.png" alt="">${名}</button>`).join('');
  $('手選').innerHTML = [['右手', 1], ['左手', -1]].map(([名, v]) => `<button class="${v === 手 ? '是' : ''}" data-h="${v}">${名}</button>`).join('');
  $('難度選').innerHTML = 難度們.map(([名], i) => `<button class="${i === 難度 ? '是' : ''}" data-d="${i}">${名}</button>`).join('');
}
畫選單();
$('武器選').onclick = e => { const b = e.target.closest('button'); if (b) { 我的武器 = b.dataset.w; 畫選單(); } };
$('角色選').onclick = e => { const b = e.target.closest('button'); if (b) { 我的皮 = +b.dataset.c; 記.寫('屍潮角色', String(我的皮)); 畫選單(); } };
$('手選').onclick = e => { const b = e.target.closest('button'); if (b) { 手 = +b.dataset.h; 記.寫('屍潮慣用手', 手 < 0 ? '左' : '右'); 畫選單(); } };
$('難度選').onclick = e => { const b = e.target.closest('button'); if (b) { 難度 = +b.dataset.d; 畫選單(); } };

// ── 三維 ──
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true }); }
catch (e) { $('錯').style.display = 'flex'; throw e; }
let 解析 = 1.2; const 設解析 = () => { renderer.setPixelRatio(Math.min(devicePixelRatio, 解析)); renderer.setSize(innerWidth, innerHeight); };
設解析(); renderer.domElement.style.touchAction = 'none'; document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(), 霧色 = new THREE.Color(0x9a6e78); scene.fog = new THREE.FogExp2(霧色, 0.0045);
const cam = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 1500);
addEventListener('resize', () => { 設解析(); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); });
const 載 = new THREE.TextureLoader();
const 貼 = (f, rx = 1, ry = rx) => { const t = 載.load(f); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t; };
{ const t = 載.load('sky_dusk.jpg'); t.colorSpace = THREE.SRGBColorSpace; t.mapping = THREE.EquirectangularReflectionMapping; scene.background = t; }
scene.add(new THREE.HemisphereLight(0xffd2b8, 0x3e3048, 1.75));   // 黃昏：天空暖、地面反光帶紫
const 日 = new THREE.DirectionalLight(0xffb27a, 1.9); 日.position.set(-90, 45, 40); scene.add(日);   // 夕陽從西邊低低照過來
// 地面：Muse 第二批的老柏油路（一張 12 公尺見方，鋪滿整片）
const 地 = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshLambertMaterial({ map: 貼('road.jpg', 250) })); 地.rotation.x = -Math.PI / 2; scene.add(地);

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
const 側底圖 = 貼('sidewall.jpg');   // Muse 第二批：透天厝沒窗的側面
const 立面材 = 立面圖.map(t => new THREE.MeshLambertMaterial({ map: t })), 頂材 = new THREE.MeshLambertMaterial({ map: 地板圖 }), 矮牆材 = new THREE.MeshLambertMaterial({ map: 矮牆圖 });
const H = 景.樓高;
for (let i = -3; i <= 3; i++) {
  const 高 = 景.建築[i + 3].高, cx = i * 10;   // 房子高度照規則表（引擎算視線也用同一張表）
  const 側圖 = 側底圖.clone(); 側圖.repeat.set(2, 高 / 5); const 側材 = new THREE.MeshLambertMaterial({ map: 側圖 }), 前材 = 立面材[(i + 3) % 4], 後材 = 立面材[(i + 5) % 4];
  const 樓 = new THREE.Mesh(new THREE.BoxGeometry(10, 高, 10), [側材, 側材, 頂材, 側材, 前材, 後材]); 樓.position.set(cx, 高 / 2, 0); scene.add(樓);
  const 牆材 = 矮牆材;
  for (const [w, d, x, z] of [[10, 0.25, 0, -4.9], [10, 0.25, 0, 4.9], [0.25, 10, -4.9, 0], [0.25, 10, 4.9, 0]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.1, d), 牆材); m.position.set(cx + x, 高 + 0.55, z); scene.add(m); }
  const 桶 = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.5, 16), new THREE.MeshLambertMaterial({ color: 0xd7dade })); 桶.position.set(cx - 3, 高 + 2.15, -3); scene.add(桶);
  const 架 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, 1.6), new THREE.MeshLambertMaterial({ color: 0x55504a, wireframe: true })); 架.position.set(cx - 3, 高 + 0.7, -3); scene.add(架);
  const 梯 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.6, 2.4), new THREE.MeshLambertMaterial({ color: 0xc8c1b4 })); 梯.position.set(cx + 3, 高 + 1.3, 3.2); scene.add(梯);
  if (Math.abs(i) > 1 && 亂() < 0.6) { const 鐵 = new THREE.Mesh(new THREE.BoxGeometry(6, 2.6, 5), new THREE.MeshLambertMaterial({ color: [0x3f7cc0, 0x3f9a6a, 0xb24a3a][Math.floor(亂() * 3)] })); 鐵.position.set(cx - 1, 高 + 1.3, -1.5); scene.add(鐵); }
}
// 我家頂樓：中間堆物資（被吃光就輸）、樓梯間的門
const 物資 = new THREE.Group(); for (let k = 0; k < 6; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.5), new THREE.MeshLambertMaterial({ color: [0x8a6a3c, 0x5d7a3a, 0x3a5d7a][k % 3] })); b.position.set((k % 3 - 1) * 0.75, 0.25 + Math.floor(k / 3) * 0.5, 0); 物資.add(b); }
物資.position.set(0, H, 0); scene.add(物資);
const 頂門mesh = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2, 0.06), new THREE.MeshLambertMaterial({ color: 0x6a4a35 })); 頂門mesh.position.set(3, H + 1, 1.98); scene.add(頂門mesh);
// 遠方：Muse 第二批的台南天際線剪影，圍成一圈（不吃霧，才看得到黃昏逆光的輪廓）
{ const t = 載.load('skyline.png'); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(4, 1);
  const 圈 = new THREE.Mesh(new THREE.CylinderGeometry(380, 380, 76, 96, 1, true), new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.5, side: THREE.BackSide, fog: false }));
  圈.position.y = 38; scene.add(圈); }

// ── 喪屍卡（著色器裡的名字只能用英文字母）──
const 霧碼 = `float f = 1.0 - exp(-uFogDensity * uFogDensity * vDepth * vDepth); gl_FragColor = vec4(mix(c.rgb * vTint, uFogColor, clamp(f, 0.0, 1.0)), 1.0);
      #include <colorspace_fragment>`;
const 共用 = () => ({ uTime: { value: 0 }, uFogColor: { value: 霧色 }, uFogDensity: { value: scene.fog.density } });
const 卡圖 = 載.load('zombie4.png'); 卡圖.colorSpace = THREE.SRGBColorSpace; 卡圖.anisotropy = 4;
const [卡寬, 卡高] = [0.95, 1.9];   // Muse 喪屍圖集：一格 256×512，四欄方向 × 四列種類（阿伯、上班族、抓人、撞門）
const 卡材 = new THREE.ShaderMaterial({ uniforms: { uMap: { value: 卡圖 }, ...共用() },
  vertexShader: `attribute vec3 aPos; attribute float aYaw; attribute float aPhase; attribute float aSize; attribute float aPose; attribute float aTint; attribute float aType;
    uniform float uTime; varying vec2 vUv; varying float vDepth; varying vec3 vTint;
    void main() {
      vec3 rt = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
      float h = position.y / ${卡高.toFixed(2)};                               // 0 腳 … 1 頭
      float sw = aPose > 0.5 ? 0.16 : 0.06;                                     // 走路左右晃，爬屍山晃大一點
      vec3 wp = aPos + rt * (position.x + sin(uTime * 3.0 + aPhase * 1.7) * sw * h) * aSize + vec3(0.0, position.y * aSize + abs(sin(uTime * 6.0 + aPhase * 1.57)) * 0.05 * aSize, 0.0);
      float rel = atan(cameraPosition.x - aPos.x, cameraPosition.z - aPos.z) - aYaw;
      float k = mod(floor(rel / 1.570796 + 0.5), 4.0);
      vUv = vec2((k + uv.x) / 4.0, 1.0 - (aType + 1.0) / 4.0 + uv.y / 4.0);
      vTint = aTint > 0.5 ? vec3(1.5, 0.7, 0.6) : vec3(1.0);
      vec4 mv = viewMatrix * vec4(wp, 1.0); vDepth = -mv.z; gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: `uniform sampler2D uMap; uniform vec3 uFogColor; uniform float uFogDensity; varying vec2 vUv; varying float vDepth; varying vec3 vTint;
    void main() { vec4 c = texture2D(uMap, vUv); if (c.a < 0.5) discard; ${霧碼} }` });
const 容量 = 6000, 緩 = { aPos: new Float32Array(容量 * 3), aYaw: new Float32Array(容量), aPhase: new Float32Array(容量), aSize: new Float32Array(容量), aPose: new Float32Array(容量), aTint: new Float32Array(容量), aType: new Float32Array(容量) };
const 底 = new THREE.PlaneGeometry(卡寬, 卡高); 底.translate(0, 卡高 / 2, 0);
const 屍幾何 = new THREE.InstancedBufferGeometry(); 屍幾何.index = 底.index; 屍幾何.attributes.position = 底.attributes.position; 屍幾何.attributes.uv = 底.attributes.uv;
for (const [名, 陣] of Object.entries(緩)) { const a = new THREE.InstancedBufferAttribute(陣, 名 === 'aPos' ? 3 : 1); a.setUsage(THREE.DynamicDrawUsage); 屍幾何.setAttribute(名, a); }
屍幾何.instanceCount = 0;
const 屍群 = new THREE.Mesh(屍幾何, 卡材); 屍群.frustumCulled = false; scene.add(屍群);
// 倒地的喪屍（從屍山摔下來暈過去）：Muse 第二批的側躺圖，平貼在地上
const 倒圖 = 載.load('fall4.png'); 倒圖.colorSpace = THREE.SRGBColorSpace; 倒圖.anisotropy = 4;
const 倒材 = new THREE.ShaderMaterial({ uniforms: { uMap: { value: 倒圖 }, ...共用() },
  vertexShader: `attribute vec3 aPos; attribute float aYaw; attribute float aType; attribute float aSize; varying vec2 vUv; varying float vDepth; varying vec3 vTint;
    void main() { float c = cos(aYaw), s = sin(aYaw); vec2 p = position.xy * aSize;
      vec3 wp = aPos + vec3(p.x * c - p.y * s, 0.04, p.x * s + p.y * c);
      vUv = vec2((aType + uv.x) / 4.0, uv.y); vTint = vec3(1.0);
      vec4 mv = viewMatrix * vec4(wp, 1.0); vDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform sampler2D uMap; uniform vec3 uFogColor; uniform float uFogDensity; varying vec2 vUv; varying float vDepth; varying vec3 vTint;
    void main() { vec4 c = texture2D(uMap, vUv); if (c.a < 0.5) discard; ${霧碼} }` });
const 倒容量 = 800, 倒緩 = { aPos: new Float32Array(倒容量 * 3), aYaw: new Float32Array(倒容量), aType: new Float32Array(倒容量), aSize: new Float32Array(倒容量) };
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
const 皮武 = ['步槍', '機槍', '弓箭', '榴彈'];   // 0 水手服（步槍）、1 套裝高跟鞋（機槍）、2 護士（弓箭）、3 西裝阿公（榴彈）
const 皮圖 = 皮武.map((_, i) => ['f', 'b'].map(面 => { const t = 載.load(`bot_${i}_${面}.png`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }));
const 槍圖 = 皮武.map((_, i) => { const t = 載.load(`gun_${i}.png`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; });
const 槍長 = [1.15, 0.95, 0.85, 0.95], 槍比 = [4.45, 1.67, 2.12, 2.75];
function 做人() {
  const g = new THREE.Group();
  const 身 = new THREE.Mesh(new THREE.PlaneGeometry(1.31, 1.75), new THREE.MeshBasicMaterial({ map: 皮圖[0][0], alphaTest: 0.5, side: THREE.DoubleSide, color: 0xf2dcd0 })); 身.position.y = 0.875; g.add(身);
  const 槍 = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: 槍圖[0], alphaTest: 0.5, side: THREE.DoubleSide, color: 0xf2dcd0 })); g.add(槍);
  scene.add(g); return { g, 身, 槍, 皮: -1 }; }
const 隊友 = [0, 1, 2, 3].map(做人), 自己 = 做人(); 自己.g.visible = false;
function 擺隊友(t, p, 指定皮, 是自己) {
  const 皮 = 指定皮 ?? Math.max(0, 皮武.indexOf(p.武));
  if (t.皮 !== 皮) { t.皮 = 皮; t.槍.material.map = 槍圖[皮]; t.槍.userData.武 = null; }
  const gx = p.x, gz = -p.y; t.g.position.set(gx, H, gz);
  t.g.rotation.set(0, Math.atan2(cam.position.x - gx, cam.position.z - gz), 0);    // 永遠面向相機（只轉左右）
  const 朝 = Math.hypot(p.x, p.y) > 0.5 ? [p.x, -p.y] : [0, 1];                     // 隊友面向外面（守的那面牆）
  const 看到背 = 是自己 || 朝[0] * (gx - cam.position.x) + 朝[1] * (gz - cam.position.z) > 0;   // 相機在他後面 → 看到背面（看自己時鏡頭永遠在背後）
  t.身.material.map = 皮圖[皮][看到背 ? 1 : 0];
  if (t.槍.userData.武 !== p.武) { const w = Math.max(0, 皮武.indexOf(p.武)); t.槍.material.map = 槍圖[w]; t.槍.scale.set(槍長[w], 槍長[w] / 槍比[w], 1); t.槍.userData.武 = p.武; }   // 手上的槍跟著現在拿的武器
  const dx = gx - cam.position.x, dz = gz - cam.position.z, d = Math.hypot(dx, dz);
  cam.getWorldDirection(前向); const 夾 = Math.acos(Math.max(-1, Math.min(1, (dx * 前向.x + dz * 前向.z) / (d * Math.hypot(前向.x, 前向.z) + 1e-6))));
  const 擋 = !是自己 && (d < 3.5 || (夾 < 0.32 && d < 12));                                  // 離你不到 3.5 公尺，或站在準星前面 → 變半透明，不擋你打
  for (const m of [t.身.material, t.槍.material]) { m.transparent = 擋; m.opacity = 擋 ? 0.28 : 1; m.depthWrite = !擋; m.alphaTest = 擋 ? 0.05 : 0.5; m.needsUpdate = m.userData.擋 !== 擋; m.userData.擋 = 擋; }
  const 倒 = p.倒 > 0; t.身.rotation.x = 倒 ? -Math.PI / 2 : 0; t.身.position.y = 倒 ? 0.06 : 0.875;
  t.身.material.color.set(倒 || p.被抓 >= 0 ? 0xff8a7a : 0xf2dcd0);
  const 邊 = 是自己 ? 手 : 1, w = Math.max(0, 皮武.indexOf(p.武));   // 自己照慣用手；隊友都右手
  t.槍.visible = !倒; t.槍.position.set((看到背 ? 0.28 : 0.08) * 邊, 1.02, 看到背 ? -0.06 : 0.06); t.槍.rotation.z = (看到背 ? 0.25 : -0.18) * 邊;
  t.槍.scale.x = 槍長[w] * 邊;   // 左手就左右翻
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
const 摔 = new Map();   // 喪屍編號 → [開始掉的高度, 開始時間]（只是畫面，規則在引擎）
function 更新喪屍(now) {
  屍畫位.clear(); let n = 0, 倒n = 0;
  const 種 = (z, i) => z.類 === '撞門' ? 3 : z.類 === '抓人' ? 2 : i % 2;   // 普通的一半阿伯、一半上班族
  const 放 = (x, y, zz, 朝, 大, 姿, 色, i, 型) => { if (n >= 容量) return; 緩.aPos[n * 3] = x; 緩.aPos[n * 3 + 1] = y; 緩.aPos[n * 3 + 2] = zz; 緩.aYaw[n] = 朝; 緩.aSize[n] = 大; 緩.aPose[n] = 姿; 緩.aPhase[n] = (i * 0.618) % 4; 緩.aTint[n] = 色; 緩.aType[n] = 型; n++; };
  for (let i = 0; i < 局.屍.length; i++) {
    const z = 局.屍[i]; if (z.死 || z.狀 === '爬樓' || (z.室內 && !z.上)) { 摔.delete(i); continue; }
    const 大 = z.類 === '撞門' ? 1.2 : z.類 === '抓人' ? 1.08 : 1, 色 = z.抓 >= 0 ? 1 : 0;
    if (z.狀 === '堆') {                                    // 屍山：位置照引擎的積木格子
      const [x, y, 高] = 屍山位(局, z.門, z.層, z.欄), e = 局.入口[z.門], 法 = e.鄰棟 ? [0, Math.sign(e.門口[1])] : e.方向;
      放(x, 高, -y, Math.atan2(-法[0], 法[1]), 大, 1, 色, i, 種(z, i)); 屍畫位.set(i, [x, 高 + 1.0, -y]);
      摔.set(i, [高, -1]); continue;
    }
    let y = z.上 ? H : 0;
    const 記 = 摔.get(i);
    if (z.狀 === '暈' && 記) {                              // 剛從屍山摔下來：照重力往下掉
      if (記[1] < 0) 記[1] = now;
      const t = (now - 記[1]) / 1000; y = Math.max(0, 記[0] - 4.9 * t * t);
      if (y <= 0 && 倒n < 倒容量) {                           // 落地了：換成躺在地上的圖，暈完（引擎說「走」）才站起來
        倒緩.aPos[倒n * 3] = z.x; 倒緩.aPos[倒n * 3 + 1] = 0; 倒緩.aPos[倒n * 3 + 2] = -z.y; 倒緩.aYaw[倒n] = (i * 2.399) % 6.283; 倒緩.aType[倒n] = 種(z, i); 倒緩.aSize[倒n] = 大; 倒n++;
        屍畫位.set(i, [z.x, 0.3, -z.y]); continue;
      }
    } else if (z.狀 !== '暈') 摔.delete(i);
    const x = z.x, zz = -z.y;
    let 朝; if (z.上) 朝 = Math.atan2(-x, -zz); else { const [gx, gy] = 局.入口[z.門].門口; 朝 = Math.atan2(gx - z.x, -(gy - z.y)); }
    放(x, y, zz, 朝, 大, z.抓 >= 0 ? 2 : z.狀 === '暈' ? 1 : 0, 色, i, 種(z, i)); 屍畫位.set(i, [x, y + 1.0 * 大, zz]);
  }
  屍幾何.instanceCount = n; for (const a of Object.values(屍幾何.attributes)) if (a.isInstancedBufferAttribute) a.needsUpdate = true;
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
  else if (!看指) { 看指 = { id: e.pointerId, x: e.clientX, y: e.clientY, 左: false, 火: 體感.開 }; if (體感.開) { 開火中 = true; 至少一發 = true; 火.classList.add('按'); } }   // 體感開：右手大拇指按哪裡都是開火
  畫布.setPointerCapture(e.pointerId);
});
const 放手 = e => { if (搖 && e.pointerId === 搖.id) { 搖 = null; 搖向 = [0, 0]; 搖桿.style.display = 'none'; } if (看指 && e.pointerId === 看指.id) { if (看指.火) 停火(); 看指 = null; } };
畫布.addEventListener('pointerup', 放手); 畫布.addEventListener('pointercancel', 放手);
畫布.addEventListener('pointermove', e => {
  if (搖 && e.pointerId === 搖.id) { let dx = e.clientX - 搖.x, dy = e.clientY - 搖.y; const L = Math.hypot(dx, dy), M = 50; if (L > M) { dx *= M / L; dy *= M / L; } 搖向 = [dx / M, dy / M]; 搖點.style.left = (35 + dx) + 'px'; 搖點.style.top = (35 + dy) + 'px'; }
  if (看指 && e.pointerId === 看指.id) { const 細 = 看指.左 ? 0.75 : 1; 轉頭((e.clientX - 看指.x) * 細, (e.clientY - 看指.y) * 細); 看指.x = e.clientX; 看指.y = e.clientY; }
});
// ── 體感轉向：手機轉到哪，頭就轉到哪（照 ChatGPT 實景防空的算法：用手機背面鏡頭朝的方向）──
// 每次只加「這一下轉了多少」，所以跟自動走過去、手指微調、看自己都能疊在一起
const 體感 = { 開: 記.讀('屍潮體感') === '開', 收到: 0, 上次: null, 倍: 1.5, 等: 0 };
function 手機朝向(a, b, g) {           // 手機背面朝的方向（東、北、上）→ [左右角, 上下角]
  const r = Math.PI / 180; a *= r; b *= r; g *= r;
  const fx = -Math.cos(a) * Math.sin(g) - Math.sin(a) * Math.sin(b) * Math.cos(g),
        fy = -Math.sin(a) * Math.sin(g) + Math.cos(a) * Math.sin(b) * Math.cos(g),
        fz = -Math.cos(b) * Math.cos(g);
  return [Math.atan2(-fx, fy), Math.asin(Math.max(-1, Math.min(1, fz))), fz];
}
function 感到(e) {
  if (!體感.開 || ![e.alpha, e.beta, e.gamma].every(Number.isFinite)) return;
  const [左右, 上下, fz] = 手機朝向(e.alpha, e.beta, e.gamma); 體感.收到++;
  const 舊 = 體感.上次; 體感.上次 = [左右, 上下];
  if (!舊 || !局 || 局.結束) return;
  let d左右 = 左右 - 舊[0]; d左右 -= Math.round(d左右 / (2 * Math.PI)) * 2 * Math.PI;   // 跨過 180 度不要暴衝
  if (Math.abs(fz) < 0.93 && Math.abs(d左右) < 0.5) 偏 += d左右 * 體感.倍;              // 手機平躺朝天時左右角不準，先不轉
  if (Math.abs(上下 - 舊[1]) < 0.5) 仰 = Math.max(-1.35, Math.min(0.6, 仰 + (上下 - 舊[1]) * 體感.倍));
}
addEventListener('deviceorientation', 感到);
// 備用：有些手機或 App 只給「轉多快」（陀螺儀），不給「朝哪裡」。一秒內沒收到朝向，就用轉速累加
體感.轉速 = 0; 體感.上時 = 0;
addEventListener('devicemotion', e => {
  const r = e.rotationRate; if (!體感.開 || !r || ![r.beta, r.gamma].every(Number.isFinite)) return;
  體感.轉速++; const 現 = performance.now(), dt = 體感.上時 ? Math.min(0.1, (現 - 體感.上時) / 1000) : 0; 體感.上時 = 現;
  if (體感.收到 > 0 || !局 || 局.結束 || !dt) return;          // 有朝向就用朝向，比較準
  const 度 = Math.PI / 180;
  偏 += r.gamma * 度 * dt * 體感.倍;                             // 直拿手機：繞直軸轉＝左右看
  仰 = Math.max(-1.35, Math.min(0.6, 仰 + r.beta * 度 * dt * 體感.倍));   // 繞橫軸轉＝抬頭低頭
});
// 診斷：體感開著時，按鈕下面寫收到什麼（給吉士截圖用）
setInterval(() => { const 診 = $('體感診'); if (!診) return; 診.style.display = 體感.開 ? 'block' : 'none'; if (!體感.開) return;
  const 上 = 體感.上次; 診.textContent = `朝向 ${體感.收到} 次　轉速 ${體感.轉速} 次` + (上 ? `\n左右 ${(上[0] * 57.3).toFixed(0)}°　上下 ${(上[1] * 57.3).toFixed(0)}°` : '') + (體感.權限 ? `\n權限：${體感.權限}` : ''); }, 300);
const 體感鈕 = $('體感'), 體感說 = $('體感說');
function 說體感(字) { 體感說.textContent = 字; 體感說.style.display = 字 ? 'block' : 'none'; clearTimeout(體感.說時); if (字) 體感.說時 = setTimeout(() => 體感說.style.display = 'none', 3500); }
function 畫體感() { 體感鈕.textContent = 體感.開 ? '體感開' : '體感關'; 體感鈕.classList.toggle('開', 體感.開); $('提示').textContent = 體感.開 ? '左手：走路　轉手機：瞄準　右手按哪裡都開火' : '左手：走路　右手拖：瞄準　右手按：開火'; }
async function 開體感(要開) {
  if (!要開) { 體感.開 = false; 記.寫('屍潮體感', '關'); 畫體感(); 說體感(''); return; }
  try { const 介 = window.DeviceOrientationEvent; if (!介) { 體感.權限 = '這個瀏覽器沒有體感'; throw 0; }
    if (介.requestPermission) { 體感.權限 = await 介.requestPermission().catch(e => '問不到（' + e.name + '）'); if (體感.權限 === 'granted') 體感.權限 = '允許'; else if (體感.權限 === 'denied') { 體感.權限 = '被拒絕'; throw 0; } } }
  catch (e) { 體感.錯 = String(e); 說體感('這支手機不給體感，先用右手拖曳瞄準'); return; }
  體感.開 = true; 體感.上次 = null; 記.寫('屍潮體感', '開'); 畫體感();
  const 起 = 體感.收到; clearTimeout(體感.等);
  體感.等 = setTimeout(() => { if (體感.開 && 體感.收到 === 起 && !體感.轉速) 說體感('收不到體感（可能被外面這層程式擋住）：改用手機瀏覽器打開，或用右手拖曳'); }, 2500);
  說體感('轉動手機瞄準，右手按哪裡都開火');
}
體感鈕.addEventListener('pointerdown', e => { 開體感(!體感.開); e.preventDefault(); e.stopPropagation(); });
const 轉頭 = (dx, dy) => { 偏 -= dx * 0.005; 仰 = Math.max(-1.35, Math.min(0.6, 仰 - dy * 0.004)); };
let 自動 = true, 前往 = -1;
const 自動鈕 = $('自動'); const 畫自動 = () => { 自動鈕.textContent = 自動 ? '自動開火\n開' : '自動開火\n關'; 自動鈕.classList.toggle('開', 自動); }; 畫自動();
自動鈕.addEventListener('pointerdown', e => { 自動 = !自動; 畫自動(); e.preventDefault(); });
$('屍山').addEventListener('pointerdown', e => { const r = e.target.closest('[data-g]'); if (r && 局) { 前往 = +r.dataset.g; e.preventDefault(); } });
// 每個入口：站哪裡、面向哪裡、低頭多少（三維方向 x, z）
function 站法(g) {
  const e = 局.入口[g];
  if (e.鄰棟) return { 位: e.守站, 向: [Math.sign(e.守站[0]), 0.45], 仰: -0.7 };
  if (e.室內) return { 位: e.站位, 向: [0, 1], 仰: -0.15 };
  const [dx, dy] = e.方向; return { 位: e.站位, 向: [dx, -dy], 仰: e.型 === '門' ? -0.95 : -0.62 };
}
const 鏡頭鈕 = $('鏡頭'); const 畫鏡頭 = () => { 鏡頭鈕.textContent = 第三人稱 ? '看前面' : '看自己'; 鏡頭鈕.classList.toggle('開', 第三人稱); }; 畫鏡頭();
鏡頭鈕.addEventListener('pointerdown', e => { 第三人稱 = !第三人稱; 記.寫('屍潮鏡頭', 第三人稱 ? '背後' : '前面'); 畫鏡頭(); e.preventDefault(); e.stopPropagation(); });
const 換武區 = $('換武');
換武區.addEventListener('pointerdown', e => { const b = e.target.closest('[data-hw]'); if (b && 局 && !局.結束) { 啟聲(); 待送.push({ 類: '換武', 誰: 我, 武: b.dataset.hw }); } e.preventDefault(); e.stopPropagation(); });
function 畫換武() { if (!局) return; 換武區.style.display = 局.表.守方.換武器?.開 === false ? 'none' : ''; const 武 = 局.人[我].武; for (const b of 換武區.children) b.classList.toggle('拿', b.dataset.hw === 武); }
const 火 = $('開火');
火.addEventListener('pointerdown', e => { 啟聲(); 開火中 = true; 至少一發 = true; 開火指 = { id: e.pointerId, x: e.clientX, y: e.clientY }; 火.classList.add('按'); 火.setPointerCapture(e.pointerId); e.preventDefault(); });
火.addEventListener('pointermove', e => { if (開火指 && e.pointerId === 開火指.id) { 轉頭((e.clientX - 開火指.x) * 0.6, (e.clientY - 開火指.y) * 0.6); 開火指.x = e.clientX; 開火指.y = e.clientY; } });
const 停火 = () => { 開火中 = false; 開火指 = null; 火.classList.remove('按'); };
火.addEventListener('pointerup', 停火); 火.addEventListener('pointercancel', 停火);
// 電腦測試用鍵盤
const 鍵 = {}; addEventListener('keydown', e => { 鍵[e.key] = true; if (e.key === ' ') 開火中 = true; }); addEventListener('keyup', e => { 鍵[e.key] = false; if (e.key === ' ') 開火中 = false; });
const 待送 = [];
$('手榴彈').onclick = () => { const 目 = 瞄準(); if (目 >= 0) { const z = 局.屍[目]; 待送.push({ 類: '丟', 誰: 我, x: z.x, y: z.y }); } };
$('急救').onclick = () => 待送.push({ 類: '補血', 誰: 我 });
$('修門').onclick = () => { const g = 可修門(); if (g >= 0) 待送.push({ 類: '修', 誰: 我, 門: g }); };
function 可修門() { const h = 局.人[我]; for (let g = 0; g < 局.入口.length; g++) { const e = 局.入口[g]; if (e.型 !== '門' || !e.可修 || 局.門血[g] <= 0 || 局.門血[g] >= e.血max) continue; if (Math.hypot(h.x - e.站位[0], h.y - e.站位[1]) < 3) return g; } return -1; }

// 瞄準：準星方向上、引擎說「看得到」的喪屍裡，角度最小的那隻
const 前向 = new THREE.Vector3(), 臨 = new THREE.Vector3();
let 太遠 = 0;   // 準星對到的喪屍在射程外（給畫面提示用）
function 瞄準() {
  cam.getWorldDirection(前向); const h = 局.人[我], 射程 = 表.武器[h.武].射程; let 最 = -1, 最角 = 1e9, 遠角 = 1e9; 太遠 = 0;
  for (const [i, [x, y, z]] of 屍畫位) {
    臨.set(x - cam.position.x, y - cam.position.y, z - cam.position.z); const d = 臨.length(); if (d > 射程 + 40) continue;
    const 角 = 臨.angleTo(前向), 容 = 自動 ? Math.atan(0.9 / d) + 0.03 : Math.atan(0.55 / d) + 0.012; if (角 > 容) continue;
    const s = 局.屍[i], 平距 = Math.hypot(s.x - h.x, s.y - h.y);       // 引擎用平面距離算射程，這裡跟它一樣
    if (平距 > 射程) { if (角 < 遠角) { 遠角 = 角; 太遠 = Math.round(平距); } continue; }
    if (角 >= 最角 || !看得到(局, h, s)) continue; 最角 = 角; 最 = i;
  }
  if (最 >= 0) 太遠 = 0;
  return 最;
}

// 聲音：開槍「砰」、命中「噗」（用瀏覽器內建聲音合成，不用下載）
let 聲 = null; const 啟聲 = () => { if (!聲) try { 聲 = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} };
function 砰(大 = 1) { if (!聲) return; const t = 聲.currentTime, n = 聲.createBufferSource(), b = 聲.createBuffer(1, 2400, 聲.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); n.buffer = b; const g = 聲.createGain(); g.gain.value = 0.25 * 大; n.connect(g).connect(聲.destination); n.start(t); }

// ── 開局、每 0.1 秒走一步 ──
function 開局() {
  const 隊 = [我的武器, ...武器們.filter(w => w !== 我的武器)];
  const 種 = (Date.now() & 0xffffff) || 1;
  局 = 新局(表, { 場景: '頂樓', 控屍: '混合', 守法: '自由走位', 腦袋: '聰明', 調: 難度們[難度][1], 武器: 隊, 真人: [我] }, 種); 局.種子用 = 種;
  偏 = Math.PI; 仰 = -0.25; $('畫面頁').style.display = 'none'; 累 = 0;
  前往 = 局.入口.findIndex(e => e.名 === '南牆');   // 一開場就走到大街那面、探頭，先看清楚方向
  錄 = { 版: 表版, 種子: 局.種子用, 難度, 調: 難度們[難度][1], 隊, 我, 段: [] };
}
// ── 錄影：同一個種子＋同一串指令，引擎一定跑出同一局（重播驗分數、給機器人學）──
const 表版 = (() => { let h = 2166136261 >>> 0; for (const ch of JSON.stringify(表)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(16); })();
let 錄 = null;
function 錄下(步, cs) { const t = JSON.stringify(cs), 末 = 錄.段[錄.段.length - 1];
  if (末 && 末[2] === t && 末[0] + 末[1] === 步) 末[1]++; else 錄.段.push([步, 1, t]); }
$('開始').onclick = () => { 啟聲(); 開局(); if (體感.開) 開體感(true); };   // 按開始是手指動作，蘋果手機才肯給體感
let 累 = 0, 上次 = performance.now(), 命中閃 = 0, 我殺 = 0;
function 一步() {
  const h = 局.人[我], 指令 = 機器人想(局), n0 = 指令.length;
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
    else if (按著) 指令.push({ 類: '打', 誰: 我, 屍: -1 });   // 按著開火但沒對到能打的：照樣開槍（打空、扣子彈）
    砰(h.武 === '榴彈' ? 1.6 : 1); 後座 = 1; 閃光 = 0.06;
  }
  指令.push(...待送.splice(0));
  for (let i = n0; i < 指令.length; i++) { const c = 指令[i]; if (c.x != null) c.x = Math.round(c.x * 100) / 100; if (c.y != null) c.y = Math.round(c.y * 100) / 100; }
  錄下(局.步, 指令.slice(n0));
  走一步(局, 指令);
  if (待查) { const z = 局.屍[待查.目]; if (z.死 || z.血 < 待查.前血) 命中閃 = 0.15; 待查 = null; }
}
let 待查 = null;
const 狀態 = $('狀態'), 屍山字 = $('屍山'), 警告 = $('警告'), 準星 = $('準星'), 彈字 = $('彈');
function 介面() {
  const h = 局.人[我], 剩 = Math.max(0, 表.局.局長秒 - 局.時);
  const 條 = (v, 色 = '#6fcf6f') => `<span class="條"><i style="width:${Math.max(0, Math.min(1, v)) * 100}%;background:${色}"></i></span>`;
  狀態.innerHTML = `<b>${Math.floor(剩 / 60)}:${String(Math.floor(剩 % 60)).padStart(2, '0')}</b>　擊殺 ${h.殺}<br>血 ${條(h.血 / 表.守方.血, h.血 < 40 ? '#e05a4a' : '#6fcf6f')}　物資 ${條(局.庫血 / 表.基地.庫血, '#e0b04a')}`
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
  警告.textContent = h.倒 > 0 ? '你倒了！等隊友來扶' : h.被抓 >= 0 ? '被抓住了！等隊友開槍救你' : 危g.length ? 危g.map(g => `${箭頭(g)} ${顯名(局.入口[g])}`).join('　') + ' 的屍山快到頂了！' : 局.屍.some(z => !z.死 && z.上) ? '有喪屍爬上頂樓了！' : '';
  畫換武();
  彈字.innerHTML = (h.彈 > 0 ? `${h.武}　${h.彈}／${表.武器[h.武].彈匣}` : `${h.武}　換彈中…`) + (太遠 ? `<br><span style="color:#ffb84a;font-size:14px">太遠了：${太遠} 公尺，射程 ${表.武器[h.武].射程}</span>` : '');
  for (const [id, 名] of [['手榴彈', '手榴彈'], ['急救', '急救包']]) { $(id).style.display = h.包[名] > 0 ? 'flex' : 'none'; $(id).textContent = `${id} ${h.包[名]}`; }
  $('修門').style.display = h.包.修門包 > 0 && 可修門() >= 0 ? 'flex' : 'none';
  準星.classList.toggle('中', 命中閃 > 0);
}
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
  局.人.forEach((p, i) => { if (i === 我 || p.死) return; const [x, y] = 到圖(p.x, p.y); 筆.fillStyle = p.倒 > 0 ? '#ff5a4a' : '#5a9cff'; 筆.beginPath(); 筆.arc(x, y, 3, 0, 7); 筆.fill(); });
  const h = 局.人[我], [x, y] = 到圖(h.x, h.y), fx = -Math.sin(偏), fz = -Math.cos(偏), ax = -fx, ay = -fz;   // 三維前方 → 地圖方向
  筆.save(); 筆.translate(x, y); 筆.rotate(Math.atan2(ax, -ay)); 筆.fillStyle = '#fff'; 筆.beginPath(); 筆.moveTo(0, -7); 筆.lineTo(5, 5); 筆.lineTo(-5, 5); 筆.closePath(); 筆.fill(); 筆.restore();
}
function 結束() {
  const h = 局.人[我], r = 局.結束;
  $('結果').innerHTML = `<b style="font-size:20px;color:${r.贏 ? '#8fd18f' : '#ff7b6b'}">${r.贏 ? '撐過三分鐘！' : '失敗：' + r.因}</b><br>這局 ${算分({ 殺: h.殺, 難度, 贏: r.贏 })} 分　你殺了 ${h.殺} 隻，全隊 ${局.計.殺} 隻；爬上頂樓 ${局.計.爬上來} 隻，從樓梯上來 ${局.計.走樓梯上來} 隻`;
  $('開始').textContent = '再來一局'; $('畫面頁').style.display = 'flex'; 畫選單();
  上榜({ 殺: h.殺, 全隊: 局.計.殺, 武: h.武, 難度, 贏: r.贏 ? 1 : 0, 秒: Math.round(局.時) });
}
// ── 排行榜：同一台手機、同一個暱稱，留最好的一局（跟零號街區一樣，不用登入）──
// 分數＝你殺的 × 難度倍（簡單 1、普通 1.5、困難 2）＋撐過 300
// 後端照順序挑：一、公開榜（排行榜設定.js 填了 Supabase 網址和公開金鑰，放在公開網址時用）；二、Claude 頁面的資料庫；三、只記在這台手機
const 難度倍 = [1, 1.5, 2], 算分 = r => Math.round(r.殺 * 難度倍[r.難度] + (r.贏 ? 300 : 0));
const 存 = { 讀(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, 寫(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
const 裝置 = 存.讀('屍潮裝置') || (() => { const v = Array.from(crypto.getRandomValues(new Uint8Array(9)), b => b.toString(16).padStart(2, '0')).join(''); 存.寫('屍潮裝置', v); return v; })();
let 榜 = null, 榜列 = [];
$('名字').value = 存.讀('屍潮名字') || '';
$('名字').onchange = () => 存.寫('屍潮名字', $('名字').value.trim().slice(0, 12));
function 畫榜(註) {
  const 表格 = $('榜單'); 表格.textContent = '';
  if (註 != null) $('榜註').textContent = 註;
  榜列.forEach((d, i) => { const 列 = document.createElement('div'); 列.className = 'row' + (d.我 ? ' 我' : '');
    [String(i + 1), d.名 || '玩家', String(d.分), `${d.武}・${難度們[d.難度] ? 難度們[d.難度][0] : ''}`, d.贏 ? '撐過' : '倒地'].forEach(t => { const c = document.createElement('span'); c.textContent = t; 列.appendChild(c); });
    表格.appendChild(列); });
  if (!榜列.length && 榜) { const 空 = document.createElement('div'); 空.className = '空'; 空.textContent = '還沒有人上榜，打一局就是第一名'; 表格.appendChild(空); }
}
// 公開榜：Supabase 的網址介面（公開金鑰本來就是給網頁用的；資料表只准新增、不准改刪）
function 公開後端(網址, 金鑰) {
  const 頭 = { apikey: 金鑰, Authorization: 'Bearer ' + 金鑰, 'Content-Type': 'application/json' };
  const 送 = (表名, 資料) => fetch(`${網址}/rest/v1/${表名}`, { method: 'POST', headers: { ...頭, Prefer: 'return=minimal' }, body: JSON.stringify(資料) }).then(r => { if (!r.ok) throw new Error(r.status); });
  return {
    名: '公開榜',
    async 讀() { const r = await fetch(`${網址}/rest/v1/rank_best?select=device,name,score,kills,weapon,diff,win&order=score.desc&limit=30`, { headers: 頭 }); if (!r.ok) throw new Error(r.status);
      return (await r.json()).map(d => ({ 名: d.name, 分: d.score, 殺: d.kills, 武: d.weapon, 難度: d.diff, 贏: d.win, 我: d.device === 裝置 })); },
    async 寫(列, 錄影) { await 送('scores', { device: 裝置, name: 列.名, score: 列.分, kills: 列.殺, team_kills: 列.全隊, weapon: 列.武, diff: 列.難度, win: 列.贏, seconds: 列.秒, rules: 表版 });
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
const 火光 = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); 槍架.add(火光); 火光.visible = false;
let 後座 = 0, 閃光 = 0, 晃 = 0;
function 擺槍(dt) {
  const h = 局 && 局.人[我], 武 = h ? h.武 : '步槍';
  for (const [k, g] of Object.entries(槍們)) g.visible = k === 武 && !!局 && !局.結束 && !第三人稱 && !(h && (h.倒 > 0 || h.死));
  const g = 槍們[武]; if (!g) return;
  後座 = Math.max(0, 後座 - dt * 9); 閃光 -= dt;
  const 換中 = h && h.彈 <= 0 ? 1 : 0, 走中 = h && Math.hypot(h.去x - h.x, h.去y - h.y) > 0.3 ? 1 : 0; 晃 += dt * (走中 ? 9 : 2);
  const 擺 = Math.sin(晃) * (走中 ? 0.012 : 0.004);
  const 弓 = 武 === '弓箭';
  g.position.set(((弓 ? -0.11 : 0.1) + 擺) * 手, (弓 ? -0.12 : -0.14) - 換中 * 0.16 + Math.abs(擺) * 0.6, (弓 ? -0.5 : -0.5) + 後座 * 0.07);
  g.rotation.set(後座 * 0.12 - 換中 * 0.5 + (弓 ? 0.08 : 0), (弓 ? -0.2 : 0.1) * 手, 換中 * 0.3 * 手); if (弓) g.scale.setScalar(0.55);
  const [mx, my, mz] = 口位[武]; 火光.position.set(g.position.x + mx * 手, g.position.y + my, g.position.z + mz);
  火光.visible = 閃光 > 0 && 武 !== '弓箭'; 火光.scale.setScalar(武 === '榴彈' ? 1.8 : 武 === '機槍' ? 1.2 : 1);
  槍架.position.copy(cam.position); 槍架.quaternion.copy(cam.quaternion);
}
function 畫(now) {
  const dt = Math.min(0.1, (now - 上次) / 1000); 上次 = now;
  if (局 && !局.結束) {
    累 += dt * 快轉; while (累 >= 局.dt && !局.結束) { 一步(); 累 -= 局.dt; }
    if (局.結束) 結束();
  }
  if (局) {
    更新喪屍(now); 命中閃 -= dt;
    const h = 局.人[我];
    // 相機：站在自己的位置；走到牆邊就探頭出去（才看得到牆腳的屍山）
    const [ex, ey, eh] = 眼位(局, h);   // 眼睛位置跟引擎算視線用的同一個（看得到＝打得到）
    if (第三人稱 && !(h.倒 > 0)) {        // 第三人稱：鏡頭在自己右肩後面 2.4 公尺、高一點，看得到自己的皮膚（瞄準方向不變）
      const fx = -Math.sin(偏), fz = -Math.cos(偏), rx = Math.cos(偏), rz = -Math.sin(偏), 低 = Math.max(0, -仰);
      臨.set(h.x - fx * 2.4 + rx * 0.65 * 手, H + 1.6 + 0.45 + 低 * 1.2, -h.y - fz * 2.4 + rz * 0.65 * 手);
      cam.position.lerp(臨, 0.25);
    } else cam.position.lerp(臨.set(ex, h.倒 > 0 ? H + 0.4 : eh, -ey), 0.25);
    cam.rotation.order = 'YXZ'; cam.rotation.set(仰, 偏, 0);
    自己.g.visible = 第三人稱 && !h.死; if (自己.g.visible) 擺隊友(自己, h, 我的皮, true);
    局.人.forEach((p, k) => { const t = 隊友[k]; t.g.visible = k !== 我 && !p.死; if (!t.g.visible) return; let 皮 = 皮武.indexOf(p.武); if (皮 === 我的皮) 皮 = 皮武.indexOf(我的武器); 擺隊友(t, p, Math.max(0, 皮)); });
    物資.scale.setScalar(0.4 + 0.6 * Math.max(0, 局.庫血 / 表.基地.庫血));
    頂門mesh.visible = 局.門血[局.入口.findIndex(e => e.室內)] > 0;
    介面(); 畫地圖();
  } else { cam.position.set(1.5, H + 1.6, 4.3); cam.rotation.order = 'YXZ'; cam.rotation.set(-0.3, Math.PI - 0.5, 0); }
  卡材.uniforms.uTime.value = 群材.uniforms.uTime.value = now / 1000;
  renderer.render(scene, cam);
  擺槍(dt); renderer.autoClear = false; renderer.clearDepth(); renderer.render(槍景, cam); renderer.autoClear = true;
  幀++; if (now - 幀起 > 2000) { const f = 幀 * 1000 / (now - 幀起); 幀 = 0; 幀起 = now; if (f < 40 && 解析 > 0.6) { 解析 -= 0.2; 設解析(); } else if (f > 58 && 解析 < 1.4) { 解析 += 0.1; 設解析(); } }
}
renderer.setAnimationLoop(畫); 畫體感();
// 沙盒測試用：讓機器人手指幫你轉頭瞄準最近的喪屍
window.測試 = {
  開局: (w = '步槍', d = 1) => { 我的武器 = w; 難度 = d; 開局(); },
  局: () => 局, 體感: () => ({ 開: 體感.開, 收到: 體感.收到, 轉速: 體感.轉速, 權限: 體感.權限, 錯: 體感.錯 }), 慣用手: v => { 手 = v; }, 鏡頭: v => { 第三人稱 = !!v; 畫鏡頭(); }, 隊友狀態: () => 隊友.map(t => [+t.身.material.opacity.toFixed(2), t.g.visible]), 錄: () => 錄, 算分, 瞄準: () => 瞄準(), 相機: () => [cam.position.x, cam.position.y, cam.position.z], 畫位: i => 屍畫位.get(i),
  看向: (i) => { const p = 屍畫位.get(i); if (!p) return false; const dx = p[0] - cam.position.x, dy = p[1] - cam.position.y, dz = p[2] - cam.position.z; 偏 = Math.atan2(-dx, -dz); 仰 = Math.atan2(dy, Math.hypot(dx, dz)); return true; },
  候選: () => [...屍畫位.keys()].filter(i => 看得到(局, 局.人[我], 局.屍[i])),
  開火: v => { 開火中 = v; }, 走: (x, y) => { 搖向 = [x, y]; }, 前往: g => { 前往 = g; }, 設視角: (a, b) => { 偏 = a; 仰 = b; }, 視角: () => [偏, 仰], 自動: v => { 自動 = v; 畫自動(); },
};
window.準備好 = true;
