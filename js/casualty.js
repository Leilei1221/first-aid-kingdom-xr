/* 傷者：照急救王國第三章倒地的漁夫（ch3_fisher_down）做的立體版，手繪色塊＋墨線，和路人立繪同一種畫風。
 * 仰躺，頭朝 -z、腳朝 +z、臉朝上；傷者右側 = -x、左側 = +x。胸口形狀在 models.js 的 surf()，貼片位置靠它，不要改。 */
import * as THREE from 'three';
import {surf,shell,padOnSkin,hitBox,canvasTex} from './models.js';
import {bake} from './bake.js';
const loader=new THREE.TextureLoader(),load=n=>{const t=loader.load('assets/'+n+'.webp');t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;};  /* 圖由 tools/paint.js 畫 */
const V=(x,y,z)=>new THREE.Vector3(x,y,z),mat=color=>new THREE.MeshStandardMaterial({color,side:THREE.DoubleSide});
const NAVY='#34506e',NAVY2='#294058',CREAM='#efe3ca',PANTS='#7c7350',BOOT='#333842',SOLE='#b98d54',SKIN='#d99a6c',ROPE='#cfae76',HAIR='#e6e2d8',HAIR2='#bdb8ae',STRAW='#dcb565',STRAW2='#c4954a',INK='#2c1a14';

/* 手繪感：明暗分階、不規則色塊、邊緣帶一點墨色 */
let steps=null;
export function paint(o={},rough=1,scale=1){  /* scale：色塊大小，數字越小色塊越大 */
  if(!steps){steps=new THREE.DataTexture(new Uint8Array([120,185,255,255]),4,1,THREE.RedFormat);steps.minFilter=steps.magFilter=THREE.LinearFilter;steps.needsUpdate=true;}
  const m=new THREE.MeshToonMaterial({gradientMap:steps,...o});
  m.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>','#include <begin_vertex>\nvObj=position;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vObj;
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
    .replace('#include <color_fragment>',`#include <color_fragment>
vec3 vq=vObj*${scale.toFixed(2)};float pn=n3(vq*vec3(26.,26.,17.))*.6+n3(vq*61.+9.)*.4;
diffuseColor.rgb*=1.+${rough.toFixed(2)}*(smoothstep(.36,.42,pn)*.17+smoothstep(.56,.61,pn)*.14-.17);`)
    .replace('#include <opaque_fragment>',`float rim=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),2.6);
outgoingLight=mix(outgoingLight,outgoingLight*vec3(.42,.27,.24),rim*.75);
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey=()=>'paint'+rough+'_'+scale;return m;
}
const inkMat=w=>{const m=new THREE.MeshBasicMaterial({color:INK,side:THREE.BackSide});m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 normal2;').replace('attribute vec3 normal2;','').replace('#include <begin_vertex>',`vec3 transformed=position+normalize(normal)*${w.toFixed(4)};`);};m.customProgramCacheKey=()=>'ink'+w;return m;};
export const outline=(mesh,w=.0028)=>{const o=new THREE.Mesh(mesh.geometry,inkMat(w));o.raycast=()=>{};mesh.parent.add(o);return o;};

function grid(nu,nv,f){const pos=[],uv=[],idx=[];for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const p=f(i/nu,j/nv);pos.push(p.x,p.y,p.z);uv.push(i/nu,1-j/nv);}
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i,b=a+1,c=a+nu+1,d=c+1;idx.push(a,c,b,b,c,d);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  /* 接縫兩邊的法線取平均，才不會有一條線 */
  const n=g.attributes.normal,q=g.attributes.position;for(let j=0;j<=nv;j++){const a=j*(nu+1),b=a+nu;if(Math.hypot(q.getX(a)-q.getX(b),q.getY(a)-q.getY(b),q.getZ(a)-q.getZ(b))<1e-5){const v=V(n.getX(a)+n.getX(b),n.getY(a)+n.getY(b),n.getZ(a)+n.getZ(b)).normalize();n.setXYZ(a,v.x,v.y,v.z);n.setXYZ(b,v.x,v.y,v.z);}}
  return g;}
/* 沿著曲線的管子：radii 每一節 [左右半徑,上下半徑]；folds 是衣服皺褶深度；兩端收成圓頭 */
function tube(p,pts,radii,color,{folds=0,up=V(0,1,0),nu=14,nv=14,seed=0}={}){
  const c=new THREE.CatmullRomCurve3(pts.map(a=>V(...a))),R=t=>{const x=t*(radii.length-1),i=Math.min(radii.length-2,Math.floor(x)),f=x-i,e=f*f*(3-2*f);return [0,1].map(k=>radii[i][k]+(radii[i+1][k]-radii[i][k])*e);};
  const E=nu<10?1:2,len=c.getLength(),g=grid(nu,nv+2*E,(u,v)=>{
    const j=v*(nv+2*E),cap=j<E?Math.sin(j/E*Math.PI/2):j>nv+E?Math.sin((nv+2*E-j)/E*Math.PI/2):1,t=THREE.MathUtils.clamp((j-E)/nv,0,1),P=c.getPointAt(t),T=c.getTangentAt(t),S=T.clone().cross(up).normalize(),U=S.clone().cross(T),[rx,ry]=R(t),a=u*Math.PI*2;
    const f=folds*(Math.sin(t*len*62+Math.sin(a+seed)*2.3+seed)*.55+Math.sin(t*len*37-Math.cos(a*2+seed)*1.7)*.45);
    if(j<E)P.addScaledVector(T,-Math.min(rx,ry)*.5*(1-j/E));else if(j>nv+E)P.addScaledVector(T,Math.min(rx,ry)*.5*(j-nv-E)/E);
    return P.addScaledVector(S,-Math.cos(a)*(rx+f)*cap).addScaledVector(U,Math.sin(a)*(ry+f)*cap);});
  const m=new THREE.Mesh(g,mat(color));p.add(m);return m;
}
/* 一束頭髮或鬍子 */
function tuft(p,a,dir,len,w,color,bend=[0,0,0]){const A=V(...a),D=V(...dir).normalize(),B=A.clone().addScaledVector(D,len*.55).add(V(...bend).multiplyScalar(.4)),C=A.clone().addScaledVector(D,len).add(V(...bend));
  return tube(p,[A,B,C].map(q=>q.toArray()),[[w,w*.55],[w*.8,w*.45],[w*.06,w*.05]],color,{nu:5,nv:3});}

/* 頭：th 從頭頂(0)到下巴(π)，ph 繞一圈，ph=π/2 是臉正中 */
const HC=V(0,.112,-.72),G=(x,s)=>Math.exp(-(x*x)/(s*s));
function headP(th,ph,out=0){
  const st=Math.sin(th),x=st*Math.cos(ph),y=st*Math.sin(ph),z=-Math.cos(th),jaw=z>0?1-.3*z*z:1,p=V(x*.079*jaw,y*(y>0?.092:.098),z*.112);
  if(y>0){const X=p.x,Z=p.z,s=Math.min(1,y*2.2);let b=0;
    b+=.027*G(X,.0085+Math.max(0,Z+.012)*.12)*THREE.MathUtils.smoothstep(Z,-.03,.022)*(1-THREE.MathUtils.smoothstep(Z,.023,.036));  /* 鼻子 */
    b+=.006*G(Math.abs(X)-.012,.007)*G(Z-.022,.008);b+=.006*G(Z+.026,.011)*G(X,.05);  /* 鼻翼、眉骨 */
    b-=.008*G(Math.abs(X)-.031,.014)*G(Z+.007,.012);b+=.0045*G(Math.abs(X)-.031,.012)*G(Z+.004,.0075);  /* 眼窩、闔上的眼皮 */
    b+=.006*G(Math.abs(X)-.042,.016)*G(Z-.024,.018);b+=.005*G(X,.018)*G(Z-.05,.009);b+=.01*G(X,.024)*G(Z-.087,.016);  /* 顴骨、嘴、下巴 */
    p.y+=b*s;}
  return p.addScaledVector(V(x,y,z).normalize(),out).add(HC);
}
export function makeCasualty(){
  const g=new THREE.Group(),solid=new THREE.Group(),hair=new THREE.Group();g.add(solid,hair);
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(1.35,2.3),new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,
    map:canvasTex(128,256,c=>{c.scale(1,2);const r=c.createRadialGradient(64,64,10,64,64,62);r.addColorStop(0,'rgba(50,28,20,.55)');r.addColorStop(1,'rgba(50,28,20,0)');c.fillStyle=r;c.fillRect(0,0,128,128);})}));
  shadow.rotation.x=-Math.PI/2;shadow.position.set(0,.004,.05);g.add(shadow);

  const torso=new THREE.Mesh(grid(56,40,(u,v)=>surf((u*2-1)*Math.PI,-.56+v*.68).p),paint({map:load('pz_chest')},.35));g.add(torso);outline(torso,.0022);
  const head=new THREE.Mesh(grid(56,56,(u,v)=>headP(Math.max(.001,v*Math.PI),Math.PI*1.5-u*Math.PI*2)),paint({map:load('pz_face')},.3)),hp=head.geometry.attributes.position,hu=head.geometry.attributes.uv;
  for(let i=0;i<hp.count;i++)hu.setXY(i,.5+(hp.getX(i)-HC.x)/.24,.5-(hp.getZ(i)-HC.z)/.24);g.add(head);outline(head,.0022);

  /* 脖子、耳朵 */
  tube(solid,[[0,.1,-.5],[0,.102,-.66]],[[.056,.056],[.05,.054]],SKIN);
  [-1,1].forEach(s=>{const e=new THREE.Mesh(new THREE.SphereGeometry(.021,14,10),mat('#cf8b60'));e.scale.set(.5,.8,1.35);e.position.set(s*.08,.112,-.712);e.rotation.y=s*.25;solid.add(e);});
  /* 頭巾：罩住頭頂，邊緣一圈白點花紋，側邊打結 */
  const cap=(t0,t1,out,color)=>{const m=new THREE.Mesh(grid(48,14,(u,v)=>{const ph=Math.PI*1.5-u*Math.PI*2,th=t0+(t1-t0)*v+Math.sin(ph)*.06*v;return headP(Math.max(.001,th),ph,out+Math.sin(ph*5+th*9)*.0018*v);}),mat(color));solid.add(m);};
  cap(0,1.13,.009,NAVY);cap(1.0,1.17,.013,NAVY2);
  for(let i=0;i<15;i++){const ph=.25+i*(Math.PI-.5)/14,d=new THREE.Mesh(new THREE.IcosahedronGeometry(.0042,1),mat(CREAM));d.position.copy(headP(1.085+Math.sin(ph)*.06,ph,.0125));solid.add(d);}
  tube(solid,[[-.085,.1,-.775],[-.1,.09,-.785]],[[.016,.014],[.016,.014]],NAVY2,{nu:10,nv:4});tuft(solid,[-.095,.09,-.78],[-1,-.55,-.25],.12,.02,NAVY,[0,-.01,-.02]);tuft(solid,[-.095,.085,-.785],[-.7,-.6,-.8],.12,.018,NAVY2,[-.01,0,0]);
  /* 白髮、鬍子 */
  [-1,1].forEach(s=>{for(let i=0;i<7;i++){const t=i/6;tuft(hair,[s*(.075+.004*Math.sin(t*3)),.128-t*.07,-.752+t*.008],[s*.28,-.75+t*.3,.6],.034+.006*(i%3),.012,i%2?HAIR:HAIR2,[-s*.004,-.006,.004]);}
    for(let i=0;i<4;i++)tuft(hair,[s*(.072-i*.003),.135+i*.003,-.728+i*.017],[s*.1,.12,1],.032,.0085,i%2?HAIR2:HAIR,[-s*.004,0,0]);  /* 鬢角 */
    for(let i=0;i<4;i++)tuft(hair,[s*(.0035+i*.0055),.2085-i*.0035,-.6805+i*.0018],[s*1,-.25-.06*i,.75],.021+.002*i,.0062,i%2?HAIR2:HAIR,[0,-.004,.004]);});  /* 八字鬍 */
  for(let r=0;r<3;r++)for(let i=0;i<=12-r;i++){const a=(i/(12-r)-.5)*2,x=a*(.063-r*.009),z=-.722+.112*(1-.62*Math.abs(a)**2.1)*.86-r*.013+.004*(i%2),y=.112+.083*(1-.55*a*a)-(1-r/3)*.018-Math.max(0,.5-Math.abs(a))*.008;
    if(r===2&&Math.abs(a)<.45)continue;tuft(hair,[x,y,z],[a*.55,.16+.1*r,1],.034+.007*((i*7)%3),.0085,(i+r)%2?HAIR:HAIR2,[a*.004,-.008,.003]);}

  /* 手臂、手 */
  [-1,1].forEach(s=>{
    tube(solid,[[s*.14,.105,-.475],[s*.225,.09,-.42],[s*.31,.072,-.31],[s*.365,.066,-.215]],[[.062,.066],[.066,.068],[.066,.062],[.064,.052]],NAVY,{folds:.0055,seed:s,nu:22,nv:26});
    tube(solid,[[s*.343,.066,-.247],[s*.376,.063,-.19]],[[.077,.066],[.076,.065]],CREAM,{folds:.003,seed:2,nu:26,nv:10});
    tube(solid,[[s*.36,.056,-.22],[s*.41,.052,-.11],[s*.45,.042,0],[s*.482,.033,.085]],[[.04,.038],[.042,.038],[.034,.031],[.025,.021],[.038,.018],[.035,.013]],SKIN,{nv:26});
    [[-.027,.052,-.05],[-.009,.064,0],[.01,.06,.06],[.027,.046,.14]].forEach(([o,l,sp],i)=>{const x=s*(.483+o),z=.088-Math.abs(o)*.25;tube(solid,[[x,.032,z],[x+s*(.012+sp*.1),.04,z+l*.55],[x+s*(.016+sp*.22),.026,z+l]],[[.0095,.009],[.0088,.0085],[.0065,.006]],SKIN,{nu:7,nv:5});});
    tube(solid,[[s*.44,.036,.03],[s*.417,.036,.062],[s*.412,.03,.094]],[[.012,.011],[.0105,.01],[.007,.007]],SKIN,{nu:7,nv:5});
    /* 褲子、捲起的褲管、靴子 */
    tube(solid,[[s*.082,.1,.02],[s*.105,.105,.2],[s*.125,.1,.36],[s*.13,.092,.51]],[[.092,.094],[.098,.094],[.092,.088],[.072,.07]],PANTS,{folds:.007,seed:s*2,nu:22,nv:32});
    tube(solid,[[s*.13,.09,.49],[s*.132,.087,.555]],[[.093,.089],[.088,.084]],CREAM,{folds:.004,seed:1,nu:30,nv:12});
    tube(solid,[[s*.13,.078,.54],[s*.138,.072,.7],[s*.146,.064,.885]],[[.066,.062],[.062,.058],[.047,.05]],BOOT,{folds:.0028,seed:3,nu:26,nv:26});tube(solid,[[s*.1305,.079,.562],[s*.1315,.079,.582]],[[.069,.066],[.069,.066]],'#59617a',{nu:26,nv:4});
    const Z=V(0,0,1);tube(solid,[[s*.146,.05,.905],[s*.166,.13,.915],[s*.196,.235,.905]],[[.045,.046],[.046,.044],[.043,.032]],BOOT,{up:Z,nv:16,nu:22});
    tube(solid,[[s*.143,.028,.955],[s*.166,.13,.957],[s*.2,.258,.94]],[[.045,.013],[.046,.012],[.045,.012]],SOLE,{up:Z,nv:16,nu:20});
    for(let i=0;i<6;i++){const t=i/5,b=new THREE.Mesh(new THREE.BoxGeometry(.076,.012,.012),mat('#94693a'));b.position.set(s*(.146+t*.047),.045+t*.19,.969-t*.012);b.rotation.z=-s*.25;solid.add(b);}
  });
  solid.add(new THREE.Mesh(shell(-Math.PI,Math.PI,-.04,.122,.0085,40,14),mat(PANTS)));
  const seat=new THREE.Mesh(new THREE.SphereGeometry(1,24,14),mat(PANTS));seat.scale.set(.15,.092,.085);seat.position.set(0,.11,.1);solid.add(seat);
  /* 外衣下襬、繩腰帶 */
  const skirt=(v0,v1,out,color)=>{solid.add(new THREE.Mesh(grid(64,14,(u,q)=>{const a=u*Math.PI*2-Math.PI,v=v0+(v1-v0)*q,w=.17+.045*v,d=.1+.012*v,f=(Math.sin(a*9+v*2)+Math.sin(a*5+1))*.0045*v+out,s=Math.sin(a),c=Math.cos(a);return V((w+f)*Math.sign(s)*Math.abs(s)**.8,Math.max(.006,.11+(d+f)*Math.sign(c)*Math.abs(c)**.8),-.05+v*.235+Math.abs(Math.sin(a*.5))*.012*v);}),mat(color)));};
  skirt(0,.93,.008,NAVY);skirt(.9,1,.0095,CREAM);tube(solid,[[.012,.226,-.02],[.02,.234,.08],[.03,.238,.185]],[[.0022,.002],[.0022,.002],[.0022,.002]],INK,{nu:6,nv:8});
  [[-.052,.017],[-.034,.02]].forEach(([z,o],k)=>{const pts=[...Array(25)].map((_,i)=>surf(-Math.PI+i/24*Math.PI*2,z+Math.sin(i*1.3+k)*.002,o).p.toArray());tube(solid,pts,[[.0085,.0085],[.0085,.0085]],k?ROPE:'#b8945c',{nu:6,nv:48,folds:.0012});});
  const kn=new THREE.Mesh(new THREE.SphereGeometry(.02,14,10),mat(ROPE));kn.scale.set(1.2,.8,1);kn.position.set(.035,.232,-.04);solid.add(kn);tube(solid,[[.035,.235,-.035],[.07,.245,.03],[.055,.238,.12]],[[.007,.007],[.007,.007],[.009,.009]],ROPE,{nu:8,nv:16});tube(solid,[[.035,.235,-.035],[.015,.247,.03],[.012,.24,.09]],[[.007,.007],[.007,.007],[.009,.009]],'#b8945c',{nu:8,nv:16});
  /* 掉在旁邊的草帽 */
  const hat=new THREE.Group();hat.position.set(-.36,.012,-.93);hat.rotation.set(.06,.5,.1);solid.add(hat);
  for(let i=0;i<9;i++){const r=.085+i*.0125;const m=new THREE.Mesh(new THREE.TorusGeometry(r,.0085,5,28),mat(i%2?STRAW:STRAW2));m.rotation.x=Math.PI/2;m.scale.z=.7;m.position.y=.012+Math.sin(i*.4)*.006;hat.add(m);}
  for(let i=0;i<8;i++){const t=i/7,r=.085*Math.sqrt(1-t*t*.93),m=new THREE.Mesh(new THREE.TorusGeometry(r,.0095,5,24),mat(i<2?NAVY:i%2?STRAW2:STRAW));m.rotation.x=Math.PI/2;m.position.y=.02+t*.075;hat.add(m);}
  const top=new THREE.Mesh(new THREE.SphereGeometry(.05,18,10),mat(STRAW));top.scale.y=.35;top.position.y=.088;hat.add(top);tuft(hat,[.085,.025,.02],[1,-.05,.4],.11,.013,NAVY,[0,-.008,0]);tuft(hat,[.085,.025,.02],[.8,-.05,.9],.1,.012,NAVY2,[0,-.008,0]);

  /* 上衣：左右兩片，打開時往兩側收 */
  const make=(color,ink)=>[-1,1].map(()=>{const m=new THREE.Mesh(new THREE.BufferGeometry(),paint({color,side:THREE.DoubleSide}));g.add(m);if(ink)m.userData.ink=outline(m,.0026);return m;}),half=make(NAVY,true),trim=make(CREAM,true);
  const setGeo=(m,geo)=>{m.geometry.dispose();m.geometry=geo;m.userData.ink.geometry=geo;};
  function setShirt(k){[-1,1].forEach((s,i)=>{
    const e=k*1.95,edge=z=>.004+e+(1-k)*Math.max(0,(-.36-z))*2.6,cloth=(a0,a1,out,nu)=>grid(nu,34,(u,v)=>{const z=-.535+v*.497,a=edge(z),A=a0==null?a:a+a0,B=a1==null?Math.PI:a+a1,t=s>0?A+(B-A)*u:-(B+(A-B)*u);
      const w=Math.max(0,1-Math.abs(Math.abs(t)-a)*.5),f=.003*(Math.sin(z*70+Math.abs(t)*3.1)+Math.sin(z*33-Math.abs(t)*5))+k*w*.012*(1+Math.sin(z*48));return surf(t,z,out+f).p;});
    setGeo(half[i],cloth(null,null,.014,40));setGeo(trim[i],cloth(0,.1,.0185,5));});}
  setShirt(0);
  const shirtHit=hitBox(g,.4,.12,.5,0,.2,-.29);
  /* 正確位置：依第三章 AED 貼片圖示 */
  const targets={right:{th:-.42,z:-.4},left:{th:1.2,z:-.27}},hints={};
  for(const k in targets){const m=new THREE.Mesh(padOnSkin(targets[k].th,targets[k].z),new THREE.MeshBasicMaterial({color:'#2bff93',transparent:true,opacity:.45,depthWrite:false}));m.visible=false;g.add(m);hints[k]=m;}
  const wh=bake(hair);wh.material=paint({vertexColors:true,side:THREE.DoubleSide},.3);outline(wh,.0009);
  const all=bake(solid);all.material=paint({vertexColors:true,side:THREE.DoubleSide});outline(all,.0026);
  return {g,torso,setShirt,shirtHit,targets,hints};
}
