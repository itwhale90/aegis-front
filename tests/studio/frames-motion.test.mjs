import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AnimationMixer,LoopOnce,Quaternion,Vector3} from '../../assets/three/three.module.min.js';
import {GLTFLoader} from '../../assets/three/GLTFLoader.js';
import {loadLibrary} from '../../tools/foundry/core.mjs';
import {pack} from '../../tools/foundry/glb.mjs';
import {retarget} from '../../tools/foundry/frames/motion.mjs';
import {parents} from '../../web/src/mechs/humanoid.mjs';

const {units}=await loadLibrary({compare:false});
const {version,...frames}=JSON.parse(readFileSync(new URL('../../production/parts/frames/profiles.json',import.meta.url)));
const carriers={none:'line',rifle:'line',shield:'shield',blades:'scout',cannon:'cannon'};

// Load the baked binary through the same scene graph and player as the viewer.
async function player(rig){
 const {scene,animations}=await new GLTFLoader().parseAsync(pack(rig).buffer,'');
 const mixer=new AnimationMixer(scene);
 const pose=(name,t)=>{
  mixer.stopAllAction();
  const clip=animations.find(a=>a.name===name);
  const action=mixer.clipAction(clip).setLoop(LoopOnce,1);
  action.clampWhenFinished=true;
  action.play();
  mixer.setTime(clip.duration*t);
 };
 const joint=name=>scene.getObjectByName(name);
 const point=name=>joint(name).getWorldPosition(new Vector3());
 const rotation=name=>joint(name).getWorldQuaternion(new Quaternion());
 return {pose,point,rotation};
}

for(const [weapon,kind] of Object.entries(carriers))test('프레임 모션 · '+weapon+' · 3체형 중립 관절, 접점과 전환',async()=>{
 const unit=units.find(u=>u.kind===kind);
 const snapshot=structuredClone(unit.chassis),original=await player(snapshot);
 for(const [frame,joints] of Object.entries(frames)){
  const rig=retarget(unit,joints,frame,weapon),view=await player(rig);
  const clips=snapshot.animations.filter(a=>weapon!=='none'||a.name!=='attack');
  assert.deepEqual(rig.animations.map(a=>a.name),clips.map(a=>a.name));
  for(const name in parents)assert.ok(view.point(name).distanceTo(new Vector3(...joints[name]))<.001,frame+' '+name);
  if(weapon==='cannon'){
   const mount=new Vector3(-29,frame==='heavy'?54:51,-13);
   for(const [phase,stroke] of [[.5,0],[.58,6],[1,0]]){
    view.pose('beam',phase);
    const bearing=mount.clone().applyQuaternion(view.rotation('waist')).add(view.point('waist'));
    const recoil=view.point('cannon').sub(bearing).applyQuaternion(view.rotation('cannon').invert());
    assert.ok(recoil.distanceTo(new Vector3(0,0,-stroke))<.001);
   }
  }
  for(const a of rig.animations){
   const source=clips.find(c=>c.name===a.name);
   assert.deepEqual(a.samplers[0].input,source.samplers[0].input);
   for(const s of a.samplers)assert.ok(s.output.every(Number.isFinite));
  }
  const snapshotAt=(name,t)=>{
   view.pose(name,t);
   return rig.nodes.map(n=>view.point(n.name));
  };
  const hover=snapshotAt('hover',0),accelerated=snapshotAt('accelerate',1);
  for(const a of clips)for(const t of [0,1]){
   if(t===1&&a.name==='down')continue;
   const target=(a.name==='accelerate'&&t===1)||(a.name==='brake'&&t===0)?accelerated:hover;
   snapshotAt(a.name,t).forEach((p,i)=>assert.ok(p.distanceTo(target[i])<.001,frame+' '+a.name+' '+rig.nodes[i].name));
  }
  for(const a of clips)for(const t of [.25,.4,.5,.75]){
   original.pose(a.name,t);view.pose(a.name,t);
   for(const s of ['L','R']){
    const shoulder=view.point('shoulder'+s);
    assert.ok(shoulder.distanceTo(view.point('pauldron'+s))<.001);
    if(weapon==='none'&&a.name==='hover'){
     const fist=view.point('grip'+s);
     assert.ok(Math.abs(fist.x)>Math.abs(shoulder.x)&&fist.y<view.point('waist').y);
    }
   }
   if(weapon==='none')continue;
   for(const {weapon:socket,hand} of [unit.rig,unit.rig.secondary].filter(Boolean)){
    assert.ok(view.point(socket).distanceTo(view.point(hand))<.001);
    if(weapon!=='blades')assert.ok(view.rotation(socket).angleTo(original.rotation(socket))<.001);
    else{
     // The blade stays against the forearm over the entire swing.
     const rail=p=>p.point(hand).sub(p.point('elbow'+hand.at(-1))).applyQuaternion(p.rotation(socket).invert());
     assert.ok(rail(view).angleTo(rail(original))<.001);
    }
   }
   if(weapon==='cannon')assert.ok(view.rotation('cannon').angleTo(original.rotation('cannon'))<.001);
  }
 }
 assert.deepEqual(unit.chassis,snapshot);
});
