// Local Blender smoke test. Never register the temporary model in the gallery.
import {existsSync,mkdirSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {AnimationMixer,Quaternion,Vector3} from '../assets/three/three.module.min.js';
import {scaffold} from './new-mech.mjs';
import {buildDraft} from './build-draft.mjs';
import {loadGLB} from './final-plan.mjs';
import {readPackages} from './mech-packages.mjs';
import {parents} from '../src/mechs/humanoid.mjs';

const base=new URL('../test-output/',import.meta.url);
mkdirSync(base,{recursive:true});
const id='00-qa-'+Date.now();
const [frame,weapon]=process.argv.slice(2);
const dir=scaffold(id,'검수용 뼈대',weapon?'line':'scout',base,frame,weapon);
assert.throws(()=>scaffold(id,'중복','line',base),/Existing/);
const bundled=new URL('blender-4.5.3-windows-x64/blender.exe',base);
await buildDraft(dir,process.env.BLENDER??(existsSync(bundled)?fileURLToPath(bundled):'blender'));
const read=path=>JSON.parse(readFileSync(new URL(path,dir)));
const review=read('06-production/detail.json');
assert.ok(read('mech.json').images.some(i=>i.id===review.reference));
assert.ok(existsSync(new URL('06-production/부위별 검수.md',dir)));
assert.equal(review.previous,null);
const {joints,changes,sockets}=read('02-blueprint/final.json');
const profiles=JSON.parse(readFileSync(new URL('../tools/foundry/frames/profiles.json',import.meta.url)));
assert.deepEqual(joints,profiles[frame??'standard']);
assert.equal(Object.keys(joints).length,Object.keys(parents).length);
assert.deepEqual(changes,{});
assert.equal(sockets.gripGap,0);
const {scene,animations}=await loadGLB(new URL(read('mech.json').model,dir));
assert.ok(scene.getObjectByName('Casque')&&scene.getObjectByName('Plastron'));
assert.ok(scene.getObjectByName('pauldronR').children.length);
const {clips}=await import(new URL('05-motion/view.mjs',dir).href);
assert.deepEqual(animations.map(a=>a.name),Object.keys(clips));
assert.ok(animations.every(a=>a.tracks.length>0));
// Check the exported D pose independently of the live rig sampler.
const mixer=new AnimationMixer(scene);
const hover=animations.find(a=>a.name==='hover');
mixer.clipAction(hover).play();
const position=name=>scene.getObjectByName(name).getWorldPosition(new Vector3());
for(const phase of [0,.25,.5,.75]){
 mixer.setTime(hover.duration*phase);
 const gap=position('ankleR').sub(position('ankleL'));
 assert.ok(Math.abs(gap.y)<1,`D hover ${phase} · ankle height gap ${gap.y}`);
 assert.ok(gap.z>4&&gap.z<9,`D hover ${phase} · ankle stagger ${gap.z}`);
}
const mount=scene.getObjectByName('weapon');
if(weapon==='rifle'){
 const donor=JSON.parse(readFileSync(new URL('../mechs/37-flint/mech.json',import.meta.url)));
 assert.deepEqual(read('mech.json').rig,donor.rig);
 assert.equal(mount.parent.name,donor.rig.hand);
 for(const part of ['Grip','Receiver','Optic','Barrel','Muzzle']){
  const mesh=mount.getObjectByName('Rifle_'+part);
  assert.ok(mesh?.isMesh&&mesh.geometry.attributes.position.count>0,'Missing rifle '+part);
 }
 assert.deepEqual(clips.attack.shots,[.22,.31,.4,.49,.58]);
 const direction=()=>mount.getWorldDirection(new Vector3());
 assert.ok(direction().y<-.48,'B hover');
 mixer.stopAllAction();
 const attack=animations.find(a=>a.name==='attack');
 mixer.clipAction(attack).play();
 for(const t of clips.attack.shots){
  mixer.setTime(attack.duration*t);
  assert.ok(direction().angleTo(new Vector3(0,0,1))<.04,'Rifle axis at '+t);
  const palm=mount.worldToLocal(position('gripR'));
  assert.ok(palm.z>21&&palm.z<34&&palm.y<0,'C support hand at '+t);
 }
 mixer.setTime(attack.duration*.999);
 assert.ok(direction().y<-.48,'Return to B');
 // Compare the Blender export to a separately assembled SD-02 at every key.
 const {loadStudio}=await import('../tools/foundry/design.mjs');
 const {unpack}=await import('../tools/foundry/glb.mjs');
 const studio=await loadStudio();
 const recipe=studio.preset(new URLSearchParams({frame:frame??'standard',weapon}));
 const built=unpack(studio.build(recipe).bytes),draft=unpack(readFileSync(new URL(read('mech.json').model,dir)));
 function rotations(rig,name){
  const a=rig.animations.find(clip=>clip.name===name);
  return Object.fromEntries(a.channels.filter(c=>c.target.path==='rotation').map(({target,sampler})=>
   [rig.nodes[target.node].name,a.samplers[sampler].output]));
 }
 for(const clip of ['hover','accelerate','boost','brake','attack','hit']){
  const a=rotations(built,clip),b=rotations(draft,clip);
  for(const key of Object.keys(a).filter(k=>/^(Hull|waist|neck|shoulder|elbow|wrist|grip|hip|knee|ankle)/.test(k))){
   assert.equal(a[key].length,b[key].length,key);
   for(let i=0;i<a[key].length;i+=4){
    const q=new Quaternion().fromArray(a[key],i).normalize(),r=new Quaternion().fromArray(b[key],i).normalize();
    assert.ok(q.angleTo(r)<.00002,clip+' · '+key+' · '+i/4);
   }
  }
 }
}else assert.equal(mount.children.length,0);
assert.ok(!readPackages().some(p=>p.mech.id===id));
console.log('Blender OK · http://127.0.0.1:4179/mech-check.html?test='+id);
