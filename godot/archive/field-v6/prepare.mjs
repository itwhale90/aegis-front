import {readFileSync,writeFileSync,copyFileSync,mkdirSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {prepareCombat} from '../../shared/resources.mjs';
import {exportStandards} from './standard.mjs';
import {start,dispatch} from './engine.mjs';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const v5='../duel-v5/game/';
mkdirSync('game/models',{recursive:true});
function sync(from,to){
 if(!existsSync(to)||!readFileSync(from).equals(readFileSync(to)))copyFileSync(from,to);
}
prepareCombat(new URL('./game/',import.meta.url),new URL(v5,import.meta.url));
const {models,actions}=JSON.parse(readFileSync(v5+'studio.json'));
for(const [key,def] of Object.entries(models)){
 const path='../../../mechs/'+def.id+'/';
 const {name,rig,model,images}=JSON.parse(readFileSync(path+'mech.json'));
 sync(path+model,'game/models/'+key+'.glb');
 sync(path+images.find(i=>i.id==='face').file,'game/models/'+key+'.png');
 Object.assign(def,{name,rig,file:'res://models/'+key+'.glb'});
}
const catalog={models,actions,node:process.execPath,initial:dispatch(start(),{})};
writeFileSync('game/catalog.json',JSON.stringify(catalog));
writeFileSync('game/standard.json',JSON.stringify(exportStandards()));
console.log('V6 ready',Object.keys(catalog.initial.state.units).length,'units');
