import {test} from 'node:test';
import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {loadStudio} from '../../tools/foundry/design.mjs';
import {unpack} from '../../tools/foundry/glb.mjs';

const studio=await loadStudio();
const shoulder=p=>/^pauldron[LR]$/.test(p.parent);
const body=g=>g.parts.filter(p=>!shoulder(p));

// The crest is clipped separately on each flank. Its triangulation may
// differ, so compare the reflected silhouette instead of triangle order.
function bounds(parts,sign){
 const axes=[[],[],[]];
 for(const {positions} of parts)for(let i=0;i<positions.length;i++){
  axes[i%3].push(i%3===0?sign*positions[i]:positions[i]);
 }
 return axes.flatMap(values=>[Math.min(...values),Math.max(...values)]);
}
function checkPair(g){
 const outlines=['L','R'].map((side,i)=>{
  const pieces=g.parts.filter(p=>p.parent==='pauldron'+side);
  const crest=pieces.filter(p=>p.name==='Insignia_'+side);
  assert.equal(crest.length,1);
  assert.ok(crest[0].indices.length>0);
  const sign=i?1:-1;
  return [...bounds(pieces,sign),...bounds(crest,sign)];
 });
 outlines[0].forEach((n,i)=>assert.ok(Math.abs(n-outlines[1][i])<.001,'좌우 견갑과 국장 대칭'));
 return outlines[0];
}
function enamel(g,side){
 const p=g.parts.find(p=>p.name==='Badge_Enamel'+side);
 const crest=g.parts.find(p=>p.name==='Insignia_'+side);
 assert.equal(p.parent,'pauldron'+side);
 // Measure on the oblique face itself, including the paint stand-off.
 const [nx,,nz]=crest.normals;
 assert.ok((side==='L'?-nx:nx)>.8,'국장은 바깥을 향한다');
 const extent=({positions:v},x,z)=>{
  const values=[];
  for(let i=0;i<v.length;i+=3)values.push(x*v[i]+z*v[i+2]);
  return [Math.min(...values),Math.max(...values)];
 };
 const [back,front]=extent(p,nx,nz);
 const [near,far]=extent(crest,nx,nz);
 assert.ok(near>front&&far-front<.1&&far-near<.001,'국장이 판 위에 밀착');
 const [left,right]=extent(p,-nz,nx);
 const [,,bottom,top]=bounds([p],1);
 return {height:top-bottom,width:right-left,depth:front-back};
}

for(const {id:frame} of studio.units)for(const weapon of ['none','rifle']){
 test('D06 국장판 · '+frame+' · '+weapon,()=>{
  const r=studio.general(frame,weapon),saved=structuredClone(r);
  const build=heronPlate=>studio.build(r,{merge:false,heronPlate}).bytes;
  const original=build();
  assert.ok(isDeepStrictEqual(build('A'),original),'A는 기존 D06 출력 유지');
  const a=unpack(original),b=unpack(build('B')),c=unpack(build('C'));
  for(const variant of [b,c]){
   assert.ok(isDeepStrictEqual(body(variant),body(a)),'견갑 이외의 장갑과 무장 유지');
   assert.deepEqual(variant.nodes,a.nodes);
   assert.deepEqual(variant.animations,a.animations);
  }
  for(const side of ['L','R']){
   const before=enamel(a,side),large=enamel(b,side);
   for(const axis of ['height','width'])assert.ok(Math.abs(large[axis]/before[axis]-1.2)<.002,'B는 국장판 자체 확대');
   assert.ok(Math.abs(large.depth-before.depth)<.001,'B는 두께 유지');
   enamel(c,side);
  }
  const [base,large,custom]=[a,b,c].map(checkPair);
  assert.notDeepEqual(custom,base);
  assert.notDeepEqual(custom,large);
  assert.deepEqual(r,saved);
  assert.ok(isDeepStrictEqual(build(),original),'비교 후 원본 재조립');
 });
}
