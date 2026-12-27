import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {Object3D,Quaternion,Vector3} from '../../assets/three/three.module.min.js';
import {loadStudio} from '../../tools/foundry/design.mjs';
import {unpack} from '../../tools/foundry/glb.mjs';

const studio=await loadStudio();
const legs=['hipL','kneeL','ankleL','hipR','kneeR','ankleR'];
const foot=p=>/^(ankle|toe)[LR]$/.test(p.parent);
const clip=(rig,id)=>rig.animations.find(a=>a.name===id);
const example=id=>JSON.parse(readFileSync(new URL('../../tools/foundry/examples/'+id+'.json',import.meta.url)));

// Reconstruct the exported GLB hierarchy independently of the pose authoring
// code. An unchanged local angle can still tilt the boot as the hull pitches.
function sampleMotion({nodes,animations}){
 const tree=nodes.map(n=>{
  const joint=new Object3D();
  joint.name=n.name;
  if(n.translation)joint.position.fromArray(n.translation);
  if(n.rotation)joint.quaternion.fromArray(n.rotation);
  return joint;
 });
 nodes.forEach((n,i)=>n.children?.forEach(child=>tree[i].add(tree[child])));
 const joints=Object.fromEntries(tree.map(o=>[o.name,o]));
 return (name,t)=>{
  const a=animations.find(c=>c.name===name);
  for(const {target,sampler} of a.channels){
   const {output,input}=a.samplers[sampler],i=Math.round(t*(input.length-1));
   const joint=tree[target.node];
   if(target.path==='rotation')joint.quaternion.fromArray(output,4*i).normalize();
   if(target.path==='translation')joint.position.fromArray(output,3*i);
  }
  const rotation=Object.fromEntries(legs.map(k=>[k,joints[k].getWorldQuaternion(new Quaternion())]));
  const gap=joints.ankleL.getWorldPosition(new Vector3()).sub(joints.ankleR.getWorldPosition(new Vector3()));
  return {rotation,gap};
 };
}

for(const id of ['zephyr','vesper','mammoth']){
 const recipe=example(id);
 test(id+' · 제작실 기본 D와 선택한 발 부품을 일반·Alpha 출력에 유지',()=>{
  const base=studio.equip(recipe,'feet','base');
  for(const merge of [true,false]){
   const build=(r,flight)=>unpack(studio.build(r,{merge,flight}).bytes);
   const d=unpack(studio.build(recipe,{merge,idle:'C'}).bytes),custom=build(recipe);
   const basic=build(base);
   assert.deepEqual(basic.animations,d.animations);
   assert.deepEqual(custom.animations,d.animations);
   assert.deepEqual(basic.parts.filter(foot),build(base,'D').parts.filter(foot));
   assert.deepEqual(custom.parts.filter(foot),build(recipe,'A').parts.filter(foot));
   assert.notDeepEqual(custom.parts.filter(foot),basic.parts.filter(foot));
  }
 });
 test(id+' · A 원본 보존, B 자세만 교체, C 양발 교체 후 동일한 모션',()=>{
  const {bytes:original,joints}=studio.build(recipe,{flight:'A'});
  const [a,b,c]=['A','B','C'].map(flight=>unpack(studio.build(recipe,{flight}).bytes));
  assert.ok(Buffer.from(original).equals(studio.build(recipe,{flight:'A'}).bytes),'원본 재조립 오염');
  assert.deepEqual(a.nodes,b.nodes);
  assert.deepEqual(b.nodes,c.nodes);
  assert.deepEqual(a.parts,b.parts);
  assert.deepEqual(c.parts.filter(p=>!foot(p)),a.parts.filter(p=>!foot(p)));
  for(const side of ['L','R']){
   const boots=rig=>rig.parts.filter(p=>foot(p)&&p.parent.endsWith(side)).map(p=>p.positions);
   const vertices=boots(c);
   assert.ok(vertices.length>0&&vertices.every(coords=>coords.every(Number.isFinite)));
   assert.notDeepEqual(boots(c),boots(a));
   const floor=Math.min(...vertices.map(coords=>Math.min(...coords.filter((_,i)=>i%3===1))));
   assert.ok(Math.abs(floor+joints['ankle'+side][1])<.01,'중립 발바닥 높이 '+side);
  }
  assert.deepEqual(b.animations,c.animations);
  assert.notDeepEqual(clip(b,'hover'),clip(a,'hover'));
  assert.deepEqual(clip(b,'down'),clip(a,'down'));
  for(const m of b.animations){
   const src=clip(a,m.name);
   assert.deepEqual(m.samplers[0].input,src.samplers[0].input,m.name+' 타이밍');
   for(const {target:{node,path},sampler} of m.channels){
    const joint=b.nodes[node].name;
    const {output}=m.samplers[sampler];
    assert.ok(output.every(Number.isFinite),m.name+' '+joint);
    if(!/^(waist|neck|shoulder|elbow|wrist|grip)/.test(joint))continue;
    const prior=src.channels.find(ch=>ch.target.node===node&&ch.target.path===path);
    assert.deepEqual(output,src.samplers[prior.sampler].output,m.name+' '+joint);
   }
  }
  const pose=sampleMotion(c);
  const start=pose('hover',0),cruise=pose('boost',.5);
  for(const [name,t,expected] of [['hover',1,start],['boost',0,start],['boost',1,start],
   ['accelerate',1,cruise],['brake',0,cruise]]){
   const actual=pose(name,t);
   for(const joint of legs)assert.ok(actual.rotation[joint].angleTo(expected.rotation[joint])<.001,name+' '+joint+' 연결');
  }
  for(const joint of ['ankleL','ankleR'])assert.ok(start.rotation[joint].angleTo(cruise.rotation[joint])>.1,joint+' 가속 변화');
  for(const phase of [0,.25,.5,.75]){
   const {gap}=pose('hover',phase);
   assert.ok(Math.abs(gap.y)>1&&Math.abs(gap.z)>3,'부유 양발 간격 '+phase+' · '+gap.toArray());
  }
  for(const side of ['L','R']){
   const tip='nozzle'+side;
   const outlet=new Vector3(...c.nodes.find(n=>n.name===tip).translation).normalize();
   for(const name of ['hover','boost','accelerate','brake']){
    const a=clip(c,name);
    const ch=a.channels.find(({target})=>c.nodes[target.node].name===tip&&target.path==='rotation');
    const values=a.samplers[ch.sampler].output;
    for(let i=0;i<values.length;i+=4){
     const axis=new Vector3(0,-1,0).applyQuaternion(new Quaternion().fromArray(values,i));
     assert.ok(axis.dot(outlet)>.9999,name+' '+tip+' 분사축 이탈');
    }
   }
  }
 });
 test(id+' · D는 C의 발을 유지하고 양쪽 발목을 비슷한 높이에서 앞뒤로만 벌린다',()=>{
  const [c,d]=['C','D'].map(flight=>unpack(studio.build(recipe,{flight}).bytes));
  assert.deepEqual(d.parts,c.parts);
  const pose=sampleMotion(d);
  for(let i=0;i<=144;i++){
   const {gap}=pose('hover',i/144);
   assert.ok(Math.abs(gap.y)<.5&&Math.abs(gap.z)>4&&Math.abs(gap.z)<9,'D 부유 간격 '+gap.toArray());
  }
  for(const [name,t,expected] of [['hover',1,pose('hover',0)],['boost',0,pose('hover',0)],
   ['boost',1,pose('hover',0)],['brake',0,pose('accelerate',1)],['brake',1,pose('hover',0)]]){
   const actual=pose(name,t);
   for(const joint of legs)assert.ok(actual.rotation[joint].angleTo(expected.rotation[joint])<.001,name+' '+joint);
  }
 });
 for(const flight of ['B','D'])test(id+' · '+flight+' 무장별 상체 기울기와 무관하게 같은 체형의 하체 비행 방향 유지',()=>{
  const sample=weapon=>sampleMotion(unpack(studio.build(studio.equip(recipe,'weapon',weapon),{flight}).bytes));
  const baseline=sample('none');
  for(const {id:weapon} of studio.options(recipe,'weapon')){
   if(weapon==='none')continue;
   const pose=sample(weapon);
   // Clip durations vary by donor, so allow the nearest baked key to differ.
   for(const name of ['hover','accelerate','boost','brake'])for(const t of [0,.25,.5,.75,1]){
    const a=baseline(name,t),b=pose(name,t);
    for(const joint of legs){
     const degrees=a.rotation[joint].angleTo(b.rotation[joint])*180/Math.PI;
     assert.ok(degrees<3,weapon+' '+name+' '+t+' '+joint+' · '+degrees+'°');
    }
   }
  }
 });
}
