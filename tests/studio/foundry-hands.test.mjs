import {test} from 'node:test';
import assert from 'node:assert/strict';
import {handChoices} from '../../tools/foundry/hand-choices.mjs';
import {loadStudio} from '../../tools/foundry/design.mjs';
import {gripPose,glove} from '../../tools/foundry/frames/hand-motion.mjs';
const lib=await loadStudio();
test('손 · 공용 목록과 기존 설계 키 유지',()=>{
 for(const side of ['L','R']){
  const options=lib.options(null,'hand'+side);
  assert.equal(handChoices(options).length,12);
  for(const {id} of options)assert.ok(handChoices(options,id).some(o=>o.id===id));
 }
 assert.equal(gripPose('lance','R'),'H01');
 assert.equal(gripPose('spire','L'),'H03');
});
for(const {id} of lib.units)test(id+' · A/B/C 손잡이 축과 엄지 보조 동작',()=>{
 for(const handStyle of 'ABC')for(const side of ['L','R']){
  const kit={handStyle,modules:{['hand'+side]:[{material:{}}]}};
  for(const {id:weapon} of lib.options(null,'weapon')){
   const parts=glove(kit,side,weapon,id);
   for(const p of parts){
    assert.ok(p.positions.every(Number.isFinite)&&p.normals.every(Number.isFinite));
    assert.equal(p.parent,'grip'+side);
   }
   const thumb=parts.find(p=>p.name==='Hand3_Thumb');
   assert.equal(!!thumb.support,side==='R'&&weapon==='rifle');
   if(thumb.support)assert.notDeepEqual(thumb.support.positions,thumb.positions);
   if(!['H03','H05'].includes(gripPose(weapon,side)))continue;
   const axial=['lance','twinShields'].includes(weapon);
   const front=parts.find(p=>p.name==='Hand3_Digit11').positions;
   const min=Math.min(...front.filter((_,i)=>i%3===(axial?1:2)));
   assert.ok(min>1.4,weapon+' '+min);
  }
 }
});
