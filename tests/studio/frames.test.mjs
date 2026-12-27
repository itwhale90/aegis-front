import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadFrames,sources,donors} from '../../tools/foundry/frames/core.mjs';
import {slotOf} from '../../tools/foundry/slots.mjs';
import {unpack} from '../../tools/foundry/glb.mjs';

const {build}=await loadFrames();
const body=rig=>rig.parts.filter(p=>slotOf(p)!=='weapon');
const triangles=rig=>rig.parts.reduce((sum,p)=>sum+p.indices.length/3,0);
const previous=await loadFrames({legacy:true});
function bounds(spec,filter,axis){
 const values=[];
 for(const p of unpack(spec.bytes).parts.filter(filter)){
  const origin=spec.joints[p.parent.replace(/^pauldron/,'shoulder')][axis];
  for(let i=axis;i<p.positions.length;i+=3)values.push(origin+p.positions[i]);
 }
 assert.ok(values.length);
 return [Math.min(...values),Math.max(...values)];
}
const skull=p=>p.parent==='neck'&&!/^(Horn|Temple|Fin|Edge|Keel)/.test(p.name);
const span=([lo,hi])=>hi-lo;
for(const frame of Object.keys(sources)){
 test('SD-02 · '+frame+' · 작은 투구와 중심축, 양발 접지',()=>{
  const spec=build(frame,'none'),old=previous.build(frame,'none');
  const width=span(bounds(spec,skull,0));
  assert.ok(width<span(bounds(old,skull,0))*.92);
  assert.ok(width/span(bounds(spec,p=>p.parent.startsWith('pauldron'),0))<=.251);
  assert.ok(bounds(spec,skull,2)[1]<bounds(spec,p=>p.name==='Plastron',2)[1]);
  for(const [k,[x,y,z]] of Object.entries(spec.joints)){
   if(k.endsWith('L'))assert.deepEqual(spec.joints[k.slice(0,-1)+'R'],[-x,y,z]);
   if(k.startsWith('ankle'))assert.ok(Math.abs(bounds(spec,p=>p.parent===k,1)[0])<.01);
  }
 });
 test('무장 독립 · '+frame+' · 28개 기준점과 모든 본체 정점 고정',()=>{
  const base=build(frame,'none');
  const bare=unpack(base.bytes);
  assert.equal(Object.keys(base.joints).length,28);
  assert.equal(body(bare).length,bare.parts.length);
  assert.ok(!base.clips.attack);
  for(const weapon of Object.keys(donors)){
   const spec=build(frame,weapon),rig=unpack(spec.bytes);
   assert.deepEqual(spec.joints,base.joints);
   assert.deepEqual(body(rig),bare.parts);
   for(const n of rig.nodes.filter(n=>n.name in base.joints)){
    assert.equal(n.scale,undefined);
    assert.equal(n.rotation,undefined);
   }
   for(const a of rig.animations){
    assert.ok(spec.clips[a.name]?.label);
    // Only the exhaust flare changes length during acceleration.
    for(const c of a.channels)if(c.target.path==='scale')assert.match(rig.nodes[c.target.node].name,/^nozzle[LR]$/);
   }
   assert.equal(!!spec.clips.attack,weapon!=='none');
   const merged=unpack(build(frame,weapon,{merge:true}).bytes);
   assert.equal(triangles(merged),triangles(rig));
   assert.ok(merged.parts.length<rig.parts.length);
   assert.deepEqual(merged.animations,rig.animations);
  }
 });
}
test('중장 전용 포가 보정은 다른 프레임과 공유한 무장 원본을 변경하지 않는다',()=>{
 const mount=frame=>{
  const {nodes,parts}=unpack(build(frame,'cannon').bytes);
  return [nodes.find(n=>n.name==='cannon').translation[1],
   ...parts.filter(p=>/^Pack_(Elevator|Trunnion)/.test(p.name)).map(p=>p.positions[1])];
 };
 const regular=mount('standard');
 assert.equal(regular.length,5);
 for(const [i,y] of mount('heavy').entries())assert.ok(Math.abs(y-regular[i]-3)<.001);
 assert.deepEqual(mount('light'),regular);
 assert.throws(()=>build('unknown','shield'));
 assert.throws(()=>build('standard','unknown'));
});
