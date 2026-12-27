import {finishReview} from './review-output.mjs';
// Exercise the same registry, combat engine and Godot rigs without changing a shipping catalog.
import {cpSync,readFileSync,writeFileSync,mkdirSync,mkdtempSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {resolve,join,basename} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readPackages} from '../mech/mech-packages.mjs';
import {catalogOf,glbInfo,rosterForAlpha,rosterSourceForAlpha} from '../mech/mech-presentation.mjs';
import {template} from '../../core/maps/map-design.mjs';
import {roster} from '../../godot/alpha/roster.mjs';

process.chdir(fileURLToPath(new URL('../../',import.meta.url)));
const root=resolve('test-output');
mkdirSync(root,{recursive:true});
const out=mkdtempSync(join(root,'presentation-'));
console.log('Review',out);
const game=join(out,'game');
// Freeze the original results separately from Alpha, whose Fenrir has a live ability.
for(const [version,expected] of [
 ['duel-v4','6bd0278d8529bb6809a3b2e3cc0c09254430e59eb5991cb80e1bc489475a4b9d'],
 ['duel-v5','711d3befa5c637bd84a250bfd6800237fec6ebbbcdf9a55dfee68bd3fca66796']
]){
 const build=spawnSync(process.execPath,['godot/archive/'+version+'/prepare.mjs'],{encoding:'utf8'});
 assert.equal(build.status,0,build.stderr);
 const {results,playlist,actions}=JSON.parse(readFileSync('godot/archive/'+version+'/game/catalog.json'));
 assert.equal(createHash('sha256').update(JSON.stringify({results,playlist,actions})).digest('hex'),expected,version);
 console.log(version,playlist.length,'baseline results and timelines OK');
}
const packages=readPackages();
const normal=catalogOf(packages);
const published=readFileSync('godot/alpha/game/catalog.json');
const catalog=JSON.parse(published);
assert.deepEqual(catalog.models,normal,'Prepare Alpha first');
const source=packages.find(p=>p.mech.id==='05-regulus').mech;
const folder='mechs/'+source.id+'/';
const glb=glbInfo(folder+source.model);
const file=readFileSync(folder+source.model);
const cfg=JSON.parse(readFileSync(folder+source.presentation));
const probe={...source,id:'99-probe',name:'검증기',battle:undefined};
cfg.alphaField=source.battle;
cfg.effects={impact:'00ffbb',jet:'aa44ff'};
cfg.scale*=1.04;
cfg.sockets={jets:[]};
cfg.motion={approach:1.07,hitStop:1.15,cameraShake:.8,hoverPitch:.9,jetPower:1.1};
delete cfg.clips.attack;
// Remove the real tracks and alter the limb links in the disposable copy, not only its metadata.
glb.animations=glb.animations.filter(a=>!['rush','thrust'].includes(a.name));
for(const n of glb.nodes){
 if(/^shoulder[LR]$/.test(n.name))n.translation[0]*=1.12;
 if(/^(elbow|wrist)[LR]$/.test(n.name))n.translation[1]*=1.07;
}
const raw=Buffer.from(JSON.stringify(glb));
const chunk=Buffer.alloc(Math.ceil(raw.length/4)*4,32);
raw.copy(chunk);
const bytes=Buffer.concat([file.subarray(0,20),chunk,file.subarray(20+file.readUInt32LE(12))]);
bytes.writeUInt32LE(bytes.length,8);
bytes.writeUInt32LE(chunk.length,12);
cpSync('godot/alpha/game',game,{recursive:true,filter:p=>basename(p)!=='.godot'});
writeFileSync(join(game,'models/probe.glb'),bytes);
for(const path of ['models','art'])cpSync(join(game,path,'regulus.png'),join(game,path,'probe.png'));
const fixture=join(out,'mechs',probe.id);
cpSync(folder,fixture,{recursive:true,filter:p=>basename(p)!=='06-production'});
cpSync(join(game,'models/probe.glb'),join(fixture,probe.model));
writeFileSync(join(fixture,'mech.json'),JSON.stringify(probe));
writeFileSync(join(fixture,probe.presentation),JSON.stringify(cfg));
const expanded=catalogOf([...packages,...readPackages(pathToFileURL(join(out,'mechs')+'/'))]);
assert.deepEqual(expanded.probe.poseSource,{file:normal.regulus.file,clip:'thrust'});
// The isolated process enrolls the test unit before loading the battle rules.
Object.assign(roster,rosterForAlpha(expanded));
const {dispatch}=await import('../../godot/alpha/engine.mjs');
function matrix(models){
 const results={};
 for(const [a,attacker] of Object.entries(models))for(const [b,defender] of Object.entries(models)){
  const design=template();
  design.positions={a1:{team:'ally',type:'line',x:3,y:6},e1:{team:'enemy',type:defender.type,mech:defender.id,x:4,y:6}};
  const p=dispatch(null,{op:'deploy',mode:'custom',design,squad:[a]});
  const aim=p.menu.attack.find(o=>o.cmd?.target==='e1');
  assert.ok(aim,a+'/'+b+' requires a legal attack');
  const q=dispatch(p.raw,{op:'act',cmd:aim.cmd});
  assert.deepEqual(q.frames[0].changes,aim.changes);
  const f=q.frames[0].fight;
  if(attacker.action==='tactical'){
   assert.equal(f,undefined);
   assert.equal(q.frames[0].event.kind,({shield:'bash',scout:'melee'})[attacker.type]??'shot');
   assert.equal(q.state.units.a1.model,a);
   assert.equal(q.state.units.e1.model,b);
   continue;
  }
  assert.equal(f.action,aim.action);
  assert.equal(f.attacker,a);
  assert.equal(f.defender,b);
  assert.equal(f.after.hp,q.raw.units.e1.hp);
  results[a+'/'+b]=f;
  if(defender.action==='sword'||defender.action==='tactical'&&defender.guard){
   const parry=structuredClone(p.raw);
   if(defender.action==='sword')parry.units.e1.bladeGuard=true;
   else parry.units.e1.guarding=true;
   const guarded=dispatch(parry,{op:'act',cmd:aim.cmd}).frames[0].fight;
   assert.equal(guarded.guard,true);
   if(defender.action==='sword')assert.equal(guarded.event.parried,true);
   results[a+'/'+b+'/guard']=guarded;
  }
  if(attacker.action==='sword'){
   design.positions.a1.x=1;
   const start=dispatch(null,{op:'deploy',mode:'custom',design,squad:[a]});
   const {steps}=start.menu.moves.find(o=>o.x===3&&o.y===6);
   const approach=dispatch(start.raw,{op:'move',steps});
   const combo=approach.menu.attack.find(o=>o.cmd?.target==='e1');
   const frame=dispatch(approach.raw,{op:'act',cmd:combo.cmd}).frames[0];
   assert.equal(frame.fight.action,attacker.actions.bonus);
   assert.deepEqual(frame.changes,combo.changes);
   results[a+'/'+b+'/bonus']=frame.fight;
  }
 }
 return {results,playlist:Object.keys(results)};
}
const engine=process.env.GODOT??resolve('godot/shared/runtime/Godot_v4.8-stable_win64_console.exe');
function godot(tag,args){
 const r=spawnSync(engine,['--path',game,'--log-file',join(out,tag+'-godot.log'),...args],{encoding:'utf8',timeout:180000,maxBuffer:16*1024*1024});
 const log=r.stdout+'\n'+r.stderr;
 writeFileSync(join(out,tag+'.log'),log);
 if(r.error)throw r.error;
 if(r.status!==0||/^(SCRIPT )?ERROR:|Assertion failed|CrashHandler/m.test(log)||tag!=='import'&&!log.includes('POSES pairs='))throw Error(tag+' · '+log.slice(-1400));
 console.log(tag,log.match(/POSES .*/)?.[0]??'OK');
}
const shots=process.argv.includes('--frames');
const fileName=join(game,'catalog.json');
godot('import',['--headless','--import']);
for(const [tag,models] of [['original',normal],['probe',expanded],['restored',normal]]){
 const plans=matrix(models);
 const entries=Object.values(models);
 const duels=entries.filter(m=>m.action!=='tactical').length;
 const swords=entries.filter(m=>m.action==='sword').length;
 const guards=entries.filter(m=>m.action==='tactical'&&m.guard).length;
 assert.equal(plans.playlist.length,duels*(entries.length+guards+swords)+swords*entries.length);
 const traits={...catalog.traits};
 if(models.probe)traits.probe=traits.regulus;
 writeFileSync(fileName,JSON.stringify({...catalog,models,traits}));
 const input=join(out,tag+'.json');
 writeFileSync(input,JSON.stringify(plans));
 const render=shots&&tag==='probe';
 godot(tag,[...(render?['--resolution','960x540','--fixed-fps','60']:['--headless']),
  '--script',resolve('godot/shared/check-poses.gd'),'--',input,join(out,tag+'.jsonl'),'--rewind','--alpha',
  ...(tag==='probe'?['--fallback','--formation']:[]),...(render?['--frames','--sockets']:[])]);
}
assert.ok(readFileSync(join(out,'original.jsonl')).equals(readFileSync(join(out,'restored.jsonl'))));
assert.ok(published.equals(readFileSync('godot/alpha/game/catalog.json')));
assert.equal(readFileSync('godot/alpha/roster.mjs','utf8').replaceAll('\r\n','\n'),rosterSourceForAlpha(normal));
console.log('PASS · isolated registration, contact, rewind, restore');
finishReview(out);
