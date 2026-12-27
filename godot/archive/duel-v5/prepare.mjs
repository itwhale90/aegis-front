// Build a one-way presentation snapshot. Never touch the main game or a save.
import {readFileSync, writeFileSync, copyFileSync, mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {factoryBattle} from '../../../core/maps/stages.mjs';
import {CLASSES} from '../../../core/battle/data.mjs';
import {shot, healthAfterDamage} from '../../../core/battle/rules.mjs';
import assert from 'node:assert/strict';
import {prepareResources} from '../resources.mjs';
prepareResources('duel-v5');
const url=path=>new URL(path,import.meta.url);
const json=path=>JSON.parse(readFileSync(url(path)));
const hash=file=>createHash('sha256').update(readFileSync(file)).digest('hex');
const {models,actions,playlist}=json('game/studio.json');
mkdirSync(url('game/models/'),{recursive:true});
for(const [key,def] of Object.entries(models)){
 const path='../../../mechs/'+def.id+'/';
 const {name,nameEn,version,rig,model,battle}=json(path+'mech.json');
 const src=url(path+model),dst=url('game/models/'+key+'.glb');
 copyFileSync(src,dst);
 const face=json(path+"mech.json").images.find(i=>i.id==="face");
 copyFileSync(url(path+face.file),url("game/models/"+key+".png"));
 assert.equal(hash(src),hash(dst));
 Object.assign(def,{name,nameEn,version,rig,file:'res://models/'+key+'.glb',hash:hash(src),type:battle?.type??def.preview.type});
 const a=actions[def.action];
 assert(a.hits.length && a.hits.every((b,i)=>b.time>(a.hits[i-1]?.time??0)&&b.time<a.duration));
}
function fighter(key,id,team,x){
 const m=models[key],c=CLASSES[m.type];
 return {id,name:m.name,team,type:m.type,mech:m.id,hp:c.hp,shieldHp:c.shieldHp??0,x,y:6};
}
const results={};
for(const [key,m] of Object.entries(models))for(const [opponent,d] of Object.entries(models)){
 for(const open of d.guard?[false,true]:[false])for(const stand of m.run?[false,true]:[false]){
 const s=factoryBattle(),a=fighter(key,'a','ally',4),b=fighter(opponent,'b','enemy',5);
 b.guarding=!!d.guard && !open;
 s.units={a,b};
 if(m.run&&!stand){
  a.moved=true;
  s.pendingMove={id:a.id,path:[{x:3,y:6},{x:4,y:6}]};
 }
 // Fenrir is a gallery model. Its 2-damage V2 preview has no released battle class.
 const hit=m.preview?{damage:b.guarding?Math.ceil(m.preview.damage/2):m.preview.damage}:shot(s,a.id,b.id);
 assert(hit);
 const before={hp:b.hp,shieldHp:b.shieldHp},after=healthAfterDamage(b,hit.damage);
 const action=stand?'thrust':m.action;
 const path=key+'/'+opponent+(open?'/open':'')+(stand?'/stand':'');
 const finish=hit.pushTo??b;
 results[path]={action,attacker:key,defender:opponent,attackerHP:a.hp,attackerShield:a.shieldHp,before,after,guard:b.guarding,
  cellBefore:[b.x,b.y],cellAfter:[finish.x,finish.y],
  preview:!!(m.preview||d.preview),event:{...hit,from:{x:a.x,y:a.y},to:{x:b.x,y:b.y}}};
 }
}
assert.deepEqual([...new Set(playlist)].sort(),Object.keys(results).sort());
assert.equal(playlist.length,Object.keys(results).length);
assert(!results["fenrir/rampart/open"].guard && results["fenrir/rampart"].guard);
assert(results["regulus/fenrir"].event.damage>results["regulus/fenrir/stand"].event.damage);
assert.equal(results['rampart/rampart'].event.anchored,true);
assert.equal(results['rampart/rampart'].event.pushTo,undefined);
assert.equal(results['rampart/regulus'].event.pushTo.x,6);
writeFileSync(url('game/catalog.json'),JSON.stringify({models,actions,results,playlist},null,2)+'\n');
console.table(Object.entries(results).map(([pair,r])=>({pair,damage:r.event.damage,shield:r.after.shieldHp,hp:r.after.hp,push:!!r.event.pushTo,anchor:!!r.event.anchored})));
