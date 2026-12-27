import {factoryBattle} from '../maps/stages.mjs';
import {abilities,registerTrial} from './roster.mjs';

export function trialBattle(meta,{trialBase,preview}={}){
 const {id,name,nameEn,model,study}=meta;
 const {field,type,original}=study;
 const {target,spawn,destination,...combat}=field;
 if(abilities[combat.ability]!==type||!original.startsWith('assets/'))throw Error('전장 시연 설정 오류');
 const art=new URL('../../'+original,import.meta.url).href;
 registerTrial({...combat,id,name,nameEn,type,model,trial:true,trialBase,preview,main:art,original:art,face:art});
 function retry(){
  const s=factoryBattle();
  const base=Object.values(s.units).find(u=>u.team==='ally'&&u.type===type&&!u.mech);
  const unit={...base,...spawn,id:'trial',name,mech:id};
  Object.assign(s.units[target.id],target);
  s.units={trial:unit,...s.units};
  s.selected=unit.id;
  return s;
 }
 return {state:retry(),retry,destination,target:target.id,trial:id};
}
