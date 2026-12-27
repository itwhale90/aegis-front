import {readFileSync,writeFileSync,copyFileSync,mkdirSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {exportStandards} from './standard.mjs';
import {profile} from './stages.mjs';
import {mechOf,classTraits} from '../../src/battle/traits.mjs';
import {start,dispatch,missions} from './engine.mjs';
import {readPackages} from '../../scripts/mech-packages.mjs';
import {catalogOf,rosterSourceForAlpha} from '../../scripts/mech-presentation.mjs';
import {swordActions} from './sword-actions.mjs';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const v5='../duel-v5/game/';
for(const d of ['models','v5','sfx','font','art'])mkdirSync('game/'+d,{recursive:true});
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
// Only approved prologue art. Never ship story drafts or the internal atlas.
mkdirSync('game/production/story',{recursive:true});
for(const name of ['CG-01','CG-02','CG-04','CG-08'])
 sync('../../art/events/prologue/'+name+'.png','game/production/story/'+name+'.png');
for(const name of ['02-father','01-hero','03-mentor','08-black-knight'])
 sync('../../art/characters/portraits/'+name+'.png','game/production/story/'+name+'.png');
for(const name of ['NotoSansKR.ttf','OFL.txt'])sync('../duel-v3/game/'+name,'game/font/'+name);
for(const name of ['pass','skid','crash'])sync('../duel-v3/game/sfx/'+name+'.wav','game/sfx/'+name+'.wav');
for(const kind of ['jet','weapon','impact'])for(let i=0;i<3;i++)sync('../shared/sfx/'+kind+i+'.wav','game/sfx/'+kind+i+'.wav');
// Import unmodified V5 dependencies into a private resource namespace. No V5 run required.
for(const name of ['rig.gd','deck.gd','stage.gd','audio.gd','playback.gd','combat_fx.gd','impact.gd','dust.gdshader']){
 const source=readFileSync(v5+name,'utf8').replace(/res:\/\/(?=\w+\.gd)/g,'res://v5/');
 writeFileSync('game/v5/'+name,source);
}
sync('../../art/backdrops/hangar.png','game/art/hangar.png');
for(const key of ['line','scout','shield','tempest','cannon'])sync('../../assets/roster/'+key+'.png','game/art/'+key+'.png');
const {actions}=JSON.parse(readFileSync(v5+'studio.json'));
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
const traits={};
for(const key of [...Object.keys(classTraits),...Object.keys(models)]){
 const def=mechOf(profile(key));
 const {name,trait,effect}=classTraits[def.type];
 traits[key]={name,trait,effect,unique:def.trait,extra:def.effect};
}
const catalog={models,actions,traits,missions:missions(),node:process.execPath,initial:dispatch(start(),{})};
writeFileSync('game/catalog.json',JSON.stringify(catalog));
writeFileSync('game/standard.json',JSON.stringify(exportStandards()));
console.log('Alpha ready',Object.keys(catalog.initial.state.units).length,'units');
