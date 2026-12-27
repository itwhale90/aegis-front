import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Raycaster,Vector3} from '../assets/three/three.module.min.js';
import {loadModel} from '../scripts/regulus-visibility.mjs';
import {attachLance} from '../src/regulus-lance.mjs';
import {sampleRegulus} from '../src/regulus-motion.mjs';
import {paint} from '../src/regulus-ink.mjs';
import {bladePoint} from '../src/regulus-strike.mjs';

test('R15 · 창 교체 시 양면 발광부와 손잡이, 실제 날 끝과 명중점을 검사한다',async()=>{
 const [root,weapon]=await Promise.all(['r10','lance'].map(loadModel));
 const mount=root.getObjectByName('lance'),grip=root.getObjectByName('gripL');
 const original=mount.children.slice();
 const swap=attachLance(root,weapon);
 const parts=mount.children.filter(o=>o.visible);
 const savedHand=(await loadModel('r15')).getObjectByName('gripL');
 const exported=savedHand.getObjectByName('lance').children;
 const glove=grip.children.filter(o=>o.isMesh);
 for(const part of glove){
  assert.ok(part.quaternion.angleTo(savedHand.getObjectByName(part.name).quaternion)<1e-5);
 }
 const finger=grip.getObjectByName('Armor_Digit');
 const geometry=pieces=>pieces.map(o=>[o.name,o.geometry.attributes.position.array]).sort(([a],[b])=>a.localeCompare(b));
 assert.deepEqual(geometry(exported),geometry(parts));
 const tone=o=>paint({o,gray:o.material});
 assert.ok(parts.every(o=>tone(o)));
 const tip=new Vector3();
 const dir=bladePoint(root).sub(bladePoint(root,0)).normalize();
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
 const normal=new Vector3(-.70,0,.78).normalize();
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
   swap(false);
   assert.ok(glove.every(o=>o.quaternion.w===1));
   assert.deepEqual(mount.children.filter(o=>o.visible),original);
   assert.ok(hit.distanceTo(bladePoint(root))<.001);
   swap(true);
   assert.ok(parts.every(o=>o.visible)&&original.every(o=>!o.visible));
  }
 }
});
