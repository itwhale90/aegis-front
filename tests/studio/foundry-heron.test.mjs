import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadStudio} from '../../tools/foundry/design.mjs';
import {unpack} from '../../tools/foundry/glb.mjs';
import {slotOf} from '../../tools/foundry/slots.mjs';

const studio=await loadStudio();
const size=(parts,axis)=>{
 const values=parts.flatMap(p=>Array.from(p.positions.filter((v,i)=>i%3===axis)));
 return Math.max(...values)-Math.min(...values);
};
test('D06 · 세 모듈과 센서 헤드로 일반형 복원',()=>{
 const {generalKey:key}=studio;
 const members=studio.generalSections.flatMap(s=>s.members);
 assert.deepEqual(['head','weapon',...members].sort(),studio.slots.map(s=>s.id).sort());
 const start=studio.preset(new URLSearchParams('kit=rampart&weapon=rifle'));
 let r=studio.equip(start,'head',key);
 for(const section of studio.generalSections){
  const before=r;
  r=studio.generalPart(r,section.id);
  for(const id in r.parts)assert.equal(r.parts[id],section.members.includes(id)?key:before.parts[id]);
  assert.deepEqual(r.colors,start.colors);
  assert.deepEqual(r.mark,start.mark);
  studio.build(r);
 }
 assert.deepEqual(studio.roenFinish(r),studio.general('standard','rifle'));
});
test('D06 · 표준형의 승인된 원형과 관절별 장갑 치수 일치',()=>{
 const raw=unpack(readFileSync('production/drafts/42-heron-d/04-model/model.glb'));
 const {parts}=unpack(studio.build(studio.general('standard','rifle'),{merge:false}).bytes);
 for(const p of raw.parts){
  if(p.parent==='weapon'||p.name.startsWith('Roen'))continue;
  const parent=p.parent.replace(/^(digits|tips|thumb)/,'grip');
  const name=p.name.startsWith('Badge_Enamel')?'Badge_Enamel'+parent.at(-1):p.name;
  const q=parts.find(q=>q.parent===parent&&(q.name===name||q.name==='Pack_'+name));
  assert.ok(q,p.name);
  assert.deepEqual(q.positions,p.positions,p.name);
 }
});
for(const {id:frame} of studio.units)test('D06 · '+frame+' 무장 교체, 두 국장판, 종아리 분사축',()=>{
 const r=studio.general(frame);
 assert.deepEqual(studio.preset(new URLSearchParams({kit:'heron-d',frame})),r);
 const joints=studio.build(r).joints;
 assert.equal(Object.keys(joints).length,28);
 for(const {id} of studio.options(r,'weapon')){
  const design=studio.equip(r,'weapon',id);
  const built=studio.build(JSON.parse(JSON.stringify(design)),{merge:false});
  const {nodes,parts,animations}=unpack(built.bytes);
  assert.deepEqual(built.joints,joints);
  const head=parts.filter(p=>slotOf(p)==='head');
  assert.ok(size(head,0)<13&&size(head,1)<16);
  assert.equal(parts.filter(p=>/^Insignia_[LR]$/.test(p.name)).length,2);
  assert.equal(parts.filter(p=>p.name==='Insignia_shield').length,id==='shield'?1:0);
  for(const s of ['L','R']){
   const node=k=>nodes.find(n=>n.name===k+s);
   const vector=node('vector');
   assert.ok(node('knee').children.includes(nodes.indexOf(vector)));
   assert.ok(vector.children.includes(nodes.indexOf(node('vernier'))));
   for(const clip of animations){
    const channel=clip.channels.find(c=>nodes[c.target.node]===vector);
    assert.ok(clip.samplers[channel.sampler].output.every(Number.isFinite));
   }
  }
 }
});
