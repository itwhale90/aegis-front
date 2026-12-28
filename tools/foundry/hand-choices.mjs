// Show the installed colour variant when two stock hands share the mould.
export function handChoices(list,current){
 const swift='swift@V05-01',spire='spire@V04-01';
 const shared=current===spire?spire:swift;
 return list.flatMap(item=>{
  if(item.id===swift||item.id===spire)return item.id===shared?[{...item,label:'스위프트 · 스파이어 공용'}]:[];
  if(/^(37-flint@|38-crag@|39-swift@|40-spire@|heron-d@Grip2$)/.test(item.id))
   return item.id===current?[{...item,label:item.label+' · 이전 설계'}]:[];
  return [item];
 });
}
