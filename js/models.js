/* 立體模型：全部用程式畫，單位是公尺。 */
import * as THREE from 'three';
import {RoundedBoxGeometry} from '../vendor/RoundedBoxGeometry.js';
import {bake} from './bake.js';

const GREEN='#148a4a',DARK='#0b5a31',CREAM='#f2ead6';
const mat=(color,o={})=>new THREE.MeshStandardMaterial({color,roughness:.7,...o});
const box=(w,h,d,color,r=.008)=>new THREE.Mesh(new RoundedBoxGeometry(w,h,d,3,r),mat(color));
const add=(p,m,x=0,y=0,z=0)=>{m.position.set(x,y,z);p.add(m);return m;};

/* 看不見的感應範圍；指到時才顯示淡綠色 */
export function hitBox(parent,w,h,d,x=0,y=0,z=0){
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshBasicMaterial({color:'#5dffa5',transparent:true,opacity:.28,depthWrite:false}));
  m.position.set(x,y,z);m.visible=false;parent.add(m);return m;
}
export function canvasTex(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;
}
const rr=(g,x,y,w,h,r)=>{g.beginPath();g.roundRect(x,y,w,h,r);};

/* 愛心閃電標誌 */
function heart(g,cx,cy,s,fg,bg){
  g.fillStyle=fg;g.beginPath();g.moveTo(cx,cy+s*.8);
  g.bezierCurveTo(cx-s*1.5,cy-s*.1,cx-s*.75,cy-s*1.15,cx,cy-s*.4);
  g.bezierCurveTo(cx+s*.75,cy-s*1.15,cx+s*1.5,cy-s*.1,cx,cy+s*.8);g.fill();
  g.fillStyle=bg;g.beginPath();
  [[.12,-.42],[-.3,.12],[-.03,.12],[-.14,.56],[.3,-.04],[.04,-.04]].forEach(([x,y],i)=>g[i?'lineTo':'moveTo'](cx+x*s,cy+y*s));
  g.closePath();g.fill();
}
const logoTex=()=>canvasTex(256,256,(g,w)=>{g.fillStyle=GREEN;g.beginPath();g.arc(128,128,124,0,7);g.fill();heart(g,128,132,78,'#fff',GREEN);});

/* 人形圖示：貼片位置照第三章 AED 圖（ch3_aed_device）：畫面左上＝傷者右胸、畫面右下＝傷者左側 */
function bodyIcon(g,cx,cy,s,which){
  g.strokeStyle='#4a5563';g.lineWidth=s*.035;g.lineJoin='round';g.fillStyle='#fff';
  g.beginPath();
  [[-.13,-.62],[-.15,-.48],[-.48,-.36],[-.56,.1],[-.6,.72],[-.42,.72],[-.36,.05],[-.34,.72],[.34,.72],[.36,.05],[.42,.72],[.6,.72],[.56,.1],[.48,-.36],[.15,-.48],[.13,-.62]]
    .forEach(([x,y],i)=>g[i?'lineTo':'moveTo'](cx+x*s,cy+y*s));g.stroke();
  g.beginPath();g.ellipse(cx,cy-.8*s,.17*s,.21*s,0,0,7);g.fill();g.stroke();
  g.fillStyle=GREEN;
  if(which!=='left'){rr(g,cx-.29*s,cy-.3*s,.2*s,.27*s,.04*s);g.fill();}
  if(which!=='right'){rr(g,cx+.13*s,cy+.05*s,.2*s,.27*s,.04*s);g.fill();}
}

/* ---------- 傷者：仰躺，頭朝 -z、腳朝 +z、臉朝上；傷者右側 = -x、左側 = +x ---------- */
/* 身體橫切面：[z, 半寬, 半厚] */
const PROF=[[-.56,.055,.05],[-.535,.12,.075],[-.5,.178,.095],[-.42,.19,.108],[-.3,.18,.11],[-.15,.162,.1],[0,.165,.098],[.07,.172,.096],[.12,.12,.07]];
function prof(z){
  if(z<=PROF[0][0])return PROF[0];
  for(let i=1;i<PROF.length;i++)if(z<=PROF[i][0]){const a=PROF[i-1],b=PROF[i];let t=(z-a[0])/(b[0]-a[0]);t=t*t*(3-2*t);return [z,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];}
  return PROF[PROF.length-1];
}
/* 身體表面：th=0 是胸口正中，正值往傷者左側；out 是離皮膚的距離 */
export function surf(th,z,out=0){
  const p=(t,zz)=>{const [,w,d]=prof(zz),s=Math.sin(t),c=Math.cos(t),e=.82;
    return new THREE.Vector3(w*Math.sign(s)*Math.abs(s)**e,.11+d*Math.sign(c)*Math.abs(c)**e,zz);};
  const a=p(th,z),dt=p(th+.03,z).sub(p(th-.03,z)),dz=p(th,z+.004).sub(p(th,z-.004));
  const n=dz.cross(dt).normalize();
  return {p:a.addScaledVector(n,out),n,arc:dt.length()/.06};
}
export function shell(th0,th1,z0,z1,out,nt=28,nz=26){
  const pos=[],idx=[];
  for(let j=0;j<=nz;j++)for(let i=0;i<=nt;i++){const s=surf(th0+(th1-th0)*i/nt,z0+(z1-z0)*j/nz,out).p;pos.push(s.x,s.y,s.z);}
  for(let j=0;j<nz;j++)for(let i=0;i<nt;i++){const a=j*(nt+1)+i,b=a+1,c=a+nt+1,d=c+1;idx.push(a,c,b,b,c,d);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
/* 貼在皮膚上的貼片（跟著身體弧度彎） */
export function padOnSkin(th,z){
  const n=10,W=.095,H=.125,pos=[],uv=[],idx=[];
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const u=i/n,v=j/n,s0=surf(th,z),q=surf(th+(u-.5)*W/s0.arc,z-(v-.5)*H,.006).p;pos.push(q.x,q.y,q.z);uv.push(u,v);}
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i,b=a+1,c=a+n+1,d=c+1;idx.push(a,b,c,b,d,c);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
}
/* 離某點最近的身體表面（只看朝上與側面） */
export function nearest(local){
  let best={d:9};
  for(let z=-.52;z<=.06;z+=.02)for(let th=-1.8;th<=1.8;th+=.09){const s=surf(th,z),d=s.p.distanceTo(local);if(d<best.d)best={d,th,z,p:s.p,n:s.n};}
  return best;
}
/* ---------- AED 壁掛箱：背面在 z=0，門朝 +z ---------- */
export function makeCabinet(){
  const g=new THREE.Group(),W=.42,H=.46,D=.2,t=.02;
  add(g,box(W,H,t,DARK),0,0,t/2);add(g,box(t,H,D,GREEN),-W/2,0,D/2);add(g,box(t,H,D,GREEN),W/2,0,D/2);
  add(g,box(W+t,t,D,GREEN),0,H/2,D/2);add(g,box(W+t,t,D,GREEN),0,-H/2,D/2);
  const door=new THREE.Group();add(g,door,-W/2,0,D);
  const bar=.05;add(door,box(W,bar,.022,CREAM),W/2,H/2-bar/2);add(door,box(W,bar,.022,CREAM),W/2,-H/2+bar/2);
  add(door,box(bar,H,.022,CREAM),bar/2,0);add(door,box(bar,H,.022,CREAM),W-bar/2,0);
  const glass=new THREE.Mesh(new THREE.PlaneGeometry(W-.08,H-.08),new THREE.MeshStandardMaterial({color:'#bfe9e0',transparent:true,opacity:.18,roughness:.1,side:THREE.DoubleSide,depthWrite:false}));add(door,glass,W/2,0,0);
  add(door,box(.018,.11,.035,'#59636b'),W-.024,0,.025);
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(.36,.18),new THREE.MeshBasicMaterial({map:canvasTex(512,256,(c)=>{
    c.fillStyle=GREEN;rr(c,0,0,512,256,26);c.fill();heart(c,120,136,84,'#fff',GREEN);c.fillStyle='#fff';c.font='900 130px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('AED',350,138);})}));add(g,sign,0,H/2+.13,.03);
  const lamp=new THREE.Mesh(new THREE.SphereGeometry(.02,16,10),new THREE.MeshBasicMaterial({color:'#ff9a2e'}));add(g,lamp,.15,H/2+.03,.12);
  const doorHit=hitBox(g,W+.06,H+.06,.09,0,0,D+.02);
  bake(door);bake(g,[door]);
  return {g,door,doorHit,lamp};
}

/* ---------- AED 主機：平放，原點在底部中央，蓋子往 -z 掀 ---------- */
export function makeAed(){
  const g=new THREE.Group();
  add(g,box(.28,.075,.23,CREAM,.02),0,.0375,0);
  [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([x,z])=>add(g,box(.06,.08,.05,GREEN,.015),x*.118,.0385,z*.095));
  const handle=new THREE.Mesh(new THREE.TorusGeometry(.045,.01,10,20,Math.PI),mat('#59636b'));handle.rotation.x=Math.PI/2;add(g,handle,0,.04,.112);
  const btn=new THREE.Mesh(new THREE.CylinderGeometry(.042,.045,.014,32),mat(GREEN,{emissive:'#1fbf6a',emissiveIntensity:0}));add(g,btn,-.03,.081,.015);
  const face=new THREE.Mesh(new THREE.CircleGeometry(.036,32),new THREE.MeshBasicMaterial({map:logoTex(),transparent:true}));face.rotation.x=-Math.PI/2;add(btn,face,0,.0078,0);
  /* 電擊鈕：橘色、閃電圖示 */
  const shock=new THREE.Mesh(new THREE.CylinderGeometry(.026,.029,.014,28),mat('#e8641e',{emissive:'#ff7a1a',emissiveIntensity:0}));add(g,shock,.075,.081,.062);
  const bolt=new THREE.Mesh(new THREE.CircleGeometry(.022,28),new THREE.MeshBasicMaterial({map:canvasTex(128,128,c=>{c.fillStyle='#e8641e';c.beginPath();c.arc(64,64,62,0,7);c.fill();c.fillStyle='#fff';c.beginPath();[[74,14],[32,72],[60,72],[50,114],[96,54],[68,54]].forEach(([x,y],i)=>c[i?'lineTo':'moveTo'](x,y));c.fill();}),transparent:true}));bolt.rotation.x=-Math.PI/2;add(shock,bolt,0,.0078,0);
  const led=new THREE.Mesh(new THREE.SphereGeometry(.007,12,8),new THREE.MeshBasicMaterial({color:'#5b6168'}));add(g,led,.07,.078,-.05);
  for(let i=0;i<4;i++)add(g,box(.04,.003,.004,'#59636b',.001),.07,.076,.0+i*.012);
  const lid=new THREE.Group();add(g,lid,0,.076,-.113);
  add(lid,box(.28,.03,.23,GREEN,.014),0,.015,.115);
  const lt=new THREE.Mesh(new THREE.CircleGeometry(.07,32),new THREE.MeshBasicMaterial({map:logoTex(),transparent:true}));lt.rotation.x=-Math.PI/2;add(lid,lt,0,.0312,.115);
  const guide=new THREE.Mesh(new THREE.PlaneGeometry(.17,.19),new THREE.MeshBasicMaterial({map:canvasTex(460,512,(c,w,h)=>{c.fillStyle='#fff';c.fillRect(0,0,w,h);bodyIcon(c,w/2,h*.55,250);})}));
  guide.rotation.set(Math.PI/2,0,0);add(lid,guide,0,-.0012,.115);
  const hit=hitBox(g,.32,.15,.28,0,.06,0),powerHit=hitBox(g,.12,.05,.12,-.03,.1,.015),shockHit=hitBox(g,.08,.05,.08,.075,.1,.062);
  bake(lid);bake(g,[lid,btn,shock]);
  return {g,lid,btn,shock,led,hit,powerHit,shockHit};
}
export function makePad(which){
  const g=new THREE.Group(),tex=canvasTex(384,512,(c,w,h)=>{
    rr(c,0,0,w,h,60);c.fillStyle=GREEN;c.fill();rr(c,18,18,w-36,h-36,46);c.fillStyle='#fdfbf4';c.fill();bodyIcon(c,w/2,h*.56,215,which);});
  const m=new THREE.MeshStandardMaterial({map:tex,transparent:true,roughness:.8,side:THREE.DoubleSide});
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(.095,.125),m);g.add(mesh);
  const hit=hitBox(g,.13,.16,.05);
  return {g,mesh,mat:m,hit,which};
}

/* ---------- 開頭練習用的球和按鈕 ---------- */
export function makeTutor(){
  const ball={g:new THREE.Group()};add(ball.g,new THREE.Mesh(new THREE.SphereGeometry(.045,28,18),mat('#ff9a2e',{emissive:'#ff7a00',emissiveIntensity:.25})));ball.hit=hitBox(ball.g,.1,.1,.1);
  const push={g:new THREE.Group()};add(push.g,box(.17,.03,.17,CREAM,.014),0,-.015,0);push.btn=new THREE.Mesh(new THREE.CylinderGeometry(.045,.049,.02,32),mat(GREEN,{emissive:'#1fbf6a',emissiveIntensity:.4}));add(push.g,push.btn,0,.01,0);push.hit=hitBox(push.g,.13,.06,.13,0,.03,0);
  ball.g.visible=push.g.visible=false;return {ball,push};
}
/* 黃色箭頭：指向 +x */
export function makeArrow(){
  const sh=new THREE.Shape();[[-.075,-.02],[.01,-.02],[.01,-.055],[.085,0],[.01,.055],[.01,.02],[-.075,.02]].forEach(([x,y],i)=>sh[i?'lineTo':'moveTo'](x,y));
  const g=new THREE.Group(),geo=new THREE.ShapeGeometry(sh),m=c=>new THREE.MeshBasicMaterial({color:c,depthTest:false,transparent:true,side:THREE.DoubleSide}),b=new THREE.Mesh(geo,m('#17303a')),f=new THREE.Mesh(geo,m('#ffd34d'));
  b.scale.setScalar(1.22);b.position.x=-.003;b.renderOrder=7;f.renderOrder=8;g.add(b,f);g.visible=false;return g;
}
const F='"Noto Sans TC","Noto Sans CJK TC","PingFang TC",sans-serif';
/* 路人頭上的對話框 */
export function makeBubble(){
  const c=document.createElement('canvas');c.width=768;c.height=224;const x=c.getContext('2d'),tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,depthTest:false}));s.scale.set(1.2,.35,1);s.renderOrder=5;s.visible=false;
  return {s,set(t){x.clearRect(0,0,768,224);x.fillStyle='#fffdf5';x.strokeStyle='#2c1a14';x.lineWidth=8;rr(x,6,6,756,160,60);x.fill();x.stroke();x.beginPath();x.moveTo(350,163);x.lineTo(384,216);x.lineTo(418,163);x.fill();x.stroke();x.fillRect(352,154,64,12);
    x.fillStyle='#2c1a14';x.textAlign='center';x.textBaseline='middle';let f=62;do{x.font=`700 ${f}px ${F}`;f-=2;}while(x.measureText(t).width>690);x.fillText(t,384,88);tex.needsUpdate=true;}};
}
/* ---------- 說明板 ---------- */
export function makePanel(){
  const W=1024,H=600,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;
  const g=new THREE.Group(),mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,H/W),new THREE.MeshBasicMaterial({map:tex,transparent:true}));mesh.renderOrder=5;g.add(mesh);
  function wrap(t,max){const out=[];for(const para of t.split('\n')){let l='';for(const ch of para){if(x.measureText(l+ch).width>max&&!'，。、！？」）'.includes(ch)){out.push(l);l='';}l+=ch;}out.push(l);}return out;}
  /* checks：[文字, 做到了沒]；bar：0～1 的進度。字盡量大，放不下才縮小 */
  function set({title,body,tip,checks,bar},color='#7FD6A5'){
    x.clearRect(0,0,W,H);rr(x,6,6,W-12,H-12,44);x.fillStyle='rgba(16,27,38,.95)';x.fill();x.lineWidth=8;x.strokeStyle=color;x.stroke();x.textAlign='left';
    x.textBaseline='top';x.fillStyle=color;let s=70;do{x.font=`700 ${s}px ${F}`;s-=2;}while(x.measureText(title).width>W-100&&s>40);x.fillText(title,50,44);
    const foot=checks||bar!=null?110:0;let k=1.38,B,T;do{k-=.04;x.font=`500 ${60*k}px ${F}`;B=wrap(body,W-100);x.font=`500 ${50*k}px ${F}`;T=tip?wrap(tip,W-100):[];}while(B.length*80*k+T.length*66*k+(tip?14:0)>H-146-34-foot&&k>.6);
    let y=146;x.font=`500 ${60*k}px ${F}`;x.fillStyle='#fff';for(const l of B){x.fillText(l,50,y);y+=80*k;}
    y+=14;x.font=`500 ${50*k}px ${F}`;x.fillStyle='#ffd98a';for(const l of T){x.fillText(l,50,y);y+=66*k;}
    if(checks){const w=(W-100+20)/checks.length;x.font=`700 44px ${F}`;x.textAlign='center';x.textBaseline='middle';checks.forEach(([t,on],i)=>{rr(x,50+i*w,H-122,w-20,84,42);x.fillStyle=on?'#1f9d57':'rgba(255,255,255,.12)';x.fill();x.fillStyle=on?'#fff':'#c9d6dd';x.fillText((on?'✓ ':'')+t,50+i*w+(w-20)/2,H-79);});}
    if(bar!=null){rr(x,50,H-100,W-100,44,22);x.fillStyle='rgba(255,255,255,.15)';x.fill();if(bar>.03){rr(x,50,H-100,(W-100)*Math.min(1,bar),44,22);x.fillStyle='#2bbf74';x.fill();}}
    tex.needsUpdate=true;
  }
  const A=pill(.4,.1),B=pill(.4,.1,'#5b6672');A.set('再玩一次');B.set('結束遊戲');
  const btn=A.g,btn2=B.g;[btn,btn2].forEach((b,i)=>{b.position.set(i?.23:0,-.365,.01);b.visible=false;g.add(b);});
  const btnHit=hitBox(btn,.44,.13,.03),btn2Hit=hitBox(btn2,.44,.13,.03);
  return {g,set,btn,btnHit,btn2,btn2Hit,label:A.set};
}
/* 圓角按鈕：正面朝 +z */
function pill(w,h,color=GREEN){
  const c=document.createElement('canvas');c.width=512;c.height=Math.round(512*h/w);const x=c.getContext('2d'),t=new THREE.CanvasTexture(c),H=c.height;t.colorSpace=THREE.SRGBColorSpace;
  const g=new THREE.Group(),m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,transparent:true}));m.renderOrder=6;g.add(m);
  return {g,set(s){x.clearRect(0,0,512,H);rr(x,4,4,504,H-8,H/2-4);x.fillStyle=color;x.fill();x.lineWidth=5;x.strokeStyle='rgba(255,255,255,.55)';x.stroke();x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';let f=H*.5;do{x.font=`700 ${f}px ${F}`;f-=2;}while(x.measureText(s).width>450);x.fillText(s,256,H/2+3);t.needsUpdate=true;}};
}
/* 離開：手腕旁的小按鈕，和「要結束嗎？」的確認畫面 */
export function makeExit(){
  const tag=pill(.13,.045,'#b8492f');tag.set('離開');const tagHit=hitBox(tag.g,.13,.05,.03);
  const g=new THREE.Group(),bg=new THREE.Mesh(new THREE.PlaneGeometry(.58,.34),new THREE.MeshBasicMaterial({transparent:true,map:canvasTex(1024,600,c=>{rr(c,6,6,1012,588,50);c.fillStyle='rgba(16,27,38,.97)';c.fill();c.lineWidth=8;c.strokeStyle='#ffd34d';c.stroke();c.textAlign='center';c.fillStyle='#ffd98a';c.font=`700 92px ${F}`;c.fillText('要結束嗎？',512,150);c.fillStyle='#fff';c.font=`500 50px ${F}`;c.fillText('結束後會回到開始畫面，這次的進度不會保留。',512,260,940);})}));bg.renderOrder=5;g.add(bg);
  const yes=pill(.24,.08,'#b8492f'),no=pill(.24,.08);yes.set('結束');no.set('繼續玩');[yes,no].forEach((b,i)=>{b.g.position.set(i?.135:-.135,-.09,.01);g.add(b.g);});
  g.visible=tag.g.visible=false;return {tag,tagHit,g,yes:yes.g,no:no.g,yesHit:hitBox(yes.g,.25,.09,.03),noHit:hitBox(no.g,.25,.09,.03)};
}
