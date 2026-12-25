/* 急救王國 透視解謎 試驗版：環境安全 → 反應 → 呼吸 → 求救 → 拿 AED → 貼片 → 分析 → 電擊
 * 眼鏡：WebXR immersive-ar（透視）。電腦：滑鼠預覽，流程完全相同。不登入。練習不連線、不存任何資料；考試會把成績上傳到老師的試算表。 */
import * as THREE from 'three';
import {makeCasualty} from './casualty.js';
import {hitBox,makeCabinet,makeAed,makePad,makePanel,makeTutor,makeArrow,makeBubble,makeExit,makeFinder,KEYS,padOnSkin,nearest} from './models.js';
import {makeScenery,seaSound,WIN} from './scenery.js';
import {makePlaza,PLAZA_R} from './plaza.js';
import {TEXT,EXAM,VOICE,LOOP} from './content.js';
import {makeExam,HINT_SEC,STATUS,checkCode,enqueue,flush,waiting} from './exam.js';
import {CELL,CHEST,makeMap,detect,byGaze} from './calib.js';
import {makeHand,gripping} from './hands.js';

const $=id=>document.getElementById(id),V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight);renderer.setClearAlpha(0);renderer.xr.enabled=true;$('view').appendChild(renderer.domElement);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,.02,400);camera.rotation.order='YXZ';camera.position.set(0,1.6,0);scene.add(camera);
scene.add(new THREE.HemisphereLight('#ffffff','#8d8577',2.3));const sun=new THREE.DirectionalLight('#fff4e0',1.6);sun.position.set(1.5,4,1);scene.add(sun);

const body=makeCasualty(),cab=makeCabinet(),aed=makeAed(),pads=[makePad('right'),makePad('left')],panel=makePanel();
const tutor=makeTutor(),ball=tutor.ball,arrow=makeArrow(),bubble=makeBubble(),exit=makeExit(),finder=makeFinder();scene.add(finder.g,finder.board,exit.g,exit.tag.g,ball.g,tutor.push.g,arrow,bubble.s);
const port=makeScenery();port.g.visible=false;scene.add(port.g);let portOn=true,stopSea=null,place='plaza',plaza=null;
scene.add(body.g,cab.g,aed.g,panel.g);pads.forEach(p=>scene.add(p.g));
const ring=new THREE.Mesh(new THREE.RingGeometry(.05,.062,40),new THREE.MeshBasicMaterial({color:'#ffd34d',side:THREE.DoubleSide,depthTest:false,transparent:true}));ring.renderOrder=4;ring.visible=false;scene.add(ring);
const cables=pads.map(()=>{const m=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshStandardMaterial({color:'#4f86c6'}));m.visible=false;scene.add(m);return m;});

/* 電腦預覽用的房間（戴眼鏡時隱藏，看到的是真實教室） */
const room=new THREE.Group();scene.add(room);
{const f=new THREE.Mesh(new THREE.PlaneGeometry(7,7),new THREE.MeshStandardMaterial({color:'#c9b79a'}));f.rotation.x=-Math.PI/2;f.position.y=-.005;room.add(f);
 const grid=new THREE.GridHelper(7,14,'#a8977b','#b8a78b');room.add(grid);
 const w=new THREE.Mesh(new THREE.BoxGeometry(7,3,7),new THREE.MeshStandardMaterial({color:'#dfe6e4',side:THREE.BackSide}));w.position.y=1.49;room.add(w);}

/* ---------- 聲音 ---------- */
let ac=null,pan=null;
function audio(){if(ac){ac.resume();loadVoices();return;}try{ac=new AudioContext();pan=ac.createPanner();pan.panningModel='HRTF';pan.refDistance=.8;pan.connect(ac.destination);loadVoices();}catch(e){ac=null;}}
function tone(f,t0=0,len=.12,vol=.18,out){if(!ac)return;const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+t0;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.01);g.gain.exponentialRampToValueAtTime(.001,t+len);o.connect(g).connect(out||ac.destination);o.start(t);o.stop(t+len+.02);}
const good=()=>{tone(660);tone(880,.12,.2);},bad=()=>{tone(220,0,.25);};
/* 語音：先錄好的音檔，從說話的人（或 AED）那個方向傳來；音檔沒載到就改用瀏覽器內建語音 */
const clips={};let talking=null,voiceEnd=0;
function loadVoices(){if(loadVoices.on)return;loadVoices.on=true;for(const k in VOICE)fetch('assets/voice/'+k+'.mp3').then(r=>{if(!r.ok)throw 0;return r.arrayBuffer();}).then(b=>ac.decodeAudioData(b)).then(b=>{clips[k]=b;}).catch(()=>{loadVoices.on=false;});}
function hush(){if(talking){try{talking.stop();}catch(e){/* 已經播完 */}talking=null;}try{speechSynthesis.cancel();}catch(e){/* 沒有語音功能 */}voiceEnd=0;}
function voice(k,at){  /* 回傳大約要講幾秒 */
  hush();const v=VOICE[k],sec=clips[k]?clips[k].duration:.7+v.text.length*.2;voiceEnd=performance.now()+sec*1000;said.push(k);
  if(clips[k]&&ac){const n=ac.createBufferSource(),q=ac.createPanner(),g=ac.createGain();n.buffer=clips[k];q.panningModel='HRTF';q.refDistance=1.5;q.rolloffFactor=.6;listen();setPan(q,at);g.gain.value=1.5;n.connect(g).connect(q).connect(ac.destination);n.start();talking=n;}
  else try{const u=new SpeechSynthesisUtterance(v.text);u.lang='zh-TW';speechSynthesis.speak(u);}catch(e){/* 沒有語音功能就只看文字 */}
  return sec;
}
const said=[];
/* AED 的語音：同一段一直重複，步驟換了才跳下一段。停頓秒數是操作參數 */
const GAP={line:700,again:2500};let loopN=0;
function tickLoop(now){
  const l=LOOP[step];if(!l||(step==='done'&&loopN>=l.length))return;
  if(loopN&&now<voiceEnd+(loopN%l.length?GAP.line:GAP.again))return;voice(l[loopN%l.length],aedAt());loopN++;
}
function setPan(q,c){if(q.positionX){q.positionX.value=c.x;q.positionY.value=c.y;q.positionZ.value=c.z;}else q.setPosition(c.x,c.y,c.z);}
function listen(){const h=headPos(),d=camera.getWorldDirection(V()),L=ac.listener;if(L.positionX){L.positionX.value=h.x;L.positionY.value=h.y;L.positionZ.value=h.z;L.forwardX.value=d.x;L.forwardY.value=d.y;L.forwardZ.value=d.z;L.upX.value=0;L.upY.value=1;L.upZ.value=0;}}

/* ---------- 小動畫 ---------- */
const anims=new Set();
function anim(sec,fn,end){const a={t:0,sec,fn,end};anims.add(a);return a;}
function moveTo(o,pos,quat,sec=.35,end){const p0=o.position.clone(),q0=o.quaternion.clone();return anim(sec,k=>{o.position.lerpVectors(p0,pos,k);o.quaternion.slerpQuaternions(q0,quat,k);},end);}

/* ---------- 狀態 ---------- */
const BTN_Y=aed.btn.position.y,TUT_Y=tutor.push.btn.position.y;let shirtBack=null;
let step='idle',started=0,wrongs=0,active=false;
const P=new Map(pads.map(p=>[p,{state:'hidden'}]));
/* ---------- 考試 ---------- 
 * who：開始頁填的資料；exam：這一次的評分（練習時是 null）。卡住 HINT_SEC 秒才顯示提示，那一項記「看過提示」。 */
let who=null,exam=null,hinted=false,stuck=0,oneTap=0,bodyClear=false,clearT=0,awayT=0;
const HINT={safe:'safe',tap:'tap',breath:'breath',call:'call',find:'bring',open:'bring',take:'bring',power:'power',shirt:'shirt',look:null,pads:'pads',analyze:'clear1',shock:'clear2'};
const PASS={tap:'safe',breath:'tap',call:'breath',find:'call',power:'bring',shirt:'power',look:'shirt',shock:'clear1'};
const quiet=()=>!!exam&&!hinted;
function words(k){const t=TEXT[k];if(!quiet())return t;return EXAM[k]||{title:t.title,body:''};}
function tickExam(dt){
  if(!exam||exam.sent)return;
  if(step==='safe'){  /* 還沒看環境就碰傷者；剛對準假人時手可能還在上面，先等手離開 */
    const hit=pointers.some(p=>p.kind==='xr'&&p.on&&(!isHand(p)||p.hand.ok)&&(onBody(tipOf(p))||onBody(graspOf(p))));
    if(hit){if(bodyClear){exam.err('safe','還沒看環境就碰傷者');bad();}bodyClear=false;clearT=0;}else if((clearT+=dt)>.5)bodyClear=true;}
  if(step==='tap'&&taps.L!==taps.R){const t=oneTap;oneTap+=dt;if(t<6&&oneTap>=6)exam.err('tap','只拍一側肩膀');}
  if(hinted||!(step in HINT))return;
  if(pointers.some(p=>p.held||p.pull)||(step==='breath'&&gaze>0)){stuck=0;return;}
  if((stuck+=dt)<HINT_SEC)return;
  hinted=true;tone(520,0,.2);const k=HINT[step];
  if(k==='pads')pads.forEach(p=>{if(P.get(p).state!=='on')exam.hint(p.which);});else if(step==='shock'&&scan.ok)exam.hint('press');else if(k)exam.hint(k);
  if(scan)showScan();else say(step);
}
/* 做到一半離開也會記錄，沒做的項目 0 分 */
let lastResult=null;
function submit(){
  const e=exam,sec=Math.round((performance.now()-started)/1000),rec=e.record(sec);e.sent=true;const kept=enqueue(rec);
  lastResult={who:`${rec.cls}　${rec.seat} 號　${rec.name}`,total:rec.total,rows:e.rows(),time:mmss(sec),status:STATUS.busy,ok:false,finished:rec.finished};
  const r=lastResult;flush(rec.code).then(s=>{r.status=kept||s==='ok'?STATUS[s]:'這台裝置無法暫存，請先截圖給老師';r.ok=kept&&s==='ok';if(r===lastResult&&r.shown)panel.score(r);showCard();});return r;
}
const mmss=t=>`${Math.floor(t/60)} 分 ${t%60} 秒`;
const say=(k,color)=>panel.set(words(k),color);
function goStep(s){step=s;hinted=false;stuck=oneTap=awayT=0;if(exam&&PASS[s])exam.pass(PASS[s]);gaze=0;loopN=0;scan=SCANS[s]?newScan(s):null;taps.L=taps.R=false;if(scan)showScan();else if(TEXT[s])say(s);
  panel.btn2.visible=s==='done';panel.btn.position.x=s==='done'?-.23:0;panel.btn.visible=/^tut/.test(s)||s==='done';if(panel.btn.visible)panel.label(s==='done'?(exam?'再考一次':'再玩一次'):'跳過練習');}
const wait=(sec,fn)=>anim(Math.max(.01,sec),()=>{},fn);

/* ---------- 判斷現場、確認沒人碰到傷者 ----------
 * 眼鏡只知道頭的方向，所以「左看右看」是看頭轉了多少。以下都是操作參數，不是醫學數字；breath 是最長秒數，一半（5 秒）是最短：老師 2026-12-25 指定 5～10 秒 */
const RULE={side:.7,sideBody:.5,arms:.8,oneArm:.4,breath:10,dt:.05};
const SCANS={safe:{th:RULE.side},analyze:{th:RULE.sideBody,arms:true,bad:'touched'},shock:{th:RULE.sideBody,arms:true,bad:'touched2'}};
let scan=null,gaze=0,early=0,touches=0;const taps={L:false,R:false};
const chest=()=>body.g.localToWorld(V(0,.2,-.3)),yawOf=d=>Math.atan2(-d.x,-d.z),wrapA=a=>Math.atan2(Math.sin(a),Math.cos(a));
const sees=(p,tol)=>camera.getWorldDirection(V()).angleTo(p.clone().sub(headPos()))<tol;
function newScan(k){const d=chest().sub(headPos()).setY(0);return {k,L:false,R:false,arms:!SCANS[k].arms,clear:!SCANS[k].arms,ok:false,bad:null,t:0,ct:0,yaw:yawOf(d.length()>.25?d:headDir())};}
function showScan(){const c=SCANS[scan.k],k=scan.ok&&scan.k==='shock'?'press':scan.bad||scan.k;panel.set({...words(k),checks:k==='press'||quiet()?null:[...(c.arms?[['雙手張開',scan.arms]]:[]),['看左邊',scan.L],['看右邊',scan.R]]},scan.bad?'#ffb35c':k==='press'?'#ff9a4d':undefined);}
/* 手（或手把）是不是碰到傷者的頭和身體 */
const onBody=p=>{const l=body.g.worldToLocal(p.clone());return Math.abs(l.x)<.27&&l.y<.33&&l.y>-.1&&l.z>-.88&&l.z<.2;};
function armsOpen(now){
  const h=pointers.filter(p=>p.kind==='xr'&&p.pos&&now-p.posT<1500);  /* 手張太開時眼鏡會暫時看不到，用 1.5 秒內最後的位置 */
  if(h.length>1)return h[0].pos.distanceTo(h[1].pos)>RULE.arms;
  if(!h.length||pointers.some(p=>p.kind==='xr'&&p!==h[0]&&p.pos&&now-p.posT<8000))return false;
  return h[0].pos.clone().sub(headPos()).setY(0).length()>RULE.oneArm;  /* 只用一隻手把 */
}
function tickScan(dt,now){
  const c=SCANS[scan.k],xr=renderer.xr.isPresenting;
  if(c.arms&&xr){
    const hit=pointers.some(p=>p.kind==='xr'&&p.on&&(!isHand(p)||p.hand.ok)&&(onBody(tipOf(p))||onBody(graspOf(p))));
    if(!scan.clear){scan.ct=hit?0:scan.ct+dt;if(scan.ct>.4)scan.clear=true;return;}  /* 剛貼完貼片，手還在胸口：先等手離開 */
    if(hit){touches++;bad();const k=scan.k;if(exam)exam.err(k==='shock'?'clear2':'clear1','碰到傷者');scan=newScan(k);scan.bad=c.bad;showScan();return;}
    if(!scan.arms){scan.t=armsOpen(now)?scan.t+dt:0;if(scan.t<.3)return;setArms();return;}
  }
  if(scan.ok||!scan.arms)return;
  const d=camera.getWorldDirection(V());if(Math.hypot(d.x,d.z)<.3)return;const e=wrapA(yawOf(d)-scan.yaw);
  if(e>c.th&&!scan.L){scan.L=true;stuck=0;tone(760);showScan();}if(e<-c.th&&!scan.R){scan.R=true;stuck=0;tone(760);showScan();}
  if(!scan.L||!scan.R)return;scan.ok=true;good();if(scan.k==='shock'){hinted=false;stuck=0;}
  if(scan.k==='safe'){step='opening';wait(.6,()=>goStep('tap'));}
  else if(scan.k==='analyze'){  /* 至少講完「遠離病患、分析心臟節律」，再等一下才有結果 */
    step='opening';const left=()=>Math.max(0,(voiceEnd-performance.now())/1000)+.15,end=()=>wait(left()+1.5,()=>goStep('shock'));wait(left(),()=>{if(loopN<2)voice('analyzing',aedAt());end();});}
  else showScan();
}
function setArms(){stuck=0;scan.arms=true;scan.bad=null;tone(660);showScan();stepBack();}
const aedAt=()=>aed.g.getWorldPosition(V());
function tap(side){if(taps[side])return;taps[side]=true;stuck=0;tone(180,0,.1,.3);tone(520,.05,.08,.12);if(!taps.L||!taps.R)return;
  step='opening';wait(.7,()=>{say('noresp');wait(2.2,()=>goStep('breath'));});}
/* 三位路人依序說話；說要壓胸的那位會走到傷者旁邊 */
const seen=()=>port.g.visible?port.people.filter(p=>p.g.visible):[];
function speak(k){const q=port.people[VOICE[k].who],on=port.g.visible&&q.g.visible,at=on?q.g.localToWorld(V(0,1.45,0)):chest().setY(1.4);
  bubble.set(VOICE[k].text);bubble.s.position.copy(at).setY(at.y+.55);bubble.s.visible=true;panel.set({title:'路人說：',body:`「${VOICE[k].text}」`});return voice(k,at);}
let helper=null;
function stepIn(){const p=port.people[VOICE.press.who].g;if(!port.g.visible||!p.visible)return;helper=p.position.clone();const a=helper.clone(),b=V(-.62,0,.5);anim(.9,k=>p.position.lerpVectors(a,b,k));}
function stepBack(){if(!helper)return;const p=port.people[VOICE.press.who].g,a=p.position.clone(),b=helper;helper=null;anim(.8,k=>p.position.lerpVectors(a,b,k));}
function callHelp(){
  step='opening';wait(speak('call')+.4,()=>wait(speak('press')+.4,()=>{stepIn();wait(speak('aed')+.4,()=>{bubble.s.visible=false;behindMe();goStep('find');});}));
}
/* 路人說「你後面有 AED」時，箱子要真的在玩家後面；玩家繞過傷者的話就重新放 */
function behindMe(){
  const h=headPos().setY(0),f=chest().setY(0).sub(h).normalize(),c=cab.g.position.clone().setY(0).sub(h);if(c.normalize().dot(f)<-.2)return;
  const p0=cab.g.position.clone(),r0=cab.g.rotation.y;placeCabinet();if(seen().some(p=>p.g.getWorldPosition(V()).setY(0).distanceTo(cab.g.position.clone().setY(0))<.7)){cab.g.position.copy(p0);cab.g.rotation.y=r0;}
}
/* 開頭的操作練習：球和按鈕放在玩家前面伸手可及的地方 */
function startPlay(){if(!renderer.xr.isPresenting){endTut();return;}seatTut();goStep('tutTouch');}
function seatTut(){const h=headPos(),d=chest().sub(h).setY(0).normalize(),p=h.clone().addScaledVector(d,.42);p.y=Math.max(.5,h.y-.4);tutor.home=p;ball.g.position.copy(p);ball.g.quaternion.identity();tutor.push.g.position.copy(p);tutor.push.g.rotation.y=yawOf(d);}
function endTut(){started=performance.now();exam=who?makeExam(who,renderer.xr.isPresenting?(manikin?'眼鏡＋假人':'眼鏡'):'電腦預覽'):null;bodyClear=false;clearT=0;goStep('safe');}
function reset(){
  exam=null;hinted=false;
  anims.clear();pointers.forEach(p=>{p.held=p.pull=p.over=null;p.armed=false;});shirtBack=null;aed.btn.position.y=aed.shock.position.y=BTN_Y;tutor.push.btn.position.y=TUT_Y;started=0;wrongs=early=touches=0;hush();helper=null;bubble.s.visible=false;
  body.g.visible=false;cab.g.visible=false;aed.g.visible=false;ring.visible=false;port.g.visible=false;body.setShirt(0);cab.door.rotation.y=0;aed.lid.rotation.x=0;aed.tray.visible=false;finder.g.visible=finder.board.visible=false;closeEyes();pointers.forEach(p=>{p.drag=null;});
  aed.led.material.color.set('#5b6168');aed.btn.material.emissiveIntensity=aed.shock.material.emissiveIntensity=0;for(const k in body.hints)body.hints[k].visible=false;
  pads.forEach((p,i)=>{scene.attach(p.g);p.g.visible=false;p.mesh.visible=true;P.get(p).state='hidden';if(P.get(p).skin){body.g.remove(P.get(p).skin);P.get(p).skin=null;}cables[i].visible=false;});
  spot=null;resume=null;ghost(false);body.g.scale.setScalar(1);if(!manikin)goStep('place');else if(calib)showFit();else startCal();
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
/* ---------- 配合假人：看格線找假人 ---------- */
let manikin=false,calib=null,resume=null,needCal=false;
const calibrating=()=>step==='cal';
/* 對準時傷者半透明，才看得到後面的假人 */
const solidMats=new Set();body.g.traverse(o=>{if(o.isMesh&&!o.material.transparent)solidMats.add(o.material);});
let ghosted=false;function ghost(on){if(on===ghosted)return;ghosted=on;solidMats.forEach(m=>{m.transparent=on;m.opacity=on?.45:1;m.needsUpdate=true;});}
/* 眼鏡看地板：四十條視線量每個地方的高度（hit-test），高起來的格子變綠。
 * 自動找到、而且穩定 1 秒就定位；找不到就看著假人胸口停 2 秒。秒數和距離是操作參數。 */
const FIND={auto:5,blind:1.5,hold:2,still:.1,stable:1};
const map=makeMap();let eyes=[],look=null,cal=null;
async function openEyes(){
  const s=renderer.xr.getSession();if(eyes.length||look||!s?.requestHitTestSource||typeof XRRay==='undefined')return;look=s;
  try{const space=await s.requestReferenceSpace('viewer'),list=[];
    for(let i=0;i<8;i++)for(let j=0;j<5;j++){const x=(i-3.5)*.075+(j%2)*.037,y=(j-2)*.085;list.push(s.requestHitTestSource({space,offsetRay:new XRRay({x:0,y:0,z:0,w:1},{x,y,z:-1,w:0})}));}
    const r=(await Promise.allSettled(list)).filter(o=>o.status==='fulfilled'&&o.value).map(o=>o.value);if(look===s&&calibrating())eyes=r;else r.forEach(e=>e.cancel());
  }catch(e){/* 不支援：直接用看的 */}
}
function closeEyes(){eyes.forEach(e=>{try{e.cancel();}catch(x){/* 已經結束 */}});eyes=[];look=null;}
function startCal(){if(step==='place'||step==='idle'||step==='fit'||step==='done'||calibrating()){/* 還沒開始玩，沒有要接回去的步驟 */}else resume=step;
  needCal=false;hush();map.clear();cal={t:0,next:0,at:null,hold:0,auto:null,ok:0,key:''};body.g.visible=false;finder.board.visible=false;goStep('cal');ghost(true);finder.g.visible=true;finder.show([],CELL);openEyes();}
/* 玩家看的那個地方（高度 y） */
function gazePoint(y){const h=headPos(),d=camera.getWorldDirection(V());if(d.y>-.2)return null;const q=h.clone().addScaledVector(d,(y-h.y)/d.y);return q.distanceTo(h)<3.2?q:null;}
const setPose=o=>{body.g.position.copy(o.pos);body.g.rotation.set(0,o.yaw,0);body.g.scale.setScalar(1);body.g.updateMatrixWorld(true);};
function tickCal(dt,now,frame){
  const h=headPos();cal.t+=dt;
  if(frame&&eyes.length){const ref=renderer.xr.getReferenceSpace();for(const e of eyes){try{const p=frame.getHitTestResults(e)[0]?.getPose(ref)?.transform.position;if(p)map.add(p,h);}catch(x){/* 這一格沒有資料 */}}}
  const q=gazePoint(map.floor+.12);finder.grid.position.set(q?Math.round(q.x*2)/2:h.x,map.floor+.003,q?Math.round(q.z*2)/2:h.z);
  if(now>=cal.next){const sec=cal.last?Math.min(.6,(now-cal.last)/1000):0;cal.last=now;cal.next=now+200;const up=map.raised();finder.show(up,CELL);
    const r=q&&detect(up,q,map.floor),same=r&&cal.auto&&r.pos.distanceTo(cal.auto.pos)<.06&&Math.abs(wrapA(r.yaw-cal.auto.yaw))<.12;cal.ok=same?cal.ok+sec:0;cal.auto=r||null;if(cal.ok>=FIND.stable){lockCal(cal.auto);return;}}
  /* 有量到高度就先讓它自動找幾秒，再開始算「停住」 */
  if(cal.auto){cal.hold=0;cal.at=null;setPose(cal.auto);body.g.visible=true;}
  else if(q){if(!cal.at||cal.at.distanceTo(q)>FIND.still){cal.at=q.clone();cal.hold=0;}else if(cal.t>(map.n>60?FIND.auto:FIND.blind))cal.hold+=dt;
    const c=q.clone().setY(map.floor),d=c.distanceTo(h.clone().setY(map.floor))>.35;body.g.visible=d;if(d){const o=byGaze(c,h);setPose(o);if(cal.hold>=FIND.hold){lockCal(o);return;}}}
  else{cal.at=null;cal.hold=0;body.g.visible=false;}
  const k=cal.auto?'calfound':cal.hold>.3?'calhold':'cal',b=cal.auto?cal.ok/FIND.stable:cal.hold/FIND.hold,key=k+Math.round(b*12);if(key!==cal.key){cal.key=key;panel.set({...TEXT[k],bar:k==='cal'?null:b});}
}
function lockCal(o){calib={pos:o.pos.clone(),yaw:o.yaw,scale:V(1,1,1)};good();showFit();}
function swapEnds(){const c=V(0,0,CHEST),y=V(0,1,0),p=calib.pos.clone().add(c.clone().applyAxisAngle(y,calib.yaw));calib.yaw=wrapA(calib.yaw+Math.PI);calib.pos.copy(p.sub(c.applyAxisAngle(y,calib.yaw)));applyCalib();good();}
/* 捏住輪廓拖動：抓胸口附近是移動，抓頭或腳是以胸口為中心轉。手搆不到也能指著捏 */
const grabBox=new THREE.Box3(V(-.42,-.1,-1.15),V(.42,.5,.95));
function dragPoint(ptr,near){if(near)return graspOf(ptr).clone();const r=ptr.ray.ray;return r.direction.y>-.05?null:r.at((calib.pos.y+.15-r.origin.y)/r.direction.y,V());}
function dragFit(ptr){
  const c=closed(ptr)&&(!isHand(ptr)||ptr.hand.ok),first=c&&!ptr.shut;ptr.shut=c;if(!c&&!(isHand(ptr)&&!ptr.hand.ok))ptr.drag=null;
  if(first){const near=grabBox.containsPoint(body.g.worldToLocal(graspOf(ptr).clone())),h=!near&&pick(ptr);if(h||pointers.some(p=>p!==ptr&&p.drag))return;const p=dragPoint(ptr,near);if(!p)return;
    const l=body.g.worldToLocal(p.clone());if(!near&&!grabBox.containsPoint(l))return;ptr.drag={near,turn:Math.abs(l.z-CHEST)>.38,p,y0:p.y,b0:calib.pos.y};pulse(ptr,.5,40);tone(520,0,.06,.1);return;}
  const g=ptr.drag;if(!g||!c)return;const p=dragPoint(ptr,g.near);if(!p||p.distanceTo(headPos())>4)return;
  if(g.turn){const o=body.g.localToWorld(V(0,0,CHEST)),a=v=>Math.atan2(v.x-o.x,v.z-o.z),k=wrapA(a(p)-a(g.p)),y=V(0,1,0),off=V(0,0,CHEST).applyAxisAngle(y,calib.yaw+k);calib.yaw+=k;calib.pos.set(o.x-off.x,calib.pos.y,o.z-off.z);}
  else{calib.pos.x+=p.x-g.p.x;calib.pos.z+=p.z-g.p.z;if(g.near){const d=p.y-g.y0;calib.pos.y=Math.max(map.floor,g.b0+Math.sign(d)*Math.max(0,Math.abs(d)-.05));}}  /* 上下要超過 5 公分才算，平移時才不會浮起來 */
  g.p.copy(p);applyCalib();
}
/* 三顆按鈕：放在玩家和假人之間、手碰得到的地方；離太遠或轉開 1 秒就移過來 */
function tickBoard(dt){
  const b=finder.board;b.visible=step==='fit';if(!b.visible)return;const h=headPos(),v=b.position.clone().sub(h).setY(0),far=v.length()>.85||v.length()<.2||v.angleTo(headDir())>.9;b.t=far?(b.t||0)+dt:0;
  if(b.fresh||b.t>1){const d=calib.pos.clone().add(V(0,0,CHEST).applyAxisAngle(V(0,1,0),calib.yaw)).sub(h).setY(0),f=d.length()>.3&&d.angleTo(headDir())<1?d.normalize():headDir();b.position.copy(h).addScaledVector(f,.48).setY(Math.max(.45,h.y-.27));b.lookAt(h);b.fresh=false;b.t=0;}
}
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
    port.g.visible=inPlaza()&&!calibrating()&&step!=='fit';}
  const heat=now<warm;plaza.g.visible=veil>.004||heat;veilU.value=veil;veilG.visible=plaza.g.visible&&veil<.999;  /* 剛開始先偷偷畫幾秒，圖片先載進眼鏡，換場時才不會卡 */
  if(plaza.heat!==heat){plaza.heat=heat;plaza.g.traverse(o=>{if(!o.isInstancedMesh)o.frustumCulled=!heat;});}
  plaza.soft.forEach(([m,o])=>{m.opacity=o*veil;});
  pallet.visible=manikin&&inPlaza()&&calib&&calib.pos.y>.04;if(pallet.visible){pallet.scale.y=calib.pos.y;pallet.rotation.y=calib.yaw;pallet.position.copy(calib.pos).add(V(.225,0,0).applyAxisAngle(V(0,1,0),calib.yaw)).setY(calib.pos.y/2-.004);}
}
/* 廣場的中心搬到假人那裡，海的方向在玩家正前方 */
function seatPlaza(force){if(!mrPlaza()||!plaza)return;const c=body.g.position.clone().setY(0);if(!force&&plaza.g.position.distanceTo(c)<.5)return;const d=c.clone().sub(headPos().setY(0));plaza.g.position.copy(c);plaza.g.rotation.y=Math.atan2(-d.x,-d.z);}
function applyCalib(){body.g.position.copy(calib.pos);body.g.rotation.set(0,calib.yaw,0);body.g.scale.copy(calib.scale);body.g.updateMatrixWorld(true);}
function showFit(){closeEyes();finder.g.visible=false;finder.board.fresh=true;pointers.forEach(p=>{p.drag=null;p.shut=true;});applyCalib();body.g.visible=true;ghost(true);goStep('fit');}
/* 搖桿微調：慢慢推，一秒約 5 公分 */
function nudge(ptr,dt){
  const gp=ptr.src?.gamepad;if(!gp)return;const ax=[gp.axes[2]||0,gp.axes[3]||0].map(a=>Math.abs(a)<.2?0:a);if(!ax[0]&&!ax[1])return;
  if(gp.buttons[1]?.pressed){const c=V(0,0,-.21).multiply(calib.scale),yv=V(0,1,0),p0=c.clone().applyAxisAngle(yv,calib.yaw);calib.yaw-=ax[0]*dt*.3;calib.pos.add(p0).sub(c.applyAxisAngle(yv,calib.yaw));calib.pos.y-=ax[1]*dt*.05;}  /* 以胸口為中心轉 */
  else{const d=headDir();calib.pos.addScaledVector(d,-ax[1]*dt*.05).addScaledVector(V(-d.z,0,d.x),ax[0]*dt*.05);}
  applyCalib();
}
function confirmFit(){
  ghost(false);finder.board.visible=false;pointers.forEach(p=>{p.drag=null;});good();body.g.updateMatrixWorld(true);
  seatPlaza(!resume);
  if(!resume){placeCabinet();placePort();startPlay();return;}
  const s=resume;resume=null;  /* 玩到一半重新定位：已經放在傷者身上、身邊的東西跟著移 */
  if(/^tut/.test(s))seatTut();if(/^(power|look|shirt|pads|analyze|shock)$/.test(s)){const a=aedSpot();aed.g.position.copy(a.p);aed.g.quaternion.copy(a.q);aed.g.updateMatrixWorld(true);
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
  port.g.visible=true;helper=null;const h=headPos();if(place==='plaza'){port.win.g.visible=false;port.place(body.g,2,(p,r)=>Math.hypot(p.x-plaza.g.position.x,p.z-plaza.g.position.z)+r<6.4&&[h,cab.g.position].every(o=>Math.hypot(p.x-o.x,p.z-o.z)>r+.35));return;}
  const dir=body.g.position.clone().sub(h).setY(0).normalize();
  const wall=findWall(h,dir,1.5,WIN.w/2+.1,1.2),air={at:body.g.position.clone().addScaledVector(dir,1.6).setY(1.5),n:dir.clone().negate()};
  const w=wall&&wall.score>=.55?wall:inRoom(air.at,1)?air:wall||findWall(h,dir,1.5,WIN.w/2+.1,1.2,12)||air;
  port.win.g.visible=portOn&&inRoom(w.at,-.05)&&w.at.distanceTo(cab.g.position)>1.5;
  port.win.g.position.copy(w.at).addScaledVector(w.n,.03);port.win.g.rotation.y=Math.atan2(w.n.x,w.n.z);
  port.place(body.g,Math.abs(w.at.clone().sub(body.g.position).setY(0).dot(w.n)),(p,r)=>inRoom(p,r)&&[h,cab.g.position].every(o=>Math.hypot(p.x-o.x,p.z-o.z)>r+.35));
  if(!portOn)port.piles.flat().forEach(o=>{o.o.visible=false;});  /* 只有教室：沒有佈景，只留三位路人 */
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
function padHome(i){const p=aed.g.localToWorld(V(i?-.0645:.0645,.012,.2)),q=aed.g.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI/2+.25,0,0)));return {p:p.setY(aed.g.position.y+.045),q};}

/* ---------- 離開 ----------
 * 徒手：左手掌心轉向自己，手腕旁出現「離開」，用右手去碰。手把：按住左手 X 鍵 2 秒。都會先問一次；問的時候遊戲暫停。 */
let asking=false,palmT=0,xHold=0;
function ask(){if(asking)return;asking=true;tone(520);const h=headPos(),d=headDir();exit.g.position.copy(h).addScaledVector(d,.5).setY(h.y-.12);exit.g.lookAt(h);exit.g.visible=true;exit.tag.g.visible=false;palmT=xHold=0;}
function unask(){asking=false;exit.g.visible=exit.tag.g.visible=false;palmT=xHold=0;}
function quit(){const s=renderer.xr.getSession();if(s)s.end();else leave();}
/* 掌心有沒有朝向自己的臉 */
function palmUp(p){
  if(!isHand(p)||!p.hand.ok||p.held||p.pull)return false;const at=k=>p.hand.at(k),w=at('wrist'),n=at('index-finger-phalanx-proximal').clone().sub(w).cross(at('pinky-finger-phalanx-proximal').clone().sub(w)).negate(),to=headPos().sub(w);
  return to.length()<.75&&n.angleTo(to)<.7&&sees(at('middle-finger-phalanx-proximal'),.6);
}
function tickExit(dt,now){
  if(asking||!renderer.xr.isPresenting)return;const L=pointers.find(p=>p.kind==='xr'&&p.on&&p.src?.handedness==='left'),tag=exit.tag;
  if(L&&!isHand(L)){  /* 手把 */
    const x=!!L.src.gamepad?.buttons[4]?.pressed;if(x)xHold+=dt;else xHold=0;tag.g.visible=xHold>.35;if(!tag.g.visible)return;
    if(tag.t!=='按住…'){tag.t='按住…';tag.set(tag.t);}tag.g.position.copy(tipOf(L)).y+=.09;tag.g.lookAt(headPos());pulse(L,.15+xHold*.3,20);if(xHold>=2){L.xUsed=true;ask();}return;
  }
  const up=L&&palmUp(L);palmT=THREE.MathUtils.clamp(palmT+(up?dt:-dt*1.2),0,.9);tag.g.visible=!!L&&L.hand.ok&&palmT>.35;if(!tag.g.visible)return;  /* 右手伸過來時左手會晃，所以晚一點才收起來 */
  if(tag.t!=='離開'){tag.t='離開';tag.set(tag.t);}
  const w=L.hand.at('wrist'),back=w.clone().sub(L.hand.at('middle-finger-phalanx-proximal')).normalize(),h=headPos();
  tag.g.position.copy(w).addScaledVector(back,.07).addScaledVector(h.clone().sub(w).normalize(),.035);tag.g.lookAt(h);tag.g.updateMatrixWorld(true);
  if(pointers.some(p=>p!==L&&p.kind==='xr'&&p.on&&(!isHand(p)||p.hand.ok)&&!p.held&&boxDist(exit.tagHit,tipOf(p))<.015))ask();
}

/* ---------- 可以點的東西 ---------- */
const live=it=>asking?!!it.ask:!it.ask&&it.on();  /* 問要不要結束時，只有那兩顆按鈕有用 */
const shoulders=[1,-1].map(s=>hitBox(body.g,.15,.16,.17,s*.2,.13,-.43)),marksTap=[1,-1].map(s=>{const m=new THREE.Mesh(new THREE.TorusGeometry(.06,.009,8,32),new THREE.MeshBasicMaterial({color:'#ffd34d',transparent:true,depthTest:false}));m.rotation.x=Math.PI/2;m.position.set(s*.185,.235,-.43);m.renderOrder=4;m.visible=false;body.g.add(m);return m;});
const items=[
  ...[[exit.yes,exit.yesHit,quit],[exit.no,exit.noHit,()=>{good();unask();}]].map(([o,hit,act])=>({hit,ask:true,exact:true,push:{o,x:0,y:0,rx:.12,ry:.045,top:0,deep:.004},on:()=>asking,act})),
  ...[['ok',()=>confirmFit()],['swap',swapEnds],['again',()=>startCal()]].map(([k,act])=>({hit:finder.keys[k].hit,exact:true,push:{o:finder.keys[k].g,x:0,y:0,rx:.085,ry:.035,top:0,deep:.004},on:()=>step==='fit',act})),
  {hit:ball.hit,touch:.02,on:()=>step==='tutTouch',act(){good();goStep('tutGrab');}},
  {hit:ball.hit,reach:.07,on:()=>step==='tutGrab'&&!pointers.some(p=>p.held===ball),grab:ball},
  {hit:tutor.push.hit,push:{o:tutor.push.g,x:0,y:0,rx:.06,ry:.06,flat:true,top:.02,deep:.007,btn:tutor.push.btn,y0:TUT_Y},on:()=>step==='tutPush',act(){good();step='opening';wait(.4,endTut);}},
  ...['L','R'].map((k,i)=>({hit:shoulders[i],touch:.03,on:()=>step==='tap'&&!taps[k],act(){tap(k);}})),
  {hit:cab.doorHit,touch:.03,on:()=>step==='find'||step==='open',act(){good();goStep('opening');anim(.7,k=>{cab.door.rotation.y=-1.95*k;},()=>goStep('take'));}},
  {hit:aed.hit,reach:.09,on:()=>step==='take'&&!pointers.some(p=>p.held===aed),grab:'aed'},
  {hit:aed.powerHit,push:{o:aed.g,x:KEYS.power.x,y:KEYS.power.z,rx:.045,ry:.045,flat:true,top:.088,deep:.007,btn:aed.btn,y0:BTN_Y},on:()=>step==='power',act(){good();aed.led.material.color.set('#3dff8f');aed.btn.material.emissiveIntensity=.6;showPads();}},
  {hit:aed.shockHit,push:{o:aed.g,x:KEYS.shock.x,y:KEYS.shock.z,rx:.045,ry:.045,flat:true,top:.088,deep:.007,btn:aed.shock,y0:BTN_Y},on:()=>step==='shock',act(){if(scan.ok)finish();else{early++;bad();if(exam)exam.err('clear2','太早按電擊鈕');panel.set(quiet()?{title:TEXT.early.title,body:''}:TEXT.early,'#ffb35c');}}},
  {hit:body.shirtHit,reach:.05,pull:true,on:()=>step==='shirt'&&!pointers.some(p=>p.pull),act(){openShirt(0);}},
  ...pads.map(p=>({hit:p.hit,on:()=>(step==='pads'||step==='look')&&P.get(p).state==='home',grab:p,reach:.045})),
  {hit:panel.btn2Hit,push:{o:panel.btn2,x:0,y:0,rx:.2,ry:.07,top:0,deep:.004},exact:true,on:()=>panel.btn2.visible,act:quit},
  {hit:panel.btnHit,push:{o:panel.btn,x:0,y:0,rx:.2,ry:.07,top:0,deep:.004},exact:true,on:()=>panel.btn.visible,act(){if(step==='done')reset();else if(step==='opening')return;else if(scan)setArms();else{good();endTut();}}}
];
/* 開機後，灰盒和兩片貼片放到機器前面；AED 先請人解開衣物 */
function showPads(){aed.tray.visible=true;pads.forEach((p,i)=>{const h=padHome(i);p.g.position.copy(aed.g.position);p.g.position.y+=.1;p.g.quaternion.copy(h.q);p.g.visible=true;P.get(p).state='home';moveTo(p.g,h.p,h.q,.5);cables[i].visible=true;});goStep('shirt');}
/* 衣服已經拉開 k0，接著自己滑到全開 */
function openShirt(k0){
  tone(330,0,.2,.08);if(shirtBack){anims.delete(shirtBack);shirtBack=null;}goStep('opening');
  anim(.7*(1-k0)+.05,k=>body.setShirt(k0+(1-k0)*k),()=>goStep('look'));
}
/* ---------- 手（或手把）直接去碰、去抓、去按 ---------- */
const isHand=ptr=>!!ptr.src?.hand;
const tipOf=ptr=>isHand(ptr)?ptr.hand.tip:ptr.ray.ray.origin,graspOf=ptr=>isHand(ptr)?ptr.hand.grasp:ptr.ray.ray.origin;
const closed=ptr=>ptr.sel||ptr.sq||(isHand(ptr)&&ptr.hand.closed);
/* 點到感應盒表面的距離，盒內是 0 */
function boxDist(hit,p){const q=hit.worldToLocal(p.clone()),b=hit.geometry.parameters,h=V(b.width/2,b.height/2,b.depth/2);return hit.localToWorld(q.clone().clamp(h.clone().negate(),h)).distanceTo(p);}
function nearItem(ptr){
  if(ptr.kind!=='xr'||(isHand(ptr)&&!ptr.hand.ok))return null;let best=null,bd=9;
  for(const it of items)if(it.reach&&live(it)){const d=boxDist(it.hit,graspOf(ptr));if(d>=it.reach)continue;const c=it.hit.getWorldPosition(V()).distanceTo(graspOf(ptr));if(c<bd){bd=c;best=it;}}
  return best;
}
/* 按鈕：手指要先在按鈕上方，再往下按到底；從旁邊揮過不算 */
function pushing(ptr){
  if(ptr.held||ptr.pull||(isHand(ptr)&&!ptr.hand.ok)){ptr.armed=false;return;}
  for(const it of items)if(it.push&&live(it)&&pushOne(ptr,it))return;
  ptr.armed=false;
}
function pushOne(ptr,it){  /* 回傳 true：手指在這顆按鈕的範圍內 */
  const u=it.push,q=u.o.worldToLocal(tipOf(ptr).clone()),y=u.flat?q.z:q.y,h=(u.flat?q.y:q.z)-u.top-(isHand(ptr)?.007:0)/u.o.getWorldScale(V()).x;
  if(Math.abs(q.x-u.x)>u.rx||Math.abs(y-u.y)>u.ry||h>.12)return false;
  if(h>.008){ptr.armed=it;return true;}
  if(ptr.armed!==it)return true;
  if(u.btn)u.btn.position.y=u.y0+Math.max(-.009,Math.min(0,h));
  if(h<-u.deep){ptr.armed=false;pulse(ptr,.8,50);it.act();}
  return true;
}
function touching(ptr){
  if(ptr.held||ptr.pull||ptr.moveCab||(isHand(ptr)&&!ptr.hand.ok))return;
  const it=items.find(i=>i.touch&&live(i)&&Math.min(boxDist(i.hit,tipOf(ptr)),boxDist(i.hit,graspOf(ptr)))<i.touch);if(it){pulse(ptr,.6,40);it.act();}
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
  let best=null;for(const it of items)if(live(it)){const h=ptr.ray.intersectObject(it.hit,false)[0];if(h&&(!best||h.distance<best.dist))best={it,dist:h.distance};}
  if(!best&&ptr.kind==='xr'){let ba=.12;for(const it of items)if(live(it)&&!it.exact){const d=it.hit.getWorldPosition(V()).sub(o),a=d.angleTo(ptr.ray.ray.direction);if(a<ba){ba=a;best={it,dist:d.length()};}}}  /* 沒瞄準也沒關係：差 7 度以內算指到 */
  return best;
}
/* 手上的貼片目前對到身體哪裡 */
function skinPoint(ptr){
  let w=null;
  if(ptr.kind==='mouse'){const h=ptr.ray.intersectObject(body.torso,false)[0];if(!h)return null;w=h.point;}
  else{w=ptr.held.g.getWorldPosition(V());const h=!isHand(ptr)&&ptr.ray.intersectObject(body.torso,false)[0];if(h&&h.point.distanceTo(w)<.3)w=h.point;}
  const l=body.g.worldToLocal(w.clone()),n=nearest(l);n.gap=l.sub(n.p).dot(n.n);return n.d<(ptr.kind==='mouse'?.05:.12)?n:null;
}
function grab(ptr,what,by='far'){ptr.by=by;ptr.rest=null;ptr.held=what==='aed'?aed:what;const g=ptr.held.g;scene.attach(g);ptr.t=0;if(what==='aed')say('carry');else if(what!==ball){P.get(what).state='held';if(step==='look')goStep('pads');}tone(520,0,.06,.1);pulse(ptr,.5,40);}
function release(ptr){
  if(ptr.held===ball){ptr.held=null;good();goStep('tutPush');return;}
  const o=ptr.held,s0=o===aed?null:skinPoint(ptr);ptr.held=null;ptr.rest=null;ring.visible=false;
  if(o===aed){
    let q=o.g.getWorldPosition(V());if(ptr.kind==='mouse')q=floorPoint(ptr,4)||q;q.y=0;
    const chest=body.g.localToWorld(V(0,0,-.3)).setY(0);
    if(q.distanceTo(chest)<1.25){const s=aedSpot();goStep('opening');moveTo(aed.g,s.p,s.q,.4,()=>{good();anim(.5,k=>{aed.lid.rotation.x=-1.85*k;},()=>goStep('power'));});}
    else{const e=new THREE.Euler().setFromQuaternion(aed.g.quaternion,'YXZ');moveTo(aed.g,q,new THREE.Quaternion().setFromAxisAngle(V(0,1,0),e.y),.35);if(exam)exam.err('bring','放得離傷者太遠');say('far','#ffb35c');bad();}
    return;
  }
  const i=pads.indexOf(o),s=s0,t=body.targets[o.which],st=P.get(o);
  if(s){const goal=nearest(padCenter(t));
    if(s.p.distanceTo(goal.p)<.075){
      st.state='on';if(exam){exam.pass(o.which);hinted=false;stuck=0;}o.mesh.visible=false;st.skin=new THREE.Mesh(padOnSkin(t.th,t.z),o.mat);body.g.add(st.skin);body.hints[o.which].visible=false;
      o.g.position.copy(body.g.localToWorld(goal.p.clone()));good();pulse(ptr,.8,80);
      if(pads.every(p=>P.get(p).state==='on'))goStep('analyze');else say('one');return;
    }
    wrongs++;if(exam)exam.err(o.which,'貼錯位置');body.hints[o.which].visible=!quiet()||exam.m[o.which].err>1;say('wrong','#ffb35c');
  }else say('miss','#ffb35c');
  bad();const h=padHome(i);st.state='moving';moveTo(o.g,h.p,h.q,.45,()=>{st.state='home';});
}
const padCenter=t=>{const g=padOnSkin(t.th,t.z),a=g.attributes.position,m=60;const v=V().fromBufferAttribute(a,m);g.dispose();return v;};
function finish(){  /* 按下電擊鈕 */
  const t=Math.round((performance.now()-started)/1000);tone(90,0,.35,.5);tone(1400,0,.08,.2);hush();aed.shock.material.emissiveIntensity=0;
  if(exam){exam.pass('clear2');exam.pass('press');const r=submit();step='opening';panel.set({title:TEXT.press.title,body:''},'#ff9a4d');
    wait(1.6,()=>{goStep('done');panel.btn.visible=panel.btn2.visible=false;wait(5,()=>{r.shown=true;panel.score(r);panel.btn.visible=panel.btn2.visible=true;});});return;}
  step='opening';panel.set(TEXT.press,'#ff9a4d');wait(1.6,()=>{goStep('done');panel.set({...TEXT.done,tip:`用時 ${Math.floor(t/60)} 分 ${t%60} 秒｜貼錯 ${wrongs} 次｜碰到傷者 ${touches} 次｜太早按 ${early} 次`});});}
function pulse(ptr,a,ms){try{ptr.src?.gamepad?.hapticActuators?.[0]?.pulse(a,ms);}catch(e){/* 徒手操作沒有震動 */}}

/* ---------- 手把／手勢／滑鼠：共用同一套 ---------- */
const pointers=[];
function press(ptr){
  if(!active)return;audio();
  if(ptr.held){if(ptr.kind==='mouse')release(ptr);return;}
  if(asking){const h=pick(ptr);if(h&&!h.near)h.it.act();return;}
  if(step==='place'){previewBody(ptr);if(!body.g.visible)return;body.g.updateMatrixWorld(true);placeCabinet();placePort();good();startPlay();return;}
  if(calibrating())return;
  const h=pick(ptr);if(!h||h.near)return;if(h.it.grab)grab(ptr,h.it.grab);else h.it.act();
}
[0,1].forEach(i=>{const c=renderer.xr.getController(i);scene.add(c);
  const line=new THREE.Mesh(new THREE.CylinderGeometry(.0018,.0018,1,6).rotateX(Math.PI/2).translate(0,0,-.5),new THREE.MeshBasicMaterial({color:'#9dffd0',transparent:true,opacity:.65}));c.add(line);line.visible=false;
  const ptr={kind:'xr',obj:c,ray:new THREE.Raycaster(),held:null,line,on:false,drag:null,shut:false,b:false,sel:false,sq:false};pointers.push(ptr);
  const hg=renderer.xr.getHand(i);scene.add(hg);ptr.hand=makeHand(hg.joints);scene.add(ptr.hand.g);
  const wand=new THREE.Group(),wm=new THREE.MeshStandardMaterial({color:'#59636b',roughness:.6});wand.add(new THREE.Mesh(new THREE.CapsuleGeometry(.013,.09,4,12).rotateX(Math.PI/2).translate(0,0,.062),wm),new THREE.Mesh(new THREE.SphereGeometry(.011,14,10),new THREE.MeshBasicMaterial({color:'#ffd34d'})));wand.visible=false;c.add(wand);ptr.wand=wand;
  c.addEventListener('connected',e=>{ptr.src=e.data;ptr.back=performance.now();ptr.openAt=0;ptr.lost=0;ptr.sel=ptr.sq=false;ptr.on=e.data.targetRayMode==='tracked-pointer';});c.addEventListener('disconnected',()=>{ptr.lost=performance.now();ptr.sel=ptr.sq=false;ptr.on=false;ptr.hand.update(false);wand.visible=false;line.visible=false;ptr.drag=null;});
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

/* ---------- 說明板 ----------
 * front：放在正前方不動，轉頭也不跑；離開視線 1 秒以上才移到新的正前方（左看右看時完全不動）。
 * body：處理傷者時，立在傷者的另一側、胸口上方，不擋胸口。aed：看 AED 時，立在它後面。cab：開箱子時，立在箱子旁邊。 */
const ON_BODY=/^(tap|breath|call|power|look|shirt|pads|analyze|shock)$/;
let spot=null;
function followPanel(dt){
  if(!renderer.xr.isPresenting){camera.updateMatrixWorld();const c=step==='done';panel.g.scale.setScalar(.38);panel.g.position.copy(camera.localToWorld(c?V(0,.12,-.6):V(-.35,.23,-.6)));panel.g.quaternion.copy(camera.quaternion);return;}  /* 滑鼠預覽：固定在畫面左上 */
  const h=headPos(),held=pointers.some(p=>p.held===aed),kind=step==='done'?'reach':step==='fit'||step==='cal'?step:step==='opening'&&spot?spot.kind:step==='power'||step==='look'||(step==='shock'&&scan.ok)?'aed':ON_BODY.test(step)||held?'body':step==='open'||step==='take'?'cab':'front';
  if(!spot||spot.kind!==kind){spot={kind,at:null,t:0,side:Math.sign(body.g.worldToLocal(h.clone()).x)||1};}
  let q,size=1;
  if(kind==='body'){const x=body.g.worldToLocal(h.clone()).x;if(x*spot.side<-.35){spot.t+=dt;if(spot.t>1){spot.side*=-1;spot.t=0;}}else spot.t=0;
    q=body.g.localToWorld(V(-spot.side*.5,0,-.32)).setY(body.g.position.y+.88);size=.92;}
  else if(kind==='aed'){q=body.g.localToWorld(V(.1,0,-.9)).setY(body.g.position.y+.66);size=.75;}  /* 要看 AED 的步驟：立在 AED 後面 */
  else if(kind==='cab'){q=cab.g.localToWorld(V(.76,.02,.14));size=.9;}
  else{const reach=kind==='reach',d=camera.getWorldDirection(V());let away=false;if(spot.at){const v=spot.at.clone().sub(h),L=v.length();away=L>(reach?.9:2)||L<(reach?.2:.5)||v.angleTo(d)>(reach?.8:kind==='cal'?.5:.7);}
    spot.t=away&&!scan?spot.t+dt:0;if(!spot.at||spot.t>1){const y=headDir(),low=kind==='fit'?0:Math.max(reach?-.26:kind==='cal'?-.8:-.42,Math.min(0,(d.y+.15)*(reach?.4:.9)))-.04;spot.at=h.clone().addScaledVector(y,reach?.52:1.25);spot.at.y=Math.max(.5,h.y+low);spot.t=0;}
    q=spot.at;size=reach?.55:1;}
  if(panel.g.userData.init){const k=Math.min(1,dt*7);panel.g.position.lerp(q,k);size=panel.g.scale.x+(size-panel.g.scale.x)*k;}else panel.g.position.copy(q);panel.g.userData.init=true;panel.g.scale.setScalar(size);panel.g.lookAt(h);
}
/* 黃色箭頭：目標不在視線裡時，指出該往哪邊轉 */
function pointWay(){
  if(quiet()){arrow.visible=false;return;}
  let to=null,side=0;
  if(scan&&!scan.ok&&scan.arms)side=!scan.L?-1:!scan.R?1:0;
  else if(step==='find'||step==='open')to=cab.g.getWorldPosition(V());
  else if(step==='take')to=pointers.some(p=>p.held===aed)?chest():aedAt();
  else if(step==='tap'||step==='breath'||step==='shirt'||step==='pads')to=chest();
  else if(step==='power'||step==='look'||(step==='shock'&&scan.ok))to=aedAt();
  else if(step==='call'){const l=seen();if(l.length&&!l.some(p=>sees(p.g.localToWorld(V(0,1.3,0)),.6)))to=l[0].g.localToWorld(V(0,1.3,0));}
  if(to&&sees(to,.55))to=null;arrow.visible=!!(to||side);if(!arrow.visible)return;
  let a=side<0?Math.PI:0;if(to){const v=camera.worldToLocal(to.clone());if(v.z>-.2){v.y*=.2;if(Math.abs(v.x)<.15)v.x=.15*(Math.sign(v.x)||1);}a=Math.atan2(v.y,v.x);}
  arrow.position.copy(camera.localToWorld(V(Math.cos(a)*(side?.42:.16),-.27+Math.sin(a)*.06,-.8)));camera.getWorldQuaternion(arrow.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(V(0,0,1),a));
}
function tickStep(dt,now){
  if(scan&&step!=='opening')tickScan(dt,now);
  if(step==='breath'){const g=gaze;const on=sees(chest(),.5),min=RULE.breath/2;let end=false;if(on){gaze+=dt;awayT=0;}else if(gaze>0)awayT+=dt;
    if(!quiet()&&Math.floor(g*4)!==Math.floor(gaze*4))panel.set({...TEXT.breath,bar:gaze/RULE.breath});
    if(awayT>.6){if(gaze>=min)end=true;else if(exam){if(gaze>1)exam.err('breath','看不到 5 秒就移開視線');gaze=awayT=0;}}  /* 練習時看不夠可以接著看，考試要重看 */
    if(gaze>=RULE.breath+(exam?.5:0)){if(exam)exam.err('breath','看超過 10 秒');end=true;}
    if(end){good();step='opening';say('nobreath');wait(3,()=>goStep('call'));}}
  if(step==='call'){const l=seen();if(!l.length||l.some(p=>sees(p.g.localToWorld(V(0,1.3,0)),.42)))gaze+=dt;else gaze=0;if(gaze>(l.length?.4:1.5))callHelp();}
  tickExam(dt);tickLoop(now);
  ball.g.visible=step==='tutTouch'||step==='tutGrab';tutor.push.g.visible=step==='tutPush'||(step==='opening'&&tutor.push.g.visible&&!started);
  if(ball.g.visible&&!pointers.some(p=>p.held===ball))ball.g.position.lerp(tutor.home,Math.min(1,dt*8));
  marksTap.forEach((m,i)=>{m.visible=step==='tap'&&!quiet()&&!taps[i?'R':'L'];m.scale.setScalar(1+.15*Math.sin(now/180));});
  [[aed.btn,BTN_Y],[aed.shock,BTN_Y],[tutor.push.btn,TUT_Y]].forEach(([b,y])=>{b.position.y=Math.min(y,b.position.y+dt*.15);});
  if(step==='shock')aed.shock.material.emissiveIntensity=now%700<350?2.2:.1;
  if(!renderer.xr.isPresenting){const need=!!scan&&!scan.arms&&step!=='opening';if(need!==panel.btn.visible&&step!=='done'){panel.btn.visible=need;if(need)panel.label('張開雙手');}}  /* 滑鼠沒有手，用按鈕代替 */
  pointWay();
}
function cable(i){
  const m=cables[i];if(!m.visible)return;const a=aed.g.localToWorld(V(i?-.1:.1,.06,.115)),b=pads[i].g.getWorldPosition(V()),mid=a.clone().lerp(b,.5);mid.y=P.get(pads[i]).state==='on'?body.g.position.y+.42:Math.max(aed.g.position.y+.02,Math.min(a.y,b.y)-.05);
  m.geometry.dispose();m.geometry=new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a,mid,b),14,.0035,5);
}

/* ---------- 每一格 ---------- */
let last=0,beep=0;
function tick(now,frame){
  const dt=Math.min(RULE.dt,(now-last)/1000||0);last=now;const xr=renderer.xr.isPresenting;
  if(!active){renderer.render(scene,camera);return;}
  if(!xr){const v=dt*1.4;walk(((keys.has('w')||keys.has('arrowup'))-(keys.has('s')||keys.has('arrowdown')))*v,((keys.has('d')||keys.has('arrowright'))-(keys.has('a')||keys.has('arrowleft')))*v);}
  else if((step==='place'||step==='fit'||calibrating())&&(manikin||place!=='plaza'))readWalls(frame);
  if(needCal&&canCal()&&!asking)startCal();
  if(!asking)for(const a of [...anims]){a.t+=dt/a.sec;const k=Math.min(1,a.t);a.fn(k*k*(3-2*k));if(k>=1){anims.delete(a);a.end&&a.end();}}
  scene.updateMatrixWorld();items.forEach(it=>{it.hit.visible=false;});ring.visible=false;
  for(const ptr of pointers){
    if(ptr.lost&&now-ptr.lost>1500){ptr.lost=0;if(ptr.held)release(ptr);if(ptr.pull){ptr.pull=null;body.setShirt(0);}}  /* 手暫時離開鏡頭 1.5 秒內不算放開 */
    if(!ptr.on||(ptr.kind==='mouse')===xr)continue;aim(ptr);let len=2.5;
    if(ptr.kind==='xr'){ptr.hand.update(isHand(ptr),inPlaza());ptr.wand.visible=!isHand(ptr)&&!calibrating();if(!isHand(ptr)||ptr.hand.ok){ptr.pos=(ptr.pos||V()).copy(graspOf(ptr));ptr.posT=now;}}
    if(ptr.kind==='xr'&&manikin){
      const b=!!ptr.src?.gamepad?.buttons[5]?.pressed;if(b&&!ptr.b&&!asking){if(canCal())startCal();}ptr.b=b;
      const a=!!ptr.src?.gamepad?.buttons[4]?.pressed;const left=ptr.src?.handedness==='left',go=left?!a&&ptr.a&&!ptr.xUsed:a&&!ptr.a;if(go&&!asking){if(step==='fit')confirmFit();}ptr.a=a;if(!a&&!asking)ptr.xUsed=false;if(step==='fit'&&!asking)nudge(ptr,dt);  /* 左手 X 放開才算，因為按住是離開 */
      if(calibrating()&&!asking){ptr.line.visible=false;continue;}
      if(step==='fit'&&!asking){dragFit(ptr);if(ptr.drag){ptr.line.visible=!ptr.drag.near&&!isHand(ptr);continue;}}
    }
    if(step==='place'&&!asking&&(ptr.kind==='mouse'||ptr.src?.handedness!=='left'||!pointers.some(p=>p!==ptr&&p.kind==='xr'&&p.on)))previewBody(ptr);
    else if(ptr.moveCab){const q=ptr.ray.ray.at(1.3,V()),h=headPos();cab.g.position.copy(q);cab.g.rotation.y=Math.atan2(h.x-q.x,h.z-q.z);}
    else if(ptr.kind==='xr'&&(gripStep(ptr,now),touching(ptr),pushing(ptr),ptr.pull)){ring.visible=false;len=.02;}
    else if(ptr.held){ptr.t+=dt;hold(ptr,Math.min(1,dt*16+ptr.t));len=.05;
      if(ptr.held!==aed&&ptr.held!==ball){const s=skinPoint(ptr);if(s){ring.visible=true;ring.position.copy(body.g.localToWorld(s.p.clone().addScaledVector(s.n,.012)));ring.quaternion.copy(body.g.quaternion).multiply(new THREE.Quaternion().setFromUnitVectors(V(0,0,1),s.n));}if(ptr.kind==='xr')stick(ptr,s,now);}}
    else{const h=pick(ptr);if(h){h.it.hit.visible=true;len=h.dist;if(ptr.over!==h.it){pulse(ptr,.2,15);if(h.near)tone(900,0,.05,.05);}}ptr.over=h&&h.it;}
    if(ptr.line){ptr.line.visible=!ptr.held&&!ptr.pull&&len>.03&&(!isHand(ptr)||(step==='place'&&!asking)||!!ptr.over);ptr.line.scale.z=len;}
  }
  if(step==='find'&&!asking){const h=headPos(),d=cab.g.getWorldPosition(V()).sub(h);if(camera.getWorldDirection(V()).angleTo(d)<.4)goStep('open');}
  if((step==='find'||step==='open')&&!asking&&ac&&now-beep>1300){beep=now;listen();setPan(pan,cab.g.position);
    tone(1180,0,.14,.5,pan);tone(1180,.2,.14,.5,pan);}
  cab.lamp.material.color.set(now%1300<450?'#ff8a1e':'#7a4a20');if(step==='power'&&!quiet())aed.btn.material.emissiveIntensity=.35+.35*Math.sin(now/200);
  setVeil(dt,now);if(port.g.visible)port.face(headPos());
  tickExit(dt,now);if(!asking&&calibrating())tickCal(dt,now,frame);tickBoard(asking?0:dt);if(!asking){tickStep(dt,now);followPanel(dt);}else arrow.visible=false;panel.g.visible=!asking;cables.forEach((_,i)=>cable(i));renderer.render(scene,camera);
}
renderer.setAnimationLoop(tick);reset();panel.g.visible=false;body.g.visible=false;room.visible=false;

/* ---------- 開始畫面 ---------- */
function begin(xr){active=true;portOn=place!=='none';if(place==='plaza'){if(!plaza){plaza=makePlaza();scene.add(plaza.g);cab.g.add(plaza.pillar);
    plaza.soft=[];plaza.g.traverse(o=>{if(o.isGroup)o.renderOrder=-2;if(o.material?.transparent&&!plaza.soft.some(q=>q[0]===o.material))plaza.soft.push([o.material,o.material.opacity]);});}
    plaza.g.position.set(0,0,0);plaza.g.rotation.y=0;veil=manikin?0:1;warm=manikin?performance.now()+2500:0;}
  if(plaza)plaza.g.visible=plaza.pillar.visible=place==='plaza';if(portOn&&ac)stopSea=seaSound(ac);panel.g.visible=true;panel.g.userData.init=false;room.visible=!xr&&place!=='plaza';$('start').hidden=true;$('help').hidden=xr;walls=xr||place==='plaza'?[]:roomWalls();reset();}
function leave(){if(exam&&!exam.sent&&started)submit();active=false;unask();manikin=false;calib=null;needCal=false;pointers.forEach(p=>{if(p.hand)p.hand.update(false);});if(stopSea){stopSea();stopSea=null;}panel.g.visible=false;reset();ball.g.visible=tutor.push.g.visible=arrow.visible=false;marksTap.forEach(m=>{m.visible=false;});room.visible=false;veilG.visible=pallet.visible=false;if(plaza)plaza.g.visible=false;$('start').hidden=false;$('help').hidden=true;if(who&&lastResult){$('xSeat').value='';$('xName').value='';}showCard();$('start').scrollTop=0;camera.position.set(0,1.6,0);camera.rotation.set(0,0,0);}
/* ---------- 開始頁：練習／考試、成績單、補傳 ---------- */
let codeState='';
{const opt=(id,a,b,f)=>{for(let i=a;i<=b;i++)$(id).add(new Option(f(i),f(i)));};opt('xClass',1,20,i=>i+' 班');opt('xSeat',1,50,i=>String(i));}
const testing=()=>$('mExam').checked,code=()=>$('xCode').value.trim();
function modeUi(){$('examBox').hidden=!testing();}
$('mExam').onchange=$('mPlay').onchange=modeUi;modeUi();
$('xCode').oninput=()=>{codeState='';$('codeMsg').textContent='';};
$('xCode').onchange=async()=>{const c=code();if(!c)return;$('codeMsg').textContent='確認代碼中…';const s=await checkCode(c);if(c!==code())return;codeState=s;
  $('codeMsg').textContent={ok:'代碼正確',code:'代碼不對，請再確認',net:'連不上網路，可以先考，成績會留在這台裝置等補傳',none:'老師還沒設定上傳網址，成績會先留在這台裝置'}[s];if(s==='ok'&&waiting())resend();};
/* 填好才能開始；回傳 false 就不進去 */
function ready(){
  who=null;$('msg').textContent='';if(!testing()){lastResult=null;showCard();return true;}
  const g=$('xGrade').value,c=$('xClass').value,s=$('xSeat').value,n=$('xName').value.trim();
  const miss=[[g&&c,'班級'],[s,'座號'],[n,'姓名'],[code(),'考試代碼']].filter(r=>!r[0]).map(r=>r[1]);
  if(miss.length){$('msg').textContent='還沒填：'+miss.join('、');return false;}
  if(codeState==='code'){$('msg').textContent='考試代碼不對，請再確認。';return false;}
  who={cls:g+c.replace(' ',''),seat:+s,name:n,code:code()};lastResult=null;showCard();return true;
}
function showCard(){
  const r=lastResult,q=waiting();$('card').hidden=!r;$('queue').hidden=!q;$('queueText').textContent=`這台裝置有 ${q} 筆成績還沒上傳。`;if(!r)return;
  $('cWho').textContent=r.who;$('cTotal').textContent=r.total+' 分'+(r.finished?'':'（未完成）');$('cInfo').textContent=`用時 ${r.time}｜${r.status}`;
  $('cRows').replaceChildren(...r.rows.map(i=>{const t=document.createElement('tr');[i.name,`${i.got}/${i.max}`,i.why].forEach(v=>{const d=document.createElement('td');d.textContent=v;t.append(d);});return t;}));
}
async function resend(){$('queueMsg').textContent='上傳中…';const s=await flush(code());$('queueMsg').textContent=STATUS[s];if(s==='ok'&&lastResult){lastResult.status=STATUS.ok;lastResult.ok=true;}showCard();}
$('resend').onclick=resend;$('cClose').onclick=()=>{lastResult=null;showCard();};addEventListener('online',()=>{if(waiting())resend();});
showCard();if(waiting())resend();
const choose=()=>{place=document.querySelector('input[name=place]:checked').value;};
$('desk').onclick=()=>{if(!ready())return;choose();manikin=false;audio();camera.position.set(0,1.6,.6);camera.rotation.set(-.35,0,0);begin(false);};
$('back').onclick=leave;
$('xr').onclick=async()=>{
  if(!ready())return;choose();audio();const mk=$('manikin').checked,vr=place==='plaza'&&!mk;  /* 配合假人要先看得到真的假人，一律用透視；廣場是全虛擬畫面，用一般 VR 模式，眼鏡的安全邊界才會出現 */
  try{const s=await navigator.xr.requestSession(vr?'immersive-vr':'immersive-ar',{requiredFeatures:['local-floor'],optionalFeatures:vr?['hand-tracking']:mk?['plane-detection','hand-tracking','hit-test']:['plane-detection','hand-tracking']});
    s.addEventListener('end',leave);walls=[];renderer.xr.setReferenceSpaceType('local-floor');await renderer.xr.setSession(s);manikin=mk;calib=null;begin(true);
    renderer.xr.getReferenceSpace().addEventListener('reset',()=>{if(manikin){calib=null;needCal=true;}});  /* 長按 Meta 鍵重新置中後，原本的定位就不準了 */
  }catch(e){$('msg').textContent='沒有成功進入眼鏡模式：'+e.message;}
};
(async()=>{let ok=false;try{ok=!!navigator.xr&&await navigator.xr.isSessionSupported('immersive-ar');}catch(e){/* 當作不支援 */}
  $('xr').disabled=!ok;$('state').textContent=ok?'這副眼鏡可以玩。':'這台裝置沒有透視功能。請用 Quest 3 的瀏覽器打開，或先用滑鼠預覽。';document.body.dataset.ready='1';})();
if(location.hash==='#debug')window.__xr={get gaze(){return gaze;},get exam(){return exam;},get hinted(){return hinted;},set stuck(v){stuck=v;},THREE,exit,get asking(){return asking;},RULE,tutor,arrow,shoulders,said,clips,endTut,get scan(){return scan;},jump(k){const a=aedSpot();scene.attach(aed.g);aed.g.position.copy(a.p);aed.g.quaternion.copy(a.q);aed.lid.rotation.x=-1.85;aed.g.updateMatrixWorld(true);body.setShirt(1);goStep(k);},get touches(){return touches;},get early(){return early;},get spot(){return spot;},camera,body,cab,aed,pads,panel,P,get step(){return step;},get wrongs(){return wrongs;},get walls(){return walls;},padCenter,mouse,scene,port,renderer,get plaza(){return plaza;},get calib(){return calib;},map,detect,byGaze,makeMap,finder,get cal(){return cal;},get loopN(){return loopN;},LOOP,GAP,FIND,get veil(){return veil;},pallet,pointers,gripping,setWalls(w){walls=w;readWalls=()=>{};},inRoom,tryPlace(px,pz,bx,bz){camera.position.set(px,1.6,pz);camera.updateMatrixWorld(true);setBody(V(bx,0,bz));body.g.updateMatrixWorld(true);placeCabinet();placePort();scene.updateMatrixWorld(true);}};
