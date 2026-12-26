// Local Blender smoke test. Never register the temporary model in the gallery.
import {existsSync,mkdirSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {AnimationMixer,Vector3} from '../assets/three/three.module.min.js';
import {scaffold} from './new-mech.mjs';
import {buildDraft} from './build-draft.mjs';
import {loadGLB} from './final-plan.mjs';
import {readPackages} from './mech-packages.mjs';
import {parents} from '../src/mechs/humanoid.mjs';

const base=new URL('../test-output/',import.meta.url);
mkdirSync(base,{recursive:true});
const id='00-qa-'+Date.now();
const frame=process.argv[2];
const dir=scaffold(id,'검수용 뼈대','scout',base,frame);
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
assert.ok(!readPackages().some(p=>p.mech.id===id));
console.log('Blender OK · http://127.0.0.1:4179/mech-check.html?test='+id);
