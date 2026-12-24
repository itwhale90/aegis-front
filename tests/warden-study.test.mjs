import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '../assets/three/three.module.min.js';
import {makeFrameStudy,frameDefaults,makeWarden,makeLongFrame,poseWarden} from '../src/warden-study.mjs';

for(const refined of [false,true])test((refined?'B–D ':'A ')+'워든 조준과 반동 중 손은 총의 두 장착점에 붙고 화염은 총구에서 시작한다',()=>{
 const m=makeWarden(refined);
 assert.equal(m.head.getObjectByName('Center crest').position.x,0);
 for(const kick of [0,.5,1]){
  poseWarden(m,{aim:1,kick,boost:0,fire:kick===0?1:0},.5);
  m.root.updateMatrixWorld(true);
  for(const {hand,side,arm} of m.limbs){
   const grip=side<0?new Vector3(-.22,.035,.79):new Vector3();
   const wrist=hand.getWorldPosition(new Vector3());
   assert.ok(wrist.distanceTo(m.gun.localToWorld(grip))<1e-6);
   assert.ok(wrist.distanceTo(arm.localToWorld(new Vector3(0,-1,0)))<1e-6);
  }
  assert.equal(m.flash.visible,kick===0);
  assert.ok(m.flash.getWorldPosition(new Vector3()).distanceTo(m.gun.localToWorld(new Vector3(0,.49,refined?1.84:1.69)))<1e-6);
 }
});

test('비율 개선형은 원형의 치수를 유지한 채 별도 모델에서 총기와 손 위치를 정렬한다',()=>{
 const old=makeWarden(true),next=makeLongFrame();
 assert.equal(old.gun.scale.z,1);
 assert.equal(next.gun.scale.z,1.23);
 assert.equal(next.limbs[0].thigh.scale.y,1.17);
 for(const kick of [0,.5,1]){
  poseWarden(next,{boost:0,aim:1,kick,fire:1},0);
  next.root.updateMatrixWorld(true);
  for(const {side,hand} of next.limbs){
   const grip=side<0?new Vector3(-.22,.035,.79):new Vector3();
   assert.ok(hand.getWorldPosition(new Vector3()).distanceTo(next.gun.localToWorld(grip))<1e-6);
  }
 }
});

test('J–N 양손 견착과 총구가 부품 배율 변경 뒤에도 유지된다',()=>{
 const baseline=makeWarden(true);
 for(const key of 'JKLMN'){
  const m=makeFrameStudy(key);
  if(key==='L')m.resize({...frameDefaults,weapon:130,legs:125,grip:90});
  for(const kick of [0,.5,1]){
   poseWarden(m,{boost:0,aim:1,kick,fire:1},0);
   m.root.updateMatrixWorld(true);
   for(const {side,hand} of m.limbs){
    const grip=side<0?new Vector3(-.22,.035,.79):new Vector3();
    assert.ok(hand.getWorldPosition(new Vector3()).distanceTo(m.gun.localToWorld(grip))<1e-6);
   }
   assert.equal(m.flash.parent,m.gun);
   assert.equal(m.flash.position.z,key==='L'?1.93:1.84);
  }
 }
 assert.equal(baseline.gun.scale.z,1);
 assert.equal(baseline.limbs[0].shin.scale.y,1);
});
