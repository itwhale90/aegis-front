import {plate} from '../../production/parts/kits/plate.mjs';
import {Matrix3,Vector3} from '../../assets/three/three.module.min.js';

export function chestChoices(list,current){
 return list.flatMap(item=>{
  if(item.id==='heron-d@ImperialA')return [{...item,label:'발테르 · 공용'}];
  if(!/^(?:heron-d@ImperialB$|37-flint@|38-crag@|39-swift@|40-spire@)/.test(item.id))return [item];
  return item.id===current?[{...item,label:item.label+' · 이전 설계'}]:[];
 });
}

// All dimensions are in the waist joint basis. Keep the original D06 hull,
// shoulder sockets and neck pivots, even when a different helmet is fitted.
export function shapeChest(parts,frame,key,neck,transform){
 const [w,h,d,waist]={
  light:[.86,.94,.90,.82],standard:[1,1,1,.86],heavy:[1.22,1.15,1.19,.91]
 }[frame];
 const heron=key.startsWith('heron-d@');
 const legacy=/^\d/.test(key);
 if(legacy||key==='heron-d@ImperialB')return parts;
 const result=[];
 if(heron)result.push(...parts);
 else{
  // Move each breastplate, its inlays and projected insignia as one affine
  // surface. Limit extension of the already deep Velka and Rampart noses.
  const projection=/^(flint|spire|crag|rampart|swift)@/.test(key) ? .055 : .105;
  const upper=[],lower=[];
  for(const p of parts){
   if(/^(Spine|Body_Spine|rampart_Abdomen|fenrir_Spine|Body_Ab)$/.test(p.name))lower.push(p);
   else if(/^(NeckSeal|Arm_|.*CollarAxle)/.test(p.name))result.push(p);
   else upper.push(p);
  }
  result.push(...transform(lower,new Matrix3().set(waist,0,0,0,1,0,0,0,.93)));
  result.push(...transform(upper,new Matrix3().set(1,0,0,0,1,0,0,projection,1),new Vector3(0,0,-.32)));
 }
 const template=parts.find(p=>p.parent==='waist');
 function layer(name,tone,path,depth){
  result.push({...template,name,tone,sourceTone:tone,...plate(path,[0,0,depth],.12)});
 }
 const [,y,z]=neck;
 if(key==='heron-d@D06'){
  // A shallow vented breastplate sits between the two existing badge seats.
  const panel=(name,tone,xy,front,depth)=>layer(name,tone,
   xy.map(([x,a])=>[x*w,a*h,(front+.22*a)*d]),depth*d);
  panel('SternumEdge','mask',[[-5,13],[5,13],[4.7,8],[2.7,6],[-2.7,6],[-4.7,8]],14.55,6);
  panel('Sternum','crimson',[[-4.7,12.8],[4.7,12.8],[4.3,8.3],[2.5,6.6],[-2.5,6.6],[-4.3,8.3]],14.88,4);
  for(let i=0;i<2;i++){
   const a=11.7-i*2;
   panel('SternumVent_'+i,'mask',[[-2.8,a],[2.8,a],[2.45,a-1],[-2.45,a-1]],15.16,1);
  }
 }
 for(const side of [-1,1]){
  const tag=side<0?'L':'R';
  // Sloping clavicle guards leave a central channel clear for the chin.
  const collar=(x,dy,dz)=>[side*x*w,y+dy,z+dz*d];
  layer('ClavicleSeat_'+tag,'steel',[collar(5,-2,11.8),collar(6,1.2,10.3),collar(9,2.1,9.6),
   collar(11,-1,9.8),collar(10,-4,11.7)],6*d);
  const rib=(x,a,b)=>[side*x*w,a*h,b*d];
  if(heron){
   // Below the badge seat, with a darker return under the light armour.
   layer('BreastFold_'+tag,'steel',[rib(4.4,11.5,14.9),rib(14.8,11.6,14.2),rib(13,8,13.1),rib(6,6.2,13.6)],5*d);
   layer('BreastLip_'+tag,'ivory',[rib(4.6,11.9,17.1),rib(14.8,12,15.3),rib(13.3,10.3,14.9),rib(5.5,9.5,16.15)],3*d);
  }
  layer('ObliqueGuard_'+tag,'steel',[rib(5,5.8,12.7),rib(13,6.9,11.7),rib(10.5,1.6,10.1),rib(6,-.4,10.6)],5*d);
 }
 layer('FlexSeal','mask',[[-6*w,1*h,11.3*d],[6*w,1*h,11.3*d],[5*w,-4*h,10*d],[-5*w,-4*h,10*d]],4*d);
 for(let i=0;i<2;i++){
  const x=(5.6-i*.45)*w,a=(.5-i*2.1)*h,b=(11.55-i*.53)*d;
  layer('FlexRib_'+i,'steel',[[-x,a,b],[x,a,b],[x-.55,a-.87,b-.16],[-x+.55,a-.87,b-.16]],2*d);
 }
 return result;
}
