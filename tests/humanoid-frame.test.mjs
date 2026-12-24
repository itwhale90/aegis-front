import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '../assets/three/three.module.min.js';
import {frames,makeFrame,poseFrame} from '../src/humanoid-frame.mjs';

const pos=node=>node.getWorldPosition(new Vector3());
const distance=(a,b)=>pos(a).distanceTo(pos(b));
function near(a,b){assert.ok(Math.abs(a-b)<1e-6,`${a} vs ${b}`)}
for(const p of frames)test(`${p.id} 부유와 조준 중 관절 길이 및 소총 고정`,()=>{
 const m=makeFrame(p);
 for(let i=0;i<=100;i++){
  const t=i/100;
  for(const hover of [t,1]){
   poseFrame(m,hover,t);
   for(const l of m.limbs){
    near(distance(l.shoulder,l.fore),p.arm*1.29);
    near(distance(l.fore,l.hand),p.arm*1.19);
    near(distance(l.thigh,l.shin),p.leg*1.32);
    near(distance(l.shin,l.foot),p.leg*1.46);
    if(l.s===1||t===1)near(distance(l.hand,m.grips[l.s<0?0:1]),0);
   }
   near(distance(m.limbs[0].shoulder,m.limbs[1].shoulder),p.span*2);
   assert.ok(pos(m.muzzle).z>pos(m.grips[0]).z);
  }
 }
 poseFrame(m,0,0);
 assert.equal(m.gun.visible,false);
});
