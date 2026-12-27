import test from 'node:test';
import assert from 'node:assert/strict';
import {pilots,studyMap,flightPose,duration} from '../../tools/motion/flight-study.mjs';

test('두 확장 전장에서 다섯 비행 경로의 6칸이 모두 열린다',()=>{
 for(const [w,h] of [[20,16],[24,18]]){
  const map=studyMap(w,h);
  assert.equal(map.tiles.flat().length,w*h);
  for(const {lane} of pilots)for(let i=2;i<=8;i++){
   assert.ok(['floor','road'].includes(map.tiles[h/2+lane][i]));
   assert.equal(map.heights[h/2+lane][i],0);
  }
 }
});
test('비대칭 가속과 감속에서도 역주행과 도착점 초과가 없다',()=>{
 for(const a of [.05,.24,.45])for(const b of [.05,.3,.45]){
  let prior=0;
  for(let i=0;i<=100;i++){
   const {power,distance}=flightPose(i/100,a,b);
   assert.ok(power>=0&&power<=1.000001&&distance>=prior&&distance<=1);
   prior=distance;
  }
  assert.equal(prior,1);assert.equal(flightPose(1,a,b).power,0);
 }
 for(const p of pilots)assert.equal(duration(p,4,.5),duration(p,4,1)*2);
});

import {flightTime} from '../../web/src/effects/flight-motion.mjs';
test('본편의 모든 기체는 시안 80% 기준으로 거리별 시간을 계산한다',()=>{
 for(const p of pilots)for(const cells of [1,2,4,6]){
  assert.equal(flightTime(p.type,cells),duration(p,cells,.8));
 }
 assert.equal(flightTime('line',2),537.5);
});
