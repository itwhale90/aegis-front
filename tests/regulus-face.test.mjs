import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '../assets/three/three.module.min.js';
import {loadModel,exposure} from '../scripts/regulus-visibility.mjs';
const models=await Promise.all(['r1','r2','r3','r4'].map(loadModel));
const at=(m,n)=>m.getObjectByName(n).getWorldPosition(new Vector3());
test('레귤루스 얼굴 비교 · 목만 후퇴하고 어깨·골반·손·다리 기준점은 동일하다',()=>{
 for(const m of models.slice(1)){
  for(const name of ['waist','shoulderL','shoulderR','gripR','hipL','kneeR','toeL','boosterL']){
   assert.ok(at(m,name).distanceTo(at(models[0],name))<.0001,name);
  }
  assert.ok(Math.abs(at(models[0],'neck').z-at(m,'neck').z-2.2)<.0001);
 }
});
test('레귤루스 R4 · 양쪽 사선과 측면에서 렌즈가 보이고 단순 축소보다 투영 면적이 넓다',()=>{
 for(const angle of [0,35,-35,90,-90]){
  const r4=exposure(models[3],angle,.2);
  assert.ok(r4.visible>0&&r4.visible/r4.total>.94);
  assert.ok(r4.visible>exposure(models[1],angle,.2).visible);
  if(Math.abs(angle)===90)assert.ok(r4.visible>exposure(models[2],angle,.2).visible);
 }
});
