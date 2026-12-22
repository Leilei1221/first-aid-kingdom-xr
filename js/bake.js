/* 把一個群組裡不會動、沒有貼圖的零件合併成一個模型（顏色存在頂點上），減少眼鏡每格要畫的次數。
 * keep：之後還會單獨動到的零件或子群組，不合併。 */
import * as THREE from 'three';
export function bake(root,keep=[]){
  root.updateWorldMatrix(true,true);const inv=root.matrixWorld.clone().invert(),skip=new Set(keep),list=[];
  (function walk(o){if(skip.has(o))return;const m=o.material;if(o.isMesh&&!o.isInstancedMesh&&m.isMeshStandardMaterial&&!m.map&&!m.transparent)list.push(o);o.children.forEach(walk);})(root);
  const pos=[],nor=[],col=[],M=new THREE.Matrix4();let side=THREE.FrontSide;
  for(const o of list){const g=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(M.multiplyMatrices(inv,o.matrixWorld)),c=o.material.color;if(o.material.side===THREE.DoubleSide)side=THREE.DoubleSide;
    const a=g.attributes.position.array,b=g.attributes.normal.array;for(let i=0;i<a.length;i++){pos.push(a[i]);nor.push(b[i]);}for(let i=0;i<a.length/3;i++)col.push(c.r,c.g,c.b);g.dispose();}
  for(const o of list){const kids=[...o.children];if(kids.length){const h=new THREE.Group();h.position.copy(o.position);h.quaternion.copy(o.quaternion);h.scale.copy(o.scale);o.parent.add(h);kids.forEach(k=>h.add(k));}o.parent.remove(o);o.geometry.dispose();}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  const m=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.75,side}));root.add(m);return m;
}
