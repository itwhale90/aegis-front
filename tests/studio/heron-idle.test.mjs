import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Object3D,Quaternion,Vector3} from '../../assets/three/three.module.min.js';
import {loadStudio} from '../../tools/foundry/design.mjs';
import {unpack} from '../../tools/foundry/glb.mjs';
import {wheelScale} from '../../production/parts/kits/heron-d/roller.mjs';

const studio=await loadStudio();
const variants=['A','B','C','D'];
const legTypes=['base','roller','roller2'];
const recipe=(legs,weapon)=>studio.preset(new URLSearchParams({kit:'heron-d',frame:'standard',legs,weapon}));
const hover=rig=>rig.animations.find(a=>a.name==='hover');
const others=rig=>rig.animations.filter(a=>a.name!=='hover');

// Reconstruct the exported hierarchy independently of the pose solvers.
function playback(rig,clip=hover(rig)){
 const {nodes}=rig,{channels,samplers}=clip;
 const tree=nodes.map(n=>{
  const o=new Object3D();
  if(n.translation)o.position.fromArray(n.translation);
  if(n.rotation)o.quaternion.fromArray(n.rotation);
  if(n.scale)o.scale.fromArray(n.scale);
  return o;
 });
 nodes.forEach((n,i)=>n.children?.forEach(child=>tree[i].add(tree[child])));
 const joints=Object.fromEntries(nodes.map((n,i)=>[n.name,tree[i]]));
 const tracks=channels.map(({target:{node,path},sampler})=>{
  const key={rotation:'quaternion',translation:'position',scale:'scale'}[path];
  return {value:tree[node][key],width:path==='rotation'?4:3,output:samplers[sampler].output};
 });
 return i=>{
  for(const {value,width,output} of tracks){
   value.fromArray(output,i*width);
   if(width===4)value.normalize();
  }
  joints.Hull.updateMatrixWorld(true);
  return joints;
 };
}

function checkIdle(rig,original,legs,idle,connected=idle==='C'){
 const label=legs+' '+idle;
 if(!connected)assert.deepEqual(others(rig),others(original),label+' · 다른 동작 변경');
 assert.notDeepEqual(hover(rig),hover(original),label+' · 원본 대기와 동일');
 const {channels,samplers}=hover(rig);
 const input=samplers[0].input;
 assert.ok(input.length>2&&input[0]===0&&Math.abs(input.at(-1)-2.4)<.001,label);
 let animated=false;
 for(const {target,sampler} of channels){
  const track=samplers[sampler],out=track.output;
  const width=target.path==='rotation'?4:3;
  const id=label+' · '+rig.nodes[target.node].name+'/'+target.path;
  assert.deepEqual(track.input,input,id);
  assert.equal(out.length,input.length*width,id);
  assert.ok(out.every(Number.isFinite),id);
  const first=out.slice(0,width),last=out.slice(-width);
  animated||=out.some((v,i)=>Math.abs(v-first[i%width])>.0001);
  const closes=sign=>first.every((v,i)=>Math.abs(v-sign*last[i])<.0001);
  assert.ok(closes(1)||(width===4&&closes(-1)),id+' · 대기 루프 불연속');
 }
 assert.ok(animated,label+' · 정지한 대기 동작');
 const sample=playback(rig);
 if(legs!=='base'){
  const {axles}=studio.rollers.find(o=>o.id===legs);
  for(const [i] of input.entries()){
   const joints=sample(i);
   for(const {id,radius} of axles)for(const side of ['L','R']){
    const y=new Vector3().setFromMatrixPosition(joints[id+side].matrixWorld).y;
    assert.ok(Math.abs(y-radius*wheelScale.standard)<.001,label+' · '+id+side+' 접지 이탈 '+i);
   }
  }
 }
 return sample;
}

for(const legs of legTypes)test('헤론 · '+legs+' 비무장 대기 A~D 구분과 원본 보존, 차륜 접지',()=>{
 const r=recipe(legs,'none'),baseline=studio.build(r),original=unpack(studio.build(r,{idle:'original'}).bytes);
 const poses=new Map();
 for(const idle of ['original',...variants]){
  const {bytes}=studio.build(r,{idle}),rig=unpack(bytes);
  if(idle==='C')assert.ok(Buffer.from(baseline.bytes).equals(bytes));
  const sample=idle==='original'?playback(rig):checkIdle(rig,original,legs,idle);
  const joints=sample(0);
  const pose=['Hull','waist','shoulderL','shoulderR','elbowL','elbowR','hipL','hipR','kneeL','kneeR']
   .map(k=>joints[k].quaternion.clone());
  for(const [key,other] of poses){
   assert.ok(pose.some((q,i)=>q.angleTo(other[i])>.05),key+' / '+idle+' · 주요 관절 차이 부족');
  }
  poses.set(idle,pose);
 }
 assert.ok(Buffer.from(baseline.bytes).equals(studio.build(r).bytes));
});

function hands(joints){
 const inverse=joints.weapon.matrixWorld.clone().invert();
 return ['gripL','gripR'].map(k=>inverse.clone().multiply(joints[k].matrixWorld).elements);
}

for(const [weapon,legs,options] of [['rifle','base',{rifle:'C'}],['cannon','roller2',{}]]){
 test('헤론 · '+weapon+' 대기 A~D 전 구간 양손 접점과 파지 방향 유지',()=>{
  const r=recipe(legs,weapon),original=unpack(studio.build(r,{...options,idle:'original'}).bytes);
  const expected=hands(playback(original)(0));
  for(const idle of variants){
   const rig=unpack(studio.build(r,{...options,idle}).bytes);
   const sample=checkIdle(rig,original,legs,idle,idle==='C'&&!options.rifle);
   for(const [i] of hover(rig).samplers[0].input.entries()){
    hands(sample(i)).forEach((matrix,side)=>{
     assert.ok(matrix.every((v,j)=>Math.abs(v-expected[side][j])<.001),idle+' · grip'+'LR'[side]+' 이탈 '+i);
    });
   }
  }
 });
}

test('헤론 · 각 무장 장착 시 대기 시안과 차륜 접지',()=>{
 const weapons=['lance','claws','twinShields','rifle','shield','blades','cannon','spire'];
 for(const [i,weapon] of weapons.entries()){
  const legs=legTypes[i%legTypes.length],idle=variants[i%variants.length];
  const r=recipe(legs,weapon);
  const original=unpack(studio.build(r,{idle:'original'}).bytes);
  const rig=unpack(studio.build(r,{idle}).bytes);
  checkIdle(rig,original,legs,idle);
 }
});

for(const frame of ['light','standard','heavy'])for(const weapon of ['shield','rifle']){
 test(frame+' '+weapon+' · 롤러와 부유형의 상체 동작 일치, C 복귀와 비행 하체 유지',()=>{
  const make=legs=>{
   const r=studio.changeFrame(recipe(legs,weapon),frame);
   const built=studio.build(r);
   assert.ok(Buffer.from(built.bytes).equals(studio.build(r,{idle:'C'}).bytes));
   return unpack(built.bytes);
  };
  const air=make('base'),road=make('roller2');
  const world=o=>o.getWorldQuaternion(new Quaternion());
  const parts=['neck','waist','shoulderL','shoulderR','elbowL','elbowR','wristL','wristR',weapon==='shield'?'shieldR':'weapon'];
  const home=playback(air)(0);
  for(const name of weapon==='rifle'?['attack','rollingShot']:['attack']){
   const take=r=>r.animations.find(a=>a.name===name);
   const a=playback(air,take(air)),b=playback(road,take(road));
   const end=take(air).samplers[0].input.length-1;
   for(let i=0;i<=end;i++){
    const x=a(i),y=b(i);
    for(const id of parts){
     assert.ok(world(x[id]).angleTo(world(y[id]))<.001,name+' '+id+' '+i);
    }
    if(!i||i===end){
     for(const id of [...parts,'ankleL','ankleR']){
      assert.ok(x[id].getWorldPosition(new Vector3()).distanceTo(home[id].getWorldPosition(new Vector3()))<.001,name+' '+id);
     }
    }
   }
   if(name==='rollingShot'||weapon==='shield'){
    const mid=a(Math.round(end*.5));
    const hip=mid.hipL.getWorldPosition(new Vector3());
    assert.ok(mid.ankleL.getWorldPosition(new Vector3()).z<hip.z-18);
    if(weapon==='shield'){
     const z=mid.Hull.position.z;
     assert.ok(z>20&&a(Math.round(end*.58)).Hull.position.z<z-8);
    }
   }
  }
 });
}
