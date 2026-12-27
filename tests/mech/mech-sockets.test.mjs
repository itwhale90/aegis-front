import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3,AnimationMixer,LoopOnce} from '../../assets/three/three.module.min.js';
import {loadGLB} from '../../scripts/mech/final-plan.mjs';
import {readPackages} from '../../scripts/mech/mech-packages.mjs';
import {fieldFrame} from '../../web/src/mechs/humanoid.mjs';
import {drawing} from '../../scripts/mech/mech-datum.mjs';

// Validate the actual procedural pose against exported rigid animation, including
// intermediate strikes and rewind, independently of the camera and ink shader.
for(const {mech} of readPackages()){
 const base=new URL('../../mechs/'+mech.id+'/',import.meta.url);
 if(mech.images.some(i=>i.file==='02-blueprint/plan.svg')){
  test(mech.name+' · 중립 도면이 현재 조립 기준점과 일치한다',()=>{
   const {joints}=JSON.parse(readFileSync(new URL('02-blueprint/skeleton.json',base)));
   const actual=readFileSync(new URL('02-blueprint/plan.svg',base),'utf8').replaceAll('\r\n','\n');
   assert.ok(actual===drawing(mech,joints));
  });
 }
 const {sample,clips}=await import(new URL('05-motion/motion.mjs',base));
 if(!sample)continue; // Legacy rigs use a different motion interface.
 test(mech.name+' · 웹 동작과 GLB의 양손 접점과 분사구를 되감아 대조한다',async()=>{
  const {scene,animations}=await loadGLB(new URL(mech.model,base));
  const model=scene.clone(),mixer=new AnimationMixer(model);
  const {rig}=mech;
  const marks=[...rig.exhaust,'toeL','toeR','neck'].map(k=>[k,new Vector3()]);
  for(const mount of [rig,rig.secondary].filter(Boolean)){
   const v=new Vector3(...mount.tip);
   if(mount.length)v.setLength(mount.length);
   marks.push([mount.hand,new Vector3()],[mount.weapon,v]);
  }
  const nodes=marks.map(([k,v])=>[scene.getObjectByName(k),model.getObjectByName(k),v]);
  for(const clip of animations){
   const info=clips[clip.name];
   const action=mixer.clipAction(clip).setLoop(LoopOnce,1);
   action.clampWhenFinished=true;action.play();
   const ticks=Math.round(clip.duration*60);
   const phases=Array.from({length:ticks+1},(_,i)=>i/ticks);
   for(const t of [...phases,...(info.contacts??[]),info.peak,0]){
    action.paused=false;mixer.setTime(clip.duration*t);
    sample(scene,clip.name,t);
    for(const [live,baked,v] of nodes){
     const d=live.localToWorld(v.clone()).distanceTo(baked.localToWorld(v.clone()));
     // Off-frame peaks are interpolated by GLTF. The field should not
     // shift by half a pixel. Stored frames must agree to 0.001 U.
     const stored=Math.abs(t*ticks-Math.round(t*ticks))<1e-6;
     assert.ok(d<(stored ? .001 : .5*fieldFrame.span/fieldFrame.size),clip.name+' @ '+t+' '+live.name+' drift '+d);
    }
   }
   action.stop();
  }
 });
}
