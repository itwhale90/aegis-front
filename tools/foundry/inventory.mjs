// Authoring anchors on the unarmed SD-02 rig. Optional animated children
// (rollerDrive, shield, etc.) remain the responsibility of the variant.
import {slots} from './slots.mjs';

const paired=name=>[name+'L',name+'R'];
const anchors={
 weapon:paired('grip'),head:['neck'],chest:['waist'],waist:['Hull'],
 thigh:paired('hip'),shin:paired('knee'),feet:paired('ankle'),
 back:['waist',...paired('booster')],jets:paired('jetMount')
};
for(const side of ['L','R']){
 anchors['shoulder'+side]=['pauldron'+side];
 anchors['upper'+side]=['shoulder'+side];
 anchors['forearm'+side]=['elbow'+side,'wrist'+side];
 anchors['hand'+side]=['grip'+side];
}
export const sockets=Object.freeze(Object.fromEntries(slots.map(({id})=>[id,Object.freeze(anchors[id])])));

// Count duplicate registration keys within a slot, not deliberate reuse of
// one kit across multiple zones. No donor is removed from saved designs.
export function inventory(lib,recipe=lib.units[0].recipe){
 const entries=[];
 for(const {id:slot} of slots){
  const options=lib.options(recipe,slot);
  const seen=new Set();
  for(const {id,label} of options){
   const legacy=/^(?:37-flint|38-crag|39-swift|40-spire)@/.test(id);
   entries.push({slot,id,label,sockets:sockets[slot],legacy,duplicate:seen.has(id),
    missing:!id||!label||!sockets[slot]?.length});
   seen.add(id);
  }
  if(!seen.has(recipe.parts[slot]))entries.push({slot,id:recipe.parts[slot],label:'미등록',sockets:sockets[slot],legacy:false,duplicate:false,missing:true});
 }
 const count=field=>entries.filter(e=>e[field]).length;
 return {entries,counts:{total:entries.length,legacy:count('legacy'),duplicate:count('duplicate'),missing:count('missing')}};
}

// Compare the actual exported rig, including the optional revised leg pivots,
// against the socket contract. Only check for finite points and presence here.
export function missingSockets(info){
 const nodes=new Map(info.nodes.map(n=>[n.name,n]));
 return [...new Set(Object.values(sockets).flat())].filter(id=>{
  const node=nodes.get(id);
  if(!node||node.mesh!=null)return true;
  const xyz=node.translation??[0,0,0];
  return xyz.length!==3||!xyz.every(Number.isFinite);
 });
}
