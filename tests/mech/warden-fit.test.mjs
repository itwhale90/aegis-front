import {readFile} from 'node:fs/promises';
import {GLTFLoader} from '../../assets/three/GLTFLoader.js';
import {frames,makeFrame} from '../../tools/frame/humanoid-frame.mjs';
import {attachBlender} from '../../tools/warden/warden-sockets.mjs';
import {ref,fields,preset,fitPose,measure} from '../../tools/warden/warden-fit-data.mjs';
const rig=makeFrame(frames.find(f=>f.id==='W'));
const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(await readFile(new URL('../../tmp/initial-mechs/assets/warden/warden-x.glb',import.meta.url))).buffer,'');
attachBlender(rig,scene);
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {flight,fitted,restore} from '../../tools/warden/warden-fit-data.mjs';
function evaluate(v){
 fitPose(rig,v);
 const {bounds,points}=measure(rig,v.pitch);
 const b=bounds.body,h=b.max.y-b.min.y,c=b.getCenter(rig.root.position.clone());
 const targetH=ref.bottom-ref.top;
 const distances=Object.entries(ref.points).map(([key,[,x,y]])=>Math.hypot(
  (points[key].x-c.x)/h+v.dx/100-(x-ref.cx)/targetH,
  (c.y-points[key].y)/h+v.dy/100-(y-ref.top)/targetH+.5
 ));
 assert.equal(distances.length,16);
 assert.ok(distances.every(Number.isFinite));
 const ratio=(bounds.head.max.x-bounds.head.min.x)/(bounds.chest.max.x-bounds.chest.min.x);
 return {ratio,mean:distances.reduce((a,b)=>a+b)/distances.length};
}
test('워든 원화 맞춤 비율과 기준점 거리 및 X 복귀',()=>{
 const x=evaluate(preset()),fit=evaluate(fitted);
 assert.ok(fit.mean<.05 && fit.mean<x.mean);
 assert.ok(x.ratio>.88 && fit.ratio<.72);
 for(const i of [2,3])evaluate(Object.fromEntries(fields.map(f=>[f[0],f[i]])));
 assert.deepEqual(evaluate(preset()),x);
});
test('비율 저장은 모든 체형과 시점을 복원하고 부분 데이터 및 다른 버전은 거절한다',()=>{
 const save=(values,version=1)=>JSON.stringify({version,values});
 assert.deepEqual(restore(save(fitted)),fitted);
 for(const data of [save({}),save(fitted,3),save({...fitted,span:500}),'bad'])assert.throws(()=>restore(data));
});

test('비행 자세는 체형을 유지하며 기준점 오차를 줄이고 손과 소총의 위치 및 회전을 일치시킨다',()=>{
 const original=evaluate(fitted);
 const next=evaluate(flight);
 assert.ok(next.mean<original.mean && next.mean<.04);
 for(const yaw of [-180,-135,-90,-45,0,45,90,135]){
  for(const pose of [flight,{...flight,open1:21,bend1:39,wrist1:-34,turn1:26,barrel:124}]){
   fitPose(rig,{...pose,yaw});
   const hand=rig.limbs[1].hand;
   const grip=rig.grips[1];
   assert.ok(hand.getWorldPosition(hand.position.clone()).distanceTo(grip.getWorldPosition(hand.position.clone()))<1e-6);
   assert.ok(hand.getWorldQuaternion(hand.quaternion.clone()).angleTo(grip.getWorldQuaternion(hand.quaternion.clone()))<1e-6);
  }
 }
 assert.deepEqual(evaluate(fitted),original);
});
test('버전 1을 읽으면 자세만 초기화하고 버전 2는 개별 관절까지 복원한다',()=>{
 const old=Object.fromEntries(fields.slice(0,18).map(([k])=>[k,fitted[k]]));
 assert.deepEqual(restore(JSON.stringify({version:1,values:old})),fitted);
 assert.deepEqual(restore(JSON.stringify({version:2,values:flight})),flight);
 assert.throws(()=>restore(JSON.stringify({version:2,values:old})));
});

test('균형 비행은 정면에서 무릎과 발끝을 골반 양쪽에 놓고 측면에서 앞뒤로 구분한다',async()=>{
 const {balanced}=await import('../../tools/warden/warden-fit-data.mjs');
 const front=pose=>{
  fitPose(rig,{...pose,yaw:0});
  return measure(rig,0).points;
 };
 const before=front(flight),after=front(balanced);
 for(const joint of ['shin','toe']){
  const offset=p=>Math.abs((p[joint+0].x+p[joint+1].x)/2-p.hips.x);
  assert.ok(after[joint+0].x<after.hips.x && after[joint+1].x>after.hips.x);
  assert.ok(offset(after)<.08 && offset(after)<offset(before)*.2);
 }
 assert.ok(Math.abs(after.toe0.z-after.toe1.z)>.35);
 assert.ok(Math.abs(after.shoulder0.y-after.shoulder1.y)<1e-6);
});
