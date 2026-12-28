import {Matrix3,Vector3} from '../../assets/three/three.module.min.js';
import {plate} from '../../production/parts/kits/plate.mjs';

const archived=/^(37-flint|38-crag|39-swift|40-spire)@/;
const shared=/^(crag@V04-01|spire@V04-01)$/;
export function armChoices(list,current,slot){
 const upper=slot.startsWith('upper');
 return list.flatMap(item=>{
  if(upper&&shared.test(current??'')&&item.id===(current.startsWith('crag')?'flint@V04-01':'swift@V05-01'))return [];
  if(archived.test(item.id)||(upper&&shared.test(item.id)))
   return item.id===current?[{...item,label:item.label+(archived.test(item.id)?' · 이전 설계':' · 장착 중')}]:[];
  if(upper&&item.id==='flint@V04-01')return [{...item,label:'플린트 · 크라그 공용'}];
  if(upper&&item.id==='swift@V05-01')return [{...item,label:'스위프트 · 스파이어 공용'}];
  return [item];
 });
}

// Leave length, elbow centre and palm anchors fixed. Resize across the link
// rather than along world X/Z, especially on the swept heavy upper arm.
function section(axis,scale){
 const n=axis.clone().normalize().toArray();
 const m=new Matrix3().identity().multiplyScalar(scale);
 for(let i=0;i<3;i++)for(let j=0;j<3;j++)m.elements[i*3+j]+=(1-scale)*n[i]*n[j];
 return m;
}

export function fitArm(items,slot,key,frame,links,transform){
 if(archived.test(key))return items;
 const side=slot.at(-1),sign=side==='L'?-1:1;
 const upper=slot.startsWith('upper'),heron=key==='heron-d@D06';
 const link=name=>new Vector3(...links[name+side]);
 const elbow=link('elbow'),wrist=link('wrist'),grip=link('grip');
 const grade={light:0,standard:1,heavy:2}[frame];
 const radius=[.9,1,1.15][grade];
 const result=[];
 // Octagonal sleeves are rigid with their own link, never parented to the gun.
 function band(parent,name,tone,axis,end,depth,r,edges=8){
  const n=axis.clone().normalize();
  const u=new Vector3().crossVectors(n,Math.abs(n.z)<.9?new Vector3(0,0,1):new Vector3(0,1,0)).normalize();
  const v=new Vector3().crossVectors(n,u);
  const path=Array.from({length:edges},(_,i)=>{
   const angle=(i+.5)*Math.PI*2/edges;
   return n.clone().multiplyScalar(end).addScaledVector(u,r*Math.cos(angle)).addScaledVector(v,r*Math.sin(angle)).toArray();
  });
  const template=items.find(p=>p.parent===parent+side)??items[0];
  result.push({...template,parent:parent+side,name:'Link_'+name+side,tone,sourceTone:tone,
   ...plate(path,n.multiplyScalar(depth).toArray(),.12)});
 }
 if(upper){
  const scale=heron?[.97,1,.94][grade]:key.startsWith('fenrir@')?[.78,.81,.84][grade]:
   key.startsWith('regulus@')?[.96,.98,1][grade]:[.87,.91,.94][grade];
  for(const part of items){
   // Fenrir's original deltoid overlaps a separate modular pauldron.
   // Shorten only the cap along the bone, leaving the bicep seated.
   const cap=part.name.includes('fenrir_shoulder_Deltoid');
   if(!cap&&scale===1){result.push(part);continue}
   const axial=cap?[.78,.72,.56][grade]:1;
   const m=section(elbow,scale/axial).multiplyScalar(axial);
   result.push(...transform([part],m));
  }
  const length=elbow.length();
  band('shoulder','Piston','joint',elbow,length+.45,length*.52,3.27*radius);
  band('shoulder','Seal','mask',elbow,length-1.55,2.3,3.9*radius);
  band('shoulder','Sleeve','steel',elbow,length-2.7,1.5,4.24*radius);
 }else{
  result.push(...items);
  const out=new Vector3(sign,0,0);
  const size=(heron?3.48:3.65)*radius;
  band('elbow','Housing','joint',out,size+.22,2*size,size);
  band('elbow','BearingRim','steel',out,size+.58,1,size*.81);
  band('elbow','Bearing','mask',out,size+.78,.55,size*.6);
  band('elbow','Pivot','steel',out,size+1.14,.64,size*.39,6);
  const width=(heron?3.85:4.54)*radius;
  // The cuff tapers toward the wrist. Its seal follows wrist flexion.
  band('elbow','Cuff','steel',wrist,wrist.length()-.66,2.95,width*1.14);
  band('elbow','Gasket','mask',wrist,wrist.length()+.55,1.55,width);
  band('wrist','Rotor','joint',grip,2.75,4.2,width*.92);
  band('wrist','Rim','steel',grip,3.27,1.18,width*1.02);
 }
 return result;
}
