import {buildCinemaSounds} from './cinema-sfx.mjs';
import {readFileSync,writeFileSync,copyFileSync,mkdirSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {exportStandards} from './standard.mjs';
import {profile} from './stages.mjs';
import {trials,sources,airKits} from './trials.mjs';
import {fieldFlight} from '../../tools/foundry/frames/air-motion.mjs';
import {mechOf,classTraits} from '../../core/battle/traits.mjs';
import {start,dispatch,missions} from './engine.mjs';
import {readPackages} from '../../scripts/mech/mech-packages.mjs';
import {catalogOf,rosterSourceForAlpha} from '../../scripts/mech/mech-presentation.mjs';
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
buildCinemaSounds();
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
for(const key of ['line','scout','shield','tempest','cannon'])sync('../../assets/roster/'+key+'.png','game/art/'+key+'.png');
const actions=JSON.parse(readFileSync('../shared/combat/actions.json'));
Object.assign(actions,swordActions);
const models=catalogOf(readPackages());
if(readFileSync('roster.mjs','utf8').replaceAll('\r\n','\n')!==rosterSourceForAlpha(models))
 throw Error('Roster changed. Run node build-rules.mjs before preparing Alpha.');
for(const [key,def] of Object.entries(models)){
 for(const action of Object.values(def.actions))if(!actions[action])throw Error(def.id+' · missing timeline '+action);
 const path='../../mechs/'+def.id+'/';
 const {model,images}=JSON.parse(readFileSync(path+'mech.json'));
 sync(path+images.find(i=>i.id==='main').file,'game/art/'+key+'.png');
 sync(path+model,'game/models/'+key+'.glb');
 sync(path+images.find(i=>i.id==='face').file,'game/models/'+key+'.png');
}
// Use the approved SD art in the hangar, keeping the foundry renders independent.
const sdRoot='../../assets/special-mechs/game-ready/';
const trialArt={
 heron:'roen-rd-02/v001',
 heronGuard:'roen-rd-02-guard/v001',
 heronBlades:'roen-rd-02-blades/v002',
 heronCannon:'roen-rd-02-cannon/v001'
};
// Build flying trials from the same foundry recipes for desktop and web.
// Only the resulting GLBs enter the export, never the workstation modules.
const {loadStudio}=await import('../../tools/foundry/design.mjs');
const studio=await loadStudio();
for(const [key,def] of Object.entries(trials)){
 if(Object.hasOwn(models,key))throw Error('Duplicate field trial '+key);
 models[key]=def;
 const air=airKits[key],base=air?.base??key;
 const target='game/models/'+key+'.glb';
 if(air){
  const recipe=studio.preset(new URLSearchParams({kit:'heron-d',frame:'standard',legs:'base',weapon:air.weapon}));
  const {bytes,info,clips}=studio.build(recipe);
  for(const name of Object.values(def.clips))if(!info.animations.some(a=>a.name===name))
   throw Error(key+' · missing foundry clip '+name);
  const beats=clips.attack.shots??clips.attack.cuts;
  if(JSON.stringify(beats)!==JSON.stringify(def.beats.attack))throw Error(key+' · mismatched attack beats');
  if(!existsSync(target)||!readFileSync(target).equals(bytes))writeFileSync(target,bytes);
 }else sync(sources[base]+'.glb',target);
 const art=trialArt[base]?sdRoot+trialArt[base]+'/base.png':sources[base]+'-main.png';
 sync(art,'game/art/'+key+'.png');
 const portrait=base==='heronCannon'||base==='heronBlades'?sources.heron:sources[base];
 sync(portrait+'-face.png','game/models/'+key+'.png');
}
const traits={};
for(const key of [...Object.keys(classTraits),...Object.keys(models)]){
 const def=mechOf(profile(key));
 const {name,trait,effect}=classTraits[def.type];
 traits[key]={name,trait,effect,unique:def.trait,extra:def.effect};
}
const catalog={models,actions,traits,flight:fieldFlight(),missions:missions(),node:process.execPath,initial:dispatch(start(),{})};
writeFileSync('game/catalog.json',JSON.stringify(catalog));
writeFileSync('game/standard.json',JSON.stringify(exportStandards()));
console.log('Alpha ready',Object.keys(catalog.initial.state.units).length,'units');
