/* 藍堡港口市集廣場：照急救王國第三章 ch3_market 的樣子，整個人走在裡面。只是佈景，不影響流程。
 * 攤位、公告板、花盆、船是從原畫剪下來的立牌（tools/plaza_art.py）；房子、石板地、天空、花草用程式畫成手繪風。
 * 北邊（-z）是一開始的正前方。中間半徑 5.5 公尺以內不放東西，留給玩家、傷者和路人。 */
import * as THREE from 'three';
import {bake} from './bake.js';
import {barrel,crate} from './scenery.js';
import {paint,outline} from './casualty.js';
export const PLAZA_R=3.4;  /* 玩家（滑鼠）與傷者的活動範圍 */
const mat=(color,o={})=>new THREE.MeshStandardMaterial({color,roughness:.9,...o}),two={side:THREE.DoubleSide};
function mesh(p,geo,m,x=0,y=0,z=0){const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);p.add(o);return o;}
const box=(p,w,h,d,m,x,y,z)=>mesh(p,new THREE.BoxGeometry(w,h,d),m,x,y,z),cyl=(p,a,b,h,n,m,x,y,z)=>mesh(p,new THREE.CylinderGeometry(a,b,h,n),m,x,y,z);
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,rr=(a,b)=>a+(b-a)*rnd(),pickOf=a=>a[Math.floor(rnd()*a.length)];
const tex=c=>{const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;};
function canvas(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);return c;}
const loader=new THREE.TextureLoader(),load=n=>{const t=loader.load('assets/'+n+'.webp');t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;};
const WOOD=mat('#8a5a32'),DARK=mat('#6a4425'),IRON=mat('#3a332e'),STONE=mat('#ead8b6'),STONE2=mat('#cfb78c'),LEAF=mat('#4f7f36'),CREAM=mat('#f3e4c4',two),BLUE=mat('#4a77b8',two),ORANGE=mat('#d8672f',two),YELLOW=mat('#e5ad35',two);
/* 方位：角度 0＝北（正前方），90＝東（右手邊）；物件正面朝向廣場中心 */
const at=(o,deg,r,y=0)=>{const a=deg*Math.PI/180;o.position.set(Math.sin(a)*r,y,-Math.cos(a)*r);o.rotation.y=-a;return o;};

/* 大張的圖都先用 tools/paint.js 畫好存成 assets/pz_*.webp，開啟時只要載入（當場畫會讓眼鏡吃不消） */
const sky=()=>new THREE.Mesh(new THREE.SphereGeometry(300,48,24),new THREE.MeshBasicMaterial({map:load('pz_sky'),side:THREE.BackSide,depthWrite:false}));
function seaMesh(){const t=load('pz_sea');t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(46,46);const m=new THREE.Mesh(new THREE.CircleGeometry(290,64),new THREE.MeshBasicMaterial({map:t}));m.rotation.x=-Math.PI/2;m.position.y=-1.3;return m;}
function ground(R){const m=new THREE.Mesh(new THREE.CircleGeometry(R,72),new THREE.MeshBasicMaterial({map:load('pz_ground')}));m.rotation.x=-Math.PI/2;return m;}
/* 路燈、三角旗用立體的，套手繪材質 */
function lampPost(glow){const g=new THREE.Group();cyl(g,.05,.07,2.7,10,IRON,0,1.35,0);cyl(g,.09,.09,.06,10,IRON,0,2.3,0);cyl(g,.09,.09,.06,10,IRON,0,.7,0);cyl(g,.13,.18,.3,10,IRON,0,.15,0);cyl(g,.17,.09,.06,6,IRON,0,2.7,0);cyl(g,.03,.22,.18,6,IRON,0,3.15,0);mesh(g,new THREE.SphereGeometry(.035,8,6),IRON,0,3.28,0);for(let i=0;i<6;i++){const a=i/6*6.2832;box(g,.016,.34,.016,IRON,Math.cos(a)*.135,2.9,Math.sin(a)*.135);}glow.push([g,0,2.89,0]);return g;}

export function makePlaza(){
  const g=new THREE.Group(),all=new THREE.Group(),glow=[],R=12.4;g.add(all);const put=(o,deg,r)=>{all.add(at(o,deg,r));return o;};
  /* 立牌：[圖, 角度, 距離, 寬, 圖的寬高比, 左右翻轉] */
  const CARDS=[['pl_fruit',15,7.7,5,858/548,1],['pl_pottery',57,8.3,5.6,996/952,1],['pl_fish',-96,7.7,4.5,1120/742,1],['pl_board',100,8,2,890/920,1],['pl_pottery',148,8.4,5.6,996/952,-1],['pl_fruit',-134,7.9,5,858/548,-1],
    ['pl_pot2',36.5,7.2,.8,372/435,1],['pl_pot2',84,7.5,.85,372/435,-1],['pl_pot2',88.5,7.9,.75,372/435,1],['pl_pot2',-10,7.8,.8,372/435,1],['pl_pot2',122,7.8,.8,372/435,1],['pl_pot2',171,7.4,.85,372/435,-1],['pl_pot2',205,7.6,.8,372/435,1],['pl_pot2',-117,7.4,.75,372/435,1],['pl_pot2',-160.5,7.5,.75,372/435,-1]];
  g.add(sky(),seaMesh(),ground(R));
  const maps={};for(const [n,a,r,w,k,f] of CARDS){maps[n]=maps[n]||load(n);const m=new THREE.Mesh(new THREE.PlaneGeometry(w,w/k),new THREE.MeshBasicMaterial({map:maps[n],alphaTest:.5,side:THREE.DoubleSide}));at(m,a,r,w/k/2-.03);m.scale.x=f;g.add(m);}
  const shipT=load('pl_ship');[[-33,17,11,1],[-68,27,13,-1]].forEach(([a,r,w,f])=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,w*690/1040),new THREE.MeshBasicMaterial({map:shipT,alphaTest:.5,side:THREE.DoubleSide}));at(m,a,r,w*690/1040/2-1.75);m.scale.x=f;g.add(m);});
  cyl(all,R,R,1.3,64,STONE2,0,-.66,0);

  /* 房子：三種正面輪流用，屋頂鋪藍瓦 */
  const roofT=load('pz_roof'),roofM=new THREE.MeshBasicMaterial({map:roofT,side:THREE.DoubleSide}),sideM=new THREE.MeshBasicMaterial({color:'#c9a988'}),W0=5.7;
  const KH=[5.6,6.7,5.1];  /* 三種房子的高度，和 tools/paint.js 的圖一致 */
  const mats=KH.map((_,i)=>new THREE.MeshBasicMaterial({map:load('pz_house'+i),side:THREE.DoubleSide}));
  [[8,0],[33,1],[58,2],[83,1],[108,0],[133,2],[158,1],[183,0],[208,1],[233,2]].forEach(([a,i],n)=>{const k={h:KH[i]},b=new THREE.Group(),f=mesh(b,new THREE.PlaneGeometry(W0,k.h),mats[i],0,k.h/2,0);if(n%2)f.scale.x=-1;
    [-1,1].forEach(s=>{mesh(b,new THREE.PlaneGeometry(3,k.h),sideM,s*W0/2,k.h/2,-1.5).rotation.y=s*Math.PI/2;});const r=mesh(b,new THREE.PlaneGeometry(W0+.7,2.3),roofM,0,k.h+.62,-.62);r.rotation.x=-.98;at(b,a,11.7);g.add(b);
    const e=new THREE.Group();box(e,W0+.6,.13,.2,DARK,0,k.h-.06,.2);for(let q=0;q<9;q++)box(e,.12,.12,.4,WOOD,(q-4)*.68,k.h-.19,.14);put(e,a,11.7);});

  /* 花叢：遮住房子之間的接縫 */
  const bush=[0,1,2].map(i=>new THREE.MeshBasicMaterial({map:load('pz_bush'+i),alphaTest:.5,side:THREE.DoubleSide}));
  [-5,20.5,45.5,70.5,95.5,120.5,145.5,170.5,195.5,220.5,246].forEach((a,i)=>{const w=rr(1.9,2.6),m=new THREE.Mesh(new THREE.PlaneGeometry(w,w*.667),bush[i%3]);at(m,a,10.9,w*.667/2-.12);g.add(m);});

  /* 長椅、木桶、木箱、路燈 */
  {const b=new THREE.Group();box(b,1.8,.13,.5,STONE,0,.47,0);[-1,1].forEach(s=>{box(b,.24,.34,.42,STONE2,s*.62,.24,0);box(b,.32,.08,.48,STONE,s*.62,.04,0);});put(b,188,7.9);}
  [[37,8.7],[-14,8.8],[222,8.6]].forEach(([a,r],i)=>{const b=new THREE.Group(),A=barrel();A.scale.setScalar(1.45);b.add(A);const B=crate(.5);B.position.set(.62,0,.05);B.rotation.y=.3;b.add(B);const C=barrel();C.position.set(-.58,0,.12);C.scale.setScalar(1.25);b.add(C);put(b,a,r);});
  const posts=[-26,34,84,124,172,216,-114];posts.forEach(a=>put(lampPost(glow),a,9));
  /* 三角旗：路燈之間 */
  const cols=[ORANGE,CREAM,BLUE,YELLOW];[[-26,34],[34,84],[84,124],[124,172],[172,216]].forEach(([a,b])=>{const p=x=>{const q=new THREE.Object3D();at(q,x,9,2.75);return q.position;},A=p(a),B=p(b),n=18;let pre=A;for(let i=1;i<=n;i++){const t=i/n,q=A.clone().lerp(B,t);q.y-=Math.sin(Math.PI*t)*.55;const m=pre.clone().add(q).multiplyScalar(.5),L=pre.distanceTo(q),e=Math.atan2(-(q.z-pre.z),q.x-pre.x);
      const r=box(all,L,.018,.018,DARK,m.x,m.y,m.z);r.rotation.order='YXZ';r.rotation.y=e;r.rotation.z=Math.atan2(q.y-pre.y,Math.hypot(q.x-pre.x,q.z-pre.z));const s=new THREE.Shape();s.moveTo(-.13,0);s.lineTo(.13,0);s.lineTo(rr(-.02,.02),-.31);const f=mesh(all,new THREE.ShapeGeometry(s),cols[i%4],m.x,m.y,m.z);f.rotation.order='YXZ';f.rotation.y=e;f.rotation.x=rr(-.25,.25);pre=q;}});
  /* 岸邊矮柱與繩、棧橋 */
  for(let a=-90;a<=-14;a+=7.6){const b=new THREE.Group();cyl(b,.12,.14,.85,10,WOOD,0,.42,0);cyl(b,.15,.13,.1,10,DARK,0,.87,0);cyl(b,.145,.145,.07,10,mat('#c9a96c'),0,.62,0);put(b,a,R-.4);if(a<-22){const r=new THREE.Group();box(r,1.6,.045,.045,mat('#c9a96c'),0,.58,0);put(r,a+3.8,(R-.4)*.998);}}
  const pier=new THREE.Group();for(let i=0;i<34;i++)box(pier,2.4,.09,.46,i%3?WOOD:mat('#a5713f'),0,-.12,-i*.5);for(let i=0;i<7;i++)[-1,1].forEach(s=>{cyl(pier,.12,.14,2.2,10,DARK,s*1.2,-.2,-i*2.6-.4);if(i%3===1){cyl(pier,.03,.045,1.3,8,IRON,s*1.2,1.4,-i*2.6-.4);cyl(pier,.03,.18,.14,6,IRON,s*1.2,2.33,-i*2.6-.4);glow.push([pier,s*1.2,2.1,-i*2.6-.4]);}});put(pier,-52,R+.1);
  /* 遠方的島與燈塔：畫成一長條，放在海平線上 */
  const far=load('pz_far');
  const fm=new THREE.Mesh(new THREE.CylinderGeometry(240,240,34,48,1,true,Math.PI-.26,Math.PI*.78),new THREE.MeshBasicMaterial({map:far,transparent:true,side:THREE.BackSide,depthWrite:false}));far.wrapS=THREE.RepeatWrapping;far.repeat.x=-1;fm.position.y=15.3;fm.rotation.y=0;g.add(fm);

  g.updateMatrixWorld(true);const M=new THREE.Matrix4(),I=new THREE.InstancedMesh(new THREE.CylinderGeometry(.115,.08,.33,6),new THREE.MeshBasicMaterial({color:'#ffd98a'}),glow.length);glow.forEach(([o,x,y,z],i)=>I.setMatrixAt(i,M.multiplyMatrices(o.matrixWorld,new THREE.Matrix4().makeTranslation(x,y,z))));I.frustumCulled=false;g.add(I);
  /* 燈的光暈 */
  const hal=tex(canvas(128,128,c=>{const q=c.createRadialGradient(64,64,4,64,64,64);q.addColorStop(0,'rgba(255,224,150,.85)');q.addColorStop(.4,'rgba(255,200,110,.28)');q.addColorStop(1,'rgba(255,190,90,0)');c.fillStyle=q;c.fillRect(0,0,128,128);})),hm=new THREE.SpriteMaterial({map:hal,transparent:true,depthWrite:false});
  glow.forEach(([o,x,y,z])=>{const s=new THREE.Sprite(hm);s.position.set(x,y,z).applyMatrix4(o.matrixWorld);s.scale.setScalar(.95);g.add(s);});
  const B=bake(all);B.material=paint({vertexColors:true,side:THREE.DoubleSide},.9,.22);outline(B,.011);

  /* 掛 AED 的石柱，跟著 AED 箱走；原點就是箱子背面 */
  const pillar=new THREE.Group(),y0=-1.3,pw=.66,ph=2.3;
  const pt=load('pz_pillar'),front=new THREE.MeshBasicMaterial({map:pt}),side=new THREE.MeshBasicMaterial({map:pt,color:'#cfb4a2'});pillar.add(new THREE.Mesh(new THREE.BoxGeometry(pw,ph,.54),[side,side,side,side,front,side]));pillar.children[0].position.set(0,y0+ph/2,-.28);
  const trim=new THREE.Group();pillar.add(trim);box(trim,.8,.2,.68,STONE2,0,y0+.1,-.28);box(trim,.82,.14,.7,STONE,0,y0+ph+.06,-.28);box(trim,.74,.08,.62,STONE2,0,y0+ph-.05,-.28);const tb=bake(trim);tb.material=paint({vertexColors:true},.9,.6);outline(tb,.004);
  for(let i=0;i<3;i++){const m=new THREE.Mesh(new THREE.PlaneGeometry(1.15,.77),bush[i%2]);m.position.set(0,y0+ph+.38,-.28);m.rotation.y=i*Math.PI/3;pillar.add(m);}
  return {g,pillar};
}
