import {strutParts} from '../../../production/parts/kits/heron-d/strut.mjs';
import {vehicleParts} from '../../../production/parts/kits/heron-d/vehicle.mjs';
import {pack,unpack} from '../glb.mjs';
import {slotOf} from '../slots.mjs';

export const studies=[
 ['base','기본 이족형','비행 부츠'],
 ['roller','롤러 대시형','발목 구동륜'],
 ['strut','역관절형','후방 관절 · 분할 발톱'],
 ['wheels','6륜 차륜형','독립 차축 · 전륜 장갑'],
 ['tracks','무한궤도형','광폭 궤도 · 측면 방호'],
 ['hovercraft','호버형','부양 포드 · 분사구']
].map(([id,name,note],i)=>({id,name,note,letter:'ABCDEF'[i],floor:i>=3?15:0}));

// The four silhouettes with a different joint topology are static studies.
// Never bind the biped clips to wheels or to the extra reverse joint.
export function buildStudies(lib,frame,plate,rollerKey=lib.rollerKey){
 const recipe=lib.preset(new URLSearchParams({kit:'heron-d',frame,plate}));
 const {bytes,palette}=lib.build(recipe,{merge:false});
 const model=unpack(bytes);
 const keep=model.parts.filter(p=>!['thigh','shin','feet','jets'].includes(slotOf(p)));
 for(const p of keep)if(p.name.startsWith('Insignia_'))p.imprint=true;
 return studies.map(spec=>{
  const {id}=spec;
  if(id==='base'||id==='roller'){
   const fitted=id==='base'?recipe:lib.equipGroup(recipe,'legs',rollerKey);
   return {...spec,bytes:lib.build(fitted).bytes,palette};
  }
  const lower=id==='strut'?strutParts(frame,model.parts):vehicleParts(id,frame,model.parts);
  // Raise the forearms above the fenders without moving the shoulder seats.
  const nodes=structuredClone(model.nodes);
  if(spec.floor)for(const n of nodes)if(/^elbow[LR]$/.test(n.name)){
   const angle=frame==='heavy'?-.49:-.83;
   n.rotation=[Math.sin(angle/2),0,0,Math.cos(angle/2)];
  }
  return {...spec,bytes:pack({...model,nodes,parts:[...keep,...lower],animations:[]},{sceneOrder:true}),palette};
 });
}
