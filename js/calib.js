/* 配合假人：用假人身上四點（兩側肩膀、兩側腰部）算出虛擬傷者的位置、方向、大小。
 * 模型的對應點在 models.js 的 PROF（肩膀最寬處、褲腰）。單位都是公尺；門檻是操作用參數，不是醫學數字。 */
import * as THREE from 'three';
export const MARK={sh:{x:.19,z:-.42},wa:{x:.165,z:0},y:.11};
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),clamp=THREE.MathUtils.clamp,flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
/* 模型上的四點：左肩、右肩、左腰、右腰（傷者的左邊＝+x） */
export const marks=()=>[V(MARK.sh.x,MARK.y,MARK.sh.z),V(-MARK.sh.x,MARK.y,MARK.sh.z),V(MARK.wa.x,MARK.y,0),V(-MARK.wa.x,MARK.y,0)];
/* p：依序點到的四點，前兩點是肩膀、後兩點是腰部，每一對先點哪一邊都可以。點錯時回傳 null */
export function fit(p){
  const sm=p[0].clone().add(p[1]).multiplyScalar(.5),wm=p[2].clone().add(p[3]).multiplyScalar(.5),down=wm.clone().sub(sm).setY(0),len=down.length();
  const ws=flat(p[0],p[1]),ww=flat(p[2],p[3]);
  if(len<.15||len>.85||ws<.18||ws>.7||ww<.15||ww>.65)return null;
  if(Math.max(...p.map(q=>q.y))-Math.min(...p.map(q=>q.y))>.3)return null;
  const x0=V(0,1,0).cross(down).normalize();  /* 臉朝上時，傷者左邊的方向 */
  const pair=(a,b)=>a.clone().sub(b).dot(x0)>0?[a,b]:[b,a],[ls,rs]=pair(p[0],p[1]),[lw,rw]=pair(p[2],p[3]),q=[ls,rs,lw,rw];
  /* 四點一起決定方向，減少單點手抖的影響 */
  const z=down.clone().multiplyScalar(-MARK.sh.z);[[ls,rs,MARK.sh.x],[lw,rw,MARK.wa.x]].forEach(([a,b,w])=>z.add(a.clone().sub(b).setY(0).cross(V(0,1,0)).multiplyScalar(w)));z.normalize();
  if(z.angleTo(down)>.5||[[ls,rs],[lw,rw]].some(([a,b])=>a.clone().sub(b).setY(0).angleTo(V(0,1,0).cross(z))>.6))return null;
  const yaw=Math.atan2(z.x,z.z),sx=clamp((ws+ww)/(2*(MARK.sh.x+MARK.wa.x)),.75,1.35),sz=clamp(len/-MARK.sh.z,.75,1.35),scale=V(sx,(sx+sz)/2,sz);
  const quat=new THREE.Quaternion().setFromAxisAngle(V(0,1,0),yaw),pos=q.reduce((s,v)=>s.add(v),V()).multiplyScalar(.25).sub(V(0,MARK.y,MARK.sh.z/2).multiply(scale).applyQuaternion(quat));
  const err=Math.max(...marks().map((m,i)=>m.multiply(scale).applyQuaternion(quat).add(pos).distanceTo(q[i])));
  return {pos,yaw,scale,err,q};
}
/* 點的順序弄混（例如沿著同一側點下來）也能對：第一點當肩膀，另一個肩膀三種可能都試，取誤差最小的 */
export const solve=p=>[[0,1,2,3],[0,2,1,3],[0,3,1,2]].map(o=>fit(o.map(i=>p[i]))).filter(Boolean).sort((a,b)=>a.err-b.err)[0]||null;
/* 按下扳機那一刻的位置：扣扳機會讓手抖，所以取最近 0.3 秒裡最穩的 0.1 秒平均；離現在超過 2.5 公分的不用（手還在移動） */
export function steady(tips,now){
  let best=now,score=Infinity;const T=tips.length?tips[tips.length-1].t:0;
  tips.forEach((e,i)=>{const w=tips.slice(0,i+1).filter(q=>e.t-q.t<=100);if(w.length<2||e.t-w[0].t<50)return;
    const m=w.reduce((s,q)=>s.add(q.p),V()).multiplyScalar(1/w.length);if(m.distanceTo(now)>.025)return;
    const s=Math.max(...w.map(q=>q.p.distanceTo(m)))+(T-e.t)*1e-5;if(s<score){score=s;best=m;}});
  return best.clone();
}
