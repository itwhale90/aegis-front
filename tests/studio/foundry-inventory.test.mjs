import {test} from 'node:test';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {loadStudio} from '../../tools/foundry/design.mjs';
import {slotOf} from '../../tools/foundry/slots.mjs';
import {unpack} from '../../tools/foundry/glb.mjs';
import {inventory,missingSockets,sockets} from '../../tools/foundry/inventory.mjs';

const lib=await loadStudio();
test('제작실 부위별 등록 키와 구형 설계 복원용 부품을 구분한다',()=>{
 const {counts}=inventory(lib);
 assert.equal(counts.total,lib.slots.reduce((n,s)=>n+lib.options(lib.units[0].recipe,s.id).length,0));
 assert.equal(counts.legacy,64);
 assert.equal(counts.duplicate,0);
 assert.equal(counts.missing,0);
 const copy=structuredClone(lib.units[0].recipe);
 copy.parts.head='unknown';
 const repeated={...lib,options:(r,id)=>id==='feet'?[...lib.options(r,id),lib.options(r,id)[0]]:lib.options(r,id)};
 const audit=inventory(repeated,copy);
 assert.equal(audit.counts.missing,1);
 assert.equal(audit.counts.duplicate,1);
 assert.deepEqual(Object.keys(sockets),lib.slots.map(s=>s.id));
 assert.deepEqual(missingSockets({nodes:Object.values(sockets).flat().filter(x=>x!=='neck').map(name=>({name}))}),['neck']);
});

for(const {name,recipe} of lib.units)test(name+' 체형의 전 부품 등록 및 연결점 검수',t=>{
 const {entries}=inventory(lib,recipe);
 const kits=new Map(),geometry=new Set();
 for(const e of entries){
  const key=e.slot==='weapon'?'weapon/'+e.id:e.id;
  if(!kits.has(key))kits.set(key,[]);
  kits.get(key).push(e.slot);
 }
 for(const [key,ids] of kits){
  const id=key.replace(/^weapon\//,'');
  const r=ids.reduce((prev,slot)=>lib.equip(prev,slot,id),recipe);
  const {info,bytes}=lib.build(r,{merge:false});
  assert.deepEqual(missingSockets(info),[],key);
  const model=unpack(bytes);
  const slots=new Set(model.parts.map(slotOf));
  for(const slot of ids){
   assert.equal(slots.has(slot),id!=='none',key+' '+slot);
   const hash=createHash('sha256');
   for(const p of model.parts.filter(p=>slotOf(p)===slot)){
    assert.ok(p.indices.length && !(p.indices.length%3) && p.positions.every(Number.isFinite),key+' '+p.name);
    hash.update(p.parent).update(p.positions).update(p.indices);
   }
   geometry.add(slot+hash.digest('hex'));
  }
 }
 t.diagnostic(name+' 조립 '+kits.size+'회 · 등록 '+entries.length+'개 · 공유 형상 '+(entries.length-geometry.size)+'개');
});
