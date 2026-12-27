import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadLibrary} from '../../tools/foundry/core.mjs';
import {loadFrames,sources,donors} from '../../tools/foundry/frames/core.mjs';
import {unpack} from '../../tools/foundry/glb.mjs';
import {slotOf} from '../../tools/foundry/slots.mjs';
import {compileModel} from '../../scripts/mech/mech-presentation.mjs';

const lib=await loadLibrary({compare:false});
const frames=await loadFrames();
const kits=lib.kits.filter(k=>k.id!=='falcon');
const regions=lib.slots.map(s=>s.id).filter(id=>id!=='weapon').sort();
const body=bytes=>unpack(bytes).parts.filter(p=>slotOf(p)!=='weapon');
test('8종 개량 외장 · 128개 독립 슬롯과 버전별 키',()=>{
 assert.equal(regions.length,16);
 assert.equal(kits.length,8);
 assert.equal(new Set(lib.kits.map(k=>k.key)).size,lib.kits.length);
 for(const k of kits){
  assert.deepEqual(Object.keys(k.modules).sort(),regions);
  for(const side of ['L','R']){
   const jets=k.modules.jets.filter(p=>p.parent==='nozzle'+side);
   assert.equal(jets.filter(p=>p.name.startsWith('Jet_')).length,2);
  }
 }
});
test('외장 그룹을 따로 교체하고 기본으로 되돌려도 다른 그룹의 형상과 동작을 유지한다',()=>{
 const read=options=>unpack(frames.build('heavy','blades',options).bytes);
 const mix=read({kit:'paladin',arms:'fenrir',legs:'rampart'});
 const pick=(rig,group)=>{
  const {members}=lib.groups.find(g=>g.id===group);
  return rig.parts.filter(p=>members.includes(slotOf(p)));
 };
 for(const [group,kit] of [['head','paladin'],['arms','fenrir'],['legs','rampart']]){
  const expected=read({kit});
  assert.deepEqual(pick(mix,group),pick(expected,group));
  assert.deepEqual(mix.animations,expected.animations);
 }
 const previous=read({kit:'regulus',arms:'',legs:''}),bare=read({});
 for(const group of ['arms','legs'])assert.deepEqual(pick(previous,group),pick(bare,group));
 assert.throws(()=>read({arms:'falcon'}));
});
for(const kit of kits){
 test(kit.name+' · 벨카 4종의 무장 접점과 동작 유지, 어깨 문양·도색·재조립',()=>{
  for(const u of lib.units){
   const recipe=lib.applyKit(u.recipe,kit.id);
   const protectedMount=u.kind==='cannon'&&!kit.cannonMount;
   const protectedGrip=['scout','shield'].includes(u.kind)&&kit.markKind!==u.kind;
   for(const [id,key] of Object.entries(recipe.parts)){
    const keep=(protectedMount&&['back','shoulderL'].includes(id))||(protectedGrip&&/^(forearm|hand)/.test(id));
    assert.equal(key,regions.includes(id)&&!keep?kit.key:u.key);
   }
   const assembled=lib.build(recipe,{merge:false});
   assert.deepEqual(unpack(assembled.bytes).animations,u.chassis.animations);
   assert.deepEqual(assembled.bytes,lib.build(JSON.parse(JSON.stringify(recipe)),{merge:false}).bytes);
   const merged=lib.build(recipe);
   assert.ok(merged.meshes<assembled.meshes);
   assert.ok(compileModel(u,u.presentation,merged.info));
   for(const {id} of lib.marks){
    const r={...recipe,colors:lib.liveries[1].colors,mark:{id,side:'R',scale:1.15,color:'#abc012'}};
    const left=lib.assemble(r,[{id:'shoulderL'}]),right=lib.assemble(r,[{id:'shoulderR'}]);
    assert.equal(left.some(p=>p.tone==='gold'),false);
    assert.equal(right.some(p=>p.tone==='gold'),id!=='none');
    for(const p of right)assert.ok(p.positions.every(Number.isFinite));
   }
  }
 });
 test(kit.name+' · SD-02 체형별 28점과 전신 외장을 무장 변경 후에도 고정',()=>{
  for(const frame of Object.keys(sources)){
   const bare=frames.build(frame,'none',{kit:kit.id});
   const parts=body(bare.bytes);
   assert.equal(Object.keys(bare.joints).length,28);
   for(const side of ['L','R']){
    const values=(parent,axis)=>parts.filter(p=>p.parent===parent+side)
     .flatMap(p=>Array.from(p.positions.filter((_,i)=>i%3===axis)));
    assert.ok(Math.abs(Math.min(...values('ankle',1))+bare.joints['ankle'+side][1])<.001);
    assert.ok(Math.max(...values('grip',2))<5.36,'탄창 여유');
    for(const joint of ['hip','knee','ankle']){
     const s=side==='L'?-1:1;
     assert.ok(values(joint,0).every(x=>s*(x+bare.joints[joint+side][0])>0),'중립 다리 간격');
    }
   }
   assert.deepEqual(bare.joints,frames.build(frame,'none').joints);
   for(const weapon of Object.keys(donors).filter(w=>w!=='none')){
    const other=frames.build(frame,weapon,{kit:kit.id});
    assert.deepEqual(other.joints,bare.joints);
    assert.deepEqual(body(other.bytes),parts);
   }
  }
 });
}
