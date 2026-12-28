import {Matrix3,Vector3} from '../../assets/three/three.module.min.js';
import {plate} from '../../production/parts/kits/plate.mjs';

export function shoulderChoices(list,current){
 return list.flatMap(item=>{
  if(!/^(?:heron-d@Imperial[ABF]$|37-flint@|38-crag@|39-swift@|40-spire@)/.test(item.id))return [item];
  return item.id===current?[{...item,label:item.label+' · 이전 설계'}]:[];
 });
}

// Fit in the neutral pauldron basis, before the frame's own transform.
// Both engraving and mounting hardware follow the plate, never the arm.
export function dressShoulder(items,key,frame,side,variant,transform){
 const service=key.match(/Imperial([ABF])-V2$/)?.[1];
 if(!service&&!key.startsWith('heron-d@D06'))return items;
 const s=side==='L'?-1:1;
 const guard=service==='F',fast=service==='B',wing=variant==='C';
 const hasPlate=items.some(p=>p.name==='Badge_Enamel'+side);
 const result=[];
 const scale=({light:.95,standard:1,heavy:.96}[frame])*(guard?1.02:fast ? .94:service ? .93:1);
 const lift=({light:.42,standard:0,heavy:.95}[frame])+(guard ? .38:fast ? .45:0);
 const outset=({light:.2,standard:0,heavy:.7}[frame])+(service ? .38:0);
 const angle=(wing?24:12)*Math.PI/180;
 const n=new Vector3(s*Math.cos(angle),0,Math.sin(angle));
 // Uniform scaling on both in-plane axes preserves the crest aspect and rim depth.
 const a=n.x,b=n.z,k=1-scale;
 const matrix=new Matrix3().set(scale+k*a*a,0,k*a*b,0,scale,0,k*a*b,0,scale+k*b*b);
 const center=new Vector3(s*8.8,2.5,0);
 const delta=center.clone().sub(center.clone().applyMatrix3(matrix)).add(new Vector3(s*outset,lift,0));
 for(const p of items){
  const panel=/^(Backing|Badge_|Bolt|Insignia_|Wing_|Lock_|Recess_)/.test(p.name);
  if(hasPlate&&panel&&(scale!==1||lift||outset))result.push(...transform([p],matrix,delta));
  else result.push(p);
 }
 const template=items.find(p=>/^Cap(\.|$)/.test(p.name));
 function add(name,tone,xy,z,depth,slope=0){
  result.push({...template,name:name+side,tone,sourceTone:tone,
   ...plate(xy.map(([x,y])=>[s*x,y,z+y*slope]),[0,0,depth],.1)});
 }
 // A recessed bearing and a short articulated skirt leave the elbow free.
 add('YokeSeat_','joint',[[-5,1],[5,1],[5,-2],[3,-4.1],[-3,-4.1],[-5,-2]],5.25,10);
 add('YokeBand_','steel',[[-4,-1.7],[4,-1.7],[3.3,-3.25],[-3.3,-3.25]],5.7,10.8);
 if(service){
  const low=guard?-6.2:fast?-2.3:-3.9;
  add('MantleReturn_','joint',[[-5,1.1],[6,1.1],[6,low+1],[4,low],[-4,low]],9.55,4.4,.17);
  add('MantleEdge_','crimson',[[-5,.85],[6,.85],[6,-.4],[-4,-.65]],9.95,2,.17);
  if(guard){
   add('GuardSkirt_','steel',[[-4,-1],[5,-1],[5,-5.5],[3,-7],[-3,-6]],9.6,3,.16);
   add('GuardStep_','mask',[[-3,-2],[4,-2],[4,-3.1],[-3,-3.1]],9.92,1,.16);
  }
  if(fast)add('AeroFin_','crimson',[[1,10],[6,11],[8,14],[3,13]],1.5,11);
  // Side armour below the national plate, including direct-paint builds.
  const edge=guard?-8:fast?-3:-5;
  if(hasPlate)result.push({...template,name:'SideBaffle_'+side,tone:'steel',sourceTone:'steel',
   ...plate([[-7,4],[6,4],[6,edge+1],[2,edge],[-6,edge+1]].map(([z,y])=>[s*7.28,y,z]),[s*2.1,0,0],.12)});
 }else{
  add('RoenBevel_','crimson',[[-6,2],[6,2],[5,-1.8],[1,-3.1],[-5,-1.4]],8.16,3,.18);
  add('RoenTrim_','ivory',[[-5.7,.8],[5.55,.8],[5,-.28],[1,-.96],[-5,-.18]],8.5,1.5,.18);
  add('RoenReturn_','steel',[[-5,3],[5,3],[5,-1],[0,-3],[-5,-1]],-5.9,2.4);
 }
 return result;
}
