import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {loadStudio} from '../../tools/foundry/design.mjs';
import {slotOf} from '../../tools/foundry/slots.mjs';
import {unpack} from '../../tools/foundry/glb.mjs';
import {lineup} from '../../tools/foundry/examples/lineup.mjs';
import {assign,applyBasic,repaint} from '../../tools/foundry/paint-schemes.mjs';
import {editMark,markFor,symbolTriangles} from '../../tools/foundry/paint.mjs';
import {heraldry,roenHeraldry} from '../../tools/foundry/heraldry.mjs';

const lib=await loadStudio();
test('로엔 공국 A~F 및 레귤루스와 레오니스 · 도형 구멍, 좌우 견갑, 가슴, 쌍방패와 GLB 저장',()=>{
 assert.equal(new Set(lib.marks.map(m=>m.id)).size,lib.marks.length);
 assert.equal(roenHeraldry.map(m=>m.code).join(''),'ABCDEFRL');
 assert.equal(roenHeraldry[6].id,'feather');
 const r=lib.preset(new URLSearchParams('weapon=twinShields&kit=rampart'));
 const area=path=>Math.abs(path.reduce((a,[x,y],i)=>{
  const [u,v]=path[(i+1)%path.length];return a+x*v-y*u;
 },0)/2);
 for(const m of roenHeraldry){
  const triangles=symbolTriangles({direct:true,badge:true},'L',m);
  const projected=triangles.reduce((a,t)=>a+area(t)*256,0);
  const outline=m.paths.reduce((a,p,i)=>a+(m.hole===i?-1:1)*area(p),0);
  assert.ok(Math.abs(outline-projected)<1e-5,m.label+' 음각 보존');
  editMark(r.mark,'both',{id:m.id,mode:'surface'});
  editMark(r.mark,'chest',{id:m.id,mode:'plate'});
  editMark(r.mark,'shieldBoth',{id:m.id,mode:'surface'});
  const glb=lib.build(JSON.parse(JSON.stringify(r)));
  const decals=unpack(glb.bytes).parts.filter(p=>p.name.startsWith('Insignia_'));
  assert.equal(decals.length,5);
  for(const p of decals)assert.ok(p.positions.length>0&&p.positions.every(Number.isFinite),m.label);
 }
});
test('발테르와 시안 4개국 문양 9종 · 모든 흉갑의 직접 도색 및 문양판을 저장한다',()=>{
 assert.equal(new Set(heraldry.map(m=>m.id)).size,9);
 assert.equal(new Set(heraldry.map(m=>m.nation)).size,5);
 let i=0;
 for(const unit of lib.units)for(const {id} of lib.options(unit.recipe,'chest')){
  if(unit.id!=='standard'&&id!=='base')continue;
  const r=lib.equip(unit.recipe,'chest',id);
  for(const mode of ['surface','plate']){
   editMark(r.mark,'chest',{mode,id:heraldry[i%heraldry.length].id});
   const {bytes,palette}=lib.build(JSON.parse(JSON.stringify(r)),{merge:false});
   const p=unpack(bytes).parts.find(p=>p.name==='Insignia_chest');
   assert.equal(p.parent,'waist');
   assert.ok(silhouette(p)[0]>1&&p.positions.every(Number.isFinite),id);
   if(id==='base'&&mode==='surface')assert.notEqual(palette.badge[2],palette.badge[0]);
  }
  i++;
 }
});
test('방패를 교체해도 좌우 문양과 색상은 독립적이며 원래 무늬와 모션을 복원한다',()=>{
 const r=lib.preset(new URLSearchParams('weapon=twinShields&kit=rampart'));
 const raw=lib.build(r,{merge:false});
 editMark(r.mark,'shieldBoth',{id:'crest-thunder',mode:'plate',scale:.9});
 editMark(r.mark,'shieldR',{id:'crest-eclipse',mode:'surface',color:'#ff0011'});
 editMark(r.mark,'shieldL',{color:'#aabbcc'});
 editMark(r.mark,'chest',{id:'crest-polaris',color:'#face77'});
 editMark(r.mark,'shield',{id:'crest-anchor',color:'#33dddd'});
 const inspect=(recipe,merge=false)=>unpack(lib.build(recipe,{merge}).bytes);
 const twin=inspect(r);
 assert.deepEqual(twin.animations,unpack(raw.bytes).animations);
 assert.ok(!twin.parts.some(p=>p.name.startsWith('Arsenal_Rook')));
 const single=lib.equip(r,'weapon','shield');
 assert.ok(!inspect(single).parts.some(p=>p.name.startsWith('Shield_Bars')));
 for(const merge of [true,false]){
  for(const [recipe,targets] of [[r,['shieldL','shieldR']],[single,['shieldPlate']],[lib.equip(r,'weapon','rifle'),[]]]){
   const parts=inspect(recipe,merge).parts.filter(p=>p.name.startsWith('Insignia_shield'));
   assert.deepEqual(parts.map(p=>p.parent).sort(),targets);
   const palette=lib.build(recipe,{merge}).palette;
   for(const p of parts){
    const saved=r.mark.zones[p.name.slice(9)];
    assert.equal(palette.badge[palette.badgeMeshes.indexOf(p.name)],parseInt(saved.color.slice(1),16));
   }
  }
 }
 assert.deepEqual(inspect(lib.equip(single,'weapon','twinShields')),twin);
 editMark(single.mark,'shield',{id:'none'});
 assert.ok(inspect(single).parts.some(p=>p.name.startsWith('Shield_Bars')));
 editMark(r.mark,'shieldBoth',{id:'none'});editMark(r.mark,'chest',{id:'none'});
 assert.deepEqual(lib.build(r,{merge:false}).bytes,raw.bytes);
 for(const zones of [null,[],{neck:r.mark.zones.chest},{shieldL:{...r.mark.zones.shieldL,rotation:181}}]){
  assert.throws(()=>lib.build({...r,mark:{...r.mark,zones}}),/문양/);
 }
});
// Facets can triangulate the same silhouette differently. Compare its
// projected area and centroid rather than requiring matching index order.
function silhouette({positions:p,indices},flank=false){
 if(flank)p=p.map((v,i)=>i%3===0?p[i+2]:v);
 let area=0,x=0,y=0;
 for(let i=0;i<indices.length;i+=3){
  const [a,b,c]=indices.slice(i,i+3).map(v=>v*3);
  const weight=((p[b]-p[a])*(p[c+1]-p[a+1])-(p[b+1]-p[a+1])*(p[c]-p[a]))/2;
  area+=weight;
  x+=weight*(p[a]+p[b]+p[c])/3;
  y+=weight*(p[a+1]+p[b+1]+p[c+1])/3;
 }
 return [area,x/area,y/area];
}
test('레귤루스 깃털은 혼합 견갑에 한 번씩 새기고 양쪽 GLB 출력에서 보존한다',()=>{
 const recipe=JSON.parse(readFileSync('tools/foundry/examples/vesper.json'));
 recipe.mark={id:'feather',side:'both',color:'#ffc45e',scale:1.15};
 for(const merge of [false,true]){
  const marks=unpack(lib.build(recipe,{merge}).bytes).parts.filter(p=>p.tone==='gold');
  assert.deepEqual(marks.map(p=>p.parent).sort(),['pauldronL','pauldronR']);
  for(const p of marks)assert.ok(silhouette(p,p.parent==='pauldronL')[0]>15);
 }
 const r=lib.applyKit(recipe,'regulus');
 const [left,right]=unpack(lib.build(r,{merge:false}).bytes).parts.filter(p=>p.tone==='gold');
 const [a,x,y]=silhouette(left),[b,u,v]=silhouette(right);
 assert.ok(a>20&&Math.abs(a-b)<.001&&Math.abs(x+u)<.001&&Math.abs(y-v)<.001);
 // The marking follows the escutcheon's depth over its entire height.
 const z=left.positions.filter((_,i)=>i%3===2);
 assert.ok(Math.max(...z)-Math.min(...z)>5);
});
test('견갑별 직접 도색과 문양판 · 위치, 회전, 독립색, 저장 및 병합',()=>{
 const r=lib.applyKit(lib.units[1].recipe,'regulus');
 r.mark={id:'feather',side:'L',color:'#cc6600',scale:1};
 const before=lib.build(r);
 assert.equal(markFor(r.mark,'R').id,'none');
 editMark(r.mark,'R',{id:'unit-03',mode:'plate',color:'#00ffff',rotation:16});
 editMark(r.mark,'L',{color:'#ff0000',x:.4,y:.2,rotation:-28,scale:.8});
 const saved=JSON.parse(JSON.stringify(r));
 for(const merge of [false,true]){
  const result=lib.build(saved,{merge}),model=unpack(result.bytes);
  assert.deepEqual(result.palette.badge,[0xff0000,0x00ffff]);
  assert.deepEqual(model.animations,unpack(before.bytes).animations);
  const ink=model.parts.filter(p=>p.name.startsWith('Insignia_'));
  assert.deepEqual(ink.map(p=>p.material.pbrMetallicRoughness.baseColorFactor),[[1,0,0,1],[0,1,1,1]]);
  if(!merge)assert.deepEqual(model.parts.filter(p=>/_(Socket|Bezel|Enamel)[LR]$/.test(p.name)).map(p=>p.parent),Array(3).fill('pauldronR'));
 }
 const getInk=()=>unpack(lib.build(r).bytes).parts.filter(p=>p.name.startsWith('Insignia_'));
 let [l,right]=getInk();
 for(const patch of [{rotation:0},{x:0},{y:0}]){
  editMark(r.mark,'L',patch);
  const [changed,unchanged]=getInk();
  assert.notDeepEqual(changed.positions,l.positions);
  assert.deepEqual(unchanged,right);
  l=changed;
 }
 editMark(r.mark,'both',{color:'#ffffff'});
 assert.deepEqual(lib.build(r).palette.badge,[0xffffff,0xffffff]);
 assert.equal(markFor(r.mark,'R').id,'unit-03');
 editMark(r.mark,'R',{id:'none'});
 assert.ok(!unpack(lib.build(r,{merge:false}).bytes).parts.some(p=>/_(Socket|Bezel|Enamel)R$|^Insignia_R$/.test(p.name)));
 for(const patch of [{rotation:181},{x:NaN},{y:-2},{color:'red'},{mode:'test'},{id:'abc'},{extra:true}]){
  const bad=structuredClone(saved);editMark(bad.mark,'L',patch);
  assert.throws(()=>lib.build(bad),/문양/);
 }
});
test('제작실 기본 체형과 모든 견갑에서 직접 도색과 문양판을 혼용할 수 있다',()=>{
 for(const unit of lib.units)for(const {id} of lib.options(unit.recipe,'shoulderL')){
  if(unit.id!=='standard'&&id!=='base')continue;
  const r=structuredClone(unit.recipe);
  r.parts.shoulderL=r.parts.shoulderR=id;
  r.panelStyle='faceted';
  for(const side of ['L','R']){
   editMark(r.mark,'both',{id:'feather',mode:'surface'});
   editMark(r.mark,side,{mode:'plate',id:'unit-04',rotation:42,x:1,y:-1,scale:1.15});
   const parts=unpack(lib.build(r,{merge:false}).bytes).parts;
   const marks=parts.filter(p=>p.name.startsWith('Insignia_'));
   assert.deepEqual(marks.map(p=>p.parent).sort(),['pauldronL','pauldronR'],id);
   assert.ok(marks.every(p=>p.indices.length>0&&p.positions.every(Number.isFinite)),id);
   assert.deepEqual(parts.filter(p=>p.name.endsWith('Enamel'+side)).map(p=>p.parent),['pauldron'+side],id);
  }
 }
});
for(const {id,name} of lineup)test('도색 · '+name+' · 원본과 동작·메시 유지 및 두 GLB 출력',()=>{
 const old=JSON.parse(readFileSync('tools/foundry/examples/'+id+'.json'));
 const snapshot=structuredClone(old);
 const r=repaint(id,old);
 assert.deepEqual(old,snapshot);
 assert.deepEqual(r.parts,old.parts);
 assert.equal(r.mark.color,r.colors.ivory);
 const prev=lib.build(old,{merge:false});
 const result=lib.build(r,{merge:false});
 const original=unpack(prev.bytes),painted=unpack(result.bytes);
 assert.deepEqual(painted.animations,original.animations);
 assert.deepEqual(result.joints,prev.joints);
 assert.equal(painted.parts.length,original.parts.length);
 for(const [i,p] of painted.parts.entries()){
  const a=original.parts[i];
  assert.deepEqual(p.positions,a.positions);
  assert.equal(p.parent,a.parent);
  const tone=/^(Paul_Bars|Insignia_)/.test(p.name)?'ivory':r.assignments[slotOf(a)]?.[a.tone]??a.tone;
  assert.equal(p.tone,tone,p.name);
 }
 for(const [slot,map] of Object.entries(r.assignments)){
  for(const source in map)assert.ok(result.regions[slot].has(source),slot+' '+source);
 }
 const packed=lib.build(JSON.parse(JSON.stringify(r)));
 assert.deepEqual(packed.palette,result.palette);
 assert.deepEqual(unpack(packed.bytes).animations,original.animations);
 assert.ok(packed.meshes<result.meshes);
 assert.deepEqual(lib.changeFrame(lib.equip(r,'weapon','none'),'heavy').assignments,r.assignments);
});
test('도색 · 세부색 자동 생성, 문양 분리, 양방향 교환, 초기화',()=>{
 const r=structuredClone(lib.units[0].recipe);
 applyBasic(r,{...r.colors,ion:'#00ffdd',ivory:'#dab789'});
 assert.equal(r.colors.core,'#8bfff0');
 assert.equal(r.mark.color,r.colors.ivory);
 const before=lib.build(r);
 assign(r,'shoulderL','crimson','steel');
 assign(r,'shoulderL','steel','crimson');
 r.mark.color='#1358ab';
 const parts=unpack(lib.build(r,{merge:false}).bytes).parts;
 assert.ok(parts.some(p=>p.name==='Insignia_L'&&p.tone==='gold'));
 assign(r,'shoulderL','crimson','crimson');
 assign(r,'shoulderL','steel','steel');
 r.mark.color=r.colors.ivory;
 assert.ok(!Object.hasOwn(r,'assignments'));
 assert.deepEqual(lib.build(r).bytes,before.bytes);
});
test('도색 · 미등록 부위 및 프레임·발광·문양 배정 거부',()=>{
 const r=lib.units[0].recipe;
 for(const assignments of [null,[],true,{chest:null},{extra:{steel:'ivory'}},{chest:{ion:'steel'}},
   {weapon:{ivory:'mask'}},{back:{crimson:'gold'}},{feet:{joint:'steel'}},{head:{ivory:['steel']}}])
  assert.throws(()=>lib.build({...r,assignments}),/배색/);
 assert.throws(()=>lib.build({...r,assignments:{},extra:1}),/설계/);
});
