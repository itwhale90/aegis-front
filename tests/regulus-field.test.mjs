import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '../assets/three/three.module.min.js';
import {loadModel} from '../scripts/regulus-visibility.mjs';
import {formation,sortieRig,lane,flightSeconds,sequences,hitTime,markers,pixelScale} from '../src/regulus-sortie.mjs';
import {bladePoint} from '../src/regulus-strike.mjs';
import {boardProjection} from '../src/board-projection.mjs';
import {stopAngle} from '../src/camera-motion.mjs';
import {factoryBattle,terrain} from '../src/stages.mjs';

const root=await loadModel('r10'),cell=80*.72*Math.SQRT2;
const rig=sortieRig(root,cell);
const coords=p=>[p.x,p.y].join(',');
test('산업단지 시안은 기존 5종과 R15를 분리하고 이동과 돌진 도로를 비워 둔다',()=>{
 const s=formation();
 const team=Object.values(s.units).filter(u=>u.team==='ally'&&u.id!=='r15');
 assert.deepEqual(team.map(v=>v.type).sort(),['cannon','line','scout','shield','tempest']);
 assert.equal(new Set(Object.values(s.units).map(coords)).size,Object.keys(s.units).length);
 assert.equal(s.units.e3.x,lane.enemy);
 for(let x=lane.start+1;x<lane.enemy;x++){
  assert.equal(terrain(x,lane.y,s),'road');
  assert.ok(!Object.values(s.units).some(u=>u.x===x&&u.y===lane.y));
 }
 assert.ok(!factoryBattle().units.r15);
});
test('R15의 실제 창끝은 8방향 모두에서 피격 기체의 중심에 닿는다',()=>{
 const scene=formation();
 const target=new Vector3(0,rig.height,lane.enemy*cell/pixelScale);
 for(const t of [hitTime,hitTime+rig.hold*.9]){
  const f=rig.frame(t);
  assert.equal(f.recoil,0);
  assert.ok(bladePoint(root).distanceTo(rig.contact(f))<1e-5);
  const world=rig.fieldPoint(bladePoint(root),f);
  assert.ok(world.distanceTo(target)<1e-5);
  for(let i=0;i<8;i++){
   const p=boardProjection(scene,'angled',stopAngle(i));
   const base=p.point({x:f.x,y:lane.y}),end=p.point(scene.units.e3);
   const v=p.vector(1,0);
   const tilt=Math.hypot(v.y,p.vector(0,1).y)/Math.hypot(v.x,p.vector(0,1).x);
   const angle=Math.atan2(v.x,v.y/tilt)+f.turn;
   const tip=bladePoint(root);tip.z-=f.state.z;
   const x=base.x+(Math.cos(angle)*tip.x+Math.sin(angle)*tip.z)*pixelScale;
   const y=base.y+(Math.cos(angle)*tip.z-Math.sin(angle)*tip.x)*pixelScale*tilt;
   assert.ok(Math.hypot(x-end.x,y-end.y)<.001);
  }
 }
});
test('비행과 돌진은 전진 거리를 중복 적용하지 않고 정지 후에만 피격 반동을 낸다',()=>{
 let last=lane.start;
 const start=sequences.move[1]-.3-flightSeconds;
 for(let i=0;i<=100;i++){
  const {x}=rig.frame(start+flightSeconds*i/100);
  assert.ok(x>=last-1e-6&&x<=lane.launch);
  last=x;
 }
 assert.equal(last,lane.launch);
 const before=rig.frame(markers.돌진);
 assert.equal(before.health,false);
 assert.ok(bladePoint(root).distanceTo(rig.contact(before))>10);
 const after=rig.frame(hitTime+rig.hold+.09);
 assert.ok(after.recoil>.95&&after.health);
 assert.equal(rig.frame(sequences.full[1]).x,lane.enemy-1);
 assert.deepEqual(rig.frame(markers.돌진),before);
 assert.equal(rig.frame(0).x,lane.start);
});
