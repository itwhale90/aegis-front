import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Object3D,Quaternion,Vector3} from '../../assets/three/three.module.min.js';
import {loadStudio} from '../../tools/foundry/design.mjs';
import {unpack} from '../../tools/foundry/glb.mjs';
import {airStudy,fieldFlight} from '../../tools/foundry/frames/air-motion.mjs';

const studio=await loadStudio();
const build=(frame,weapon)=>studio.build(studio.preset(new URLSearchParams({kit:'heron-d',frame,weapon})),{air:false});
const moving=['boost','accelerate','brake'];
const clip=(rig,key)=>rig.animations.find(a=>a.name===key);
const position=o=>o.getWorldPosition(new Vector3());

test('제작실 기본 기동과 도약은 비교실의 B+D+B, C를 각각 사용한다',()=>{
 const reference=build('standard','rifle');
 const {bytes,clips}=studio.build(studio.general('standard','rifle'));
 const current=unpack(bytes);
 assert.ok(clips.airSpecial&&!clips.dash);
 for(const [id,key] of [['mix','boost'],['C','airSpecial']]){
  const study=unpack(airStudy(reference,id).bytes);
  const expected=playback(study,'boost'),actual=playback(current,key);
  for(const t of [0,.085,.22,.47,.8,1])samePose(actual(t),expected(t),key+' @ '+t);
  const targets=fieldFlight()[id];
  assert.equal(targets[0][0],0);
  assert.equal(targets.at(-1)[0],0);
  assert.ok(targets[13][1]>40&&targets[48][1]<-15);
 }
});

test('부유 무장 전체의 도약과 기본 이동은 대기 자세에서 출발하고 대기로 복귀한다',()=>{
 for(const frame of ['light','standard','heavy']){
  const recipe=studio.general(frame,'none');
  for(const {id} of studio.options(recipe,'weapon')){
   const rig=unpack(studio.build(studio.general(frame,id)).bytes);
   const home=playback(rig,'hover')(0);
   for(const key of ['boost','airSpecial']){
    const label=frame+' '+id+' '+key;
    checkTracks(rig,key,label);
    const pose=playback(rig,key);
    samePose(pose(0),home,label+' 시작');
    samePose(pose(1),home,label+' 종료');
   }
  }
 }
});

// Rebuild each take separately so a missing channel cannot inherit the last pose.
function playback(rig,name){
 const {channels,samplers}=clip(rig,name);
 const tree=rig.nodes.map(n=>{
  const o=new Object3D();
  if(n.translation)o.position.fromArray(n.translation);
  if(n.rotation)o.quaternion.fromArray(n.rotation);
  if(n.scale)o.scale.fromArray(n.scale);
  return o;
 });
 rig.nodes.forEach((n,i)=>n.children?.forEach(child=>tree[i].add(tree[child])));
 const joints=Object.fromEntries(rig.nodes.map((n,i)=>[n.name,tree[i]]));
 const tracks=channels.map(({target:{node,path},sampler})=>{
  const key={rotation:'quaternion',translation:'position',scale:'scale'}[path];
  return {value:tree[node][key],width:path==='rotation'?4:3,output:samplers[sampler].output};
 });
 const last=samplers[0].input.length-1;
 return t=>{
  const i=Math.round(last*t);
  for(const {value,width,output} of tracks){
   value.fromArray(output,width*i);
   if(width===4)value.normalize();
  }
  joints.Hull.updateMatrixWorld(true);
  return joints;
 };
}

function samePose(actual,expected,label){
 for(const [id,joint] of Object.entries(expected)){
  const target=joint.matrixWorld.elements;
  assert.ok(actual[id].matrixWorld.elements.every((v,i)=>Math.abs(v-target[i])<.001),label+' · '+id);
 }
}

function checkTracks(rig,name,label){
 const {channels,samplers}=clip(rig,name),times=samplers[0].input;
 assert.ok(times.length>1&&times[0]===0&&times.every((v,i)=>Number.isFinite(v)&&(!i||v>times[i-1])),label);
 for(const {target:{node,path},sampler} of channels){
  const {input,output}=samplers[sampler],key=label+' '+rig.nodes[node].name+'/'+path;
  assert.deepEqual(input,times,key);
  assert.equal(output.length,times.length*(path==='rotation'?4:3),key);
  assert.ok(output.every(Number.isFinite),key);
  if(path!=='rotation')continue;
  const prev=new Quaternion(),q=new Quaternion();
  for(let i=0;i<output.length;i+=4){
   q.fromArray(output,i);
   assert.ok(Math.abs(q.length()-1)<.001,key+' 회전 길이 '+i/4);
   assert.ok(!i||prev.angleTo(q)<.32,key+' 급격한 회전 '+i/4);
   prev.copy(q);
  }
 }
 return times.length;
}

for(const frame of ['standard','light','heavy'])for(const weapon of ['rifle','none']){
 test('헤론 부유 · '+frame+' '+weapon+' 원본 보존, 기동 연결과 C 대기 복귀',()=>{
  const built=build(frame,weapon),before=built.bytes.slice(),source=unpack(before);
  const home=playback(source,'hover')(0);
  for(const id of ['B','C','mix']){
   const {bytes,clips,palette}=airStudy(built,id),rig=unpack(bytes);
   assert.deepEqual(palette,built.palette);
   assert.deepEqual(rig.nodes,source.nodes);
   assert.deepEqual(rig.parts,source.parts);
   assert.deepEqual(rig.animations.map(a=>a.name),source.animations.map(a=>a.name));
   for(const take of source.animations){
    if(!moving.includes(take.name))assert.deepEqual(clip(rig,take.name),take,id+' '+take.name);
   }
   const sample={};
   for(const name of moving){
    const label=id+' '+name,take=clip(rig,name);
    assert.notDeepEqual(take,clip(source,name),label+' 원본과 동일');
    const count=checkTracks(rig,name,label);
    assert.ok(Math.abs(take.samplers[0].input.at(-1)-clips[name].duration)<.001,label+' 재생 시간');
    sample[name]=playback(rig,name);
    if(weapon==='rifle')for(let i=0;i<count;i++){
     const {gripL,weapon:gun}=sample[name](i/(count-1));
     assert.ok(position(gripL).distanceTo(position(gun))<.001,label+' 주손 이탈 '+i);
    }
   }
   samePose(sample.boost(0),home,id+' 출발');
   samePose(sample.boost(1),home,id+' 복귀');
   samePose(sample.accelerate(0),home,id+' 가속 시작');
   samePose(sample.brake(0),sample.accelerate(1),id+' 가속 → 제동');
   samePose(sample.brake(1),home,id+' 제동 완료');
  }
  assert.ok(Buffer.from(before).equals(built.bytes),'시안 비교 중 입력 GLB 변경');
  assert.ok(Buffer.from(before).equals(airStudy(built,'original').bytes),'원본 복원');
 });
}

test('헤론 부유 · 혼합형은 B의 급가속과 급제동을 유지하고 순항 때 양발을 더 엇갈린다',()=>{
 const built=build('standard','rifle');
 function phases(id){
  const sample=playback(unpack(airStudy(built,id).bytes),'boost');
  const pitch=t=>new Vector3(0,1,0).transformDirection(sample(t).waist.matrixWorld).z;
  const launch=pitch(.22),brake=pitch(.8);
  const {ankleL,ankleR}=sample(.47);
  const gap=position(ankleL).sub(position(ankleR));
  return {launch,brake,stagger:Math.hypot(gap.y,gap.z)};
 }
 const b=phases('B'),mix=phases('mix');
 assert.ok(b.launch>0&&b.brake<0,'급가속 때 앞으로, 급제동 때 뒤로 기울기');
 assert.ok(Math.abs(b.launch-mix.launch)<.001,'급가속 기울기');
 assert.ok(Math.abs(b.brake-mix.brake)<.001,'급제동 기울기');
 assert.ok(mix.stagger>b.stagger+1,'순항 중 양발 높이와 앞뒤 간격');
});

test('헤론 부유 · 표준 소총 B와 혼합형은 양손 파지, C는 순항 중 보조 손 복귀',()=>{
 const built=build('standard','rifle'),contact=new Vector3(7,0,11);
 for(const id of ['B','C','mix']){
  const sample=playback(unpack(airStudy(built,id).bytes),'boost');
  for(const t of [.22,.47,.8]){
   const {weapon,gripR}=sample(t);
   const gap=weapon.worldToLocal(position(gripR)).distanceTo(contact);
   const free=id==='C'&&t!==.47;
   assert.ok(free?gap>5:gap<.001,id+' 보조 손 간격 '+gap+' @ '+t);
  }
 }
});
