import {test} from 'node:test';
import assert from 'node:assert/strict';
import {factoryMap} from '../../core/maps/factory-map.mjs';
import {flightTime} from '../../web/src/effects/flight-motion.mjs';
import {travel,tileUnits,wheelAngle} from '../../tools/foundry/frames/run-motion.mjs';
import {rollers,wheelScale} from '../../production/parts/kits/heron-d/roller.mjs';

test('헤론 비교 경로는 군수 산업단지의 평지 도로에 한정',()=>{
 const y=factoryMap.tiles.findIndex(row=>row.every(kind=>kind==='road'));
 assert.ok(y>=0&&factoryMap.width>=11);
 assert.ok(factoryMap.heights[y].every(h=>!h));
});

for(const n of [4,7,10])test(n+'칸 출발과 도착, 속도 동기화와 정지',()=>{
 const baseline=flightTime('line',n);
 assert.equal(travel(n,1.25,0,false).duration,baseline);
 for(let pct=80;pct<=160;pct+=5){
  const speed=pct/100,ms=baseline/speed;
  let last=0;
  for(let i=-10;i<=110;i++){
   const t=ms*i/100;
   const p=travel(n,speed,t,true);
   assert.ok(p.distance>=last&&p.distance<=1);
   assert.ok(p.power>=0&&p.power<=1);
   if(i<0||i>100){
    assert.equal(p.distance,i<0?0:1);
    assert.equal(p.power+p.brake+p.launch,0);
   }
   if(pct===100)assert.equal(p.distance,travel(n,speed,t,false).distance);
   last=p.distance;
  }
  assert.equal(travel(n,speed,ms,true).state,'도착');
 }
});

test('앞뒤 차축의 이동량은 전장 이동과 다리의 상대 변위를 한번씩 포함',()=>{
 for(const scale of Object.values(wheelScale)){
  for(const {radius} of rollers.find(r=>r.id==='roller2').axles){
   for(const offset of [-12,0,8]){
    const arc=wheelAngle(7,offset,scale,radius)*radius*scale;
    assert.ok(Math.abs(arc-(7*tileUnits+offset))<1e-6);
   }
  }
 }
});
