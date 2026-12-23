/* 藍堡港口市集廣場：照急救王國第三章 ch3_market 的樣子做成立體的，整個人走在裡面。只是佈景，不影響流程。
 * 北邊（-z）是一開始的正前方。中間半徑 5.5 公尺以內不放東西，留給玩家、傷者和路人。 */
import * as THREE from 'three';
import {bake} from './bake.js';
import {barrel,crate,fruit} from './scenery.js';
export const PLAZA_R=3.4;  /* 玩家（滑鼠）與傷者的活動範圍 */
const mat=(color,o={})=>new THREE.MeshStandardMaterial({color,roughness:.9,...o}),two={side:THREE.DoubleSide};
function mesh(p,geo,m,x=0,y=0,z=0){const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);p.add(o);return o;}
const box=(p,w,h,d,m,x,y,z)=>mesh(p,new THREE.BoxGeometry(w,h,d),m,x,y,z),cyl=(p,a,b,h,n,m,x,y,z)=>mesh(p,new THREE.CylinderGeometry(a,b,h,n),m,x,y,z);
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,pickOf=a=>a[Math.floor(rnd()*a.length)];
function canvas(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;}
const WOOD=mat('#8a5a32'),DARK=mat('#5f3b20'),IRON=mat('#33302d'),STONE=mat('#e4d6bb'),STONE2=mat('#cdbb99'),LEAF=mat('#4f8a3a'),LEAF2=mat('#6ea347'),CREAM=mat('#f3e8cf',two),BLUE=mat('#3f6fb8',two),ORANGE=mat('#d9693a',two),RED=mat('#b9402f',two);
/* 方位：角度 0＝北（正前方），90＝東（右手邊）；物件正面朝向廣場中心 */
const at=(o,deg,r,y=0)=>{const a=deg*Math.PI/180;o.position.set(Math.sin(a)*r,y,-Math.cos(a)*r);o.rotation.y=-a;return o;};

function sky(){
  const t=canvas(2048,1024,c=>{const g=c.createLinearGradient(0,0,0,540);g.addColorStop(0,'#2f7fd0');g.addColorStop(.6,'#79bdf0');g.addColorStop(1,'#d8eefb');c.fillStyle=g;c.fillRect(0,0,2048,1024);
    for(let i=0;i<16;i++){const x=rnd()*2048,y=330+rnd()*140,s=.5+rnd()*.8;for(let k=0;k<16;k++){const a=x+(rnd()-.5)*190*s,b=y-rnd()*42*s,r=(16+rnd()*30)*s;[-2048,0,2048].forEach(o=>{const q=c.createRadialGradient(a+o,b,0,a+o,b,r);q.addColorStop(0,'rgba(255,255,255,.75)');q.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=q;c.fillRect(a+o-r,b-r,r*2,r*2);});}}});
  return new THREE.Mesh(new THREE.SphereGeometry(300,40,20),new THREE.MeshBasicMaterial({map:t,side:THREE.BackSide,depthWrite:false}));
}
/* 石板：中間一圈一圈，外面越來越大塊 */
function ground(R){
  const S=2048,k=S/2/R,t=canvas(S,S,c=>{c.fillStyle='#b9a27c';c.fillRect(0,0,S,S);c.translate(S/2,S/2);let r=0,i=0;
    while(r<R*1.02){const w=r<3?.3:.42,n=Math.max(1,Math.round(2*Math.PI*(r+w/2)/(w*1.45))),off=(i%2)*.5+rnd()*.2;
      for(let j=0;j<n;j++){const a0=(j+off)/n*Math.PI*2,a1=(j+1+off)/n*Math.PI*2,g=.018/(r+w),l=70+rnd()*11;c.fillStyle=`hsl(${34+rnd()*8},${32+rnd()*14}%,${l}%)`;
        c.beginPath();c.arc(0,0,(r+w-.02)*k,a0+g,a1-g);c.arc(0,0,(r+.015)*k,a1-g,a0+g,true);c.closePath();c.fill();}
      r+=w;i++;}});
  const m=new THREE.Mesh(new THREE.CircleGeometry(R,64),new THREE.MeshStandardMaterial({map:t,roughness:.95}));m.rotation.x=-Math.PI/2;return m;
}
const stoneTex=()=>{const t=canvas(512,512,c=>{c.fillStyle='#c9b893';c.fillRect(0,0,512,512);for(let y=0,i=0;y<512;y+=64,i++){let x=i%2?-50:0;while(x<512){const w=64+Math.floor(rnd()*3)*24;c.fillStyle=`hsl(${38+rnd()*6},${34+rnd()*12}%,${82+rnd()*8}%)`;c.fillRect(x+2,y+2,w-4,60);x+=w;}}});t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;};

function flowers(p,x,y,z,s=1){const pal=[mat('#f4f1ea'),mat('#d9527a'),mat('#e8892b')];const far=s<.7;  /* 遠處窗台用少一點的面 */
  for(let i=0;i<(far?2:5);i++)mesh(p,new THREE.IcosahedronGeometry((far?.2:.15)*s,1),i%2?LEAF:LEAF2,x+(rnd()-.5)*.3*s,y+rnd()*.12*s,z+(rnd()-.5)*.3*s);
  const m=pickOf(pal);for(let i=0;i<(far?6:11);i++){const a=rnd()*6.3,r=.24*s*Math.sqrt(rnd());mesh(p,new THREE.IcosahedronGeometry(.035*s,0),m,x+Math.cos(a)*r,y+(.2-r*.25+rnd()*.05)*s,z+Math.sin(a)*r);}}
function pot(p,x,z,s=1){cyl(p,.24*s,.17*s,.34*s,14,mat('#c08a55'),x,.17*s,z);flowers(p,x,.4*s,z,s*1.1);}
function lampPost(glow){const g=new THREE.Group();cyl(g,.05,.07,2.7,8,IRON,0,1.35,0);cyl(g,.13,.17,.25,8,IRON,0,.125,0);cyl(g,.16,.1,.04,6,IRON,0,2.7,0);cyl(g,.03,.2,.16,6,IRON,0,3.12,0);glow.push([g,0,2.88,0]);return g;}
/* 攤位：正面朝廣場（+z） */
function stall(c1,c2,w,fill){
  const g=new THREE.Group(),h=2.25,d=1.5;[-1,1].forEach(x=>{box(g,.1,h,.1,DARK,x*w/2,h/2,.62);box(g,.1,h+.45,.1,DARK,x*w/2,(h+.45)/2,-.7);});
  const n=8,sw=(w+.5)/n;for(let i=0;i<n;i++){const m=i%2?c2:c1,x=(i-(n-1)/2)*sw;const s=mesh(g,new THREE.PlaneGeometry(sw,1.85),m,x,h+.22,.1);s.rotation.x=-Math.PI/2+.3;mesh(g,new THREE.PlaneGeometry(sw,.2),m,x,h-.15,.985);mesh(g,new THREE.CircleGeometry(sw/2,10,Math.PI,Math.PI),m,x,h-.25,.985);}
  box(g,w,.08,.8,WOOD,0,.82,.2);box(g,w-.1,.78,.06,DARK,0,.4,.5);box(g,w,1.5,.05,mat('#a87b4d'),0,.95,-.68);fill&&fill(g,w);return g;
}
/* 斜放的貨箱，裡面一排排圓球或魚 */
function tray(g,x,w,color,balls){const t=new THREE.Group();t.position.set(x,.95,.3);t.rotation.x=.42;g.add(t);box(t,w,.05,.6,DARK,0,0,0);[-1,1].forEach(s=>{box(t,.03,.13,.6,WOOD,s*w/2,.05,0);box(t,w,.13,.03,WOOD,0,.05,s*.3);});
  const nx=Math.floor((w-.06)/.115);for(let i=0;i<nx;i++)for(let j=0;j<5;j++)balls.push([t,(i-(nx-1)/2)*.115,.075+rnd()*.025,(j-2)*.112,color]);}
function fish(p,x,y,z,color){const f=new THREE.Group();f.position.set(x,y,z);f.rotation.y=.35+rnd()*.3;p.add(f);const b=mesh(f,new THREE.SphereGeometry(.16,12,8),color);b.scale.set(1.25,.36,.5);const t=mesh(f,new THREE.ConeGeometry(.085,.12,4),color,-.24,0,0);t.rotation.z=-Math.PI/2;t.scale.z=.8;t.scale.x=.4;}
function building(w,h,stone,o={}){
  const g=new THREE.Group(),d=3,wall=(ww,hh)=>{const q=new THREE.PlaneGeometry(ww,hh),u=q.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,u.getX(i)*ww/1.9,u.getY(i)*hh/1.9);return q;};
  const k=new THREE.Group();k.name='stone';mesh(k,wall(w,h),stone,0,h/2,0);[-1,1].forEach(s=>{mesh(k,wall(d,h),stone,s*w/2,h/2,-d/2).rotation.y=s*Math.PI/2;});g.add(k);
  const roof=mat(o.roof||'#2f62ad');box(g,w+.5,.16,.5,STONE2,0,h,.02);const n=9;for(let i=0;i<n;i++){const r=box(g,w+.6,.07,.44,i%2?roof:mat('#3a72c2'),0,h+.16+i*.15,.12-i*.3);r.rotation.x=.42;}
  const opening=(x,y,ww,hh,m)=>{mesh(g,new THREE.PlaneGeometry(ww+.24,hh+.12),STONE2,x,y+hh/2,.012);mesh(g,new THREE.CircleGeometry(ww/2+.12,16,0,Math.PI),STONE2,x,y+hh+.05,.012);mesh(g,new THREE.PlaneGeometry(ww,hh),m,x,y+hh/2,.024);mesh(g,new THREE.CircleGeometry(ww/2,16,0,Math.PI),m,x,y+hh,.024);};
  const glass=mat('#2d5f93'),door=mat('#6b4224');if(!o.noDoor)opening(o.door||0,0,1,1.75,door);
  for(let y=o.noDoor?1.1:2.9;y<h-1.3;y+=1.9)for(let i=-1;i<=1;i++){const x=i*w*.31;opening(x,y,.62,.75,glass);box(g,.035,.95,.03,CREAM,x,y+.5,.035);box(g,.62,.035,.03,CREAM,x,y+.45,.035);if(rnd()<.75){box(g,.86,.16,.26,WOOD,x,y-.12,.14);for(let q=-1;q<=1;q++)flowers(g,x+q*.26,y+.02,.17,.62);}}
  for(let i=0;i<12;i++)mesh(g,new THREE.IcosahedronGeometry(.16+rnd()*.12,1),i%2?LEAF:LEAF2,-w/2+.2+rnd()*.5,h-rnd()*h*.45,.05);  /* 爬藤 */
  return g;
}
function ship(){const g=new THREE.Group(),s=mesh(g,new THREE.CylinderGeometry(1.5,.9,1.7,16,1,false),WOOD,0,.3,0);s.scale.set(2.6,1,1);const r=cyl(g,1.56,1.5,.18,16,DARK,0,1.1,0);r.scale.set(2.6,1,1);
  [[-1.9,5.6],[.3,7],[2.3,5.2]].forEach(([x,h])=>{cyl(g,.06,.1,h,8,DARK,x,1+h/2,0);[.55,.82].forEach((f,i)=>{const w=2.1-i*.6;cyl(g,.035,.035,w,6,DARK,x,1+h*f+.45,0).rotation.z=Math.PI/2;const q=mesh(g,new THREE.PlaneGeometry(w*.9,h*.24,6,1),CREAM,x,1+h*f-.2,0);q.rotation.y=.25;});});return g;}

export function makePlaza(){
  const g=new THREE.Group(),all=new THREE.Group(),glow=[],balls=[],R=12.4,st=stoneTex(),stone=new THREE.MeshStandardMaterial({map:st,roughness:.95,emissive:'#fff0d6',emissiveMap:st,emissiveIntensity:.3});
  g.add(sky(),ground(R),all);const put=(o,deg,r)=>{all.add(at(o,deg,r));return o;};
  const sea=new THREE.Mesh(new THREE.CircleGeometry(290,64),new THREE.MeshStandardMaterial({color:'#2a86bd',roughness:.45,map:canvas(512,512,c=>{c.fillStyle='#fff';c.fillRect(0,0,512,512);for(let i=0;i<420;i++){c.fillStyle=rnd()<.5?'rgba(120,190,225,.45)':'rgba(255,255,255,.8)';c.fillRect(rnd()*512,rnd()*512,14+rnd()*46,2+rnd()*2);}})}));
  sea.material.map.wrapS=sea.material.map.wrapT=THREE.RepeatWrapping;sea.material.map.repeat.set(70,70);sea.rotation.x=-Math.PI/2;sea.position.y=-1.3;g.add(sea);
  cyl(all,R,R,1.3,64,STONE2,0,-.66,0);
  /* 海在左前方，其餘三面是白石屋 */
  [[8,5.4,5.6,'#2f62ad'],[33,5.6,6.6,'#b5603a'],[58,5.4,5.2,'#2f62ad'],[83,5.6,6.2,'#2f62ad'],[108,5.4,5.4,'#b5603a'],[133,5.6,6.4,'#2f62ad'],[158,5.4,5.3,'#2f62ad'],[183,5.6,6.1,'#b5603a'],[208,5.4,5.5,'#2f62ad'],[233,5.6,6.3,'#2f62ad']].forEach(([a,w,h,roof],i)=>put(building(w,h,stone,{roof,door:i%2?1.2:-1.1}),a,11.6));
  /* 攤位 */
  const trays=cs=>(q,w)=>cs.forEach((c,i)=>tray(q,(i-(cs.length-1)/2)*(w/cs.length),w/cs.length-.08,c,balls));
  put(stall(ORANGE,CREAM,3.2,trays(['#c8352e','#e8892b','#7fae35','#e3b93c'])),12,7.6);
  put(stall(BLUE,CREAM,2.8,(q,w)=>{const cs=['#4d78a8','#b5673a','#d8d2c2','#8a4a30'].map(c=>mat(c));for(let i=0;i<9;i++){const s=.8+rnd()*.5,v=mesh(q,new THREE.LatheGeometry([[.05,0],[.11,.05],[.14,.14],[.1,.24],[.055,.29],[.08,.33]].map(([x,y])=>new THREE.Vector2(x*s,y*s)),14),mat(pickOf(['#4d78a8','#b5673a','#e2dccb','#8a4a30']),two),(i-4)*.29,.86,.1+(i%2)*.25);v.name='pot';}[1.35,1.75].forEach(y=>{box(q,w-.2,.04,.28,WOOD,0,y,-.5);for(let i=0;i<7;i++)cyl(q,.05,.09,.22,10,pickOf(cs),(i-3)*.36,y+.13,-.5);});}),50,7.8);
  put(stall(RED,RED,2.8,(q,w)=>{['#b03a3a','#2f5f9e','#d8a93a','#3f8a7a','#8c3f7a','#c9632f'].forEach((c,i)=>{const m=mat(c,two);box(q,.36,.09,.5,m,(i-2.5)*.44,.91,.2);box(q,.34,.08,.46,mat('#efe2c4'),(i-2.5)*.44,.99,.2);box(q,.33,1.15,.03,m,(i-2.5)*.44,1.55,-.55);});}),80,7.8);
  const FISH=['#8fa6b5','#4f7391','#d9705a','#a9bcc6'].map(c=>mat(c,{roughness:.35})),ice=mat('#e6f2f6');
  put(stall(BLUE,CREAM,3.2,(q,w)=>{for(let k=0;k<3;k++){const t=new THREE.Group();t.position.set((k-1)*1.04,.93,.28);t.rotation.x=.3;q.add(t);box(t,.98,.1,.66,WOOD,0,0,0);box(t,.9,.06,.58,ice,0,.05,0);for(let i=0;i<6;i++)fish(t,(i%3-1)*.27,.12,(i>2?.13:-.14),FISH[(k+i)%4]);}}),-98,7.7);
  put(stall(CREAM,BLUE,2.6,trays(['#d8a93a','#9a6a3a','#e4d3a0'])),-125,8);
  put(stall(CREAM,ORANGE,2.8,trays(['#7fae35','#c8352e','#8c5fa8'])),160,8);
  /* 長椅、花、木桶、木箱、路燈 */
  [[112,7.4],[196,7.8]].forEach(([a,r])=>{const b=new THREE.Group();box(b,1.7,.12,.5,STONE,0,.46,0);[-1,1].forEach(s=>box(b,.22,.4,.42,STONE2,s*.6,.2,0));pot(b,-1.25,0,1.1);pot(b,1.25,0,1.1);put(b,a,r);});
  [[32,8.3],[66,8.6],[97,8.7],[138,8.2],[180,8.6],[222,8.4],[-10,8.6]].forEach(([a,r],i)=>{const b=new THREE.Group();const A=barrel();A.scale.setScalar(1.35);b.add(A);const B=crate(.5);B.position.set(.62,0,.05);B.rotation.y=.3;b.add(B);if(i%2){const C=barrel();C.position.set(-.55,0,.15);C.scale.setScalar(1.2);b.add(C);}else pot(b,-.6,.2);put(b,a,r);});
  const posts=[-28,28,65,104,146,186,226,-104-10];posts.forEach(a=>put(lampPost(glow),a,8.9));
  /* 三角旗：路燈之間 */
  const cols=[ORANGE,BLUE,mat('#e3b93c',two),CREAM];[[-28,28],[28,65],[65,104],[104,146],[146,186],[186,226]].forEach(([a,b])=>{const p=x=>{const q=new THREE.Object3D();at(q,x,8.9,2.75);return q.position;},A=p(a),B=p(b),n=16;let pre=A;for(let i=1;i<=n;i++){const t=i/n,q=A.clone().lerp(B,t);q.y-=Math.sin(Math.PI*t)*.5;const m=pre.clone().add(q).multiplyScalar(.5),L=pre.distanceTo(q),e=Math.atan2(-(q.z-pre.z),q.x-pre.x);
      const r=box(all,L,.015,.015,CREAM,m.x,m.y,m.z);r.rotation.y=e;r.rotation.z=Math.atan2(q.y-pre.y,Math.hypot(q.x-pre.x,q.z-pre.z));r.rotation.order='YXZ';const s=new THREE.Shape();s.moveTo(-.11,0);s.lineTo(.11,0);s.lineTo(0,-.27);const f=mesh(all,new THREE.ShapeGeometry(s),cols[i%4],m.x,m.y,m.z);f.rotation.y=e;pre=q;}});
  /* 岸邊矮柱與繩、棧橋、船、遠方的燈塔 */
  for(let a=-90;a<=-14;a+=7.6){const b=new THREE.Group();cyl(b,.1,.12,.85,8,DARK,0,.42,0);cyl(b,.13,.1,.08,8,WOOD,0,.87,0);put(b,a,R-.4);if(a<-22){const r=new THREE.Group();const q=box(r,1.6,.035,.035,mat('#cbb27c'),0,.62,0);put(r,a+3.8,(R-.4)*.998);}}
  const pier=new THREE.Group();for(let i=0;i<34;i++)box(pier,2.4,.09,.46,i%3?WOOD:mat('#9b6a3e'),0,-.12,-i*.5);for(let i=0;i<7;i++)[-1,1].forEach(s=>{cyl(pier,.11,.13,2.2,8,DARK,s*1.2,-.2,-i*2.6-.4);if(i%3===1){cyl(pier,.03,.04,1.3,6,IRON,s*1.2,1.4,-i*2.6-.4);glow.push([pier,s*1.2,2.1,-i*2.6-.4]);}});put(pier,-46,R+.1);
  const s1=ship();s1.scale.setScalar(1.35);put(s1,-31,22).position.y=-1.2;const s2=ship();s2.scale.setScalar(1.3);put(s2,-70,38).position.y=-1.2;
  const isle=new THREE.Group();for(let i=0;i<9;i++){const q=mesh(isle,new THREE.IcosahedronGeometry(9+rnd()*6,1),i%2?LEAF:mat('#8f8a76'),(i-4)*6.5,-4,rnd()*8);q.scale.y=.6+rnd()*.35;}cyl(isle,1.7,2.5,15,14,mat('#f4efe4'),3,11,0);cyl(isle,1.76,1.95,2.6,14,mat('#c8453a'),3,14.5,0);cyl(isle,1.3,1.3,2.2,12,mat('#ffe9a8'),3,19.6,0);mesh(isle,new THREE.ConeGeometry(2,2.2,14),mat('#c8453a'),3,21.8,0);put(isle,-52,120).position.y=-1.5;
  for(let i=0;i<8;i++){const q=mesh(all,new THREE.IcosahedronGeometry(30,1),mat('#6f9a7e'));at(q,-100+i*9+(i>3?14:0),255,-14);q.scale.set(1.7,.75+rnd()*.3,1);}

  /* 合併：貼圖的石牆一批、同色圓球與燈各一批、其他全部一批 */
  g.updateMatrixWorld(true);const M=new THREE.Matrix4(),inst=(list,geo,m,colored)=>{const I=new THREE.InstancedMesh(geo,m,list.length),c=new THREE.Color();list.forEach(([o,x,y,z,col],i)=>{I.setMatrixAt(i,M.multiplyMatrices(o.matrixWorld,new THREE.Matrix4().makeTranslation(x,y,z)));if(colored)I.setColorAt(i,c.set(col));});I.frustumCulled=false;g.add(I);};
  inst(balls,new THREE.IcosahedronGeometry(.056,1),mat('#ffffff',{roughness:.5}),true);inst(glow,new THREE.CylinderGeometry(.11,.08,.32,6),new THREE.MeshBasicMaterial({color:'#ffd27a'}));
  const P=[],N=[],U=[],old=[];all.traverse(o=>{if(o.name!=='stone')return;o.children.forEach(m=>{const q=m.geometry.toNonIndexed().applyMatrix4(m.matrixWorld);P.push(...q.attributes.position.array);N.push(...q.attributes.normal.array);U.push(...q.attributes.uv.array);});old.push(o);});old.forEach(o=>o.parent.remove(o));
  const wg=new THREE.BufferGeometry();wg.setAttribute('position',new THREE.Float32BufferAttribute(P,3));wg.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));wg.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.add(new THREE.Mesh(wg,stone));
  bake(all).material.emissive.set('#2b2319');
  /* 掛 AED 的石柱，跟著 AED 箱走；原點就是箱子背面 */
  const pillar=new THREE.Group(),y0=-1.3;box(pillar,.72,.22,.62,STONE2,0,y0+.11,-.3);for(let i=0;i<7;i++){box(pillar,.62,.3,.52,i%2?STONE:mat('#ded0b2'),0,y0+.37+i*.3,-.27);}box(pillar,.74,.12,.64,STONE2,0,y0+2.37,-.27);flowers(pillar,-.16,y0+2.5,-.27,1.1);flowers(pillar,.16,y0+2.5,-.27,1.1);bake(pillar).material.emissive.set('#4a3f2e');
  return {g,pillar};
}
