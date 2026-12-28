import {plate} from '../../production/parts/kits/plate.mjs';
import {slotOf} from './slots.mjs';

const old=/^(37-flint|38-crag|39-swift|40-spire)@/;
export function shinChoices(list,current){
 return list.flatMap(o=>!old.test(o.id)?[o]:o.id===current?[{...o,label:o.label+' · 이전 설계'}]:[]);
}

// Build in knee space after RD-02 has lengthened the lower link.
export function fitShins(parts,rig,key,frame){
 if(old.test(key))return parts;

 const w={light:.86,standard:1,heavy:1.21}[frame];
 const result=parts.map(p=>{
  // D06 has its own roller taper and a dimension-locked original shell.
  if(key==='heron-d@D06'||!/^knee[LR]$/.test(p.parent)||slotOf(p)!=='shin'||/Hub|Rotor|Hinge|Pin/.test(p.name))return p;
  const [ax,ay,az]=rig.nodes.find(n=>n.name==='ankle'+p.parent.at(-1)).translation;
  const positions=p.positions.slice(),normals=p.normals.slice();
  const cut=(key.startsWith('fenrir@')?.32:.21)/w;
  for(let i=0;i<positions.length;i+=3){
   const x=positions[i]-ax,z=positions[i+2]-az,h=positions[i+1]-ay;
   const t=Math.min(1,Math.max(0,h/-ay)),f=1-cut*(1-t)**2;
   const slope=t>0&&t<1?2*cut*(1-t)/-ay:0;
   const lift=h<0&&key.startsWith('fenrir@')?.45:1;
   positions[i]=ax+x*f;positions[i+1]=ay+h*lift;positions[i+2]=az+z*f;
   const nx=normals[i]/f,nz=normals[i+2]/f;
   const ny=(normals[i+1]-slope*(x*nx+z*nz))/lift;
   const len=Math.hypot(nx,ny,nz)||1;
   normals[i]=nx/len;normals[i+1]=ny/len;normals[i+2]=nz/len;
  }
  return {...p,positions,normals};
 });
 for(const side of ['L','R']){
  const parent='knee'+side,s=side==='L'?-1:1;
  const core=parts.find(p=>p.parent===parent&&slotOf(p)==='shin'&&!p.name.startsWith('Cuisse_'));
  if(!core)continue;
  const [x,y,z]=rig.nodes.find(n=>n.name==='ankle'+side).translation;
  function shell(label,tone,face,depth){
   result.push({...core,parent,name:'Greave_'+label+side,tone,sourceTone:tone,...plate(face,depth,.14)});
  }
  // Upper flare follows the calf. A narrowing return leaves the heel free to rotate.
  const profile=[[.22,1],[.34,6],[.65,5],[.86,1],[.67,-3],[.34,-4]];
  shell('Return','steel',profile.map(([t,d])=>[x*t+s*w*(8.1-4*t),y*t,z*t+d*w]),[s*3*w,0,0]);
  for(const [label,tone,r,out,depth] of [['Bearing','joint',3.1,5,6],['Boss','steel',1.95,5.6,1]]){
   const face=Array.from({length:8},(_,i)=>{
    const angle=(i+.5)*Math.PI/4;
    return [x+s*w*out,y+w*r*Math.cos(angle),z+w*r*Math.sin(angle)];
   });
   shell(label,tone,face,[s*w*depth,0,0]);
  }
 }
 return result;
}
