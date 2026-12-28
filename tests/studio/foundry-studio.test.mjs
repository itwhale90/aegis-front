import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {loadStudio} from '../../tools/foundry/design.mjs';
import {slotOf} from '../../tools/foundry/slots.mjs';
import {unpack} from '../../tools/foundry/glb.mjs';
import {parents} from '../../web/src/mechs/humanoid.mjs';

const lib=await loadStudio();
const key=id=>lib.kits.find(k=>k.id===id).key;
const preset=params=>lib.preset(new URLSearchParams(params));
function armor(parts,hide){
 const hash=createHash('sha256');
 for(const p of parts.filter(p=>!['weapon',...hide].includes(slotOf(p))).sort((a,b)=>a.name.localeCompare(b.name))){
  hash.update(p.parent+p.name+p.tone).update(p.positions).update(p.normals).update(p.indices);
 }
 return hash.digest('hex');
}
for(const unit of lib.units)test('제작실 · '+unit.name+' · 무장 10종 전환 중 좌우 부품·체형·도색 유지',()=>{
 let r=lib.applyKit(unit.recipe,'fenrir');
 r=lib.equipGroup(r,'legs',key('rampart'));
 r=lib.equip(r,'shoulderL',key('swift'));
 r=lib.equip(r,'handR',key('paladin'));
 r.mark={id:'unit-04',color:'#063545',side:'R',scale:.65};
 r.colors.crimson='#432105';
 const bare=lib.build(r,{merge:false}),original=unpack(bare.bytes),saved=structuredClone(r);
 const choices=lib.options(r,'weapon');
 assert.equal(choices.length,11);
 for(const {id} of choices){
  const next=lib.equipGroup(r,'weapon',id);
  assert.deepEqual(next,{...saved,parts:{...saved.parts,weapon:id}});
  const build=lib.build(next,{merge:false}),g=unpack(build.bytes);
  assert.deepEqual(build.joints,bare.joints);
  // The two emitter channels are independent of the suit and its paint.
  assert.deepEqual(build.palette,id==='blades'?{...bare.palette,
   plasma:Array(5).fill(0x21efda),filament:Array(5).fill(0xdbffff)}:bare.palette);
  assert.deepEqual(g.animations.map(a=>a.name),Object.keys(build.clips));
  assert.equal(!!build.clips.attack,id!=='none');
  assert.equal(g.parts.some(p=>slotOf(p)==='weapon'),id!=='none');
  assert.equal(g.parts.some(p=>slotOf(p)==='handL'),id!=='claws');
  for(const name in parents){
   const point=nodes=>nodes.find(n=>n.name===name).translation;
   assert.deepEqual(point(g.nodes),point(original.nodes));
  }
  assert.equal(armor(g.parts,[]),armor(original.parts,build.hide),id);
  r=next;
 }
 assert.deepEqual(lib.equip(r,'weapon','none'),saved);
});
test('체형 전환과 전체 외장 적용은 무장에 영향을 주지 않는다',()=>{
 let r=preset({weapon:'twinShields'});
 for(const u of lib.units){
  r=lib.changeFrame(r,u.id);
  for(const {id} of lib.kits){
   const x=lib.applyKit(r,id);
   assert.equal(x.parts.weapon,'twinShields');
   assert.equal(x.frame,u.id);
   for(const {id:g} of lib.groups)assert.deepEqual(lib.groupChoices(x,g).fixed,[]);
  }
 }
});
test('구 설계의 장갑·색 보존 및 잘못된 설계 거부',()=>{
 const old=JSON.parse(readFileSync(new URL('../../tools/foundry/examples/fleet.json',import.meta.url)));
 const r=lib.fromLegacy(old);
 assert.equal(r.schema,2);
 assert.deepEqual({...r.parts,weapon:old.parts.weapon},old.parts);
 assert.deepEqual(r.colors,old.colors);
 assert.deepEqual(r.mark,old.mark);
 assert.equal(preset({base:'39-swift'}).frame,'light');
 assert.equal(preset({base:'38-crag'}).frame,'heavy');
 for(const bad of [{frame:'unknown'},{base:'37-flint'},{schema:1},{mark:{}},{colors:{}},
  {parts:{...r.parts,weapon:'constructor'}},{parts:{...r.parts,handR:key('falcon')}}]){
  assert.throws(()=>lib.build({...r,...bad}));
 }
});
