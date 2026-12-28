// Keep historical keys loadable. Only the current catalogue collapses revisions.
export const imperialHead='heron-d@ImperialA-V2';
export function headChoices(list,current){
 return list.flatMap(item=>{
  if(item.id===imperialHead)return [{...item,label:'발테르 · 공용'}];
  const archived=/^(heron-d@Imperial[ABF](-V2)?$|3[789]-|40-)/.test(item.id);
  if(!archived)return [item];
  return current===item.id?[{...item,label:item.label+' · 이전 설계'}]:[];
 });
}

// Scale at the neck seat, after donor fitting. Keep antenna geometry and
// visor seams intact by applying the same transform to the complete helmet.
const factors={
 base:[.88,.84,.94],falcon:[.79,.8,.89],regulus:[.94,.94,.99],
 fenrir:[.89,.88,.96],paladin:[.93,.93,.98],rampart:[.85,.86,.95],
 flint:[.72,.77,.85],crag:[.72,.77,.85],swift:[.71,.76,.84],spire:[.72,.77,.85]
};
export function headFit(key,frame){
 const kit=key.split('@')[0],scale=factors[kit]?.[{light:0,standard:1,heavy:2}[frame]];
 if(!scale)return null;
 const long=/^(swift|flint|crag|spire|falcon)$/.test(kit);
 return {scale:[scale,scale,long?scale*.96:scale],lift:(1-scale)*2.5,back:long?-.55:0};
}
