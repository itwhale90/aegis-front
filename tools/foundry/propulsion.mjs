import {plate} from '../../production/parts/kits/plate.mjs';

const retired={back:/^(37-|38-|39-|40-|heron-d@Imperial[AF]$)/,jets:/^(37-|38-|39-|40-|spire@|crag@)/};
export function propulsionChoices(slot,list,current){
 return list.flatMap(o=>!retired[slot].test(o.id)?[o]:o.id===current?[{...o,label:o.label+' · 이전 설계'}]:[]);
}

// Side cheeks fit the spine, leaving independently animated shoulder pods clear.
export function fitPack(parts,key,frame,roller){
 const core=parts.find(p=>p.parent==='waist'&&p.name.startsWith('Pack_'));
 if(!core||retired.back.test(key))return parts;
 const fast=/^(swift|regulus|fenrir|paladin)@/.test(key);
 const tank=/^(crag|rampart)@/.test(key);
 const gun=/^(spire@|heron-d@ImperialB)/.test(key);
 const width={light:.86,standard:1,heavy:1.18}[frame];
 const span=fast?19:tank?17:gun?14:12;
 const top=gun?27:tank?21:fast?17:18;
 const bottom=roller?7:3;
 const result=parts.slice();
 for(const side of [-1,1]){
  function panel(label,tone,points,z,depth){
   const face=points.map(([x,y])=>[side*x*width,y,z+(roller?-.13:.09)*(y-12)]);
   result.push({...core,name:'Pack_'+label+(side<0?'L':'R'),tone,sourceTone:tone,...plate(face,[0,0,-depth],.12)});
  }
  const edge=fast?span-6:span-2;
  panel('SpineRail',tank?'crimson':'steel',[[5,top-3],[span-3,top],[span,top-4],[edge,bottom],[6,bottom]],-22,11);
  panel('HeatSink','joint',[[7,top-4],[span-2,top-4],[edge-1,bottom+1],[7,bottom+1]],-22.5,1);
  const count=tank?3:gun?4:2;
  for(let i=0;i<count;i++){
   const y=bottom+2+i*(top-bottom-6)/count;
   const x=edge-1+(span-edge-1)*(y-bottom)/(top-bottom);
   const tilt=fast?1.6:0;
   panel('Louver'+i,i===0?'ion':'steel',[[7,y],[x,y+tilt],[x,y+tilt+.85],[7,y+.85]],-22.86,.7);
  }
 }
 return result;
}

export function seatJets(rig,frame,roller){
 // Translate the whole swivel, never the plume alone. Stay within the bracket.
 const clearance={light:.65,standard:.85,heavy:1.15}[frame];
 for(const n of rig.nodes){
  if(!/^(jetMount|vector)[LR]$/.test(n.name))continue;
  const [x,y,z]=n.translation;
  const out=n.name.endsWith('L')?-1:1;
  n.translation=[x+out*clearance*.55,y+(roller?clearance:0),z-clearance*(roller?1.2:.35)];
 }
}

export function jetGuards(parts,rig,key,frame){
 const fast=/^(swift|regulus|fenrir)@/.test(key);
 const heavy=/^(rampart|crag)@/.test(key);
 if(!fast&&!heavy)return parts;
 const result=parts.slice();
 for(const side of ['L','R']){
  const parent='jetMount'+side,s=side==='L'?-1:1;
  const core=parts.find(p=>p.parent===parent);
  if(!core)continue;
  const [x,y,z]=rig.nodes.find(n=>n.name==='nozzle'+side).translation;
  const scale={light:.89,standard:1,heavy:1.13}[frame];
  const reach=key.startsWith('swift@')?14:10;
  const path=fast?[[0,13],[5,11],[reach,-4],[5,0],[0,6]]:
   [[-3,11],[4,12],[8,8],[8,2],[5,0],[-2,2]];
  function cheek(name,tone,profile,d,depth){
   const face=profile.map(([aft,h])=>[x+s*(d-h*.19)*scale,y+h*scale,z-aft*scale]);
   result.push({...core,parent,name:'Jetpack_'+name+side,tone,sourceTone:tone,...plate(face,[s*depth*scale,0,0],.11)});
  }
  cheek('Fairing',fast?'ivory':'crimson',path,7.4,4);
  if(heavy)for(const h of [4,7])cheek('Bar'+h,'steel',[[0,h],[6,h],[6,h+1.3],[0,h+1.3]],7.85,1);
 }
 return result;
}
