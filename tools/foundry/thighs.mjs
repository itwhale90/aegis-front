import {plate} from '../../production/parts/kits/plate.mjs';

const previous=/^(37-flint|38-crag|39-swift|40-spire|spire)@/;
export function thighChoices(list,current){
 return list.flatMap(o=>!previous.test(o.id)?[o]:o.id===current?[{...o,label:o.label+' · 이전 설계'}]:[]);
}

// Work in hip space after fitting and after the roller has relocated the pivot.
export function fitThighs(parts,rig,key,frame){
 if(previous.test(key)&&!key.startsWith("spire@"))return parts;
 const w={light:.88,standard:1,heavy:1.2}[frame];
 const result=parts.filter(p=>!/^hip[LR]$/.test(p.parent)||p.name.startsWith('Belt_'));
 for(const side of ['L','R']){
  const parent='hip'+side,s=side==='L'?-1:1;
  const group=parts.filter(p=>p.parent===parent&&!p.name.startsWith('Belt_'));
  const [x,y,z]=rig.nodes.find(n=>n.name==='knee'+side).translation;
  result.push(...group);
  // D06's original upper plate remains locked to the thigh. The lower shield
  // rotates with the shin unless RD-02 already uses a bisecting kneecap.
  const cap=group.find(p=>/^Knee(?:\.\d+)?$/.test(p.name));
  if(key==='heron-d@D06'&&cap){
   const face=[[-4,4],[0,6],[4,4],[3,-2],[0,-4],[-3,-2]];
   result.push({...cap,parent:'knee'+side,name:'Cuisse_Visor'+side,
    ...plate(face.map(([a,b])=>[a*w,b*w,(10+b*.14)*w]),[0,0,4*w],.16)});
  }
  const core=group.find(p=>/Femur|Thigh|FrameRod|Cuisses/.test(p.name))??group[0];
  if(!core)continue;
  function add(name,tone,outline,offset){
   result.push({...core,parent,name:'Cuisse_'+name+side,tone,sourceTone:tone,...plate(outline,offset,.15)});
  }
  // Tuck the upper edge below the skirt. Leave the back of the knee open.
  const rail=[[.23,4],[.36,7],[.66,6],[.78,2],[.63,-3],[.32,-3]];
  add('Flank','steel',rail.map(([t,d])=>[x*t+s*w*(7.9-2*t),y*t,z*t+d*w]),[s*3.8*w,0,0]);
  for(const [label,r,depth,tone] of [['Pivot',3.7,6.7,'joint'],['Hub',2.15,7.3,'steel']]){
   add(label,tone,Array.from({length:8},(_,i)=>{
    const a=(i+.5)*Math.PI/4;
    return [x+s*w*depth,y+w*r*Math.cos(a),z+w*r*Math.sin(a)];
   }),[s*w*(label==='Hub'?1:4),0,0]);
  }
 }
 return result;
}
