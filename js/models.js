/* 立體模型：全部用程式畫，單位是公尺。 */
import * as THREE from 'three';
import {RoundedBoxGeometry} from '../vendor/RoundedBoxGeometry.js';
import {bake} from './bake.js';

const GREEN='#148a4a',CREAM='#f2ead6',IVORY='#f1eee4',RED='#b5202e',NAVY='#26324a',SLATE='#5c7589';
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
/* 紅色 AED 袋子上的標誌 */
const bagTex=()=>canvasTex(384,320,(g,w,h)=>{g.fillStyle=RED;g.fillRect(0,0,w,h);g.fillStyle='#fff';g.font='900 74px sans-serif';g.textAlign='center';g.fillText('AED',w/2,82);heart(g,w/2,202,92,'#fff',RED);});
/* 人形圖示：貼片位置照第三章 AED 圖（ch3_aed_device）：畫面左上＝傷者右胸、畫面右下＝傷者左側 */
function bodyIcon(g,cx,cy,s,which,skin='#fff',pad='#4a5563'){
  g.strokeStyle='#4a5563';g.lineWidth=s*.035;g.lineJoin='round';g.fillStyle=skin;
  g.beginPath();
  [[-.13,-.62],[-.15,-.48],[-.48,-.36],[-.56,.1],[-.6,.72],[-.42,.72],[-.36,.05],[-.34,.72],[.34,.72],[.36,.05],[.42,.72],[.6,.72],[.56,.1],[.48,-.36],[.15,-.48],[.13,-.62]]
    .forEach(([x,y],i)=>g[i?'lineTo':'moveTo'](cx+x*s,cy+y*s));g.stroke();
  g.beginPath();g.ellipse(cx,cy-.8*s,.17*s,.21*s,0,0,7);g.fill();g.stroke();
  g.fillStyle=pad;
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
/* ---------- AED 壁掛箱：背面在 z=0，門朝 +z。照學校的箱子（米白色、紅字），不放廠牌、電話和 QR code ---------- */
export function makeCabinet(){
  const g=new THREE.Group(),W=.42,H=.46,D=.2,t=.02,F0='"Noto Sans TC","PingFang TC",sans-serif';
  add(g,box(W,H,t,'#cfcabd'),0,0,t/2);add(g,box(t,H,D,IVORY),-W/2,0,D/2);add(g,box(t,H,D,IVORY),W/2,0,D/2);
  add(g,box(W+t,t,D,IVORY),0,H/2,D/2);add(g,box(W+t,t,D,IVORY),0,-H/2,D/2);
  const door=new THREE.Group();add(g,door,-W/2,0,D);const up=.105,low=.06,side=.045;
  add(door,box(W,up,.022,IVORY),W/2,H/2-up/2);add(door,box(W,low,.022,IVORY),W/2,-H/2+low/2);add(door,box(side,H,.022,IVORY),side/2,0);add(door,box(side,H,.022,IVORY),W-side/2,0);
  const glass=new THREE.Mesh(new THREE.PlaneGeometry(W-side*2,H-up-low),new THREE.MeshStandardMaterial({color:'#9fb4b8',transparent:true,opacity:.16,roughness:.1,side:THREE.DoubleSide,depthWrite:false}));add(door,glass,W/2,(low-up)/2,0);
  const plane=(p,w,h,tex)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tex,transparent:true}));p.add(m);return m;};
  plane(door,W,up,canvasTex(1024,256,c=>{c.fillStyle=RED;c.textAlign='center';c.font=`900 60px ${F0}`;c.fillText('AED',112,72);heart(c,112,160,66,RED,IVORY);c.textAlign='left';c.font=`700 82px ${F0}`;c.fillText('自動體外心臟去顫器',222,128,760);c.font='600 46px sans-serif';c.fillText('Automated External Defibrillator',224,196,756);})).position.set(W/2,H/2-up/2,.0125);
  add(door,box(.018,.11,.03,'#d9d2bd'),W-.022,0,.02);
  [-1,1].forEach(s=>{const m=plane(g,D-.03,H-.05,canvasTex(256,640,c=>{c.fillStyle=RED;c.textAlign='center';c.font=`900 58px ${F0}`;c.fillText('AED',128,60);heart(c,128,132,62,RED,IVORY);c.font=`700 44px ${F0}`;[...'自動體外心臟去顫器'].forEach((k,i)=>c.fillText(k,128,250+i*46));}));m.position.set(s*(W/2+.0112),0,D/2);m.rotation.y=s*Math.PI/2;});
  /* 牆上伸出來的紅色側牌：兩面都有字，圓的那一端朝外 */
  [-1,1].forEach(s=>{const m=plane(g,.3,.17,canvasTex(600,340,(c,w,h)=>{const wall=s>0?w:0,X=v=>s>0?w-v:v;c.beginPath();c.moveTo(wall,0);c.lineTo(X(430),0);c.arc(X(430),170,170,-Math.PI/2,Math.PI/2,s>0);c.lineTo(wall,h);c.closePath();c.fillStyle='#fff';c.fill();
      c.beginPath();c.moveTo(wall,14);c.lineTo(X(430),14);c.arc(X(430),170,156,-Math.PI/2,Math.PI/2,s>0);c.lineTo(wall,h-14);c.closePath();c.fillStyle='#c4141f';c.fill();c.fillStyle='#fff';c.textAlign='center';c.font='900 64px sans-serif';c.fillText('AED',X(455),100);heart(c,X(455),190,82,'#fff','#c4141f');
      c.font=`700 60px ${F0}`;c.fillText('自動體外',X(190),160,300);c.fillText('心臟去顫器',X(190),232,300);}));m.position.set(s*.002,H/2+.16,.15);m.rotation.y=s*Math.PI/2;});
  const lamp=new THREE.Mesh(new THREE.SphereGeometry(.02,16,10),new THREE.MeshBasicMaterial({color:'#ff9a2e'}));add(g,lamp,.15,H/2+.03,.12);
  const doorHit=hitBox(g,W+.06,H+.06,.09,0,0,D+.02);
  bake(door);bake(g,[door]);
  return {g,door,doorHit,lamp};
}

/* ---------- AED 主機：平放，原點在底部中央，袋子的蓋子往 -z 掀 ----------
 * 照學校的訓練機：深藍灰機身、黃色圖示面板、1 綠色電源、2 貼片圖、3 橙色電擊鈕；貼片放在灰盒裡 */
export const KEYS={power:{x:.1,z:-.066},shock:{x:.1,z:.066}};
export function makeAed(){
  const g=new THREE.Group(),K=KEYS;
  add(g,box(.29,.05,.24,NAVY,.016),0,.025,0);add(g,box(.27,.05,.22,SLATE,.02),0,.0505,0);
  const top=new THREE.Mesh(new THREE.PlaneGeometry(.258,.208),new THREE.MeshStandardMaterial({roughness:.7,map:canvasTex(1032,832,(c,w,h)=>{
    c.fillStyle=SLATE;c.fillRect(0,0,w,h);rr(c,0,0,w,740,60);c.fillStyle='#2f3d55';c.fill();rr(c,210,120,470,560,46);c.fillStyle='#f3df1d';c.fill();bodyIcon(c,430,430,250,undefined,'#f3df1d');
    c.fillStyle='#2b5f9e';c.beginPath();c.arc(610,205,40,0,7);c.fill();c.fillStyle='#fff';c.font='700 56px serif';c.textAlign='center';c.textBaseline='middle';c.fillText('i',610,208);
    c.font='900 92px sans-serif';c.fillText('1',772,416-66*4);c.fillText('2',772,416);c.fillText('3',772,416+66*4);c.font='700 30px sans-serif';c.fillText('ON/OFF',880,34);})}));top.rotation.x=-Math.PI/2;add(g,top,0,.0763,0);
  const handle=new THREE.Mesh(new THREE.TorusGeometry(.045,.01,10,20,Math.PI),mat('#20283a'));handle.rotation.x=Math.PI/2;add(g,handle,0,.035,.117);
  const key=(k,r,color,draw)=>{const b=new THREE.Mesh(new THREE.CylinderGeometry(r,r+.003,.014,32),mat(color,{emissive:color,emissiveIntensity:0}));add(g,b,k.x,.081,k.z);
    const f=new THREE.Mesh(new THREE.CircleGeometry(r*.86,32),new THREE.MeshBasicMaterial({map:canvasTex(128,128,c=>{c.fillStyle=color;c.beginPath();c.arc(64,64,62,0,7);c.fill();c.strokeStyle=c.fillStyle='#fff';draw(c);}),transparent:true}));f.rotation.x=-Math.PI/2;add(b,f,0,.0078,0);return b;};
  const btn=key(K.power,.025,'#1fa765',c=>{c.lineWidth=10;c.lineCap='round';c.beginPath();c.arc(64,68,28,-.95,Math.PI+.95);c.stroke();c.beginPath();c.moveTo(64,26);c.lineTo(64,62);c.stroke();});
  const shock=key(K.shock,.027,'#ee6a1f',c=>{c.beginPath();[[74,14],[32,72],[60,72],[50,114],[96,54],[68,54]].forEach(([x,y],i)=>c[i?'lineTo':'moveTo'](x,y));c.fill();});
  const led=new THREE.Mesh(new THREE.SphereGeometry(.004,12,8),new THREE.MeshBasicMaterial({color:'#5b6168'}));add(g,led,.123,.0775,-.095);
  const lid=new THREE.Group();add(g,lid,0,.076,-.118);add(lid,box(.29,.028,.24,RED,.013),0,.015,.118);
  const lt=new THREE.Mesh(new THREE.PlaneGeometry(.21,.175),new THREE.MeshBasicMaterial({map:bagTex()}));lt.rotation.x=-Math.PI/2;add(lid,lt,0,.0296,.118);
  const inside=new THREE.Mesh(new THREE.PlaneGeometry(.265,.215),mat(NAVY));inside.rotation.x=Math.PI/2;add(lid,inside,0,.0004,.118);
  /* 灰色貼片盒：打開攤平在機器前面，兩格各放一片 */
  const tray=new THREE.Group();tray.rotation.x=.25;add(g,tray,0,.03,.2);[-1,1].forEach(s=>{add(tray,box(.122,.018,.152,'#8d9499',.012),s*.0645,-.004,0);add(tray,box(.104,.004,.134,'#6d757b',.008),s*.0645,.0055,0);});tray.visible=false;
  const hit=hitBox(g,.32,.15,.28,0,.06,0),powerHit=hitBox(g,.075,.05,.08,K.power.x,.1,K.power.z),shockHit=hitBox(g,.075,.05,.08,K.shock.x,.1,K.shock.z);
  bake(lid);bake(tray);bake(g,[lid,btn,shock,tray]);
  return {g,lid,btn,shock,led,tray,hit,powerHit,shockHit};
}
/* 白色貼片：上面的圖畫出要貼的位置（虛線框＋紅箭頭） */
export function makePad(which){
  const g=new THREE.Group(),tex=canvasTex(384,512,(c,w,h)=>{
    rr(c,3,3,w-6,h-6,120);c.fillStyle='#fdfcf8';c.fill();c.lineWidth=6;c.strokeStyle='#c9c6bd';c.stroke();c.save();c.clip();c.fillStyle='#c62845';c.fillRect(0,h-92,w,92);c.restore();
    const cy=h*.5,s=205,r=which==='right';bodyIcon(c,w/2,cy,s,which);const x=w/2+(r?-.19:.23)*s,y=cy+(r?-.165:.185)*s;c.setLineDash([12,9]);c.lineWidth=5;c.strokeStyle='#d3203c';rr(c,x-.17*s,y-.21*s,.34*s,.42*s,20);c.stroke();c.setLineDash([]);
    const d=r?1:-1,e=x-d*.24*s;c.fillStyle='#d3203c';c.beginPath();[[0,0],[-34,-26],[-34,-10],[-74,-10],[-74,10],[-34,10],[-34,26]].forEach(([a,b],i)=>c[i?'lineTo':'moveTo'](e+a*d,y+b));c.fill();});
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
  /* 考試成績單 */
  function score({who,total,rows,time,status,ok}){
    const fit=(t,max,s,w=700)=>{do{x.font=`${w} ${s}px ${F}`;s-=1;}while(x.measureText(t).width>max&&s>15);};
    x.clearRect(0,0,W,H);rr(x,6,6,W-12,H-12,44);x.fillStyle='rgba(16,27,38,.97)';x.fill();x.lineWidth=8;x.strokeStyle='#7FD6A5';x.stroke();x.textBaseline='middle';x.textAlign='left';
    x.fillStyle='#fff';fit(who,600,42);x.fillText(who,44,62);x.textAlign='right';x.fillStyle='#ffd98a';x.font=`700 66px ${F}`;x.fillText(`${total} 分`,W-44,64);
    rows.forEach((r,i)=>{const X=44+(i>5?478:0),y=118+(i%6)*68,c=r.got===r.max?'#7FD6A5':r.got?'#ffd98a':'#ff9d8a';rr(x,X,y,458,60,14);x.fillStyle='rgba(255,255,255,.07)';x.fill();
      x.textAlign='left';x.fillStyle='#fff';fit(r.name,330,29);x.fillText(r.name,X+14,y+(r.why?20:30));if(r.why){x.fillStyle='#ffc9b8';fit(r.why,345,21,500);x.fillText(r.why,X+14,y+45);}
      x.textAlign='right';x.fillStyle=c;x.font=`700 30px ${F}`;x.fillText(`${r.got}/${r.max}`,X+444,y+30);});
    x.textAlign='left';x.fillStyle='#c9d6dd';fit('用時 '+time+'｜壓胸與喊話沒有列入評分',560,23,500);x.fillText('用時 '+time+'｜壓胸與喊話沒有列入評分',44,556);x.textAlign='right';x.fillStyle=ok?'#7FD6A5':'#ffc27d';fit(status,370,23);x.fillText(status,W-44,556);x.textAlign='left';
    tex.needsUpdate=true;
  }
  const A=pill(.4,.1),B=pill(.4,.1,'#5b6672');A.set('再玩一次');B.set('結束遊戲');
  const btn=A.g,btn2=B.g;[btn,btn2].forEach((b,i)=>{b.position.set(i?.23:0,-.365,.01);b.visible=false;g.add(b);});
  const btnHit=hitBox(btn,.44,.13,.03),btn2Hit=hitBox(btn2,.44,.13,.03);
  return {g,set,score,btn,btnHit,btn2,btn2Hit,label:A.set};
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
/* 假人定位：地板格線、變綠的格子，和三顆按鈕 */
export function makeFinder(){
  const grid=new THREE.Mesh(new THREE.PlaneGeometry(4,4).rotateX(-Math.PI/2),new THREE.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:'varying vec3 w;varying vec2 q;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;q=position.xz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader:'varying vec3 w;varying vec2 q;float l(float s,float t){vec2 a=abs(fract(w.xz/s-.5)-.5)*s,f=fwidth(w.xz);vec2 k=1.-smoothstep(vec2(t),vec2(t)+f*1.2,a);return max(k.x,k.y);}void main(){float a=max(l(.1,.0008)*.45,l(.5,.0022)*.95)*(1.-smoothstep(1.2,2.,length(q)));gl_FragColor=vec4(.55,1.,.82,a);}'}));grid.renderOrder=1;
  const MAX=1200,tiles=new THREE.InstancedMesh(new THREE.BoxGeometry(.044,.004,.044),new THREE.MeshBasicMaterial({color:'#2bff93',transparent:true,opacity:.7,depthWrite:false,depthTest:false}),MAX);tiles.frustumCulled=false;tiles.renderOrder=4;tiles.count=0;
  const g=new THREE.Group();g.add(grid,tiles);g.visible=false;const M=new THREE.Matrix4();
  const board=new THREE.Group(),names=[['swap','頭腳對調','#3c6e9e'],['ok','對準了',GREEN],['again','重新找','#5b6672']],keys={};names.forEach(([k,t,c],i)=>{const p=pill(.17,.065,c);p.set(t);p.g.position.x=(i-1)*.185;board.add(p.g);keys[k]={g:p.g,hit:hitBox(p.g,.175,.075,.03)};});board.visible=false;
  return {g,grid,tiles,board,keys,show(cells,size){let n=0;for(const c of cells){if(n>=MAX)break;tiles.setMatrixAt(n++,M.makeTranslation(c.x*size,c.y+.006,c.z*size));}tiles.count=n;tiles.instanceMatrix.needsUpdate=true;}};
}
