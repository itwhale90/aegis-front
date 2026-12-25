// Local Blender smoke test. Never register the temporary model in the gallery.
import {existsSync,mkdirSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {scaffold} from './new-mech.mjs';
import {buildDraft} from './build-draft.mjs';
import {loadGLB} from './final-plan.mjs';
import {readPackages} from './mech-packages.mjs';
import {parents} from '../src/mechs/humanoid.mjs';

const base=new URL('../test-output/',import.meta.url);
mkdirSync(base,{recursive:true});
const id='00-qa-'+Date.now();
const dir=scaffold(id,'검수용 뼈대','scout',base);
assert.throws(()=>scaffold(id,'중복','line',base),/Existing/);
const bundled=new URL('blender-4.5.3-windows-x64/blender.exe',base);
await buildDraft(dir,process.env.BLENDER??(existsSync(bundled)?fileURLToPath(bundled):'blender'));
const read=path=>JSON.parse(readFileSync(new URL(path,dir)));
const {joints,changes,sockets}=read('02-blueprint/final.json');
assert.equal(Object.keys(joints).length,Object.keys(parents).length);
assert.deepEqual(changes,{});
assert.equal(sockets.gripGap,0);
const {animations}=await loadGLB(new URL(read('mech.json').model,dir));
const {clips}=await import(new URL('05-motion/view.mjs',dir).href);
assert.deepEqual(animations.map(a=>a.name),Object.keys(clips));
assert.ok(animations.every(a=>a.tracks.length>0));
assert.ok(!readPackages().some(p=>p.mech.id===id));
console.log('Blender OK · http://127.0.0.1:4179/mech-check.html?test='+id);
