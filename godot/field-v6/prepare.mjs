import {readFileSync,writeFileSync,copyFileSync,mkdirSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {exportStandards} from './standard.mjs';
import {start,dispatch} from './engine.mjs';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const v5='../duel-v5/game/';
for(const d of ['models','v5','sfx','font'])mkdirSync('game/'+d,{recursive:true});
function sync(from,to){
 if(!existsSync(to)||!readFileSync(from).equals(readFileSync(to)))copyFileSync(from,to);
}
for(const name of ['NotoSansKR.ttf','OFL.txt'])sync('../duel-v3/game/'+name,'game/font/'+name);
for(const name of ['pass','skid','crash'])sync('../duel-v3/game/sfx/'+name+'.wav','game/sfx/'+name+'.wav');
for(const kind of ['jet','weapon','impact'])for(let i=0;i<3;i++)sync('../shared/sfx/'+kind+i+'.wav','game/sfx/'+kind+i+'.wav');
// Import unmodified V5 dependencies into a private resource namespace. No V5 run required.
for(const name of ['rig.gd','deck.gd','stage.gd','audio.gd','playback.gd','combat_fx.gd','impact.gd','dust.gdshader']){
 const source=readFileSync(v5+name,'utf8').replace(/res:\/\/(?=\w+\.gd)/g,'res://v5/');
 writeFileSync('game/v5/'+name,source);
}
const {models,actions}=JSON.parse(readFileSync(v5+'studio.json'));
for(const [key,def] of Object.entries(models)){
 const path='../../mechs/'+def.id+'/';
 const {name,rig,model,images}=JSON.parse(readFileSync(path+'mech.json'));
 sync(path+model,'game/models/'+key+'.glb');
 sync(path+images.find(i=>i.id==='face').file,'game/models/'+key+'.png');
 Object.assign(def,{name,rig,file:'res://models/'+key+'.glb'});
}
const catalog={models,actions,node:process.execPath,initial:dispatch(start(),{})};
writeFileSync('game/catalog.json',JSON.stringify(catalog));
writeFileSync('game/standard.json',JSON.stringify(exportStandards()));
console.log('V6 ready',Object.keys(catalog.initial.state.units).length,'units');
