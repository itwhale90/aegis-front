import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AnimationMixer,LoopOnce,Raycaster,Vector3} from '../assets/three/three.module.min.js';
import {GLTFLoader} from '../assets/three/GLTFLoader.js';
import {sampleRegulus,clips} from '../src/regulus-motion.mjs';
import {bladePoint} from '../src/regulus-strike.mjs';
import {contactPoints,dummyPose} from '../src/regulus-target.mjs';
import {loadModel} from '../scripts/regulus-visibility.mjs';

const rig=await loadModel('r10');
const node=n=>rig.getObjectByName(n);
const at=n=>node(n).getWorldPosition(new Vector3());
const pose=(v,id,t)=>sampleRegulus(rig,id,t,false,v);
const snapshot=()=>{
 const matrices=[];
 rig.traverse(o=>{if(!o.isMesh||o.name.startsWith('Jet_'))matrices.push(...o.matrixWorld.elements)});
 return matrices;
};
const elbowAngle=()=>{
 const elbow=at('elbowL');
 return 180-elbow.clone().sub(at('shoulderL')).angleTo(elbow.clone().sub(at('wristL')))*180/Math.PI;
};

for(const v of [13,14,15]){
 test('R'+v+' · 가속은 창을 뒤로 빼고 감속은 양쪽 분사구를 앞으로 돌린다',()=>{
  pose(v,'boost',.41);
  assert.ok(bladePoint(rig).z<at('gripL').z-65);
  assert.ok(at('ankleR').z-at('ankleL').z>14);
  for(const s of ['L','R'])assert.ok(at('nozzle'+s).z<at('jetMount'+s).z-9);
  pose(v,'boost',.758);
  for(const s of ['L','R']){
   assert.ok(at('nozzle'+s).z>at('jetMount'+s).z+6);
   assert.ok(at('ankle'+s).z>at('hip'+s).z);
  }
 });
 test('R'+v+' · 찌르기와 돌진의 팔 자세와 명중 정지를 대조한다',()=>{
  const contacts=contactPoints(rig,v);
  for(const id of ['thrust','rush']){
   const {peak,duration}=clips[id],sample=s=>pose(v,id,peak+s/duration).attack;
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
 test('R'+v+' · 이동과 공격 전 구간에 걸쳐 손의 고정과 창대 간섭 및 복귀를 검사한다',()=>{
  const objects=[];
  rig.traverse(o=>{if(o.isMesh&&!o.name.startsWith('Lance_')&&o.parent.name!=='gripL')objects.push(o)});
  pose(12,'hover',0);
  const rest=snapshot(),grip=node('lance').quaternion.clone();
  for(const id of ['boost','rush','thrust']){
   let last;
   for(let i=0;i<=120;i++){
    pose(v,id,i/120);
    assert.ok(node('lance').quaternion.angleTo(grip)<1e-6);
    const start=at('gripL'),tip=bladePoint(rig),dir=tip.clone().sub(start).normalize();
    assert.ok(!last||last.distanceTo(tip)<24);
    last=tip;
    assert.ok(start.distanceTo(at('lance'))<1e-5);
    const right=dir.clone().cross(new Vector3(0,1,0)).normalize(),up=dir.clone().cross(right);
    for(let j=0;j<=8;j++){
     const a=j*Math.PI/4,d=j===8?0:(v===15?1.74:1.5);
     const from=start.clone().addScaledVector(right,d*Math.cos(a)).addScaledVector(up,d*Math.sin(a));
     const hits=new Raycaster(from,dir,5,92).intersectObjects(objects,false);
     assert.equal(hits.length,0,id+' '+i+' '+hits[0]?.object.name);
    }
    if(i===0||i===120)assert.ok(snapshot().every((x,k)=>Math.abs(x-rest[k])<1e-5),id+' '+i);
   }
  }
 });
 test('R'+v+' · GLB 재생과 웹 자세를 관절과 추진구에서 비교한다',async()=>{
  const file=readFileSync(new URL('../art/regulus/regulus-r'+v+'.glb',import.meta.url));
  const {scene,animations}=await new GLTFLoader().parseAsync(Uint8Array.from(file).buffer,'');
  const mixer=new AnimationMixer(scene);
  assert.deepEqual(animations.map(a=>a.name),Object.keys(clips));
  for(const clip of animations){
   const action=mixer.clipAction(clip);
   action.setLoop(LoopOnce,1);action.clampWhenFinished=true;action.play();
   const frames=Math.round(60*clip.duration);
   for(let i=0;i<=frames;i+=3){
    mixer.setTime(i/60);scene.updateMatrixWorld(true);
    pose(v,clip.name,i/frames);
    for(const name of ['crown','lance','nozzleL','Jet_Plume','gripR','toeL','toeR']){
     const actual=scene.getObjectByName(name).matrixWorld.elements;
     assert.ok(node(name).matrixWorld.elements.every((x,k)=>Math.abs(x-actual[k])<.001),clip.name+' '+name+' '+i);
    }
   }
   action.stop();
  }
 });
}
test('R14는 손이 늦게 따라오며 R15와 같은 자세로 시간 탐색이 가능하다',()=>{
 pose(13,'rush',.46);
 const ahead=at('gripL');
 pose(14,'rush',.46);
 assert.ok(ahead.z>at('gripL').z+10);
 for(const id of ['boost','rush','thrust'])for(const t of [.25,.46,.59,.71,.91]){
  pose(14,id,t);const before=snapshot();
  pose(12,'down',1);pose(15,id,t);
  assert.deepEqual(snapshot(),before);
 }
});
