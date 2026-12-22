/* 立體模型：全部用程式畫，單位是公尺。 */
import * as THREE from 'three';
import {RoundedBoxGeometry} from '../vendor/RoundedBoxGeometry.js';
import {bake} from './bake.js';

const GREEN='#148a4a',DARK='#0b5a31',CREAM='#f2ead6',SKIN='#d9a27c';
const mat=(color,o={})=>new THREE.MeshStandardMaterial({color,roughness:.7,...o});
const box=(w,h,d,color,r=.008)=>new THREE.Mesh(new RoundedBoxGeometry(w,h,d,3,r),mat(color));
const add=(p,m,x=0,y=0,z=0)=>{m.position.set(x,y,z);p.add(m);return m;};

/* 看不見的感應範圍；指到時才顯示淡綠色 */
export function hitBox(parent,w,h,d,x=0,y=0,z=0){
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshBasicMaterial({color:'#5dffa5',transparent:true,opacity:.28,depthWrite:false}));
  m.position.set(x,y,z);m.visible=false;parent.add(m);return m;
}
function canvasTex(w,h,draw){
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
function shell(th0,th1,z0,z1,out,nt=28,nz=26){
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
const limb=(r0,r1,a,b,color)=>{
  const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),g=new THREE.Group(),L=A.distanceTo(B);
  const m=new THREE.Mesh(new THREE.CylinderGeometry(r1,r0,L,18),mat(color));m.position.copy(A).lerp(B,.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),B.clone().sub(A).normalize());g.add(m);
  [[A,r0],[B,r1]].forEach(([p,r])=>{const s=new THREE.Mesh(new THREE.SphereGeometry(r,18,12),mat(color));s.position.copy(p);g.add(s);});return g;
};
export function makeCasualty(){
  const g=new THREE.Group(),NAVY='#3c5878',PANTS='#6b6a4c',BOOT='#2c3440';
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(1.25,2.15),new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,
    map:canvasTex(128,256,(c,w,h)=>{c.scale(1,2);const r=c.createRadialGradient(64,64,10,64,64,62);r.addColorStop(0,'rgba(0,0,0,.5)');r.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=r;c.fillRect(0,0,128,128);})}));
  shadow.rotation.x=-Math.PI/2;add(g,shadow,0,.004,.08);
  const torso=new THREE.Mesh(shell(-Math.PI,Math.PI,-.56,.12,0,48,34),mat(SKIN));g.add(torso);
  [-1,1].forEach(s=>{const c=new THREE.CatmullRomCurve3([.1,.3,.5,.7].map((t,i)=>surf(s*t,-.487-i*.003,-.003).p));g.add(new THREE.Mesh(new THREE.TubeGeometry(c,16,.007,8),mat('#d39a74')));});   /* 鎖骨 */
  /* 頭 */
  g.add(limb(.055,.055,[0,.11,-.54],[0,.115,-.63],SKIN));
  const head=new THREE.Mesh(new THREE.SphereGeometry(.1,32,24),mat(SKIN));head.scale.set(.8,.98,1.15);add(g,head,0,.115,-.72);
  const band=new THREE.Mesh(new THREE.SphereGeometry(.104,32,16,0,Math.PI*2,0,1.15),mat(NAVY));band.scale.set(.82,1.12,1);band.rotation.x=-Math.PI/2;add(g,band,0,.115,-.722);
  const nose=new THREE.Mesh(new THREE.SphereGeometry(.014,12,8),mat('#cf9670'));nose.scale.set(1,1.2,1.6);add(g,nose,0,.213,-.7);
  const line=(x,z,w,c)=>{const m=box(w,.004,.006,c,.002);add(g,m,x,.2,z);return m;};
  line(-.03,-.728,.03,'#4b3428').rotation.z=.32;line(.03,-.728,.03,'#4b3428').rotation.z=-.32;add(g,box(.04,.004,.006,'#9b5b4a',.002),0,.205,-.665);
  const ear=s=>{const m=new THREE.Mesh(new THREE.SphereGeometry(.02,12,8),mat('#cf9670'));m.scale.set(.5,1,1.3);add(g,m,s*.08,.11,-.71);};ear(1);ear(-1);
  /* 手腳：手臂往外張，才貼得到側邊 */
  [-1,1].forEach(s=>{
    g.add(limb(.055,.046,[s*.195,.09,-.47],[s*.36,.06,-.23],NAVY));
    g.add(limb(.042,.03,[s*.36,.055,-.23],[s*.45,.045,.01],SKIN));
    const hand=new THREE.Mesh(new THREE.SphereGeometry(.045,16,10),mat(SKIN));hand.scale.set(.85,.5,1.5);hand.rotation.y=s*.35;add(g,hand,s*.475,.035,.075);
    g.add(limb(.088,.064,[s*.09,.1,.08],[s*.12,.08,.5],PANTS));g.add(limb(.062,.05,[s*.12,.075,.5],[s*.14,.065,.86],BOOT));
    const foot=box(.09,.2,.09,BOOT,.035);foot.rotation.z=-s*.3;add(g,foot,s*.155,.11,.92);
  });
  const hip=new THREE.Mesh(shell(-Math.PI,Math.PI,-.06,.12,.006,40,10),mat(PANTS));g.add(hip);
  g.add(new THREE.Mesh(shell(-Math.PI,Math.PI,-.065,-.035,.015,40,3),mat('#7a5a38')));
  /* 上衣：左右兩片，打開時往兩側收 */
  const sm=mat(NAVY,{side:THREE.DoubleSide}),half=[-1,1].map(()=>{const m=new THREE.Mesh(new THREE.BufferGeometry(),sm);g.add(m);return m;});
  const trim=[-1,1].map(()=>{const m=new THREE.Mesh(new THREE.BufferGeometry(),mat(CREAM,{side:THREE.DoubleSide}));g.add(m);return m;});
  function setShirt(k){[-1,1].forEach((s,i)=>{
    const a=.02+k*1.95,b=Math.PI;[half[i],trim[i]].forEach(m=>m.geometry.dispose());
    half[i].geometry=shell(Math.min(s*a,s*b),Math.max(s*a,s*b),-.535,-.04,.012);
    trim[i].geometry=shell(Math.min(s*a,s*(a+.09)),Math.max(s*a,s*(a+.09)),-.535,-.04,.015,4);});}
  setShirt(0);
  const shirtHit=hitBox(g,.4,.12,.5,0,.2,-.29);
  /* 正確位置：依第三章 AED 貼片圖示 */
  const targets={right:{th:-.42,z:-.4},left:{th:1.2,z:-.27}},hints={};
  for(const k in targets){const m=new THREE.Mesh(padOnSkin(targets[k].th,targets[k].z),new THREE.MeshBasicMaterial({color:'#2bff93',transparent:true,opacity:.45,depthWrite:false}));m.visible=false;g.add(m);hints[k]=m;}
  bake(g,[torso,...half,...trim]);
  return {g,torso,setShirt,shirtHit,targets,hints};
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
  const led=new THREE.Mesh(new THREE.SphereGeometry(.007,12,8),new THREE.MeshBasicMaterial({color:'#5b6168'}));add(g,led,.07,.078,-.05);
  for(let i=0;i<4;i++)add(g,box(.04,.003,.004,'#59636b',.001),.07,.076,.0+i*.012);
  const lid=new THREE.Group();add(g,lid,0,.076,-.113);
  add(lid,box(.28,.03,.23,GREEN,.014),0,.015,.115);
  const lt=new THREE.Mesh(new THREE.CircleGeometry(.07,32),new THREE.MeshBasicMaterial({map:logoTex(),transparent:true}));lt.rotation.x=-Math.PI/2;add(lid,lt,0,.0312,.115);
  const guide=new THREE.Mesh(new THREE.PlaneGeometry(.17,.19),new THREE.MeshBasicMaterial({map:canvasTex(460,512,(c,w,h)=>{c.fillStyle='#fff';c.fillRect(0,0,w,h);bodyIcon(c,w/2,h*.55,250);})}));
  guide.rotation.set(Math.PI/2,0,0);add(lid,guide,0,-.0012,.115);
  const hit=hitBox(g,.32,.15,.28,0,.06,0),powerHit=hitBox(g,.12,.05,.12,-.03,.1,.015);
  bake(lid);bake(g,[lid,btn]);
  return {g,lid,btn,led,hit,powerHit};
}
export function makePad(which){
  const g=new THREE.Group(),tex=canvasTex(384,512,(c,w,h)=>{
    rr(c,0,0,w,h,60);c.fillStyle=GREEN;c.fill();rr(c,18,18,w-36,h-36,46);c.fillStyle='#fdfbf4';c.fill();bodyIcon(c,w/2,h*.56,215,which);});
  const m=new THREE.MeshStandardMaterial({map:tex,transparent:true,roughness:.8,side:THREE.DoubleSide});
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(.095,.125),m);g.add(mesh);
  const hit=hitBox(g,.13,.16,.05);
  return {g,mesh,mat:m,hit,which};
}

/* ---------- 說明板 ---------- */
export function makePanel(){
  const W=1024,H=560,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;
  const g=new THREE.Group(),mesh=new THREE.Mesh(new THREE.PlaneGeometry(.84,.84*H/W),new THREE.MeshBasicMaterial({map:tex,transparent:true}));mesh.renderOrder=5;g.add(mesh);
  const F='"Noto Sans TC","Noto Sans CJK TC","PingFang TC",sans-serif';
  function wrap(t,max){const out=[];for(const para of t.split('\n')){let l='';for(const ch of para){if(x.measureText(l+ch).width>max&&!'，。、！？」）'.includes(ch)){out.push(l);l='';}l+=ch;}out.push(l);}return out;}
  function set({title,body,tip},color='#7FD6A5'){
    x.clearRect(0,0,W,H);rr(x,6,6,W-12,H-12,44);x.fillStyle='rgba(16,27,38,.93)';x.fill();x.lineWidth=8;x.strokeStyle=color;x.stroke();
    x.textBaseline='top';x.fillStyle=color;let s=60;do{x.font=`700 ${s}px ${F}`;s-=2;}while(x.measureText(title).width>W-120&&s>40);x.fillText(title,60,56);
    let y=160;x.font=`500 48px ${F}`;x.fillStyle='#fff';for(const l of wrap(body,W-120)){x.fillText(l,60,y);y+=70;}
    if(tip){y+=14;x.font=`500 40px ${F}`;x.fillStyle='#ffd98a';for(const l of wrap(tip,W-120)){x.fillText(l,60,y);y+=56;}}
    tex.needsUpdate=true;
  }
  const btn=new THREE.Group(),bt=canvasTex(512,128,(b)=>{rr(b,4,4,504,120,60);b.fillStyle=GREEN;b.fill();b.fillStyle='#fff';b.font=`700 58px ${F}`;b.textAlign='center';b.textBaseline='middle';b.fillText('再玩一次',256,66);});
  btn.add(new THREE.Mesh(new THREE.PlaneGeometry(.34,.085),new THREE.MeshBasicMaterial({map:bt,transparent:true})));btn.position.set(0,-.29,.01);btn.visible=false;g.add(btn);
  const btnHit=hitBox(btn,.38,.12,.03);
  return {g,set,btn,btnHit};
}
