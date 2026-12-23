/* 港口場景：窗外的藍堡港口、市集小物、圍觀路人、海浪聲。只是佈景，不影響流程。
 * 窗景取自急救王國第三章（ch3_harbor）；路人是同角色的擔心版（by_*_worry）。 */
import * as THREE from 'three';
import {bake} from './bake.js';
import {paint,outline} from './casualty.js';
const loader=new THREE.TextureLoader();
const tex=n=>{const t=loader.load('assets/'+n+'.webp');t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;};
const mat=(color,o={})=>new THREE.MeshStandardMaterial({color,roughness:.85,...o});
const WOOD='#8a5a32',WOOD2='#6e4424';
function mesh(p,geo,m,x=0,y=0,z=0){const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);p.add(o);return o;}
const box=(p,w,h,d,m,x,y,z)=>mesh(p,new THREE.BoxGeometry(w,h,d),m,x,y,z);

/* 窗：畫面在窗後面一段距離，頭移動時看到的範圍會跟著變，像真的窗戶 */
export const WIN={w:1.9,h:1.15};
function makeWindow(){
  const g=new THREE.Group(),{w,h}=WIN,t=tex('ch3_harbor');
  const view=mesh(g,new THREE.PlaneGeometry(w,h),new THREE.ShaderMaterial({
    uniforms:{map:{value:t},size:{value:new THREE.Vector2(3.5,1.97)}},
    vertexShader:'varying vec3 vP;varying vec3 vC;void main(){vP=position;vC=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform sampler2D map;uniform vec2 size;varying vec3 vP;varying vec3 vC;void main(){vec2 q=vP.xy+(vP.xy-vC.xy)*(.8/max(vC.z,.3));vec2 uv=clamp(vec2(.47,.55)+q/size,.002,.998);gl_FragColor=texture2D(map,uv);\n#include <colorspace_fragment>\n}'}));
  const m=mat(WOOD),m2=mat(WOOD2),b=.09;
  box(g,w+b*2,b,.12,m,0,h/2+b/2,.02);box(g,w+.34,.07,.24,m,0,-h/2-.035,.08);box(g,b,h,.12,m,-w/2-b/2,0,.02);box(g,b,h,.12,m,w/2+b/2,0,.02);
  box(g,.035,h,.05,m2,-w/6,0,.02);box(g,.035,h,.05,m2,w/6,0,.02);
  /* 條紋遮陽棚 */
  const n=10,sw=(w+.36)/n,blue=mat('#3f74b5',{side:THREE.DoubleSide}),white=mat('#f4ecd8',{side:THREE.DoubleSide});
  for(let i=0;i<n;i++){const s=mesh(g,new THREE.PlaneGeometry(sw,.46),i%2?white:blue,(i-(n-1)/2)*sw,h/2+.2,.2);s.rotation.x=-1.0;const f=mesh(g,new THREE.CircleGeometry(sw/2,12,Math.PI,Math.PI),i%2?white:blue,(i-(n-1)/2)*sw,h/2+.076,.394);f.renderOrder=1;}
  /* 燈籠 */
  const glow=new THREE.MeshBasicMaterial({color:'#ffcf6b'}),iron=mat('#3a3733');
  [-1,1].forEach(s=>{const l=new THREE.Group();l.position.set(s*(w/2+.27),.12,.14);g.add(l);box(l,.02,.02,.24,iron,0,.17,-.06);mesh(l,new THREE.CylinderGeometry(.045,.055,.13,6),glow);mesh(l,new THREE.ConeGeometry(.08,.07,6),iron,0,.1);mesh(l,new THREE.CylinderGeometry(.06,.06,.02,6),iron,0,-.075);});
  bake(g);return {g,view};
}
export function crate(s){
  const g=new THREE.Group(),a=mat('#a87543'),b=mat(WOOD2);box(g,s*.94,s*.94,s*.94,a,0,s/2,0);
  const e=s*.1,geo=new THREE.BoxGeometry(e,s,e),geo2=new THREE.BoxGeometry(s,e,e),geo3=new THREE.BoxGeometry(e,e,s);
  [-1,1].forEach(x=>[-1,1].forEach(z=>{mesh(g,geo,b,x*(s-e)/2,s/2,z*(s-e)/2);mesh(g,geo2,b,0,x>0?s-e/2:e/2,z*(s-e)/2);mesh(g,geo3,b,x*(s-e)/2,z>0?s-e/2:e/2,0);}));return g;
}
/* 水果箱：同一種水果只畫一次 */
export function fruit(color,s){
  const g=crate(s),m=new THREE.InstancedMesh(new THREE.SphereGeometry(s*.13,12,8),paint({color},.8,1.2),14),M=new THREE.Matrix4();
  for(let i=0;i<14;i++){const a=i*2.4,r=s*.36*Math.sqrt((i%10)/10);M.makeTranslation(Math.cos(a)*r,s*(i<10?1.0:1.12),Math.sin(a)*r);m.setMatrixAt(i,M);}g.add(m);return g;
}
export function barrel(){
  const g=new THREE.Group(),p=[[.17,0],[.205,.14],[.215,.28],[.205,.42],[.17,.56]].map(([x,y])=>new THREE.Vector2(x,y));
  mesh(g,new THREE.LatheGeometry(p,20),mat(WOOD));mesh(g,new THREE.CylinderGeometry(.165,.165,.02,20),mat(WOOD2),0,.55,0);
  [.1,.46].forEach(y=>{const r=mesh(g,new THREE.TorusGeometry(.2,.01,6,28),mat('#4b4a48'),0,y,0);r.rotation.x=Math.PI/2;});return g;
}
function buoy(){
  const g=new THREE.Group(),R=.24;
  for(let i=0;i<8;i++){const m=mesh(g,new THREE.TorusGeometry(R,.06,10,6,Math.PI/4),mat(i%2?'#f6f1e4':'#e2542f',{roughness:.6}));m.rotation.z=i*Math.PI/4;}return g;
}
function person(name,h,ratio){
  const g=new THREE.Group(),m=mesh(g,new THREE.PlaneGeometry(h*ratio,h),new THREE.MeshBasicMaterial({map:tex(name),alphaTest:.5,side:THREE.DoubleSide}),0,h/2,0);
  const s=mesh(g,new THREE.CircleGeometry(.27,24),new THREE.MeshBasicMaterial({color:'#000',transparent:true,opacity:.22,depthWrite:false}),0,.005,0);s.rotation.x=-Math.PI/2;return {g,m};
}
export function makeScenery(){
  const g=new THREE.Group(),win=makeWindow(),props=new THREE.Group();g.add(win.g,props);
  const people=[person('by_blue_worry',1.62,503/1040),person('by_green_worry',1.72,502/1040),person('by_red_worry',1.75,475/1040)];people.forEach(p=>props.add(p.g));
  const put=(o,z,ry=0,dx=0,y=0)=>{o.rotation.y=ry;const b=bake(o);b.material=paint({vertexColors:true},.9,.5);outline(b,.004);props.add(o);return {o,z,dx,y};};
  const c1=crate(.42),c2=fruit('#e8892b',.34),c3=fruit('#c8352e',.34),b1=barrel(),bu=buoy();bu.rotation.x=-.25;
  /* 小物分兩堆，o 的位置相對於那一堆的中心 */
  const piles=[[put(c1,0,.2),put(c2,0,.5,.03,.42),put(c3,.03,-.2,.43)],[put(b1,.05,0),put(crate(.36),0,.35,.42),put(bu,0,1.4,.7,.28)]];
  /* body：傷者；depth：傷者到窗（或牆）的距離；free(世界座標,半徑)：那裡站不站得下。
   * 先試傷者後方，靠牆站不下就改站頭側或腳側，都不行就不出現（不會卡進牆裡） */
  function place(body,depth,free){
    props.position.copy(body.position);props.rotation.y=body.rotation.y;props.updateMatrixWorld(true);
    const x=-THREE.MathUtils.clamp(depth-.3,.75,1.25),used=[],p=new THREE.Vector3();
    const offBody=(a,c,r)=>Math.hypot(Math.max(0,Math.abs(a)-.5),Math.max(0,Math.abs(c)-.95))>=r;
    const ok=(a,c,r,gap)=>offBody(a,c,r>.35?.14:r)&&used.every(u=>Math.hypot(a-u[0],c-u[1])>=gap)&&free(props.localToWorld(p.set(a,0,c)),r);
    const spots=(z0,s)=>{const l=[[x,z0],[-.75,z0]];[s,-s].forEach(k=>[-.75,-.35,.1,.5,.9].forEach(a=>[1.3,1.7,2.1].forEach(c=>l.push([a,k*c]))));return l;};
    [[-1.12,-1,.1],[.95,1,.05],[1.68,1,.1]].forEach(([z,s,dx],i)=>{const g=people[i].g,q=spots(z,s).map(([a,c])=>[a+dx,c]).find(([a,c])=>ok(a,c,.42,.7));g.visible=!!q;if(q){g.position.set(q[0],0,q[1]);used.push(q);}});
    const taken=[];
    piles.forEach((pile,i)=>{const s=i?1:-1,q=spots(i?2.25:-1.75,s).find(([a,c])=>pile.every(o=>ok(a+o.dx,c+o.z,.3,.52)));
      pile.forEach(o=>{o.o.visible=!!q;if(q){o.o.position.set(q[0]+o.dx,o.y,q[1]+o.z);taken.push([q[0]+o.dx,q[1]+o.z]);}});used.push(...taken);});
  }
  const v=new THREE.Vector3();
  function face(head){people.forEach(p=>{p.g.getWorldPosition(v);p.g.rotation.y=Math.atan2(head.x-v.x,head.z-v.z)-props.rotation.y;});}  /* 路人一直面向玩家 */
  return {g,win,props,people,piles,place,face};
}

/* 海浪與海鷗：用程式合成，音量壓低，不蓋過 AED 提示聲 */
export function seaSound(ac){
  const out=ac.createGain();out.gain.value=0;out.gain.linearRampToValueAtTime(1,ac.currentTime+2);out.connect(ac.destination);
  const buf=ac.createBuffer(1,ac.sampleRate*4,ac.sampleRate),d=buf.getChannelData(0);let l=0;for(let i=0;i<d.length;i++){l=(l+.03*(Math.random()*2-1))/1.03;d[i]=l*3;}
  const n=ac.createBufferSource();n.buffer=buf;n.loop=true;const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=650;const g=ac.createGain();g.gain.value=.055;
  const lfo=ac.createOscillator(),lg=ac.createGain();lfo.frequency.value=.13;lg.gain.value=.035;lfo.connect(lg).connect(g.gain);n.connect(f).connect(g).connect(out);n.start();lfo.start();
  const gull=()=>{for(let i=0;i<3;i++){const t=ac.currentTime+i*.32,o=ac.createOscillator(),k=ac.createGain();o.type='triangle';o.frequency.setValueAtTime(1050,t);o.frequency.linearRampToValueAtTime(1500,t+.08);o.frequency.exponentialRampToValueAtTime(800,t+.27);k.gain.setValueAtTime(0,t);k.gain.linearRampToValueAtTime(.014,t+.05);k.gain.exponentialRampToValueAtTime(.0005,t+.28);o.connect(k).connect(out);o.start(t);o.stop(t+.3);}};
  const id=setInterval(gull,11000);
  return ()=>{clearInterval(id);out.gain.cancelScheduledValues(ac.currentTime);out.gain.setTargetAtTime(0,ac.currentTime,.15);setTimeout(()=>{n.stop();lfo.stop();out.disconnect();},800);};
}
