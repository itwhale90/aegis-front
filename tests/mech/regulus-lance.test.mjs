import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Raycaster,Vector3} from '../../assets/three/three.module.min.js';
import {loadModel} from '../../mechs/05-regulus/06-production/regulus-visibility.mjs';
import {fitLanceGrip} from '../../mechs/05-regulus/05-motion/pose.mjs';
import {sampleRegulus} from '../../mechs/05-regulus/05-motion/motion.mjs';
import {paint} from '../../mechs/05-regulus/05-motion/ink.mjs';
import {bladePoint} from '../../mechs/05-regulus/05-motion/strike.mjs';

test('R15 · 양면 발광부와 손잡이, 실제 날 끝과 명중점을 검사한다',async()=>{
 const root=await loadModel();
 const mount=root.getObjectByName('lance'),grip=root.getObjectByName('gripL');
 const parts=mount.children;
 for(const part of grip.children.filter(o=>o.isMesh)){
  const expected=part.clone();
  fitLanceGrip([expected],true);
  assert.ok(part.quaternion.angleTo(expected.quaternion)<1e-5);
 }
 const finger=grip.getObjectByName('Armor_Digit');
 const tone=o=>paint({o,gray:o.material});
 assert.ok(parts.every(o=>tone(o)));
 const tip=new Vector3();
 const dir=mount.worldToLocal(bladePoint(root)).normalize();
 let end=0;
 root.updateMatrixWorld(true);
 for(const o of parts){
  const attr=o.geometry.attributes.position;
  for(let j=0;j<attr.count;j++){
   const v=new Vector3().fromBufferAttribute(attr,j).applyMatrix4(o.matrix);
   if(dir.dot(v)>end){end=dir.dot(v);tip.copy(v)}
  }
 }
 assert.ok(Math.abs(end-92)<.001);
 const normal=new Vector3(-.70,0,.78).transformDirection(mount.matrixWorld);
 for(const sign of [-1,1]){
  const origin=bladePoint(root,51).addScaledVector(normal,sign*15);
  const ray=new Raycaster(origin,normal.clone().multiplyScalar(-sign));
  assert.ok(['core','amber'].includes(tone(ray.intersectObjects(parts,false)[0].object)));
 }
 for(const id of ['hover','boost','thrust','rush','hit','down']){
  for(let i=0;i<=60;i++){
   sampleRegulus(root,id,i/60,false,15);
   const hit=bladePoint(root);
   const across=new Vector3(1,0,0).transformDirection(finger.matrixWorld);
   assert.ok(across.angleTo(hit.clone().sub(bladePoint(root,0)))<1e-5,id+' '+i);
   assert.ok(mount.localToWorld(tip.clone()).distanceTo(hit)<.1);
   assert.ok(grip.getWorldPosition(new Vector3()).distanceTo(bladePoint(root,0))<.001);
  }
 }
});
