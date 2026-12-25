import {factoryBattle} from '../maps/stages.mjs';
import {abilities,registerTrial} from './roster.mjs';

export function trialBattle(meta){
 const {id,name,nameEn,model,study}=meta;
 const {field,type,original}=study;
 const {target,spawn,destination,...combat}=field;
 if(abilities[combat.ability]!==type||!original.startsWith('assets/'))throw Error('전장 시연 설정 오류');
 const art='../../'+original;
 registerTrial({id,name,nameEn,type,model,trial:true,main:art,original:art,face:art,...combat});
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

export async function openTrial(id){
 if(!/^\d{2,}-[a-z0-9-]+$/.test(id))throw Error('잘못된 기체 번호');
 const config=await fetch(new URL('../../tmp/'+id+'/mech.json',import.meta.url));
 const meta=await config.json();
 if(meta.id!==id||!meta.study?.field)throw Error('준비되지 않은 전장 시연');
 return trialBattle(meta);
}
