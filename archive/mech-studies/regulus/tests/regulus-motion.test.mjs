import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AnimationMixer,LoopOnce,Raycaster,Vector3} from '../assets/three/three.module.min.js';
import {GLTFLoader} from '../assets/three/GLTFLoader.js';
import {bladePoint} from '../src/regulus-strike.mjs';
import {contactPoints,dummyPose} from '../src/regulus-target.mjs';
import {clips,sampleRegulus} from '../src/regulus-motion.mjs';
import {exposure,loadModel} from '../scripts/regulus-visibility.mjs';

const rig=await loadModel('r10'),r9=await loadModel('r9');
const at=name=>rig.getObjectByName(name).getWorldPosition(new Vector3());
const point=()=>rig.getObjectByName('lance').localToWorld(new Vector3(.78,-.34,.7).setLength(92));
const snapshot=()=>{
 const parts={};
 rig.traverse(o=>{if(!o.isMesh||o.name.startsWith('Jet_'))parts[o.name]=o.matrixWorld.elements.slice()});
 return parts;
};
test('R10 · R9 관절과 렌즈 노출을 유지한다',()=>{
 r9.traverse(o=>{
  if(!o.isMesh&&o!==r9)assert.ok(at(o.name).distanceTo(o.getWorldPosition(new Vector3()))<.00001,o.name);
 });
 for(let angle=0;angle<=90;angle+=5){
  const reference=exposure(r9,angle,.25),after=exposure(rig,angle,.25);
  assert.ok(after.visible>=reference.visible*.995,String(angle));
 }
});

test('R12 · 탐색 순서와 무관하게 여섯 자세가 복원되고 격파를 제외한 클립은 부유로 돌아온다',()=>{
 for(const [id,c] of Object.entries(clips)){
  sampleRegulus(rig,id,c.peak);
  const peak=snapshot();
  sampleRegulus(rig,'down',1);sampleRegulus(rig,'hit',.28);sampleRegulus(rig,id,c.peak);
  assert.deepEqual(snapshot(),peak);
  sampleRegulus(rig,id,0);
  const start=snapshot();
  sampleRegulus(rig,id,1);
  if(id==='down')assert.ok(rig.getObjectByName('Regulus_R1').scale.x<.002);
  else for(const [name,mat] of Object.entries(snapshot())){
   assert.ok(mat.every((v,i)=>Math.abs(v-start[name][i])<1e-5),id+' '+name);
  }
 }
});
test('R12 · 피격 시 후퇴하고 가속 시 부스터가 커지며 두 공격은 전방을 찌른다',()=>{
 sampleRegulus(rig,'hover',0);
 const waist=at('waist'),nozzle=rig.getObjectByName('Jet_Plume'),size=nozzle.scale.x;
 sampleRegulus(rig,'boost',.4);assert.ok(nozzle.scale.x>size*1.7&&at('waist').z>waist.z+20);
 sampleRegulus(rig,'hit',.25);assert.ok(at('waist').z<waist.z-10);
 for(const id of ['thrust','rush']){
  sampleRegulus(rig,id,clips[id].peak);
  assert.ok(point().sub(at('gripL')).normalize().z>.99);
  assert.ok(point().z>(id==='rush'?165:120));
 }
});
test('R12 · 6개 동작 전체에서 창대가 몸통과 다리를 통과하지 않는다',()=>{
 const objects=[];
 rig.traverse(o=>{if(o.isMesh&&!o.name.startsWith('Lance_')&&o.parent.name!=='gripL')objects.push(o)});
 for(const id in clips)for(let i=0;i<=60;i++){
  const {burst}=sampleRegulus(rig,id,i/60);
  if(burst>0)continue;
  const start=at('gripL'),direction=point().sub(start).normalize();
  assert.ok(start.distanceTo(at('lance'))<.00001);
  const right=direction.clone().cross(new Vector3(0,1,0)).normalize(),up=direction.clone().cross(right);
  for(let j=0;j<=8;j++){
   const a=j*Math.PI/4,r=j===8?0:1.5;
   const from=start.clone().addScaledVector(right,r*Math.cos(a)).addScaledVector(up,r*Math.sin(a));
   const hits=new Raycaster(from,direction,5,92).intersectObjects(objects,false);
   assert.equal(hits.length,0,id+' '+i+' '+hits[0]?.object.name);
  }
 }
});
test('R12 · GLB에 구운 6개 클립을 다시 재생해 브라우저의 장착점 및 분사구와 대조한다',async()=>{
 const file=readFileSync(new URL('../art/regulus/regulus-r12.glb',import.meta.url));
 const {scene,animations}=await new GLTFLoader().parseAsync(Uint8Array.from(file).buffer,'');
 assert.deepEqual(animations.map(a=>a.name),Object.keys(clips));
 const mixer=new AnimationMixer(scene);
 for(const clip of animations){
  const action=mixer.clipAction(clip);
  action.setLoop(LoopOnce,1);action.clampWhenFinished=true;action.play();
  const frames=Math.round(60*clip.duration);
  for(let i=0;i<=frames;i+=3){
   mixer.setTime(i/60);scene.updateMatrixWorld(true);
   sampleRegulus(rig,clip.name,i/frames);
   for(const name of ['crown','lance','nozzleL','Jet_Plume','gripR','toeL','toeR']){
    const dest=scene.getObjectByName(name),source=rig.getObjectByName(name);
    assert.ok(source.matrixWorld.elements.every((v,k)=>Math.abs(v-dest.matrixWorld.elements[k])<.001),clip.name+' '+name+' '+i);
   }
  }
  action.stop();
 }
});

test('R12 · 손의 창 장착각이 유지되고 표적은 명중 정지 구간 뒤에 밀린다',()=>{
 const contacts=contactPoints(rig);
 for(const id of ['thrust','rush']){
  const {duration,peak}=clips[id];
  const sample=s=>sampleRegulus(rig,id,peak+s/duration).attack;
  sample(-.3);
  const grip=rig.getObjectByName('lance').quaternion.clone();
  for(const before of [-.14,-.075,-.02]){
   const attack=sample(before);
   assert.ok(bladePoint(rig).z<contacts[id].z-6);
   assert.equal(dummyPose(attack).z,0);
  }
  const {hold}=sample(0);
  assert.ok(hold>=.05&&hold<.09);
  const frame=snapshot();
  const paused=sample(hold*.92);
  assert.deepEqual(frame,snapshot());
  assert.ok(bladePoint(rig).distanceTo(contacts[id])<.0001);
  assert.equal(dummyPose(paused).z,0);
  assert.ok(dummyPose(sample(hold+.12)).z>=12);
  assert.ok(bladePoint(rig).distanceTo(contacts[id])>5);
  for(let i=0;i<=80;i++){
   sampleRegulus(rig,id,i/80);
   assert.ok(rig.getObjectByName('lance').quaternion.angleTo(grip)<1e-6);
  }
 }
});
