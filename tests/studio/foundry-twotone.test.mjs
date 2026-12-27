import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {loadStudio} from '../../tools/foundry/design.mjs';
import {unpack} from '../../tools/foundry/glb.mjs';
import {lineup} from '../../tools/foundry/examples/lineup.mjs';
import {duos,patternRecipe,patternOf} from '../../tools/foundry/examples/patterns.mjs';
import {facetShell} from '../../tools/foundry/faceted.mjs';

const lib=await loadStudio();
test('새 체형은 F로 시작하고 개별 배색과 기존 설계를 보존한다',()=>{
 for(const {id:frame,recipe} of lib.units){
  const r=lib.preset(new URLSearchParams({frame}));
  assert.deepEqual(r,patternRecipe('F',recipe));
  assert.equal(patternOf(r),'F');
  assert.deepEqual(patternRecipe('01',r),recipe);
  const {parts}=unpack(lib.build(r,{merge:false}).bytes);
  for(const name of ['Mantle','Plastron','Cuisse','Gauntlet']){
   assert.ok(parts.some(p=>p.name===name+'_Underplate'),frame+' '+name);
  }
  r.assignments.shoulderL={crimson:'ivory'};
  assert.equal(patternOf(r),undefined);
  assert.deepEqual(lib.changeFrame(r,frame==='light'?'heavy':'light').assignments,r.assignments);
 }
});
function area({positions:p,indices}){
 let sum=0;
 for(let i=0;i<indices.length;i+=3){
  const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
  const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2];
  const u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2];
  sum+=Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)/2;
 }
 return sum;
}
test('F · 경계 위 꼭짓점을 가진 삼각형의 양쪽을 모두 보존',()=>{
 const piece={parent:'boosterL',name:'rampart_Tank',tone:'crimson',
  positions:new Float32Array([-1,0,0,0,0,0,-.65,1,0]),
  normals:new Float32Array([0,0,1,0,0,1,0,0,1]),indices:new Uint16Array([0,1,2])};
 const [a,b]=facetShell(piece);
 assert.equal(a.indices.length,3);assert.equal(b.indices.length,3);
 assert.ok(Math.abs(area(piece)-area(a)-area(b))<1e-6);
});
for(const {id,name} of lineup)test('투톤 · '+name+' · 팔레트, 분할 경계, GLB와 설계 복원',()=>{
 const r=JSON.parse(readFileSync(new URL('../../tools/foundry/examples/'+id+'.json',import.meta.url)));
 const original=unpack(lib.build(r,{merge:false}).bytes),snapshot=structuredClone(r);
 assert.deepEqual(duos.map(d=>d.id),[...'ABCDEF']);
 assert.throws(()=>lib.build({...r,panelStyle:'bad'}));
 for(const {id:key} of duos){
  const recipe=patternRecipe(key,r);
  assert.deepEqual(recipe.colors,r.colors);
  assert.deepEqual(recipe.parts,r.parts);
  assert.deepEqual(recipe.mark,r.mark);
  assert.ok(!Object.values(recipe.assignments).some(row=>Object.values(row).includes('ceramic')));
  const result=lib.build(recipe,{merge:false}),mesh=unpack(result.bytes);
  assert.deepEqual(mesh.animations,original.animations);
  assert.deepEqual(mesh.nodes,original.nodes);
  if(key!=='F'){
   assert.equal(mesh.parts.length,original.parts.length);
   continue;
  }
  const group=Object.groupBy(mesh.parts,p=>p.parent+'/'+p.name.replace(/_Underplate$/,''));
  let split=0;
  for(const part of original.parts){
   const pieces=group[part.parent+'/'+part.name];
   assert.ok(pieces?.length,part.name);
   if(pieces.length===1)continue;
   split++;
   assert.equal(pieces.length,2,part.name);
   assert.deepEqual(new Set(pieces.map(p=>p.tone)),new Set(['crimson','steel']),part.name);
   const before=area(part),after=area(pieces[0])+area(pieces[1]);
   assert.ok(Math.abs(before-after)<Math.max(1,before)*.00001,part.name);
   for(const p of pieces){
    assert.ok(p.normals.every(Number.isFinite));
    assert.ok(p.indices.every(i=>i<p.positions.length/3));
   }
  }
  assert.ok(split>=20);
  const saved=JSON.parse(JSON.stringify(recipe));
  const baked=lib.build(saved);
  assert.deepEqual(unpack(baked.bytes).animations,original.animations);
  assert.deepEqual(baked.bytes,lib.build(recipe).bytes);
  assert.ok(baked.meshes<result.meshes);
 }
 assert.deepEqual(snapshot,r);
});
