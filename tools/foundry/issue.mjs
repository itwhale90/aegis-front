// Shared workshop and field recipes.
import {patternRecipe} from './examples/patterns.mjs';
import {editMark} from './paint.mjs';
const line='flint@V04-01',guard='crag@V04-01',fast='swift@V05-01',rail='spire@V04-01',base='heron-d@D06';
export const issueRoles=[
 ['line','일반형','standard','rifle','전투 소총','A','A',base,line,base],
 ['shield','방어형','heavy','shield','돌격 방패','B','F',guard,guard,guard],
 ['scout','기동형','light','blades','광선 쌍날','C','B',fast,fast,fast],
 ['cannon','관통형','standard','cannon','양손 중포','B','A',rail,rail,line],
 ['tempest','포격형','heavy','missiles','다연장 포드','A','F',rail,guard,guard,true],
 ['sniper','저격형','light','sniper','정밀 소총','A','B',line,fast,line,true]
].map(([id,name,frame,weapon,label,plate,kit,back,shin,waist,specialist])=>({id,name,frame,weapon,label,plate,kit,back,shin,waist,specialist}));
export const nations=['RN','VT'];
export function assembleIssue(lib,code){
 const [nation,id]=code.split('/');
 const role=issueRoles.find(o=>o.id===id);
 if(!role||!nations.includes(nation)||code!==nation+'/'+id)throw Error('등록되지 않은 편제');
 const vt=nation==='VT';
 const {kit,frame,weapon,plate,back,shin,waist}=role;
 const params=vt?{imperial:kit,weapon}:{kit:'heron-d',frame,plate,weapon,legs:'roller2',hands:'auto'};
 let r=lib.changeFrame(lib.preset(new URLSearchParams(params)),frame);
 const packs=vt?{line,shield:'rampart@R21-01',scout:'heron-d@ImperialB',cannon:guard,sniper:'fenrir@F23-01'}
  :{shield:guard,cannon:rail,sniper:'heron-d@ImperialB'};
 const mount=packs[id]??back;
 const armor=id==='shield'||id==='tempest';
 const parts={back:mount,shin,waist,thigh:armor?guard:id==='scout'?fast:base,
  jets:armor?'rampart@R21-01':id==='scout'?fast:base,
  feet:armor?'heron-d@RD01':'heron-d@RD02'};
 if(armor){
  const cuff=vt?guard:'paladin@P05-01';
  Object.assign(parts,{forearmL:cuff,forearmR:cuff,thigh:vt?guard:'paladin@P05-01'});
 }
 if(vt&&id==='line')Object.assign(parts,{waist:line,shin:guard});
 if(vt&&id==='cannon')Object.assign(parts,{thigh:line,forearmL:line,forearmR:line});
 if(id==='tempest')parts.back=vt?line:base;
 if(id==='sniper')Object.assign(parts,{waist:base,shin:vt?rail:base});
 for(const [slot,key] of Object.entries(parts))r=lib.equip(r,slot,key);
 r=patternRecipe('F',r);
 if(vt){
  Object.assign(r.colors,{crimson:'#a62738',ivory:'#777885',steel:'#41414f',joint:'#292530',mask:'#130f19'});
  Object.assign(r.assignments,{chest:{ivory:'steel'},waist:{ivory:'steel'},thigh:{crimson:'steel'},feet:{ivory:'steel'}});
  r.mark.color='#ffcf9a';
  editMark(r.mark,'both',{color:r.mark.color});
  if(weapon==='shield')editMark(r.mark,'shield',{id:'crest-empire',color:r.mark.color});
 }else{
  Object.assign(r.colors,{crimson:'#3155b8',ivory:'#eee6d7',steel:'#647798'});
  Object.assign(r.assignments,{chest:{steel:'ivory'},thigh:{crimson:'ivory'},waist:{steel:'ivory'},shin:{crimson:'ivory'},back:{steel:'ivory'}});
  if(armor)r.assignments.weapon={steel:'ivory'};
 }
 return lib.autoHands(r);
}
