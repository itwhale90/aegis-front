import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '../assets/three/three.module.min.js';
import {makeWarden,poseWarden} from '../src/warden-study.mjs';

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
