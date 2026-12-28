import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadStudio} from '../../tools/foundry/design.mjs';
import {headChoices,imperialHead} from '../../tools/foundry/heads.mjs';
import {unpack} from '../../tools/foundry/glb.mjs';
const lib=await loadStudio();
const all=lib.options(null,'head'),visible=headChoices(all);
test('공용 투구와 구형 설계 호환',()=>{
 assert.equal(visible.filter(x=>x.id.includes('Imperial')).length,1);
 for(const {id} of all){
  assert.ok(headChoices(all,id).some(x=>x.id===id));
  assert.ok(lib.build(lib.equip(lib.general('standard'),'head',id)).bytes.length);
 }
 const presets=['A','B','F'].map(imperial=>lib.preset(new URLSearchParams({imperial})));
 assert.deepEqual(presets.map(r=>r.parts.head),Array(3).fill(imperialHead));
 assert.equal(new Set(presets.map(r=>r.parts.shoulderL)).size,3);
});
for(const {id:f} of lib.units)test(f+' · 장식 제외 얼굴 폭 및 전방 돌출 제한',()=>{
 for(const {id} of visible){
  const recipe=lib.equip(lib.general(f),'head',id);
  const parts=unpack(lib.build(recipe,{merge:false}).bytes).parts.filter(p=>p.parent==='neck');
  const mask=parts.filter(p=>/Casque|Helmet|Helm_Core|Camera_Hull|VK_Shell/.test(p.name));
  assert.ok(mask.length,id);
  for(const m of mask)for(let i=0;i<m.positions.length;i+=3){
   assert.ok(Math.abs(m.positions[i])<10,id+' width');
   assert.ok(m.positions[i+2]<13,id+' depth');
  }
 }
});
