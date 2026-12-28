import {fitWaist} from '../waists.mjs';
import {fitArm} from '../arms.mjs';
import {dressShoulder} from '../shoulders.mjs';
import {shapeChest} from '../chests.mjs';
import {headFit} from '../heads.mjs';
// SD-02 owns all anchors. Donors contribute rigid surfaces in socket space,
// never a skeleton, a weapon or an animation.
import {Matrix3,Matrix4,Quaternion,Vector3} from '../../../assets/three/three.module.min.js';
import {rollerBoots} from '../../../production/parts/kits/heron-d/roller.mjs';
import {studyPlate} from './heron-plates.mjs';
import {fitHeron} from './heron.mjs';
import {slotOf} from '../slots.mjs';
import {shoulderFinish,chestFinish} from '../imprint.mjs';
import {localLinks} from '../../../production/parts/kits/limbs/fit.mjs';

const fitKind={light:'scout',standard:'line',heavy:'shield'};
const diagonal=([x,y,z])=>new Matrix3().set(x,0,0,0,y,0,0,0,z);
export function transform(parts,matrix,offset=new Vector3()){
 const normal=matrix.clone().invert().transpose(),v=new Vector3();
 return parts.map(p=>{
  const positions=p.positions.slice(),normals=p.normals.slice();
  for(let i=0;i<positions.length;i+=3){
   v.fromArray(positions,i).applyMatrix3(matrix).add(offset).toArray(positions,i);
   v.fromArray(normals,i).applyMatrix3(normal).normalize().toArray(normals,i);
  }
  return {...p,positions,normals};
 });
}

function propulsion(id,parts,source,links){
 if(id==='back'){
  // Reach the new booster axes from the waist (notably +10 U on heavy).
  // Leave both moving pods rigid, including their vents, wings and fins.
  const span=links.boosterR.map((v,i)=>v/source.boosterR[i]);
  return [...transform(parts.filter(p=>p.parent==='waist'),diagonal(span)),
   ...parts.filter(p=>p.parent!=='waist')];
 }
 // All catalogue kits use the Flint exhaust seat. Rotate the complete
 // sleeve around that seat, retaining its diameter even on the short leg.
 const jets=parts.filter(p=>p.parent.startsWith('nozzle'));
 for(const side of ['L','R']){
  const tip='nozzle'+side,a=new Vector3(...source[tip]),b=new Vector3(...links[tip]);
  const q=new Quaternion().setFromUnitVectors(a.clone().normalize(),b.clone().normalize());
  const turn=new Matrix3().setFromMatrix4(new Matrix4().makeRotationFromQuaternion(q));
  const offset=b.sub(a.applyMatrix3(turn));
  jets.push(...transform(parts.filter(p=>p.parent==='jetMount'+side),turn,offset));
 }
 return jets;
}

export function shells(library,frame,rig,armor,recipe,heronPlate='A'){
 const links=localLinks(rig.nodes),flint=library.units.find(u=>u.id==='37-flint');
 const source=localLinks(flint.chassis.nodes),base=Object.groupBy(armor,slotOf);
 const ivory=armor.find(p=>p.tone==='ivory');
 const donors=new Map([...library.units,...library.kits,...(library.extras??[])].map(d=>[d.key,d]));
 const parts=[];
 for(const {id,label} of library.slots){
  if(id==='weapon')continue;
  const key=recipe.parts[id],shoulder=id.startsWith('shoulder');
  const arm=/^(upper|forearm)[LR]$/.test(id);
  const fitShell=items=>{
   if(id==='waist')return fitWaist(items,key,frame,links,transform);
   if(arm)return fitArm(items,id,key,frame,links,transform);
   if(id==='chest')return shapeChest(items,frame,key,rig.nodes.find(n=>n.name==='neck').translation,transform);
   const spec=id==='head'&&headFit(key,frame);
   return spec?transform(items,diagonal(spec.scale),new Vector3(0,spec.lift,spec.back)):items;
  };
  const finish=(items,source)=>shoulder?shoulderFinish(items,source,id.at(-1),ivory,recipe.mark):
   id==='chest'?chestFinish(items,source,ivory,recipe.mark):items;
  if(key==='base'){
   parts.push(...fitShell(finish(base[id],{frameBase:frame})));
   if(id==='jets')parts.push(...flint.modules.jets.filter(p=>p.parent.startsWith('nozzle')));
   continue;
  }
  const donor=donors.get(key),items=donor?.modules[id];
  if(!items)throw Error('미등록 부품 · '+label);
  if(donor.id==='heron-d'){
   const shaped=finish(items,donor);
   const fitted=shoulder?studyPlate(shaped,id.at(-1),donor.plate??heronPlate):shaped;
   const styled=shoulder?dressShoulder(fitted,key,frame,id.at(-1),donor.plate??heronPlate,transform):fitted;
   const surfaces=fitHeron(donor,styled,id,frame,links,rig,recipe.parts.weapon,transform);
   parts.push(...((arm||id==='chest'||id==='waist')?fitShell(surfaces):donor.roller?rollerBoots(rig,links,frame,surfaces,donor.templates,donor.roller):surfaces));
  }else if(id==='back'||id==='jets'){
   parts.push(...propulsion(id,items,source,links));
  }else if(shoulder||id==='head'||id==='chest'){

   const shaped=finish(items,donor);
   // The original Velka shell and its detailed kit share the same seat.
   const spec=donor.chassis?library.kits.find(k=>k.markKind===donor.kind):donor;
   const scale=spec?.fit?.[fitKind[frame]]?.[shoulder?'shoulder':id];
   const fitted=scale?transform(shaped,diagonal(scale)):shaped;
   parts.push(...fitShell(id==='chest'?[...base.chest.filter(p=>/^(Spine|NeckSeal)/.test(p.name)),...fitted]:fitted));
  }else{
   const kit=donor.chassis?{id:donor.id.slice(3),limbModules:donor.modules}:donor;
   parts.push(...fitShell(library.fit(kit,[id],frame,links)));
  }
 }
 // The editor reserves gold for the independent insignia colour. SD-02's
 // original gold trim belongs to the decorative (ivory) paint channel.
 return parts.map(p=>p.tone==='gold'?{...p,tone:'ivory',material:ivory.material}:p);
}
