import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Object3D,Quaternion,Vector3} from '../../assets/three/three.module.min.js';
import {loadStudio} from '../../tools/foundry/design.mjs';
import {unpack} from '../../tools/foundry/glb.mjs';

const studio=await loadStudio();
const design=frame=>studio.preset(new URLSearchParams({frame,weapon:'rifle'}));
const forward=new Vector3(0,0,1);
const clip=(rig,key)=>rig.animations.find(a=>a.name===key);

// Read the exported transforms, independently of the authoring solver.
function sampleRig(rig){
 const tree=rig.nodes.map(n=>{
  const o=new Object3D();
  if(n.translation)o.position.fromArray(n.translation);
  if(n.rotation)o.quaternion.fromArray(n.rotation);
  return o;
 });
 rig.nodes.forEach((n,i)=>n.children?.forEach(c=>tree[i].add(tree[c])));
 const node=k=>tree[rig.nodes.findIndex(n=>n.name===k)];
 const weapon=node('weapon'),support=node('gripR');
 return (id,t)=>{
  const a=clip(rig,id);
  for(const {target,sampler} of a.channels){
   if(target.path!=='rotation')continue;
   const {input,output}=a.samplers[sampler],f=t*(input.length-1),i=Math.floor(f);
   const q=tree[target.node].quaternion.fromArray(output,4*i).normalize();
   if(i+1<input.length)q.slerp(new Quaternion().fromArray(output,4*i+4).normalize(),f-i);
  }
  const q=weapon.getWorldQuaternion(new Quaternion());
  return {q,direction:forward.clone().applyQuaternion(q),
   palm:weapon.worldToLocal(support.getWorldPosition(new Vector3()))};
 };
}

for(const frame of ['light','standard','heavy']){
 const recipe=design(frame),baseline=studio.build(recipe),legacy=studio.build(recipe,{rifle:'original'}),original=unpack(legacy.bytes);
 for(const rifle of ['A','B','C','D'])test(frame+' · 소총 '+rifle+' 파지·5연사·반동·복귀',()=>{
  const rig=unpack(studio.build(recipe,{rifle}).bytes);
  assert.deepEqual(rig.nodes,original.nodes);
  assert.deepEqual(rig.parts,original.parts);
  assert.deepEqual(clip(rig,'down'),clip(original,'down'));
  const sample=sampleRig(rig),home=sample('hover',0),dir=home.direction;
  if(rifle==='A'||rifle==='B'){
   assert.ok(Math.abs(dir.x)<.001);
   assert.ok(rifle==='A'?Math.abs(dir.y)<.1:dir.y<-.48);
  }else{
   assert.ok(rifle==='C'?dir.y<0:dir.y>0);
   assert.ok(home.palm.z>21&&home.palm.z<34&&home.palm.y<0);
  }
  for(const id of ['hover','accelerate','brake','boost','attack','hit']){
   const a=clip(rig,id),ref=clip(original,id);
   for(const {target,sampler} of a.channels){
    const k=rig.nodes[target.node].name;
    const track=a.samplers[sampler];
    if(!/^(elbow|shoulder|wrist|grip|waist|neck)/.test(k)){
     assert.deepEqual(track,ref.samplers[sampler]);continue;
    }
    assert.ok(track.output.every(Number.isFinite));
    for(let i=4;i<track.output.length;i+=4){
     const q=new Quaternion().fromArray(track.output,i).normalize();
     const last=new Quaternion().fromArray(track.output,i-4).normalize();
     assert.ok(q.angleTo(last)<.32,id+' '+k+' 급격한 회전');
    }
   }
   if(rifle==='C'||rifle==='D'){
    const n=a.samplers[0].input.length-1;
    for(let i=0;i<=n;i++){
     assert.ok(sample(id,i/n).palm.distanceTo(home.palm)<.001,id+' 보조 손 이탈');
     if(i<n)assert.ok(sample(id,(i+.5)/n).palm.distanceTo(home.palm)<.5,id+' 보간 중 이탈');
    }
   }
  }
  for(const t of baseline.clips.attack.shots){
   assert.ok(sample('attack',t).direction.angleTo(forward)<.003,'발사축 '+t);
   assert.ok(sample('attack',t+.042).direction.y>.043,'반동 '+t);
  }
  for(const id of ['hover','boost','attack','brake']){
   assert.ok(sample(id,1).q.angleTo(home.q)<.001,id+' 복귀');
  }
  assert.ok(sample('accelerate',1).q.angleTo(sample('brake',0).q)<.001);
 });
 test(frame+' · 기본 소총은 B에서 C로 전환하고 마지막 반동 후 B로 복귀',()=>{
  const rig=unpack(baseline.bytes),sample=sampleRig(rig);
  const low=unpack(studio.build(recipe,{rifle:'B'}).bytes);
  const ready=sampleRig(low)('hover',0);
  const firing=unpack(studio.build(recipe,{rifle:'C'}).bytes);
  const contact=sampleRig(firing)('attack',.4).palm;
  for(const id of ['hover','accelerate','boost','brake','hit'])assert.deepEqual(clip(rig,id),clip(low,id));
  assert.deepEqual(clip(rig,'down'),clip(original,'down'));
  const attack=clip(rig,'attack'),n=attack.samplers[0].input.length-1;
  for(const t of [0,1]){
   const pose=sample('attack',t);
   assert.ok(pose.q.angleTo(ready.q)<.001&&pose.palm.distanceTo(ready.palm)<.001);
  }
  for(let i=0;i<=2*n;i++){
   const t=i/(2*n),{direction,palm}=sample('attack',t);
   assert.ok(Math.abs(direction.x)<.004,'전환 중 총구 이탈 '+t);
   if(t>=.2&&t<=.7)assert.ok(palm.distanceTo(contact)<(i%2?.5:.001),'보조 손 이탈 '+t);
  }
  for(const {target,sampler} of attack.channels){
   if(target.path!=='rotation')continue;
   const {output}=attack.samplers[sampler];
   for(let i=4;i<output.length;i+=4){
    const q=new Quaternion().fromArray(output,i).normalize();
    assert.ok(q.angleTo(new Quaternion().fromArray(output,i-4).normalize())<.32,rig.nodes[target.node].name);
   }
  }
  for(const t of baseline.clips.attack.shots){
   assert.ok(sample('attack',t).direction.angleTo(forward)<.003);
   assert.ok(sample('attack',t+.042).direction.y>.043);
  }
 });
 test(frame+' · 소총 비교 후 기존 설계와 기본 출력 유지',()=>{
  assert.ok(Buffer.from(baseline.bytes).equals(studio.build(recipe,{rifle:'hybrid'}).bytes));
  assert.ok(!Buffer.from(baseline.bytes).equals(legacy.bytes));
  assert.ok(Buffer.from(legacy.bytes).equals(studio.build(recipe,{rifle:'original'}).bytes));
  assert.ok(Buffer.from(baseline.bytes).equals(studio.build(recipe).bytes));
  assert.throws(()=>studio.build(recipe,{rifle:'X'}),/미등록/);
  assert.throws(()=>studio.build(studio.equip(recipe,'weapon','none'),{rifle:'A'}),/소총 전용/);
 });
}
