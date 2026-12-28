import {gameSkin} from '../../tools/foundry/game-skin.mjs';
import {designation,corps,imperialKey,issue,archiveKeys,roles} from './service.mjs';
import {buildCinemaSounds} from './cinema-sfx.mjs';
import {readFileSync,writeFileSync,copyFileSync,mkdirSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

import {trials} from './trials.mjs';
import {fieldFlight} from '../../tools/foundry/frames/air-motion.mjs';

import {start,dispatch,missions} from './engine.mjs';
import {swordActions} from './sword-actions.mjs';
import {prepareCombat} from '../shared/resources.mjs';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
for(const d of ['models','art'])mkdirSync('game/'+d,{recursive:true});
function sync(from,to){
 if(!existsSync(to)||!readFileSync(from).equals(readFileSync(to)))copyFileSync(from,to);
}
// Catch dangling line IDs before starting the native game or exporting Web.
const script=JSON.parse(readFileSync('game/story/dialogue.ko.json','utf8'));
const sequence=JSON.parse(readFileSync('game/story/sequence.json','utf8'));
const shots=Object.values(sequence.scenes).flat();
for(const shot of shots)if(!shot.lines.length)throw Error('Empty prologue shot '+shot.label);
for(const id of [...shots.flatMap(shot=>[...shot.lines,...shot.pair||[]]),...Object.values(sequence.radio).flat(),sequence.cutins.charge]){
 const line=script.lines[id];
 if(typeof line?.text!=="string"||!script.speakers[line.speaker])throw Error('Check dialogue.ko.json · '+id);
}
// Check each story edge against the live deployment, including reused unit IDs.
const campaign=JSON.parse(readFileSync('game/story/campaign.json'));
const pilots=JSON.parse(readFileSync('game/story/pilots.json'));
const nodes={...campaign.scenes};
for(const [id,stage] of Object.entries(campaign.stages)){
 const {state}=dispatch(start(),{op:'deploy',mode:id,squad:[]});
 if(state.scenario!==id||!(stage.distance>0))throw Error('Invalid deployment '+id);
 const allies=Object.values(state.units).filter(u=>u.team==='ally');
 if(allies.length!==Object.keys(stage.crew).length)throw Error('Missing crew '+id);
 for(const u of allies){
  const seat=stage.crew[u.id],pilot=pilots[seat?.pilot];
  if(!pilot||seat.model!==u.model||!seat.role||!seat.mech||
     (pilot.portrait&&!existsSync('../../art/characters/portraits/'+pilot.portrait+'.png')))
   throw Error('Pilot or airframe mismatch '+id+'/'+u.id);
 }
 for(const e of stage.events??[])if(!sequence.radio[e.radio]?.length)throw Error('Missing radio '+e.radio);
 nodes[id]=stage.next;
}
if(!script.lines['01_instinct']?.text||!campaign.scenes[campaign.start])throw Error('Incomplete campaign');
for(const scene of Object.keys(campaign.scenes)){
 if(!sequence.scenes[scene]?.length)throw Error('Missing scene '+scene);
 const seen=new Set();
 for(let id=scene;id!=='report';id=nodes[id]){
  if(!nodes[id]||seen.has(id))throw Error('Broken story path from '+scene+' to '+id);
  seen.add(id);
 }
}
// Only approved prologue art. Never ship story drafts or the internal atlas.
mkdirSync('game/production/story',{recursive:true});
for(const name of ['CG-00A','CG-00B','CG-00C','CG-01','CG-02','CG-02B','CG-03A','CG-03B','CG-04','CG-08'])
 sync('../../art/events/prologue/'+name+'.png','game/production/story/'+name+'.png');
for(const name of ['CG-05A','CG-05','CG-05C'])
 sync('../../art/events/prologue/v02/'+name+'.png','game/production/story/'+name+'.png');
for(const name of ['02-father','01-hero','03-mentor','04-pilot','05-guardian','06-leader','08-black-knight'])
 sync('../../art/characters/portraits/'+name+'.png','game/production/story/'+name+'.png');
prepareCombat(new URL('./game/',import.meta.url));
mkdirSync('game/sfx/eteru',{recursive:true});
for(const name of ['sonic_boom_1','impact_lightning_1','impact_seismic_1'])
 sync('../../art/vfx/eteru-audio/'+name+'.ogg','game/sfx/eteru/'+name+'.ogg');
buildCinemaSounds();
// Studio holds the alternate arrangements. Ship only the field mix and cues.
mkdirSync('game/sfx/furnace',{recursive:true});
for(const name of ['D','danger','offense','sortie','victory','defeat'])
 sync('../../art/audio/furnace/'+name+'.ogg','game/sfx/furnace/'+name+'.ogg');
const combatRoot='../../art/audio/combat/';
const {levels}=JSON.parse(readFileSync(combatRoot+'catalog.json','utf8'));
for(const version of ['A','B','C']){
 const dest='game/sfx/combat/'+version+'/';
 mkdirSync(dest,{recursive:true});
 for(const key of Object.keys(levels))sync(combatRoot+version+'/'+key+'.wav',dest+key+'.wav');
}
writeFileSync('game/sfx/combat/levels.json',JSON.stringify(levels));
const voices='../../art/audio/voices/';
const voiceCatalog=JSON.parse(readFileSync(voices+'catalog.json','utf8'));
if(!['A','B','C'].includes(voiceCatalog.cast)||!['small','large'].includes(voiceCatalog.crowd))throw Error('Invalid voice selection');
for(const id of ['01_border','01_ruins','01_peace','01_lead','01_chorus']){
 if(!voiceCatalog.lines.some(line=>line.id===id&&line.text))throw Error('Missing voice transcript '+id);
 if(id==='01_chorus'&&!existsSync(voices+voiceCatalog.crowd+'/'+id+'.wav')){
  voiceCatalog.lines=voiceCatalog.lines.filter(line=>line.id!==id);
  continue;
 }
 sync(voices+(id==='01_chorus'?voiceCatalog.crowd:voiceCatalog.cast)+'/'+id+'.wav','game/sfx/'+id+'.wav');
}
writeFileSync('game/sfx/voice.json',JSON.stringify(voiceCatalog));
sync('../../art/audio/catalog.json','game/sfx/catalog.json');
for(const id of ['empire','roen'])sync('../../art/audio/prologue/'+id+'.wav','game/sfx/'+id+'.wav');
sync('../../art/backdrops/hangar.png','game/art/hangar.png');
for(const name of ['LICENSE','NOTICE'])sync('../../art/vfx/'+name,'game/art/eteru-'+name+'.txt');
for(const effect of ['cannon','shield','rifle','blades']) for(const mode of ['original','pixel','hybrid']){
 const atlas=effect+'-'+mode+'.png';
 sync('../../art/vfx/'+atlas,'game/art/vfx-'+atlas);
}
for(const effect of 'cannon shield rifle blades beam sniper missile impact smoke blast dust jet'.split(' ')){
 if('cannon shield blades beam sniper missile blast'.split(' ').includes(effect))sync('../../art/vfx/'+effect+'-compact.png','game/art/vfx-'+effect+'-compact.png');
 const atlas=effect+'-plus.png';
 sync('../../art/vfx/'+atlas,'game/art/vfx-'+atlas);
}
const actions=JSON.parse(readFileSync('../shared/combat/actions.json'));
Object.assign(actions,swordActions);
const {loadStudio}=await import('../../tools/foundry/design.mjs');
const {assembleIssue}=await import('../../tools/foundry/issue.mjs');
const descriptions={
 line:['지원 사격','사거리 안의 적을 아군이 단일 공격하면 피해 +1 · 라운드당 1회, 최대 2기','정밀 사격','이동하지 않고 사격하면 피해 +1'],
 shield:['호위','상하좌우 아군의 단일 피격을 대신 받는다. 빔은 사선에서 차단한다.','장갑 복구','방어 시 쉴드 1 회복 · 받는 피해 절반'],
 scout:['통과 베기','공격한 적 건너편이 비어 있으면 착지한다.','도약','최대 3칸 도약 · 도약 후 손상된 적에게 피해 +1'],
 cannon:['충전','공격을 쉬면 다음 빔이 강화된다. 이동해도 유지된다.','구조물 관통','기본 피해 2 · 7칸 / 충전 피해 3 · 9칸, 파괴한 건물 관통'],
 tempest:['즉응 포격','2~6칸 · 중심 3, 상하좌우 1','집중 포격','3~8칸 · 다음 아군 턴에 중심 4, 주변 8칸 2 · 발사기 격파 시 취소'],
 sniper:['고지 점령','낮은 곳의 적에게 피해 +1, 사거리 +1','정밀 사격','사거리 2~7칸 · 인접 사격 불가']
};
const studio=await loadStudio(),models={},traits={};
for(const [type,{base,weapon}] of Object.entries(corps)){
 const donor=trials[base];
 const [trait,effect,unique,extra]=descriptions[type];
 traits[type]={name:roles[type],trait,effect,unique,extra};
 for(const [nation,key] of [['RN',base],['VT',imperialKey(type)]]){
  const recipe=assembleIssue(studio,nation+'/'+type);
  if(recipe.parts.weapon!==weapon)throw Error(key+' incorrect service weapon');
  const original=studio.build(recipe);
  if(process.argv.includes('--baseline'))writeFileSync('game/models/'+key+'_base.glb',original.bytes);
  if(process.argv.includes('--baseline'))writeFileSync('game/models/'+key+'_first.glb',gameSkin(original.bytes,{first:true}));
  const {info,clips}=original;
  const bytes=gameSkin(original.bytes);
  const target='game/models/'+key+'.glb';
  for(const name of Object.values(donor.clips))if(!info.animations.some(a=>a.name===name))throw Error(key+' missing clip '+name);
  const sockets={...donor.sockets,jets:donor.sockets.jets.map(j=>({...j,node:j.node.replace('vernier','booster')}))};
  for(const {node} of [...sockets.tips,...sockets.jets])if(!info.nodes.some(n=>n.name===node))throw Error(key+' missing socket '+node);
  if(!existsSync(target)||!readFileSync(target).equals(bytes))writeFileSync(target,bytes);
  // Untextured rigid armor needs neither normal-map tangents nor a second shadow mesh.
  const meta=target+'.import';
  const prior=existsSync(meta)?readFileSync(meta,'utf8'):'';
  let params=prior||'[remap]\nimporter="scene"\ntype="PackedScene"\n\n[params]\n';
  for(const name of ['ensure_tangents','create_shadow_meshes','generate_lods']){
   const key='meshes/'+name+'=',value=key+(name==='generate_lods');
   params=params.includes(key)?params.replace(new RegExp(key+'(true|false)'),value):params+'\n'+value+'\n';
  }
  if(params!==prior)writeFileSync(meta,params);
  const art='cards/'+nation+'-'+type+'.png';
  sync(art,'game/art/'+key+'.png');
  sync(art,'game/models/'+key+'.png');
  if(nation==='RN')sync(art,'game/art/'+type+'.png');
  const factor={light:.92,standard:1,heavy:1.16}[recipe.frame];
  const axles={rollerDrive:6*factor,rollerGuide:(recipe.parts.feet.endsWith('RD01')?5:2.5)*factor};
  const color=recipe.colors.ion.slice(1);
  models[key]={...donor,sockets,id:nation==='RN'?donor.id:key,name:designation(type,nation==='VT'),file:'res://models/'+key+'.glb',
   motion:{drive:'roller',axles},color,jet:color,beats:{...donor.beats,attack:clips.attack.shots??clips.attack.cuts??donor.beats.attack}};
  traits[key]=traits[type];
 }
}
const service={issue,archiveKeys,names:Object.fromEntries(Object.keys(roles).map(t=>[t,[designation(t),designation(t,true)]]))};
const catalog={service,models,actions,traits,flight:fieldFlight(),missions:missions(),node:process.execPath,initial:dispatch(start(),{})};
writeFileSync('game/catalog.json',JSON.stringify(catalog));

console.log('Alpha ready',Object.keys(catalog.initial.state.units).length,'units');
