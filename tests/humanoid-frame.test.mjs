import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from '../assets/three/three.module.min.js';
import {preset,dimensions,fields,parseProfiles} from '../src/frame-profiles.mjs';
import {frames,makeFrame,poseFrame,resizeFrame} from '../src/humanoid-frame.mjs';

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

test('체형 조절 끝값에서도 팔과 다리 길이, 양손 조준과 기본값 복원 유지',()=>{
 for(const p of frames){
  const m=makeFrame(p);
  for(let mask=0;mask<32;mask++){
   const d=preset(p);
   fields.forEach(([key,,low,high],i)=>d[key]=mask&(1<<i)?high:low);
   resizeFrame(m,dimensions(d));
   for(const t of [0,.5,1]){
    poseFrame(m,t,t);
    const span=p.id==='C'&&d.span===120?1.53:1.28*d.span/100;
    near(distance(...m.limbs.map(l=>l.shoulder)),2*span);
    near(m.trunk.scale.z,d.depth/100);
    near(m.waist.scale.x,d.waist/100);
    for(const l of m.limbs){
     near(distance(l.shoulder,l.fore)+distance(l.fore,l.hand),2.48*d.arm/100);
     near(distance(l.thigh,l.shin)+distance(l.shin,l.foot),2.78*d.leg/100);
     if(t===1)near(distance(l.hand,m.grips[l.s<0?0:1]),0);
    }
   }
  }
  resizeFrame(m,dimensions(preset(p)));
  near(m.p.span,p.span);
  near(m.limbs[0].fore.getObjectByName('Segment').scale.y,1);
 }
});
test('워든으로 시작하고 저장된 비율과 편집값을 독립적으로 읽는다',()=>{
 const data=parseProfiles(null);
 assert.deepEqual(data.draft,{base:'W',span:100,depth:94,waist:90,arm:104,leg:106});
 data.saved.push({...data.draft,name:'워든 01'});
 data.draft.leg=111;
 const loaded=parseProfiles(JSON.stringify(data));
 assert.equal(loaded.saved[0].leg,106);
 assert.equal(loaded.draft.leg,111);
 assert.throws(()=>parseProfiles(JSON.stringify({...data,version:2})));
 data.saved[0].span=400;
 assert.throws(()=>parseProfiles(JSON.stringify(data)));
});
