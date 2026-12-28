import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadStudio} from '../../tools/foundry/design.mjs';
import {assembleIssue,issueRoles,nations} from '../../tools/foundry/issue.mjs';
import {corps,roles} from '../../godot/alpha2/service.mjs';
const lib=await loadStudio();
test('표준기 · 편제 누락 및 시안 구분',()=>{
 assert.deepEqual(issueRoles.map(r=>r.id),Object.keys(roles));
 assert.throws(()=>assembleIssue(lib,'RN/not-a-role'));
});
for(const role of issueRoles)test('표준기 · '+role.name,()=>{
 const [rn,vt]=nations.map(n=>{
  const r=assembleIssue(lib,n+'/'+role.id);
  assert.equal(role.name,roles[role.id]);
  assert.equal(role.weapon,corps[role.id].weapon);
  assert.equal(r.parts.weapon,corps[role.id]?.weapon??role.weapon);
  assert.equal(r.frame,role.frame);
  const {info}=lib.build(JSON.parse(JSON.stringify(r)));
  for(const clip of ['hover','dash','attack'])assert.ok(info.animations.some(a=>a.name===clip));
  return r;
 });
 for(const key of ['head','shoulderL','shoulderR','back'])assert.notEqual(rn.parts[key],vt.parts[key]);
 assert.notEqual(rn.mark.id,vt.mark.id);
 assert.notEqual(rn.colors.ion,vt.colors.ion);
});

import {unpack} from '../../tools/foundry/glb.mjs';
for(const id of ['tempest','sniper'])test('전용 무장 · '+id,()=>{
 for(const frame of ['light','standard','heavy'])for(const feet of ['base','heron-d@RD02']){
  const r=lib.equip(lib.changeFrame(assembleIssue(lib,'RN/'+id),frame),'feet',feet);
  const {bytes,clips}=lib.build(r),{nodes,animations}=unpack(bytes);
  const fire=animations.find(a=>a.name==='attack');
  assert.equal(clips.attack.shots.length,id==='tempest'?12:1);
  assert.ok(Math.abs(fire.samplers[0].input.at(-1)-clips.attack.duration)<.001);
  assert.ok(fire.samplers.every(s=>s.output.every(Number.isFinite)));
  if(id==='sniper'){assert.ok(!clips.rollingShot);continue}
  const launches=fire.channels.filter(c=>/^Pod_[LR]Round\d$/.test(nodes[c.target.node].name)&&c.target.path==='translation');
  assert.equal(launches.length,12);
  for(const {sampler,target} of launches){
   const a=fire.samplers[sampler],name=nodes[target.node].name;
   const t=clips.attack.shots[Number(name.at(-1))*2+Number(name.includes('_R'))]*clips.attack.duration;
   assert.equal(a.output.at(-1),15);
   assert.ok(a.output[Math.round((t+.15)*60)*3+2]>50);
  }
 }
});
