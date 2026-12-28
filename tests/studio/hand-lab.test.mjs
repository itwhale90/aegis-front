import test from 'node:test';
import assert from 'node:assert/strict';
import {handParts,handKey} from '../../production/parts/kits/heron-d/hands.mjs';
import {loadStudio} from '../../tools/foundry/design.mjs';
import {unpack} from '../../tools/foundry/glb.mjs';

test('H3 · 양손 미러와 15개 손 설계의 관절',()=>{
 for(const style of 'ABC')for(const pose of ['H01','H02','H03','H04','H05']){
  const left=handParts(style,pose,'L'),right=handParts(style,pose,'R');
  assert.equal(left.filter(p=>p.name.includes('Digit')).length,12);
  left.forEach((p,i)=>{
   assert.equal(p.name,right[i].name);
   for(let k=0;k<3;k++){
    const axis=m=>Array.from(m.positions).filter((_,j)=>j%3===k);
    const a=axis(p),b=axis(right[i]);
    assert.ok(Math.abs(Math.max(...a)-(k?Math.max(...b):-Math.min(...b)))<1e-5);
   }
  });
 }
});

test('H3 · RD-02 공용 파지, GLB 보조손 복귀, 보존본 독립성',async()=>{
 const lib=await loadStudio(),preset=q=>lib.preset(new URLSearchParams(q));
 const old=preset('imperial=A&hands=grip2');
 const before=lib.build(old).bytes;
 for(const [i,id] of [...'ABF'].entries()){
  const style='ABC'[i];
  for(const weapon of ['rifle','shield','cannon','blades','none']){
   const unit=preset('imperial='+id+'&hands='+style+'&weapon='+weapon);
   const hero=preset('kit=heron-d&legs=roller2&frame='+unit.frame+'&hands='+style+'&weapon='+weapon);
   assert.equal(unit.parts.handR,handKey(style));
   assert.equal(hero.parts.handL,unit.parts.handR);
   assert.equal(hero.parts.feet,unit.parts.feet);
   const {nodes,animations}=unpack(lib.build(unit).bytes);
   const finger=nodes.findIndex(n=>n.name==='Support_Hand3_Digit00');
   assert.equal(finger>=0,weapon==='rifle');
   if(weapon==='rifle')for(const key of ['attack','rollingShot']){
    const clip=animations.find(a=>a.name===key);
    const channel=clip.channels.find(c=>c.target.node===finger&&c.target.path==='rotation');
    const q=clip.samplers[channel.sampler].output;
    assert.deepEqual(q.slice(0,4),q.slice(-4));
    assert.ok(Math.abs(q[21])>.01);
   }
  }
 }
 assert.deepEqual(lib.build(old).bytes,before);
});

test('등급별 기본 손 · 중장 우선 및 수동 지정 보존',async()=>{
 const lib=await loadStudio();
 const preset=q=>lib.preset(new URLSearchParams(q));
 for(const q of ['imperial=B','kit=heron-d&hands=auto']){
  const regular=preset(q),elite=preset(q+'&grade=elite');
  assert.equal(regular.parts.handR,handKey('A'));
  assert.equal(elite.parts.handL,handKey('B'));
  const heavy=lib.changeFrame(elite,'heavy');
  assert.equal(heavy.parts.handR,handKey('C'));
  assert.equal(lib.changeFrame(heavy,'standard').parts.handL,handKey('B'));
  const manual=lib.equip(heavy,'handR',handKey('A'));
  assert.equal(manual.handGrade,undefined);
  assert.equal(lib.changeFrame(manual,'light').parts.handR,handKey('A'));
  assert.equal(lib.changeFrame(manual,'light').parts.handL,handKey('C'));
 }
 assert.equal(preset('imperial=F').parts.handL,handKey('C'));
});
