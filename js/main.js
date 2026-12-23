/* 急救王國 透視解謎 試驗版：找 AED → 打開 → 貼貼片
 * 眼鏡：WebXR immersive-ar（透視）。電腦：滑鼠預覽，流程完全相同。不登入、不連線、不存任何資料。 */
import * as THREE from 'three';
import {makeCasualty} from './casualty.js';
import {makeCabinet,makeAed,makePad,makePanel,padOnSkin,nearest} from './models.js';
import {makeScenery,seaSound,WIN} from './scenery.js';
import {makePlaza,PLAZA_R} from './plaza.js';
import {TEXT,VOICE} from './content.js';
import {fit,marks,solve,steady} from './calib.js';
import {makeHand,gripping} from './hands.js';

const $=id=>document.getElementById(id),V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);renderer.setClearAlpha(0);renderer.xr.enabled=true;$('view').appendChild(renderer.domElement);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,.02,400);camera.rotation.order='YXZ';camera.position.set(0,1.6,0);scene.add(camera);
scene.add(new THREE.HemisphereLight('#ffffff','#8d8577',2.3));const sun=new THREE.DirectionalLight('#fff4e0',1.6);sun.position.set(1.5,4,1);scene.add(sun);

const body=makeCasualty(),cab=makeCabinet(),aed=makeAed(),pads=[makePad('right'),makePad('left')],panel=makePanel();
const port=makeScenery();port.g.visible=false;scene.add(port.g);let portOn=true,stopSea=null,place='plaza',plaza=null;
scene.add(body.g,cab.g,aed.g,panel.g);pads.forEach(p=>scene.add(p.g));
const ring=new THREE.Mesh(new THREE.RingGeometry(.05,.062,40),new THREE.MeshBasicMaterial({color:'#ffd34d',side:THREE.DoubleSide,depthTest:false,transparent:true}));ring.renderOrder=4;ring.visible=false;scene.add(ring);
const cables=pads.map(()=>{const m=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshStandardMaterial({color:'#e8e4d8'}));m.visible=false;scene.add(m);return m;});

/* 電腦預覽用的房間（戴眼鏡時隱藏，看到的是真實教室） */
const room=new THREE.Group();scene.add(room);
{const f=new THREE.Mesh(new THREE.PlaneGeometry(7,7),new THREE.MeshStandardMaterial({color:'#c9b79a'}));f.rotation.x=-Math.PI/2;f.position.y=-.005;room.add(f);
 const grid=new THREE.GridHelper(7,14,'#a8977b','#b8a78b');room.add(grid);
 const w=new THREE.Mesh(new THREE.BoxGeometry(7,3,7),new THREE.MeshStandardMaterial({color:'#dfe6e4',side:THREE.BackSide}));w.position.y=1.49;room.add(w);}

/* ---------- 聲音 ---------- */
let ac=null,pan=null;
function audio(){if(ac){ac.resume();return;}try{ac=new AudioContext();pan=ac.createPanner();pan.panningModel='HRTF';pan.refDistance=.8;pan.connect(ac.destination);}catch(e){ac=null;}}
function tone(f,t0=0,len=.12,vol=.18,out){if(!ac)return;const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+t0;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.01);g.gain.exponentialRampToValueAtTime(.001,t+len);o.connect(g).connect(out||ac.destination);o.start(t);o.stop(t+len+.02);}
const good=()=>{tone(660);tone(880,.12,.2);},bad=()=>{tone(220,0,.25);};
function voice(t){tone(1000,0,.1);try{const u=new SpeechSynthesisUtterance(t);u.lang='zh-TW';speechSynthesis.cancel();speechSynthesis.speak(u);}catch(e){/* 沒有語音功能就只看文字 */}}

/* ---------- 小動畫 ---------- */
const anims=new Set();
function anim(sec,fn,end){const a={t:0,sec,fn,end};anims.add(a);return a;}
function moveTo(o,pos,quat,sec=.35,end){const p0=o.position.clone(),q0=o.quaternion.clone();return anim(sec,k=>{o.position.lerpVectors(p0,pos,k);o.quaternion.slerpQuaternions(q0,quat,k);},end);}

/* ---------- 狀態 ---------- */
const BTN_Y=aed.btn.position.y;let shirtBack=null,panelStay=0;
let step='idle',started=0,wrongs=0,active=false;
const P=new Map(pads.map(p=>[p,{state:'hidden'}]));
const say=(k,color)=>panel.set(TEXT[k],color);
function goStep(s){step=s;if(TEXT[s])say(s);}
function reset(){
  anims.clear();pointers.forEach(p=>{p.held=p.pull=p.over=null;p.armed=false;});shirtBack=null;aed.btn.position.y=BTN_Y;panelStay=0;started=0;wrongs=0;
  body.g.visible=false;cab.g.visible=false;aed.g.visible=false;ring.visible=false;port.g.visible=false;body.setShirt(0);cab.door.rotation.y=0;aed.lid.rotation.x=0;
  aed.led.material.color.set('#5b6168');aed.btn.material.emissiveIntensity=0;for(const k in body.hints)body.hints[k].visible=false;
  pads.forEach((p,i)=>{scene.attach(p.g);p.g.visible=false;p.mesh.visible=true;P.get(p).state='hidden';if(P.get(p).skin){body.g.remove(P.get(p).skin);P.get(p).skin=null;}cables[i].visible=false;});
  panel.btn.visible=false;panelYaw=null;resume=null;ghost(false);body.g.scale.setScalar(1);if(!manikin)goStep('place');else if(calib)showFit();else startCal();
}
const headPos=()=>camera.getWorldPosition(V()),headDir=()=>{const d=camera.getWorldDirection(V());d.y=0;return d.lengthSq()<1e-4?V(0,0,-1):d.normalize();};

/* ---------- 放置 ---------- */
function floorPoint(ptr,max=3){const r=ptr.ray.ray;if(r.direction.y>-.05)return null;const q=r.at(-r.origin.y/r.direction.y,V());const h=headPos();h.y=0;const d=q.clone().sub(h);const L=THREE.MathUtils.clamp(d.length(),.9,max);return h.add(d.setLength(L)).setY(0);}
function previewBody(ptr){const q=floorPoint(ptr);if(q)setBody(q);}
function setBody(q){ /* 傷者左側（+x）朝向玩家；靠牆時往房間裡推，身體不穿牆 */
  const h=headPos().setY(0);body.g.visible=true;if(place==='plaza'&&q.length()>PLAZA_R+.4){q.setLength(PLAZA_R+.4);if(q.distanceTo(h)<.9)q.copy(h).setLength(Math.max(0,h.length()-1.3));}  /* 廣場：傷者不會放到攤位裡 */
  for(let i=0;i<8;i++){
    if(i===4){if(q.distanceTo(h)>.85)break;  /* 被牆推到玩家腳下：改放在玩家朝房間裡的那一側 */
      const c=V();walls.forEach(w=>{const n=inward(w,h);if(h.clone().sub(w.c).dot(n)<1.6)c.add(n);});if(c.lengthSq()<.01)break;q.copy(h).addScaledVector(c.normalize(),1.3);}
    const d=h.clone().sub(q),a=Math.atan2(-d.z,d.x),x=V(Math.cos(a),0,-Math.sin(a)),z=V(Math.sin(a),0,Math.cos(a));body.g.rotation.y=a;
    for(const w of walls){const n=inward(w,h),gap=Math.abs(n.dot(x))*.55+Math.abs(n.dot(z))*1.1+.05-q.clone().sub(w.c).dot(n);if(gap>0&&Math.abs(q.clone().sub(w.c).dot(w.along))<w.half+gap)q.addScaledVector(n,gap);}
  }
  body.g.position.copy(q).setY(0);
}
let walls=[];
/* ---------- 配合假人：四點定位 ---------- */
let manikin=false,calib=null,calPts=[],resume=null,needCal=false;
const dot=(color,r)=>{const m=new THREE.Mesh(new THREE.SphereGeometry(r,16,12),new THREE.MeshBasicMaterial({color,depthTest:false,transparent:true}));m.renderOrder=6;m.visible=false;scene.add(m);return m;};
const dots=[0,1,2,3].map(i=>{const d=dot('#2bff93',.011),c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');x.fillStyle='#0b5a34';x.beginPath();x.arc(32,32,30,0,7);x.fill();x.fillStyle='#fff';x.font='bold 44px sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(i+1,32,35);
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthTest:false}));s.scale.setScalar(.07);s.position.y=.055;s.renderOrder=6;d.add(s);return d;});
const calibrating=()=>/^cal\d$/.test(step);
/* 對準時傷者半透明，才看得到後面的假人 */
const solidMats=new Set();body.g.traverse(o=>{if(o.isMesh&&!o.material.transparent)solidMats.add(o.material);});
let ghosted=false;function ghost(on){if(on===ghosted)return;ghosted=on;solidMats.forEach(m=>{m.transparent=on;m.opacity=on?.5:1;m.needsUpdate=true;});}
function startCal(){if(step==='place'||step==='idle'||step==='fit'||step==='done'||calibrating()){/* 還沒開始玩，沒有要接回去的步驟 */}else resume=step;calPts=[];needCal=false;body.g.visible=false;ghost(false);dots.forEach(d=>{d.visible=false;});goStep('cal1');}
function addPoint(ptr){
  if(ptr.kind!=='xr')return;if(ptr.src?.hand){say('calhand','#ffb35c');bad();return;}
  const p=steady(ptr.tips,ptr.ray.ray.origin);
  if(calPts.some(q=>q.distanceTo(p)<.1)){say('calnear','#ffb35c');bad();return;}
  dots[calPts.length].position.copy(p);dots[calPts.length].visible=true;calPts.push(p);tone(760);pulse(ptr,1,140);
  if(calPts.length<4){goStep('cal'+(calPts.length+1));return;}
  calib=solve(calPts);if(calib){good();showFit();}else{undoPoint();say('calbad','#ffb35c');bad();}
}
function undoPoint(){calPts.pop();dots[calPts.length].visible=false;goStep('cal'+(calPts.length+1));}
/* 假人配廣場：定位時看真的教室，確認後換成廣場。veil＝廣場的濃度，0 是只看到教室、1 是整片廣場。
 * 透視模式沒有眼鏡的安全邊界，所以離開練習範圍或靠近真牆時，廣場會淡掉。距離是操作參數。 */
let veil=1,warm=0;const mrPlaza=()=>manikin&&place==='plaza',inPlaza=()=>place==='plaza'&&veil>.5,SAFE={in:1.1,out:1.6,wallIn:.6,wallOut:.35};
const veilU={value:1},veilG=new THREE.Group();{const m=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms:{k:veilU},vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'uniform float k;void main(){gl_FragColor=vec4(0.,0.,0.,k);}',
  depthTest:false,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.ZeroFactor,blendDst:THREE.SrcAlphaFactor}));m.frustumCulled=false;veilG.add(m);veilG.renderOrder=-1;veilG.visible=false;scene.add(veilG);}  /* 先畫廣場、再整片調淡，最後才畫傷者和 AED，所以只有廣場會變淡 */
function planks(){const c=document.createElement('canvas');c.width=256;c.height=512;const x=c.getContext('2d');for(let i=0;i<9;i++){const y=i*512/9;x.fillStyle=['#b98a58','#a97a4a','#c29562'][i%3];x.fillRect(0,y,256,57);x.strokeStyle='rgba(90,55,25,.35)';x.lineWidth=2;for(let j=1;j<4;j++){x.beginPath();x.moveTo(0,y+j*14);x.bezierCurveTo(80,y+j*14+5*((i+j)%3-1),170,y+j*14-5,256,y+j*14+3);x.stroke();}x.fillStyle='#4a2f1a';x.fillRect(0,y-2,256,5);[14,242].forEach(n=>{x.beginPath();x.arc(n,y+28,4,0,7);x.fill();});}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;}
const pallet=new THREE.Mesh(new THREE.BoxGeometry(1.25,1,2.05),new THREE.MeshStandardMaterial({map:planks(),roughness:.9}));pallet.visible=false;scene.add(pallet);  /* 假人放在墊子或桌上時，傷者底下補木台，才不會浮在空中 */
function safeK(){  /* 練習範圍：假人胸口到 AED 箱之間的走道 */
  const h=headPos().setY(0),a=body.g.localToWorld(V(0,0,-.2)).setY(0),b=cab.g.position.clone().setY(0),u=b.clone().sub(a),t=THREE.MathUtils.clamp(h.clone().sub(a).dot(u)/Math.max(.01,u.lengthSq()),0,1),d=h.distanceTo(a.addScaledVector(u,t));
  let k=1-THREE.MathUtils.smoothstep(d,SAFE.in,SAFE.out);
  for(const w of walls){const v=h.clone().sub(w.c);if(Math.abs(v.dot(w.along))<w.half+.3)k=Math.min(k,THREE.MathUtils.smoothstep(Math.abs(v.dot(w.n)),SAFE.wallOut,SAFE.wallIn));}
  return k;
}
function setVeil(dt,now){
  if(!plaza||place!=='plaza')return;
  if(!manikin)veil=1;else{const to=calibrating()||step==='fit'||step==='idle'||needCal?0:safeK();veil+=THREE.MathUtils.clamp(to-veil,-dt*4,dt*1.5);
    port.g.visible=portOn&&inPlaza()&&!calibrating()&&step!=='fit';}
  const heat=now<warm;plaza.g.visible=veil>.004||heat;veilU.value=veil;veilG.visible=plaza.g.visible&&veil<.999;  /* 剛開始先偷偷畫幾秒，圖片先載進眼鏡，換場時才不會卡 */
  if(plaza.heat!==heat){plaza.heat=heat;plaza.g.traverse(o=>{if(!o.isInstancedMesh)o.frustumCulled=!heat;});}
  plaza.soft.forEach(([m,o])=>{m.opacity=o*veil;});
  pallet.visible=manikin&&inPlaza()&&calib&&calib.pos.y>.04;if(pallet.visible){pallet.scale.y=calib.pos.y;pallet.rotation.y=calib.yaw;pallet.position.copy(calib.pos).add(V(.225,0,0).applyAxisAngle(V(0,1,0),calib.yaw)).setY(calib.pos.y/2-.004);}
}
/* 廣場的中心搬到假人那裡，海的方向在玩家正前方 */
function seatPlaza(force){if(!mrPlaza()||!plaza)return;const c=body.g.position.clone().setY(0);if(!force&&plaza.g.position.distanceTo(c)<.5)return;const d=c.clone().sub(headPos().setY(0));plaza.g.position.copy(c);plaza.g.rotation.y=Math.atan2(-d.x,-d.z);}
function applyCalib(){body.g.position.copy(calib.pos);body.g.rotation.set(0,calib.yaw,0);body.g.scale.copy(calib.scale);body.g.updateMatrixWorld(true);}
function showFit(){applyCalib();body.g.visible=true;ghost(true);goStep('fit');}
/* 搖桿微調：慢慢推，一秒約 5 公分 */
function nudge(ptr,dt){
  const gp=ptr.src?.gamepad;if(!gp)return;const ax=[gp.axes[2]||0,gp.axes[3]||0].map(a=>Math.abs(a)<.2?0:a);if(!ax[0]&&!ax[1])return;
  if(gp.buttons[1]?.pressed){const c=V(0,0,-.21).multiply(calib.scale),yv=V(0,1,0),p0=c.clone().applyAxisAngle(yv,calib.yaw);calib.yaw-=ax[0]*dt*.3;calib.pos.add(p0).sub(c.applyAxisAngle(yv,calib.yaw));calib.pos.y-=ax[1]*dt*.05;}  /* 以胸口為中心轉 */
  else{const d=headDir();calib.pos.addScaledVector(d,-ax[1]*dt*.05).addScaledVector(V(-d.z,0,d.x),ax[0]*dt*.05);}
  applyCalib();
}
function confirmFit(){
  ghost(false);dots.forEach(d=>{d.visible=false;});good();body.g.updateMatrixWorld(true);
  seatPlaza(!resume);
  if(!resume){placeCabinet();placePort();started=performance.now();goStep('find');return;}
  const s=resume;resume=null;  /* 玩到一半重新定位：已經放在傷者身上、身邊的東西跟著移 */
  if(s==='power'||s==='shirt'||s==='pads'){const a=aedSpot();aed.g.position.copy(a.p);aed.g.quaternion.copy(a.q);aed.g.updateMatrixWorld(true);
    pads.forEach((p,i)=>{const st=P.get(p).state;if(st==='home'){const h=padHome(i);p.g.position.copy(h.p);p.g.quaternion.copy(h.q);}else if(st==='on'){const t=body.targets[p.which];p.g.position.copy(body.g.localToWorld(nearest(padCenter(t)).p.clone()));}});}
  goStep(s);
}
const canCal=()=>manikin&&step!=='opening'&&step!=='done'&&!anims.size&&!pointers.some(p=>p.held||p.pull);
const inward=(w,h)=>{const n=w.n.clone();return h.clone().sub(w.c).setY(0).dot(n)<0?n.negate():n;};  /* 牆面朝玩家這一側的方向 */
/* 這個點離每一面牆都有 r 以上，而且和玩家在牆的同一側 */
function inRoom(p,r){const h=headPos();return walls.every(w=>{const v=p.clone().sub(w.c).setY(0);const d=v.dot(inward(w,h));return d>=r||Math.abs(v.dot(w.along))>w.half+r+Math.max(0,-d);});}
/* 電腦預覽的房間也有四面牆（7×7 公尺） */
const roomWalls=()=>[[0,-1],[0,1],[-1,0],[1,0]].map(([x,z])=>({c:V(x*3.5,1.3,z*3.5),n:V(-x,0,-z),along:V(z,0,x),half:3.5}));
let readWalls=function(frame){ /* 有做過房間設定時，取得牆面 */
  const set=frame&&frame.detectedPlanes;if(!set||!set.size)return;const ref=renderer.xr.getReferenceSpace();walls=[];
  set.forEach(pl=>{if(pl.orientation!=='vertical')return;if(pl.semanticLabel&&pl.semanticLabel!=='wall')return;const pose=frame.getPose(pl.planeSpace,ref);if(!pose)return;
    const m=new THREE.Matrix4().fromArray(pose.transform.matrix),n=V().setFromMatrixColumn(m,1).setY(0).normalize(),c=V().setFromMatrixPosition(m);let half=0;
    const along=V(0,1,0).cross(n);pl.polygon.forEach(q=>{half=Math.max(half,Math.abs(V(q.x,q.y,q.z).applyMatrix4(m).sub(c).dot(along)));});walls.push({c,n,along,half});});
}
/* 找玩家某個方向上的真實牆面；沒有就回傳 null。room 是物件一半的寬度 */
function findWall(h,dir,y,room,min,max=6){
  let best=null;
  for(const w of walls){const n=w.n.clone();if(h.clone().sub(w.c).dot(n)<0)n.negate();
    if(w.half<room)continue;
    const t=-h.clone().sub(w.c).dot(n)/Math.min(-.2,dir.dot(n)),q=dir.dot(n)<-.2?h.clone().addScaledVector(dir,t):h.clone().addScaledVector(n,-h.clone().sub(w.c).dot(n));
    const s=THREE.MathUtils.clamp(q.sub(w.c).dot(w.along),-(w.half-room),w.half-room);
    const at=w.c.clone().addScaledVector(w.along,s);at.y=y;const d=at.clone().sub(h).setY(0),L=d.length();if(L<min||L>max)continue;
    const score=d.normalize().dot(dir)-L*.05;if(!best||score>best.score)best={score,at,n};}
  return best;
}
function placePort(){
  port.g.visible=portOn;if(!portOn)return;const h=headPos();if(place==='plaza'){port.win.g.visible=false;port.place(body.g,2,(p,r)=>Math.hypot(p.x-plaza.g.position.x,p.z-plaza.g.position.z)+r<6.4&&[h,cab.g.position].every(o=>Math.hypot(p.x-o.x,p.z-o.z)>r+.35));return;}
  const dir=body.g.position.clone().sub(h).setY(0).normalize();
  const wall=findWall(h,dir,1.5,WIN.w/2+.1,1.2),air={at:body.g.position.clone().addScaledVector(dir,1.6).setY(1.5),n:dir.clone().negate()};
  const w=wall&&wall.score>=.55?wall:inRoom(air.at,1)?air:wall||findWall(h,dir,1.5,WIN.w/2+.1,1.2,12)||air;
  port.win.g.visible=inRoom(w.at,-.05)&&w.at.distanceTo(cab.g.position)>1.5;
  port.win.g.position.copy(w.at).addScaledVector(w.n,.03);port.win.g.rotation.y=Math.atan2(w.n.x,w.n.z);
  port.place(body.g,Math.abs(w.at.clone().sub(body.g.position).setY(0).dot(w.n)),(p,r)=>inRoom(p,r)&&[h,cab.g.position].every(o=>Math.hypot(p.x-o.x,p.z-o.z)>r+.35));
}
function placeCabinet(){
  const h=headPos(),away=h.clone().sub(body.g.position).setY(0).normalize();
  let best=null;if(mrPlaza()){  /* 看不到教室，箱子放近一點，也避開已知的真牆 */
    for(const L of [1.2,.9])for(const a of [0,.6,-.6,1.2,-1.2]){const n=away.clone().applyAxisAngle(V(0,1,0),a),at=h.clone().addScaledVector(n,L).setY(1.3);if(!best&&inRoom(at,.5))best={at,n:n.negate(),score:1};}
  }else best=findWall(h,away,1.3,.35,.6);
  const air={at:h.clone().addScaledVector(away,1.7).setY(1.3),n:away.clone().negate()};if(!best||best.score<-.3)best=inRoom(air.at,.2)?air:best||findWall(h,away,1.3,.35,.6,12)||air;
  cab.g.position.copy(best.at);cab.g.rotation.y=Math.atan2(best.n.x,best.n.z);cab.g.visible=true;
  cab.g.updateMatrixWorld();cab.g.attach(aed.g);aed.g.visible=true;aed.g.position.set(0,-.16,.1);aed.g.rotation.set(Math.PI/2,0,0);aed.g.position.set(0,-.02,.055);
}
const aedSpot=()=>({p:body.g.localToWorld(V(.62,0,-.62)),q:body.g.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(0,1,0),Math.PI/2))});
function padHome(i){const p=aed.g.localToWorld(V(i?-.065:.065,.012,.2)),q=aed.g.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI/2+.25,0,0)));return {p:p.setY(aed.g.position.y+.045),q};}

/* ---------- 可以點的東西 ---------- */
const items=[
  {hit:cab.doorHit,touch:.03,on:()=>step==='find'||step==='open',act(){good();goStep('opening');anim(.7,k=>{cab.door.rotation.y=-1.95*k;},()=>goStep('take'));}},
  {hit:aed.hit,reach:.09,on:()=>step==='take'&&!pointers.some(p=>p.held===aed),grab:'aed'},
  {hit:aed.powerHit,push:{o:aed.g,x:-.03,y:.015,rx:.06,ry:.06,flat:true,top:.088,deep:.007},on:()=>step==='power',act(){good();aed.led.material.color.set('#3dff8f');aed.btn.material.emissiveIntensity=.6;goStep('shirt');}},
  {hit:body.shirtHit,reach:.05,pull:true,on:()=>step==='shirt'&&!pointers.some(p=>p.pull),act(){openShirt(0);}},
  ...pads.map(p=>({hit:p.hit,on:()=>step==='pads'&&P.get(p).state==='home',grab:p,reach:.045})),
  {hit:panel.btnHit,push:{o:panel.btn,x:0,y:0,rx:.2,ry:.07,top:0,deep:.004},on:()=>step==='done',act(){reset();}}
];
/* 衣服已經拉開 k0，接著自己滑到全開 */
function openShirt(k0){
  tone(330,0,.2,.08);if(shirtBack){anims.delete(shirtBack);shirtBack=null;}goStep('opening');
  anim(.7*(1-k0)+.05,k=>body.setShirt(k0+(1-k0)*k),()=>{pads.forEach((p,i)=>{const h=padHome(i);p.g.position.copy(aed.g.position);p.g.position.y+=.1;p.g.quaternion.copy(h.q);p.g.visible=true;P.get(p).state='home';moveTo(p.g,h.p,h.q,.5);cables[i].visible=true;});goStep('pads');voice(VOICE.pads);});
}
/* ---------- 手（或手把）直接去碰、去抓、去按 ---------- */
const isHand=ptr=>!!ptr.src?.hand;
const tipOf=ptr=>isHand(ptr)?ptr.hand.tip:ptr.ray.ray.origin,graspOf=ptr=>isHand(ptr)?ptr.hand.grasp:ptr.ray.ray.origin;
const closed=ptr=>ptr.sel||ptr.sq||(isHand(ptr)&&ptr.hand.closed);
/* 點到感應盒表面的距離，盒內是 0 */
function boxDist(hit,p){const q=hit.worldToLocal(p.clone()),b=hit.geometry.parameters,h=V(b.width/2,b.height/2,b.depth/2);return hit.localToWorld(q.clone().clamp(h.clone().negate(),h)).distanceTo(p);}
function nearItem(ptr){
  if(ptr.kind!=='xr'||(isHand(ptr)&&!ptr.hand.ok))return null;let best=null,bd=9;
  for(const it of items)if(it.reach&&it.on()){const d=boxDist(it.hit,graspOf(ptr));if(d>=it.reach)continue;const c=it.hit.getWorldPosition(V()).distanceTo(graspOf(ptr));if(c<bd){bd=c;best=it;}}
  return best;
}
/* 按鈕：手指要先在按鈕上方，再往下按到底；從旁邊揮過不算 */
function pushing(ptr){
  aed.btn.position.y=Math.min(BTN_Y,aed.btn.position.y+.002);
  if(ptr.held||ptr.pull||(isHand(ptr)&&!ptr.hand.ok)){ptr.armed=false;return;}
  const it=items.find(i=>i.push&&i.on());if(!it){ptr.armed=false;return;}
  const u=it.push,q=u.o.worldToLocal(tipOf(ptr).clone()),y=u.flat?q.z:q.y,h=(u.flat?q.y:q.z)-u.top-(isHand(ptr)?.007:0)/u.o.getWorldScale(V()).x;
  if(Math.abs(q.x-u.x)>u.rx||Math.abs(y-u.y)>u.ry||h>.12){ptr.armed=false;return;}
  if(h>.008){ptr.armed=it;return;}
  if(ptr.armed!==it)return;
  if(u.flat)aed.btn.position.y=BTN_Y+Math.max(-.009,Math.min(0,h));
  if(h<-u.deep){ptr.armed=false;pulse(ptr,.8,50);it.act();}
}
function touching(ptr){
  if(ptr.held||ptr.pull||ptr.moveCab||(isHand(ptr)&&!ptr.hand.ok))return;
  const it=items.find(i=>i.touch&&i.on());if(it&&Math.min(boxDist(it.hit,tipOf(ptr)),boxDist(it.hit,graspOf(ptr)))<it.touch){pulse(ptr,.6,40);it.act();}
}
/* 握住的那一刻，手邊有東西就拿起來 */
function gripStep(ptr,now){
  const c=closed(ptr);if(c&&!ptr.was)ptr.since=now;ptr.was=c;if(c)ptr.openAt=0;else ptr.openAt=ptr.openAt||now;
  const let_go=!c&&now-ptr.openAt>(isHand(ptr)?(now-ptr.back<800?400:90):0);
  if(ptr.held){if(ptr.by==='near'&&let_go)release(ptr);return;}
  if(ptr.pull){if(c)ptr.k=Math.min(1,graspOf(ptr).distanceTo(ptr.pull)/.2);const k=ptr.k;  /* 張開手指時捏的位置會跳，只看握著的時候 */
    if(k>=.7){ptr.pull=null;pulse(ptr,.7,60);openShirt(k);}
    else if(let_go){ptr.pull=null;shirtBack=anim(.3,t=>body.setShirt(k*(1-t)),()=>{shirtBack=null;});say('pull','#ffb35c');}
    else body.setShirt(k);return;}
  if(!c||now-ptr.since>300||ptr.moveCab)return;const it=nearItem(ptr);if(!it)return;ptr.since=-1e9;
  if(it.pull){if(shirtBack){anims.delete(shirtBack);shirtBack=null;}ptr.k=0;ptr.pull=graspOf(ptr).clone();tone(520,0,.06,.1);pulse(ptr,.5,40);}else grab(ptr,it.grab,'near');
}
/* 貼片貼近胸口、停一下就自動黏上 */
function stick(ptr,s,now){
  const p=ptr.held.g.position;if(!s||s.gap>.035||!ptr.rest||ptr.rest.p.distanceTo(p)>.02){ptr.rest={p:p.clone(),t:now};return;}
  if(now-ptr.rest.t>350){ptr.rest=null;release(ptr);}
}
function pick(ptr){
  const o=ptr.ray.ray.origin;
  if(ptr.kind==='xr'){const b=nearItem(ptr);if(b)return {it:b,dist:.02,near:true};}
  let best=null;for(const it of items)if(it.on()){const h=ptr.ray.intersectObject(it.hit,false)[0];if(h&&(!best||h.distance<best.dist))best={it,dist:h.distance};}
  if(!best&&ptr.kind==='xr'){let ba=.12;for(const it of items)if(it.on()){const d=it.hit.getWorldPosition(V()).sub(o),a=d.angleTo(ptr.ray.ray.direction);if(a<ba){ba=a;best={it,dist:d.length()};}}}  /* 沒瞄準也沒關係：差 7 度以內算指到 */
  return best;
}
/* 手上的貼片目前對到身體哪裡 */
function skinPoint(ptr){
  let w=null;
  if(ptr.kind==='mouse'){const h=ptr.ray.intersectObject(body.torso,false)[0];if(!h)return null;w=h.point;}
  else{w=ptr.held.g.getWorldPosition(V());const h=!isHand(ptr)&&ptr.ray.intersectObject(body.torso,false)[0];if(h&&h.point.distanceTo(w)<.3)w=h.point;}
  const l=body.g.worldToLocal(w.clone()),n=nearest(l);n.gap=l.sub(n.p).dot(n.n);return n.d<(ptr.kind==='mouse'?.05:.12)?n:null;
}
function grab(ptr,what,by='far'){ptr.by=by;ptr.rest=null;ptr.held=what==='aed'?aed:what;const g=ptr.held.g;scene.attach(g);ptr.t=0;if(what!=='aed')P.get(what).state='held';tone(520,0,.06,.1);pulse(ptr,.5,40);}
function release(ptr){
  const o=ptr.held,s0=o===aed?null:skinPoint(ptr);ptr.held=null;ptr.rest=null;ring.visible=false;
  if(o===aed){
    let q=o.g.getWorldPosition(V());if(ptr.kind==='mouse')q=floorPoint(ptr,4)||q;q.y=0;
    const chest=body.g.localToWorld(V(0,0,-.3)).setY(0);
    if(q.distanceTo(chest)<1.25){const s=aedSpot();goStep('opening');moveTo(aed.g,s.p,s.q,.4,()=>{good();anim(.5,k=>{aed.lid.rotation.x=-1.85*k;},()=>goStep('power'));});}
    else{const e=new THREE.Euler().setFromQuaternion(aed.g.quaternion,'YXZ');moveTo(aed.g,q,new THREE.Quaternion().setFromAxisAngle(V(0,1,0),e.y),.35);say('far','#ffb35c');bad();}
    return;
  }
  const i=pads.indexOf(o),s=s0,t=body.targets[o.which],st=P.get(o);
  if(s){const goal=nearest(padCenter(t));
    if(s.p.distanceTo(goal.p)<.075){
      st.state='on';o.mesh.visible=false;st.skin=new THREE.Mesh(padOnSkin(t.th,t.z),o.mat);body.g.add(st.skin);body.hints[o.which].visible=false;
      o.g.position.copy(body.g.localToWorld(goal.p.clone()));good();pulse(ptr,.8,80);
      if(pads.every(p=>P.get(p).state==='on'))finish();else say('one');return;
    }
    wrongs++;body.hints[o.which].visible=true;say('wrong','#ffb35c');
  }else say('miss','#ffb35c');
  bad();const h=padHome(i);st.state='moving';moveTo(o.g,h.p,h.q,.45,()=>{st.state='home';});
}
const padCenter=t=>{const g=padOnSkin(t.th,t.z),a=g.attributes.position,m=60;const v=V().fromBufferAttribute(a,m);g.dispose();return v;};
function finish(){step='done';const s=Math.round((performance.now()-started)/1000);
  panel.set({...TEXT.done,tip:`用時 ${Math.floor(s/60)} 分 ${s%60} 秒，貼錯 ${wrongs} 次`});panel.btn.visible=true;voice(VOICE.analyze);}
function pulse(ptr,a,ms){try{ptr.src?.gamepad?.hapticActuators?.[0]?.pulse(a,ms);}catch(e){/* 徒手操作沒有震動 */}}

/* ---------- 手把／手勢／滑鼠：共用同一套 ---------- */
const pointers=[];
function press(ptr){
  if(!active)return;audio();
  if(ptr.held){if(ptr.kind==='mouse')release(ptr);return;}
  if(step==='place'){previewBody(ptr);if(!body.g.visible)return;body.g.updateMatrixWorld(true);placeCabinet();placePort();started=performance.now();good();goStep('find');return;}
  if(calibrating()){addPoint(ptr);return;}if(step==='fit'){if(ptr.kind==='xr')confirmFit();return;}
  const h=pick(ptr);if(!h||h.near)return;if(h.it.grab)grab(ptr,h.it.grab);else h.it.act();
}
[0,1].forEach(i=>{const c=renderer.xr.getController(i);scene.add(c);
  const line=new THREE.Mesh(new THREE.CylinderGeometry(.0018,.0018,1,6).rotateX(Math.PI/2).translate(0,0,-.5),new THREE.MeshBasicMaterial({color:'#9dffd0',transparent:true,opacity:.65}));c.add(line);line.visible=false;
  const ptr={kind:'xr',obj:c,ray:new THREE.Raycaster(),held:null,line,on:false,tip:dot('#ffd34d',.009),tips:[],b:false,sel:false,sq:false};pointers.push(ptr);
  const hg=renderer.xr.getHand(i);scene.add(hg);ptr.hand=makeHand(hg.joints);scene.add(ptr.hand.g);
  const wand=new THREE.Group(),wm=new THREE.MeshStandardMaterial({color:'#59636b',roughness:.6});wand.add(new THREE.Mesh(new THREE.CapsuleGeometry(.013,.09,4,12).rotateX(Math.PI/2).translate(0,0,.062),wm),new THREE.Mesh(new THREE.SphereGeometry(.011,14,10),new THREE.MeshBasicMaterial({color:'#ffd34d'})));wand.visible=false;c.add(wand);ptr.wand=wand;
  c.addEventListener('connected',e=>{ptr.src=e.data;ptr.back=performance.now();ptr.openAt=0;ptr.lost=0;ptr.sel=ptr.sq=false;ptr.on=e.data.targetRayMode==='tracked-pointer';});c.addEventListener('disconnected',()=>{ptr.lost=performance.now();ptr.sel=ptr.sq=false;ptr.on=false;ptr.hand.update(false);wand.visible=false;line.visible=false;ptr.tip.visible=false;ptr.tips=[];});
  c.addEventListener('selectstart',()=>{ptr.sel=true;aim(ptr);press(ptr);});c.addEventListener('selectend',()=>{ptr.sel=false;if(ptr.held&&ptr.by==='far'){aim(ptr);hold(ptr,1);release(ptr);}});
  /* 側邊握把鍵：箱子位置不好時，按住可以搬動 */
  c.addEventListener('squeezestart',()=>{ptr.sq=true;aim(ptr);if(!isHand(ptr)&&!nearItem(ptr)&&(step==='find'||step==='take')&&ptr.ray.intersectObject(cab.doorHit,false)[0])ptr.moveCab=true;});c.addEventListener('squeezeend',()=>{ptr.sq=false;ptr.moveCab=false;});
});
const mouse={kind:'mouse',ray:new THREE.Raycaster(),held:null,xy:new THREE.Vector2(0,-.3),on:true};pointers.push(mouse);
function aim(ptr){
  if(ptr.kind==='mouse'){camera.updateMatrixWorld();ptr.ray.setFromCamera(ptr.xy,camera);return;}
  ptr.obj.updateWorldMatrix(true,false);const m=ptr.obj.matrixWorld;ptr.ray.ray.origin.setFromMatrixPosition(m);ptr.ray.ray.direction.set(0,0,-1).transformDirection(m);
}
const HQ=new THREE.Quaternion();
function hold(ptr,k){
  const g=ptr.held.g,isAed=ptr.held===aed,p=V();
  if(isHand(ptr)){const f=headDir();if(ptr.hand.ok&&(closed(ptr)||ptr.t<.05)){ptr.gp=(ptr.gp||V()).copy(ptr.hand.grasp);ptr.gd=(ptr.gd||V()).copy(ptr.hand.dir);}p.copy(ptr.gp||ptr.ray.ray.origin);
    if(isAed){p.addScaledVector(f,.08);p.y-=.07;HQ.setFromAxisAngle(V(0,1,0),Math.atan2(-f.x,-f.z));}
    else{if(ptr.gd)p.addScaledVector(ptr.gd,.04);const s=nearest(body.g.worldToLocal(p.clone()));
      if(s.d<.12){const up=V(0,0,-1).addScaledVector(s.n,s.n.z).normalize(),x=up.clone().cross(s.n);HQ.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,up,s.n)).premultiply(body.g.quaternion);  /* 靠近胸口就順著身體的弧度，也不會陷進身體 */
        const l=body.g.worldToLocal(p.clone());if(l.sub(s.p).dot(s.n)<.012)p.copy(body.g.localToWorld(s.p.clone().addScaledVector(s.n,.012)));}
      else HQ.setFromRotationMatrix(new THREE.Matrix4().lookAt(headPos(),p,V(0,1,0)));}}
  else if(ptr.kind==='xr'){ptr.obj.getWorldQuaternion(HQ);p.set(0,isAed?-.06:.015,isAed?-.16:-.09).applyQuaternion(HQ).add(ptr.ray.ray.origin);
    if(isAed){const e=new THREE.Euler().setFromQuaternion(HQ,'YXZ');HQ.setFromAxisAngle(V(0,1,0),e.y);}else HQ.multiply(new THREE.Quaternion().setFromAxisAngle(V(1,0,0),-.7));}
  else{const hit=!isAed&&ptr.ray.intersectObject(body.torso,false)[0];ptr.ray.ray.at(hit?Math.max(.3,hit.distance-.12):(isAed?.9:.55),p);camera.getWorldQuaternion(HQ);if(isAed){HQ.setFromAxisAngle(V(0,1,0),camera.rotation.y);p.y-=.12;}}
  g.position.lerp(p,k);g.quaternion.slerp(HQ,k);
}

/* 滑鼠：拖曳轉頭、點一下拿起或放下、滾輪或方向鍵走動、C 蹲下 */
const cv=renderer.domElement,keys=new Set();let drag=null;
const setXY=e=>mouse.xy.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);
cv.addEventListener('pointerdown',e=>{setXY(e);drag={x:e.clientX,y:e.clientY,m:0};cv.setPointerCapture(e.pointerId);});
cv.addEventListener('pointermove',e=>{setXY(e);if(drag&&!renderer.xr.isPresenting){const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.m+=Math.abs(dx)+Math.abs(dy);drag.x=e.clientX;drag.y=e.clientY;if(drag.m>6){camera.rotation.y+=dx*.004;camera.rotation.x=THREE.MathUtils.clamp(camera.rotation.x+dy*.004,-1.45,1.2);}}});
cv.addEventListener('pointerup',e=>{setXY(e);const click=drag&&drag.m<=6;drag=null;if(click&&!renderer.xr.isPresenting){aim(mouse);press(mouse);}});
const walk=(f,s)=>{const d=headDir(),r=V(-d.z,0,d.x);camera.position.addScaledVector(d,f).addScaledVector(r,s);const p=camera.position;if(place==='plaza'){const L=Math.hypot(p.x,p.z);if(L>PLAZA_R){p.x*=PLAZA_R/L;p.z*=PLAZA_R/L;}}else{p.x=THREE.MathUtils.clamp(p.x,-3.2,3.2);p.z=THREE.MathUtils.clamp(p.z,-3.2,3.2);}};
cv.addEventListener('wheel',e=>{e.preventDefault();if(active&&!renderer.xr.isPresenting)walk(-Math.sign(e.deltaY)*.08,0);},{passive:false});
addEventListener('keydown',e=>{const k=e.key.toLowerCase();keys.add(k);if(k==='c'&&active&&!renderer.xr.isPresenting)camera.position.y=camera.position.y>1.2?.85:1.6;});addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
addEventListener('blur',()=>keys.clear());
addEventListener('resize',()=>{if(renderer.xr.isPresenting)return;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});

/* ---------- 說明板：在視線左邊，轉頭超過一定角度才跟上 ---------- */
let panelYaw=null,panelMove=false,panelLow=0;
function followPanel(dt){
  if(!renderer.xr.isPresenting){camera.updateMatrixWorld();const c=step==='done';panel.g.scale.setScalar(.45);panel.g.position.copy(camera.localToWorld(c?V(0,.12,-.6):V(-.35,.23,-.6)));panel.g.quaternion.copy(camera.quaternion);return;}  /* 滑鼠預覽：固定在畫面左上 */
  const reach=step==='done';panel.g.scale.setScalar(reach?.62:1);const h=headPos(),d=headDir(),yaw=Math.atan2(-d.x,-d.z);
  if(reach){if(!panelStay)panelStay=performance.now();else if(performance.now()-panelStay>1500){const v=panel.g.position.clone().sub(h);if(v.length()<1&&v.normalize().angleTo(camera.getWorldDirection(V()))<1.2)return;}}else panelStay=0;  /* 結束時停在手碰得到的地方，才按得到「再玩一次」 */
  const off=step==='done'?0:.62;
  const down=THREE.MathUtils.clamp((-camera.getWorldDirection(V()).y-.35)*1.6,0,.55);panelLow+=(down-panelLow)*Math.min(1,dt*3);  /* 低頭看傷者時，說明板跟著降低 */
  if(panelYaw===null)panelYaw=yaw+off;else{let e=yaw+off-panelYaw;e=Math.atan2(Math.sin(e),Math.cos(e));if(Math.abs(e)>.3||step==='done')panelMove=true;if(Math.abs(e)<.03)panelMove=false;if(panelMove)panelYaw+=e*Math.min(1,dt*5);}
  const q=V(-Math.sin(panelYaw),0,-Math.cos(panelYaw)).multiplyScalar(reach?.52:1.25).add(h);q.y=Math.max(.5,h.y-.02-(reach?Math.min(.12,panelLow):panelLow));
  if(panel.g.userData.init)panel.g.position.lerp(q,Math.min(1,dt*6));else{panel.g.position.copy(q);panel.g.userData.init=true;}panel.g.lookAt(h);
}
function cable(i){
  const m=cables[i];if(!m.visible)return;const a=aed.g.localToWorld(V(i?-.1:.1,.06,.115)),b=pads[i].g.getWorldPosition(V()),mid=a.clone().lerp(b,.5);mid.y=P.get(pads[i]).state==='on'?body.g.position.y+.42:Math.max(aed.g.position.y+.02,Math.min(a.y,b.y)-.05);
  m.geometry.dispose();m.geometry=new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a,mid,b),14,.0035,5);
}

/* ---------- 每一格 ---------- */
let last=0,beep=0;
function tick(now,frame){
  const dt=Math.min(.05,(now-last)/1000||0);last=now;const xr=renderer.xr.isPresenting;
  if(!active){renderer.render(scene,camera);return;}
  if(!xr){const v=dt*1.4;walk(((keys.has('w')||keys.has('arrowup'))-(keys.has('s')||keys.has('arrowdown')))*v,((keys.has('d')||keys.has('arrowright'))-(keys.has('a')||keys.has('arrowleft')))*v);}
  else if((step==='place'||step==='fit'||calibrating())&&(manikin||place!=='plaza'))readWalls(frame);
  if(needCal&&canCal())startCal();
  for(const a of [...anims]){a.t+=dt/a.sec;const k=Math.min(1,a.t);a.fn(k*k*(3-2*k));if(k>=1){anims.delete(a);a.end&&a.end();}}
  scene.updateMatrixWorld();items.forEach(it=>{it.hit.visible=false;});ring.visible=false;
  for(const ptr of pointers){
    if(ptr.lost&&now-ptr.lost>1500){ptr.lost=0;if(ptr.held)release(ptr);if(ptr.pull){ptr.pull=null;body.setShirt(0);}}  /* 手暫時離開鏡頭 1.5 秒內不算放開 */
    if(!ptr.on||(ptr.kind==='mouse')===xr)continue;aim(ptr);let len=2.5;
    if(ptr.kind==='xr'){ptr.hand.update(isHand(ptr),inPlaza());ptr.wand.visible=!isHand(ptr)&&!calibrating();}
    if(ptr.kind==='xr'&&manikin){
      const b=!!ptr.src?.gamepad?.buttons[5]?.pressed;if(b&&!ptr.b){if(calibrating()&&calPts.length){undoPoint();tone(440);}else if(canCal())startCal();}ptr.b=b;
      const a=!!ptr.src?.gamepad?.buttons[4]?.pressed;if(a&&!ptr.a){if(calibrating())addPoint(ptr);else if(step==='fit')confirmFit();}ptr.a=a;if(step==='fit')nudge(ptr,dt);
      ptr.tips.push({t:now,p:ptr.ray.ray.origin.clone()});while(ptr.tips.length>1&&now-ptr.tips[0].t>300)ptr.tips.shift();
      ptr.tip.position.copy(ptr.ray.ray.origin);ptr.tip.visible=calibrating();if(calibrating()||step==='fit'){ptr.line.visible=false;continue;}
    }
    if(step==='place'&&(ptr.kind==='mouse'||ptr.src?.handedness!=='left'||!pointers.some(p=>p!==ptr&&p.kind==='xr'&&p.on)))previewBody(ptr);
    else if(ptr.moveCab){const q=ptr.ray.ray.at(1.3,V()),h=headPos();cab.g.position.copy(q);cab.g.rotation.y=Math.atan2(h.x-q.x,h.z-q.z);}
    else if(ptr.kind==='xr'&&(gripStep(ptr,now),touching(ptr),pushing(ptr),ptr.pull)){ring.visible=false;len=.02;}
    else if(ptr.held){ptr.t+=dt;hold(ptr,Math.min(1,dt*16+ptr.t));len=.05;
      if(ptr.held!==aed){const s=skinPoint(ptr);if(s){ring.visible=true;ring.position.copy(body.g.localToWorld(s.p.clone().addScaledVector(s.n,.012)));ring.quaternion.copy(body.g.quaternion).multiply(new THREE.Quaternion().setFromUnitVectors(V(0,0,1),s.n));}if(ptr.kind==='xr')stick(ptr,s,now);}}
    else{const h=pick(ptr);if(h){h.it.hit.visible=true;len=h.dist;if(ptr.over!==h.it){pulse(ptr,.2,15);if(h.near)tone(900,0,.05,.05);}}ptr.over=h&&h.it;}
    if(ptr.line){ptr.line.visible=!ptr.held&&!ptr.pull&&len>.03&&(!isHand(ptr)||step==='place'||!!ptr.over);ptr.line.scale.z=len;}
  }
  if(step==='find'){const h=headPos(),d=cab.g.getWorldPosition(V()).sub(h);if(camera.getWorldDirection(V()).angleTo(d)<.4)goStep('open');}
  if((step==='find'||step==='open')&&ac&&now-beep>1300){beep=now;const c=cab.g.position,h=headPos(),d=camera.getWorldDirection(V()),L=ac.listener;
    if(L.positionX){L.positionX.value=h.x;L.positionY.value=h.y;L.positionZ.value=h.z;L.forwardX.value=d.x;L.forwardY.value=d.y;L.forwardZ.value=d.z;L.upX.value=0;L.upY.value=1;L.upZ.value=0;}
    if(pan.positionX){pan.positionX.value=c.x;pan.positionY.value=c.y;pan.positionZ.value=c.z;}tone(1180,0,.14,.5,pan);tone(1180,.2,.14,.5,pan);}
  cab.lamp.material.color.set(now%1300<450?'#ff8a1e':'#7a4a20');if(step==='power')aed.btn.material.emissiveIntensity=.35+.35*Math.sin(now/200);
  setVeil(dt,now);if(port.g.visible)port.face(headPos());
  followPanel(dt);cables.forEach((_,i)=>cable(i));renderer.render(scene,camera);
}
renderer.setAnimationLoop(tick);reset();panel.g.visible=false;body.g.visible=false;room.visible=false;

/* ---------- 開始畫面 ---------- */
function begin(xr){active=true;portOn=place!=='none';if(place==='plaza'){if(!plaza){plaza=makePlaza();scene.add(plaza.g);cab.g.add(plaza.pillar);
    plaza.soft=[];plaza.g.traverse(o=>{if(o.isGroup)o.renderOrder=-2;if(o.material?.transparent&&!plaza.soft.some(q=>q[0]===o.material))plaza.soft.push([o.material,o.material.opacity]);});}
    plaza.g.position.set(0,0,0);plaza.g.rotation.y=0;veil=manikin?0:1;warm=manikin?performance.now()+2500:0;}
  if(plaza)plaza.g.visible=plaza.pillar.visible=place==='plaza';if(portOn&&ac)stopSea=seaSound(ac);panel.g.visible=true;panel.g.userData.init=false;room.visible=!xr&&place!=='plaza';$('start').hidden=true;$('help').hidden=xr;walls=xr||place==='plaza'?[]:roomWalls();reset();}
function leave(){active=false;manikin=false;calib=null;needCal=false;dots.forEach(d=>{d.visible=false;});pointers.forEach(p=>{if(p.tip){p.tip.visible=false;p.hand.update(false);}});if(stopSea){stopSea();stopSea=null;}panel.g.visible=false;reset();room.visible=false;veilG.visible=pallet.visible=false;if(plaza)plaza.g.visible=false;$('start').hidden=false;$('help').hidden=true;camera.position.set(0,1.6,0);camera.rotation.set(0,0,0);}
const choose=()=>{place=document.querySelector('input[name=place]:checked').value;};
$('desk').onclick=()=>{choose();manikin=false;audio();camera.position.set(0,1.6,.6);camera.rotation.set(-.35,0,0);begin(false);};
$('back').onclick=leave;
$('xr').onclick=async()=>{
  choose();audio();$('msg').textContent='';const mk=$('manikin').checked,vr=place==='plaza'&&!mk;  /* 配合假人要先看得到真的假人，一律用透視；廣場是全虛擬畫面，用一般 VR 模式，眼鏡的安全邊界才會出現 */
  try{const s=await navigator.xr.requestSession(vr?'immersive-vr':'immersive-ar',{requiredFeatures:['local-floor'],optionalFeatures:vr?['hand-tracking']:['plane-detection','hand-tracking']});
    s.addEventListener('end',leave);walls=[];renderer.xr.setReferenceSpaceType('local-floor');await renderer.xr.setSession(s);manikin=mk;calib=null;begin(true);
    renderer.xr.getReferenceSpace().addEventListener('reset',()=>{if(manikin){calib=null;needCal=true;}});  /* 長按 Meta 鍵重新置中後，原本的定位就不準了 */
  }catch(e){$('msg').textContent='沒有成功進入眼鏡模式：'+e.message;}
};
(async()=>{let ok=false;try{ok=!!navigator.xr&&await navigator.xr.isSessionSupported('immersive-ar');}catch(e){/* 當作不支援 */}
  $('xr').disabled=!ok;$('state').textContent=ok?'這副眼鏡可以玩。':'這台裝置沒有透視功能。請用 Quest 3 的瀏覽器打開，或先用滑鼠預覽。';document.body.dataset.ready='1';})();
if(location.hash==='#debug')window.__xr={THREE,camera,body,cab,aed,pads,panel,P,get step(){return step;},get wrongs(){return wrongs;},get walls(){return walls;},padCenter,mouse,scene,port,renderer,get plaza(){return plaza;},get calib(){return calib;},dots,fit,marks,solve,steady,get veil(){return veil;},pallet,get calPts(){return calPts;},pointers,gripping,setWalls(w){walls=w;readWalls=()=>{};},inRoom,tryPlace(px,pz,bx,bz){camera.position.set(px,1.6,pz);camera.updateMatrixWorld(true);setBody(V(bx,0,bz));body.g.updateMatrixWorld(true);placeCabinet();placePort();scene.updateMatrixWorld(true);}};
