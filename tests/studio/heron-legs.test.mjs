import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Quaternion,Vector3} from '../../assets/three/three.module.min.js';
import {loadStudio} from '../../tools/foundry/design.mjs';
import {roadDistance} from '../../tools/foundry/frames/dash.mjs';
import {firingDistance} from '../../tools/foundry/frames/roller-rifle.mjs';
import {buildStudies} from '../../tools/foundry/frames/leg-studies.mjs';
import {unpack} from '../../tools/foundry/glb.mjs';
import {slotOf} from '../../tools/foundry/slots.mjs';
import {wheelScale,rollers} from '../../production/parts/kits/heron-d/roller.mjs';

const studio=await loadStudio();
const near=(v,n)=>assert.ok(Math.abs(v-n)<.0001,v+' ≠ '+n);

test('좌우 국장판 혼합 · JSON 복원 후 B와 C 시안 그대로',()=>{
 const r=studio.general('standard','rifle');
 let custom=r;
 for(const [i,s] of ['L','R'].entries())custom=studio.equip(custom,'shoulder'+s,studio.shoulders[i+1].key);
 const {parts}=unpack(studio.build(JSON.parse(JSON.stringify(custom)),{merge:false}).bytes);
 for(const [i,s] of ['L','R'].entries()){
  const side=p=>p.parent==='pauldron'+s;
  const expected=unpack(studio.build(r,{heronPlate:'BC'[i],merge:false}).bytes);
  assert.deepEqual(parts.filter(side),expected.parts.filter(side));
 }
});

for(const {id:frame} of studio.units){
 test(frame+' · 헤론 하체 6종, 이족 애니메이션 분리',()=>{
  const studies=buildStudies(studio,frame,'C');
  assert.equal(studies.length,6);
  for(const {id,bytes} of studies){
   const {parts,animations}=unpack(bytes);
   assert.equal(parts.filter(p=>p.name.startsWith('Insignia_')).length,2);
   assert.equal(animations.some(a=>a.name==='dash'),id==='roller');
   if(!['base','roller'].includes(id)){
    assert.equal(animations.length,0);
    assert.ok(!parts.some(p=>['feet','shin','thigh','jets'].includes(slotOf(p))));
    assert.ok(parts.some(p=>/^(Strut|Chassis)_/.test(p.name)));
   }
  }
 });
 for(const {key,id,axles} of rollers)test(frame+' · '+key+' 모든 키프레임의 접지와 휠 회전 검증',()=>{
  const r=studio.equipGroup(studio.general(frame,'rifle'),'legs',key);
  assert.deepEqual(studio.preset(new URLSearchParams({kit:'heron-d',frame,weapon:'rifle',legs:id})),r);
  assert.equal(studio.groupChoices(r,'legs').current,key);
  const built=studio.build(r);
  const {nodes,animations}=unpack(built.bytes);
  const clip=animations.find(a=>a.name==='dash');
  const tracks=Object.fromEntries(clip.channels.map(({target:t,sampler})=>
   [nodes[t.node].name+'/'+t.path,clip.samplers[sampler].output]));
  const pos=id=>new Vector3(...nodes.find(n=>n.name===id).translation);
  const count=clip.samplers[0].input.length;
  const lastZ={};
  for(let i=0;i<count;i++){
   const rotation=id=>new Quaternion().fromArray(tracks[id+'/rotation'],4*i);
   const phase=i/(count-1);
   if(id==='roller2'){
    const torso=rotation('waist');
    const chest=new Vector3(0,1,0).applyQuaternion(torso);
    const gaze=new Vector3(0,0,1).applyQuaternion(torso.multiply(rotation('neck')));
    if(phase>.27&&phase<.57){
     assert.ok(chest.z>.73&&gaze.z>.98,'전경 자세와 시선 분리');
     assert.ok(rotation('kneeR').angleTo(new Quaternion())>rotation('kneeL').angleTo(new Quaternion())+.55,'앞무릎 압축');
    }
    if(phase>.77&&phase<.8)assert.ok(chest.z<0,'제동 시 무게중심 회수');
   }
   for(const s of ['L','R']){
    const origin=new Vector3().fromArray(tracks['Hull/translation'],3*i);
    const rot=rotation('Hull');
    for(const id of ['hip','knee','ankle']){
     origin.add(pos(id+s).applyQuaternion(rot));
     rot.multiply(rotation(id+s));
    }
    near(Math.hypot(rot.x,rot.z),0);
    const roadZ=roadDistance(phase,wheelScale[frame])+origin.z;
    const delta=roadZ-lastZ[s];
    lastZ[s]=roadZ;
    if(i&&id==='roller2')assert.ok(delta>=-.0001,'대시 도중 역회전');
    for(const {id:axle,radius,z} of axles){
     near(pos(axle+s).z,z*wheelScale[frame]);
     near(origin.y+pos(axle+s).applyQuaternion(rot).y,radius*wheelScale[frame]);
     const wheel=rotation(axle+s);
     near(wheel.length(),1);
     if(i===count-1)near(Math.abs(wheel.w),1);
     if(i){
      const prev=new Quaternion().fromArray(tracks[axle+s+'/rotation'],4*(i-1));
      assert.ok(wheel.dot(prev)>Math.cos(1.7/radius));
      const step=prev.invert().multiply(wheel);
      near(2*Math.atan2(step.x,step.w)*wheelScale[frame]*radius,delta);
     }
    }
   }
  }
  const base=unpack(studio.build(studio.general(frame,'rifle')).bytes);
  assert.ok(base.animations.some(a=>a.name==='airSpecial'));
  assert.deepEqual(animations.filter(a=>a!==clip).map(a=>a.name),base.animations.filter(a=>a.name!=='airSpecial').map(a=>a.name));
  const boost=animations.find(a=>a.name==='boost');
  const guards=id==='roller2'?2:0;
  assert.deepEqual(boost.channels,clip.channels);
  assert.deepEqual(boost.samplers.map(s=>s.output),clip.samplers.map(s=>s.output));
  for(const name of ['accelerate','brake']){
   const phase=animations.find(a=>a.name===name);
   const index=name==='accelerate'?0:-4;
   const axle=phase.channels.find(c=>nodes[c.target.node].name==='rollerDriveL');
   const q=phase.samplers[axle.sampler].output;
   assert.deepEqual(q.slice(index,index===0?4:undefined),tracks['rollerDriveL/rotation'].slice(index,index===0?4:undefined));
  }
  for(const side of ['L','R']){
   const hip=pos('hip'+side),knee=pos('knee'+side),ankle=pos('ankle'+side);
   const guide=base.nodes.find(n=>n.name==='knee'+side).translation;
   const lift=id==='roller2'?(frame==='heavy'?5:11):0;
   near(knee.y,guide[1]+lift);
   near(hip.y+knee.y,built.joints['knee'+side][1]);
   near(hip.y+knee.y+ankle.y,built.joints['ankle'+side][1]);
   if(!guards)continue;
   assert.ok(Math.abs(knee.y/ankle.y-1)<.13);
   assert.deepEqual(pos('kneeGuard'+side),knee);
   const guard=tracks['kneeGuard'+side+'/rotation'];
   for(let i=0;i<guard.length;i+=4){
    const q=new Quaternion().fromArray(guard,i);
    near(Math.abs(q.clone().multiply(q).dot(new Quaternion().fromArray(tracks['knee'+side+'/rotation'],i))),1);
   }
  }
 });
}

for(const frame of ['light','standard','heavy'])for(const {id,axles} of rollers){
 test(frame+' · '+id+' B 정지 / C 이동 사격 · 어깨, 양손, 조준선과 복귀',()=>{
  const recipe=studio.preset(new URLSearchParams({kit:'heron-d',frame,weapon:'rifle',legs:id}));
  const {bytes,clips}=studio.build(recipe);
  const {nodes,animations}=unpack(bytes);
  assert.deepEqual(clips.rollingShot.shots,clips.attack.shots);
  assert.equal(clips.attack.shots.length,5);
  const offsets=Object.fromEntries(nodes.map(n=>[n.name,new Vector3(...(n.translation??[]))]));
  const tracks=name=>{
   const c=animations.find(a=>a.name===name);
   return Object.fromEntries(c.channels.map(({target:t,sampler})=>[nodes[t.node].name+'/'+t.path,c.samplers[sampler].output]));
  };
  const idle=tracks('hover');
  for(const name of ['attack','rollingShot']){
   const keys=tracks(name),moving=name==='rollingShot';
   const count=keys['waist/rotation'].length/4;
   for(const [key,out] of Object.entries(keys)){
    if(!key.endsWith('/rotation')||!idle[key])continue;
    for(const i of [0,count-1]){
     const q=new Quaternion().fromArray(out,4*i);
     near(Math.abs(q.dot(new Quaternion().fromArray(idle[key]))),1);
    }
   }
   const rebounds=new Set();
   let last;
   for(let i=0;i<count;i++){
    const t=i/(count-1);
    const rot=id=>new Quaternion().fromArray(keys[id+'/rotation'],4*i);
    const waist=rot('Hull').multiply(rot('waist'));
    const reach=side=>{
     const pos=new Vector3(),q=waist.clone();
     for(const joint of ['shoulder','elbow','wrist','grip']){
      pos.add(offsets[joint+side].clone().applyQuaternion(q));
      q.multiply(rot(joint+side));
     }
     return {pos,q};
    };
    const {pos,q}=reach('L');
    const axis=new Vector3(0,0,1).applyQuaternion(q);
    near(axis.x,0);
    assert.ok(new Vector3(1,0,0).applyQuaternion(waist).x>.88,'어깨 회전 29도 이내');
    if(t<.19||t>.69)continue;
    const seat=reach('R').pos.sub(pos).applyQuaternion(q.invert());
    const expected={light:[6.5,0,11],standard:[7,0,11],heavy:[7.6,-1,15]}[frame];
    near(seat.distanceTo(new Vector3(...expected)),0);
    assert.ok(axis.z>.997);
    for(const shot of clips[name].shots)if(t>shot&&t<shot+.06&&axis.y>.03)rebounds.add(shot);
    const z=keys['Hull/translation'][3*i+2];
    if(t>=.22&&t<=.58){
     assert.equal(new Vector3(0,1,0).applyQuaternion(waist).z>.32,moving);
     if(moving&&last!==undefined)assert.ok(z+firingDistance(t,wheelScale[frame])>last);
     last=z+firingDistance(t,wheelScale[frame]);
    }
   }
   assert.equal(rebounds.size,5);
  }
 });
 test(frame+' · '+id+' 무장별 지상 전투와 차축 고정',()=>{
  for(const weapon of ['none','rifle','shield','twinShields','cannon','lance','claws','blades']){
   const recipe=studio.preset(new URLSearchParams({kit:'heron-d',frame,weapon,legs:id}));
   const {nodes,animations}=unpack(studio.build(recipe).bytes);
   const offset=Object.fromEntries(nodes.map(n=>[n.name,new Vector3(...(n.translation??[0,0,0]))]));
   for(const clip of animations){
    if(['dash','boost','accelerate','brake'].includes(clip.name))continue;
    const tracks=Object.fromEntries(clip.channels.map(({target:t,sampler})=>
     [nodes[t.node].name+'/'+t.path,clip.samplers[sampler].output]));
    const count=clip.samplers[0].input.length;
    const lock={};
    for(let i=0;i<count;i++){
     const t=i/(count-1);
     const root=new Vector3().fromArray(tracks['Hull/translation'],3*i);
     const rot=name=>new Quaternion().fromArray(tracks[name+'/rotation'],4*i);
     for(const side of ['L','R']){
      const p=root.clone(),q=rot('Hull');
      for(const bone of ['hip','knee','ankle']){
       p.add(offset[bone+side].clone().applyQuaternion(q));
       q.multiply(rot(bone+side));
      }
      near(Math.hypot(q.x,q.z),0);
      for(const {id,radius} of axles){
       near(p.y+offset[id+side].y,radius*wheelScale[frame]);
       near(rot(id+side).length(),1);
      }
      if(weapon==='rifle'&&clip.name==='attack'&&t>=.22&&t<=.58){
       lock[side]??=p.z;
       near(p.z,lock[side]);
       assert.ok(root.y<-5);
      }
     }
     if(weapon==='shield'&&clip.name==='attack'&&Math.abs(t-.5)<.01)assert.ok(root.z>16);
    }
   }
  }
 });
}
