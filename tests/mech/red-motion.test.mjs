import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AnimationMixer,LoopOnce,Vector3} from '../../assets/three/three.module.min.js';
import {loadGLB} from '../../scripts/mech/final-plan.mjs';
import {rangedPhase} from '../../web/src/mechs/package-field.mjs';

const read=url=>JSON.parse(readFileSync(url));
const pose=root=>{
 const result=[];
 root.traverse(node=>{
  if(!node.isMesh)result.push(...node.position,...node.quaternion,...node.scale);
 });
 return result;
};
for(const id of ['37-flint','38-crag','39-swift','40-spire']){
 test(id+' · 가속에서 제동으로 이어지고 두 전장의 무기 접점이 일치한다',async()=>{
  const base=new URL('../../mechs/'+id+'/',import.meta.url);
  const {model,presentation,rig,battle}=read(new URL('mech.json',base));
  const {beats,guard,passThrough}=read(new URL(presentation,base));
  const {clips,sample}=await import(new URL('05-motion/motion.mjs',base));
  const {scene,animations}=await loadGLB(new URL(model,base));
  const baked=scene.clone(),mixer=new AnimationMixer(baked);
  const rest=pose(scene);
  const at=(key,t)=>{sample(scene,key,t);return pose(scene)};
  const hover=at('hover',0);
  assert.deepEqual(at('boost',0),hover);
  assert.deepEqual(at('boost',1),hover);
  assert.deepEqual(at('boost',clips.boost.peak),at('accelerate',1));
  assert.deepEqual(at('accelerate',1),at('brake',0));
  assert.deepEqual(at('brake',1),hover);
  if(guard){
   assert.equal(battle.actions.shield,guard.clip);
   assert.equal(battle.actions.block,guard.clip);
   assert.equal(clips[guard.clip].peak,guard.peak);
  }
  for(const [key,contacts] of Object.entries(beats)){
   const name=key==='attack'?battle.strike:battle.actions[key];
   const clip=clips[name];
   assert.deepEqual(clip.shots??[clip.peak],contacts);
   const anim=animations.find(a=>a.name===name);
   const action=mixer.clipAction(anim).setLoop(LoopOnce,1).play();
   const tip=key==='beam'?rig.trackedTips[name]:{
    node:rig.weapon,offset:new Vector3(...rig.tip).setLength(rig.length).toArray()
   };
   if(key==='beam')assert.notEqual(tip.node,rig.weapon);
   const end=root=>root.getObjectByName(tip.node).localToWorld(new Vector3(...tip.offset));
   for(const t of contacts){
    mixer.setTime(t*anim.duration);
    sample(scene,name,t);
    const position=end(scene);
    assert.ok(position.distanceTo(end(baked))<.25,name+' @ '+t);
    if(key==='beam'){
     const axis=position.clone().sub(scene.getObjectByName(tip.node).getWorldPosition(new Vector3())).normalize();
     assert.ok(axis.distanceTo(new Vector3(0,0,1))<1e-5,'beam must be level at discharge');
    }
    if(clip.shots){
     sample(scene,name,t+.04);
     assert.ok(end(scene).z<position.z-1,'missing recoil '+name+' @ '+t);
    }else if(passThrough){
     // The tactical actor passes beside its target, with the left blade
     // reaching across the gap at chest height.
     assert.ok(position.x < -65&&position.y>55&&position.y<79&&position.z>15&&position.z<45,'cut outside pass lane');
    }else{
     assert.ok(Math.abs(position.x)<10&&position.z>45,'contact outside centerline');
    }
   }
   action.stop();
   assert.deepEqual(at(name,1),hover);
  }
  at('down',1);
  assert.deepEqual(at('rest',0),rest);
 });
}

test('벨카 · 중립 뼈대를 바꾸지 않고 하체와 가속, 피격 반응에서 병종별 무게가 드러난다',async()=>{
 const stances={};
 for(const id of ['37-flint','38-crag','39-swift','40-spire']){
  const base=new URL('../../mechs/'+id+'/',import.meta.url);
  const {model,battle}=read(new URL('mech.json',base));
  const {sample,clips}=await import(new URL('05-motion/motion.mjs',base));
  const {scene}=await loadGLB(new URL(model,base));
  const joint=name=>scene.getObjectByName(name).getWorldPosition(new Vector3());
  sample(scene,'hover',0);
  const knees=joint('kneeR').sub(joint('kneeL'));
  const hip=joint('hipL');
  sample(scene,'accelerate',.43);
  const lean=joint('neck').z-joint('hipL').z;
  sample(scene,'hit',clips.hit.peak);
  stances[battle.type]={width:knees.x,step:knees.z,height:hip.y,lean,reaction:hip.z-joint('hipL').z};
 }
 const {line,shield,scout,cannon}=stances;
 assert.ok(shield.width>line.width*1.3&&shield.height<line.height);
 assert.ok(scout.step>line.step+10&&line.step>5&&cannon.step< -5);
 assert.ok(scout.lean>line.lean&&line.lean>shield.lean);
 assert.ok(scout.reaction>line.reaction&&line.reaction>shield.reaction);
});

test('스위프트 · 양팔에 고정된 날이 한 번 베고 지나가며 복귀한다',async()=>{
 const base=new URL('../../mechs/39-swift/',import.meta.url);
 const {model,rig,presentation,frames}=read(new URL('mech.json',base));
 const {sample,clips}=await import(new URL('05-motion/motion.mjs',base));
 const {scene}=await loadGLB(new URL(model,base));
 assert.deepEqual(read(new URL(presentation,base)).beats.attack,[clips.attack.peak]);
 const blades=[rig,rig.secondary].map(({weapon,tip},i)=>{
  const elbow=scene.getObjectByName(i?'elbowR':'elbowL');
  const end=()=>scene.getObjectByName(weapon).localToWorld(new Vector3(...tip));
  const fixed=elbow.worldToLocal(end());
  assert.ok(fixed.y < -45&&(i?fixed.x:-fixed.x)>15);
  return ()=>{
   const point=end();
   assert.ok(elbow.worldToLocal(point.clone()).distanceTo(fixed)<1e-5,'blade detached from bracer');
   return point;
  };
 });
 const {yaw,pitch}=frames.find(frame=>frame.id==='full');
 const project=v=>v.applyAxisAngle(new Vector3(0,1,0),yaw*Math.PI/180)
  .applyAxisAngle(new Vector3(1,0,0),pitch*Math.PI/180);
 for(const name of Object.keys(clips)){
  for(let i=0;i<=20;i++){
   sample(scene,name,i/20);
   const [left,right]=blades.map(end=>end());
   assert.ok(left.distanceTo(right)>30,'blades overlap '+name);
   if(name==='hover'){
    for(const [sign,tip,hand] of [[-1,left,rig.hand],[1,right,rig.secondary.hand]]){
     const offset=project(tip.sub(scene.getObjectByName(hand).getWorldPosition(new Vector3())));
     assert.ok(sign*offset.x>15&&offset.y < -15,'blade obscured in default camera');
    }
   }
  }
 }
 const lead=t=>{sample(scene,'attack',t);return blades[0]()};
 const ready=lead(.37),strike=lead(.5),exit=lead(.64);
 assert.ok(ready.y>strike.y+20&&ready.x>strike.x+40);
 assert.ok(ready.z>strike.z+20&&strike.z>exit.z+50);
});

test('연사 간격이 길어져도 다음 발사 자세에서 대기하고 마지막 탄 뒤에 복귀한다',()=>{
 const ranged={shots:[.22,.31,.4,.49,.58],round:-1,windup:72,interval:78,recovery:300};
 const action={start:0,speed:2,ranged};
 assert.equal(rangedPhase(action,0),0);
 assert.equal(rangedPhase(action,36),.22);
 for(const [i,t] of ranged.shots.entries()){
  ranged.round=i;
  action.fire=36+i*39+(i===4?19:0);
  assert.equal(rangedPhase(action,action.fire),t);
  assert.equal(rangedPhase(action,action.fire+150),ranged.shots[i+1]??1);
 }
});
