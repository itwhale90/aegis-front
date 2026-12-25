import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Box3,Vector3} from '../../../assets/three/three.module.min.js';
import {loadGLB,measure} from '../../../scripts/final-plan.mjs';
import {parents} from '../../../src/mechs/humanoid.mjs';
import {sample,clips} from '../05-motion/motion.mjs';

const here=new URL('../',import.meta.url);
const json=file=>JSON.parse(readFileSync(new URL(file,here)));
const mech=json('mech.json');
const {scene,animations}=await loadGLB(new URL(mech.model,here));
const ref=json('../../mechs/05-regulus/02-blueprint/final.json');
const frame=(await loadGLB(new URL('04-model/frame.glb',here))).scene;
const report=JSON.parse(JSON.stringify(measure(scene,mech)));
assert.deepEqual(report.joints,ref.joints);
assert.deepEqual(report.joints,json('02-blueprint/final.json').joints);
assert.deepEqual(animations.map(a=>a.name),Object.keys(clips));
assert.equal(report.sockets.gripGap,0);
const pt=node=>node.getWorldPosition(new Vector3());
for(const k of Object.keys(parents)){
 assert.ok(pt(scene.getObjectByName(k)).distanceTo(pt(frame.getObjectByName(k)))<.001,k);
}
const box=node=>new Box3().setFromObject(node,true);
const gaps={};
function clearance(pose){
 scene.updateMatrixWorld(true);
 for(const [side,s] of [['L',-1],['R',1]]){
  const part=k=>scene.getObjectByName(k+side);
  assert.equal(part('claw').parent,part('grip'));
  assert.equal(part('claw').position.length(),0);
  const claw=box(part('claw'));
  const thigh=new Box3();
  for(const obj of part('hip').children)if(obj.isMesh)thigh.union(box(obj));
  const inner=b=>s>0?b.min.x:-b.max.x;
  const outer=b=>s>0?b.max.x:-b.min.x;
  const gap=inner(claw)-outer(thigh);
  let distance=Infinity;
  for(const j of part('jetMount').children.filter(o=>o.isMesh)){
   const digits=[];
   part('claw').traverse(o=>{if(o.isMesh)digits.push(o)});
   for(const c of digits){
    const jet=box(j),finger=box(c);
    const delta=jet.max.clone().sub(finger.min).min(finger.max.clone().sub(jet.min)).min(new Vector3());
    distance=Math.min(distance,delta.length());
   }
  }
  assert.ok(gap>0&&distance>0,pose+side+' claw clearance');
  gaps[pose+side]=[gap,distance].map(v=>+v.toFixed(2));
 }
}
clearance('neutral');
for(const phase of [0,.25,.5,.75,1]){
 sample(scene,'hover',phase);
 clearance('hover'+phase);
}
console.log('Minimum lateral thigh clearance and jet box distance (U)',gaps);
