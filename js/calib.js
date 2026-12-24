/* 配合假人：不用點位置。眼鏡看地板，把「比地板高起來」的格子找出來，算出假人在哪裡、朝哪邊。
 * 單位都是公尺；門檻是操作用參數，不是醫學數字。 */
import * as THREE from 'three';
export const CELL=.05,HEAD=-.86,CHEST=-.3,TOP=.2;  /* 模型的頭頂、胸口（z）與胸口高度（y） */
const LOW=.07,HIGH=.6,V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
/* 地板格子：每一格記錄量到「高起來」和「是地板」各幾次 */
export function makeMap(){
  const cells=new Map(),bins=new Map();let n=0,floor=0;
  return {cells,get n(){return n;},get floor(){return floor;},
    clear(){cells.clear();bins.clear();n=0;floor=0;},
    add(p,head){
      if(Math.abs(p.y)<.12){const b=Math.round(p.y*100),c=(bins.get(b)||0)+1;bins.set(b,c);if(c>=20&&c>=(bins.get(Math.round(floor*100))||0))floor=b/100;}  /* 最常量到的高度就是地板，眼鏡的地板高度可能差幾公分 */
      const h=p.y-floor;if(h>HIGH||h<-.15||Math.hypot(p.x-head.x,p.z-head.z)<.35)return;n++;  /* 太高的是桌椅和人；離玩家太近的是自己的腳 */
      const x=Math.round(p.x/CELL),z=Math.round(p.z/CELL),k=x+','+z;let c=cells.get(k);if(!c)cells.set(k,c={x,z,up:0,down:0,y:0});
      if(h>LOW){c.up++;c.y+=(p.y-c.y)/c.up;}else c.down++;
      if(c.up+c.down>40){c.up*=.5;c.down*=.5;}
    },
    raised(){return [...cells.values()].filter(c=>c.up>c.down);}};
}
const pct=(a,q)=>a[Math.min(a.length-1,Math.max(0,Math.round((a.length-1)*q)))],asc=a=>a.sort((p,q)=>p-q);
/* 從高起來的格子找出假人；near：玩家看的地方。找不到或不像人就回傳 null */
export function detect(raised,near,floor=0){
  /* 相鄰的格子連成一塊，取玩家正在看的那塊 */
  const left=new Map(raised.map(c=>[c.x+','+c.z,c]));let best=null;
  while(left.size){const [k0,c0]=left.entries().next().value;left.delete(k0);const g=[c0];
    for(let i=0;i<g.length;i++)for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++){const k=(g[i].x+a)+','+(g[i].z+b),c=left.get(k);if(c){left.delete(k);g.push(c);}}
    if(Math.min(...g.map(c=>Math.hypot(c.x*CELL-near.x,c.z*CELL-near.z)))<.6&&(!best||g.length>best.length))best=g;}
  if(!best||best.length*CELL*CELL<.1)return null;
  const n=best.length,mx=best.reduce((s,c)=>s+c.x,0)/n*CELL,mz=best.reduce((s,c)=>s+c.z,0)/n*CELL;let xx=0,zz=0,xz=0;
  best.forEach(c=>{const x=c.x*CELL-mx,z=c.z*CELL-mz;xx+=x*x;zz+=z*z;xz+=x*z;});
  const a=.5*Math.atan2(2*xz,xx-zz),ux=Math.cos(a),uz=Math.sin(a);  /* 身體的長軸 */
  const q=best.map(c=>{const x=c.x*CELL-mx,z=c.z*CELL-mz;return {s:x*ux+z*uz,t:-x*uz+z*ux,y:c.y};}),S=asc(q.map(c=>c.s)),T=asc(q.map(c=>c.t)),s0=pct(S,.01),s1=pct(S,.99),L=s1-s0+CELL,W=pct(T,.98)-pct(T,.02)+CELL;
  if(L<.55||L>2.1||W<.2||W>1||L/W<1.25||n*CELL*CELL/(L*W)<.3)return null;
  /* 一段一段量寬度。全身假人：最寬的是肩膀，離肩膀近的那端是頭；只有上半身的：比較窄的那端是頭 */
  const m=Math.max(3,Math.round(L/.1)),sl=Array.from({length:m},(_,i)=>{const t=q.filter(c=>Math.min(m-1,Math.floor((c.s-s0+CELL/2)/L*m))===i).map(c=>c.t);return t.length?{w:Math.max(...t)-Math.min(...t)+CELL,mid:(Math.max(...t)+Math.min(...t))/2}:{w:0,mid:0};});
  const wide=sl.map((c,i)=>(c.w*2+(sl[i-1]||c).w+(sl[i+1]||c).w)/4),top=Math.max(...wide);let sum=0,cnt=0;wide.forEach((w,i)=>{if(w>top*.93){sum+=(i+.5)/m;cnt++;}});
  const tip=l=>(l[0].w+l[1].w)/2,headAtStart=L>1.2?sum/cnt<=.5:tip(sl)<=tip([...sl].reverse()),e=headAtStart?s0-CELL/2:s1+CELL/2,dir=headAtStart?1:-1,mids=asc((headAtStart?sl:[...sl].reverse()).filter((c,i)=>c.w&&i*L/m<.8).map(c=>c.mid)),mid=mids[mids.length>>1];
  const z=V(ux*dir,0,uz*dir),pos=V(mx+ux*e-uz*mid,0,mz+uz*e+ux*mid).addScaledVector(z,-HEAD),up=pct(asc(q.map(c=>c.y)),.85)-floor-TOP;
  pos.y=floor+(up<.06?0:up);  /* 高出一截表示假人放在墊子上 */
  return {pos,yaw:Math.atan2(z.x,z.z),n};
}
/* 看著胸口來放：胸口在 q，身體橫在玩家面前，頭在右手邊 */
export function byGaze(q,head){
  const d=head.clone().sub(q).setY(0),yaw=Math.atan2(-d.z,d.x);
  return {pos:q.clone().sub(V(0,0,CHEST).applyAxisAngle(V(0,1,0),yaw)),yaw};
}
