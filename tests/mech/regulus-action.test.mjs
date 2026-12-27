import {modelFile} from '../../mechs/05-regulus/06-production/model-file.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AnimationMixer,LoopOnce,Raycaster,Vector3} from '../../assets/three/three.module.min.js';
import {GLTFLoader} from '../../assets/three/GLTFLoader.js';
import {sampleRegulus,clips} from '../../mechs/05-regulus/05-motion/motion.mjs';
import {paint} from '../../mechs/05-regulus/05-motion/ink.mjs';
import {bladePoint} from '../../mechs/05-regulus/05-motion/strike.mjs';
import {contactPoints,dummyPose,trainingDrone} from '../../mechs/05-regulus/05-motion/target.mjs';
import {loadModel} from '../../mechs/05-regulus/06-production/regulus-visibility.mjs';

const rig=await loadModel();
const node=n=>rig.getObjectByName(n);
const at=n=>node(n).getWorldPosition(new Vector3());
const pose=(id,t)=>sampleRegulus(rig,id,t,false,15);
const snapshot=()=>{
 const matrices=[];
 rig.traverse(o=>{if(!o.isMesh||o.name.startsWith('Jet_'))matrices.push(...o.matrixWorld.elements)});
 return matrices;
};
const elbowAngle=()=>{
 const elbow=at('elbowL');
 return 180-elbow.clone().sub(at('shoulderL')).angleTo(elbow.clone().sub(at('wristL')))*180/Math.PI;
};

test('R15 · 가속은 창을 뒤로 빼고 감속은 양쪽 분사구를 앞으로 돌린다',()=>{
 pose('boost',.41);
 assert.ok(bladePoint(rig).z<at('gripL').z-65);
 assert.ok(at('ankleR').z-at('ankleL').z>14);
 for(const s of ['L','R'])assert.ok(at('nozzle'+s).z<at('jetMount'+s).z-9);
 pose('boost',.758);
 for(const s of ['L','R']){
  assert.ok(at('nozzle'+s).z>at('jetMount'+s).z+6);
  assert.ok(at('ankle'+s).z>at('hip'+s).z);
 }
});
test('R15 · 찌르기와 돌진의 팔 자세와 명중 정지를 대조한다',()=>{
 const contacts=contactPoints(rig,15);
 for(const id of ['thrust','rush']){
  const {peak,duration}=clips[id],sample=s=>pose(id,peak+s/duration).attack;
  const early=sample(-.05);
  assert.equal(dummyPose(early).z,0);
  assert.ok(bladePoint(rig).z<contacts[id].z-5);
  const {hold}=sample(0),hit=snapshot();
  assert.ok(bladePoint(rig).sub(at('gripL')).normalize().z>.99);
  if(id==='thrust')assert.ok(elbowAngle()<14);
  else assert.ok(elbowAngle()>45&&node('Regulus_R1').rotation.x>.87);
  assert.equal(dummyPose(sample(hold*.94)).z,0);
  assert.deepEqual(snapshot(),hit);
  assert.ok(bladePoint(rig).distanceTo(contacts[id])<1e-5);
  assert.ok(dummyPose(sample(hold+.12)).z>=12);
 }
});
test('R15 · 이동과 공격 전 구간에 걸쳐 손의 고정과 창대 간섭 및 복귀를 검사한다',()=>{
 const objects=[];
 rig.traverse(o=>{if(o.isMesh&&!o.name.startsWith('Lance_')&&o.parent.name!=='gripL')objects.push(o)});
 pose('hover',0);
 const rest=snapshot(),grip=node('lance').quaternion.clone();
 for(const id of ['boost','rush','thrust']){
  let last;
  for(let i=0;i<=120;i++){
   pose(id,i/120);
   assert.ok(node('lance').quaternion.angleTo(grip)<1e-6);
   const start=at('gripL'),tip=bladePoint(rig),dir=tip.clone().sub(start).normalize();
   assert.ok(!last||last.distanceTo(tip)<24);
   last=tip;
   assert.ok(start.distanceTo(at('lance'))<1e-5);
   const right=dir.clone().cross(new Vector3(0,1,0)).normalize(),up=dir.clone().cross(right);
   for(let j=0;j<=8;j++){
    const a=j*Math.PI/4,d=j===8?0:1.74;
    const from=start.clone().addScaledVector(right,d*Math.cos(a)).addScaledVector(up,d*Math.sin(a));
    const hits=new Raycaster(from,dir,5,92).intersectObjects(objects,false);
    assert.equal(hits.length,0,id+' '+i+' '+hits[0]?.object.name);
   }
   if(i===0||i===120)assert.ok(snapshot().every((x,k)=>Math.abs(x-rest[k])<1e-5),id+' '+i);
  }
 }
});
test('R15 · GLB 재생과 웹 자세를 관절과 추진구에서 비교한다',async()=>{
 const file=readFileSync(modelFile());
 const {scene,animations}=await new GLTFLoader().parseAsync(Uint8Array.from(file).buffer,'');
 const mixer=new AnimationMixer(scene);
 assert.deepEqual(animations.map(a=>a.name),Object.keys(clips));
 for(const clip of animations){
  const action=mixer.clipAction(clip);
  action.setLoop(LoopOnce,1);action.clampWhenFinished=true;action.play();
  const frames=Math.round(60*clip.duration);
  for(let i=0;i<=frames;i+=3){
   mixer.setTime(i/60);scene.updateMatrixWorld(true);
   pose(clip.name,i/frames);
   for(const name of ['crown','lance','nozzleL','Jet_Plume','gripR','toeL','toeR']){
    const actual=scene.getObjectByName(name).matrixWorld.elements;
    assert.ok(node(name).matrixWorld.elements.every((x,k)=>Math.abs(x-actual[k])<.001),clip.name+' '+name+' '+i);
   }
  }
  action.stop();
 }
});
test('R15 · 여섯 모션의 임의 탐색과 격파 후 복원',()=>{
 for(const [id,c] of Object.entries(clips)){
  pose(id,c.peak);
  const peak=snapshot();
  pose('down',1);
  assert.ok(node('Regulus_R1').scale.x<.002);
  pose('hit',.28);
  pose(id,c.peak);
  assert.deepEqual(snapshot(),peak);
  if(id==='down')continue;
  pose(id,0);
  const start=snapshot();
  pose(id,1);
  assert.ok(snapshot().every((x,k)=>Math.abs(x-start[k])<1e-5),id);
 }
});
test('R15 · 내보낸 부스터의 발광 색을 다시 불러온다',()=>{
 const vanes=[];
 rig.traverse(o=>{if(o.name.startsWith('Pack_Vane')&&o.material.name==='amber')vanes.push(o)});
 assert.ok(vanes.length>0);
 for(const o of vanes)assert.equal(paint({o,gray:o.material}),'amber');
});
test('R15 도감 · 돌진 명중 순간 창끝이 훈련 표적에 닿고 정지 후 표적이 밀린다',()=>{
 const target=trainingDrone([]),contact=contactPoints(rig,15).rush;
 const {peak,duration}=clips.rush;
 const attack=pose('rush',peak).attack;
 const tip=bladePoint(rig);
 const distance=state=>{
  target.place(contact,state);
  target.drone.updateMatrixWorld(true);
  const origin=tip.clone();origin.z-=5;
  const ray=new Raycaster(origin,new Vector3(0,0,1));
  return ray.intersectObject(target.drone,true)[0].distance-5;
 };
 assert.ok(Math.abs(distance(attack))<.001);
 assert.ok(Math.abs(distance(pose('rush',peak+attack.hold*.9/duration).attack))<.001);
 assert.ok(distance(pose('rush',peak+(attack.hold+.12)/duration).attack)>10);
});
