// Neutral right arm -> Flint sockets. The R15 left fist has a baked spear
// cant, and the R21 hands belong to the wrists. Neither belongs on a rifle.
import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';
import {Matrix3,Matrix4,Quaternion,Vector3} from '../../../../assets/three/three.module.min.js';
import {unpack} from '../../../../tools/foundry/glb.mjs';
import {plate} from '../plate.mjs';

const sources={
 regulus:['05-regulus','R15'],fenrir:['09-fenrir','F23'],
 paladin:['10-paladin','P05'],rampart:['18-rampart','R21']
};
function model([id,version]){
 const read=file=>readFileSync(new URL('../../../../mechs/'+id+'/'+file,import.meta.url));
 const meta=JSON.parse(read('mech.json'));
 assert.equal(meta.version,version);
 return unpack(read(meta.model));
}
const flint=model(['37-flint','V04']);
const materials=new Map(flint.parts.map(p=>[p.tone,p.material]));
const joint=(rig,name)=>new Vector3(...rig.nodes.find(n=>n.name===name).translation);
const shift=(x,y,z)=>new Matrix4().makeTranslation(x,y,z);
const size=(x,y,z)=>new Matrix4().makeScale(x,y,z);
const rotateHand=new Matrix4().makeRotationY(Math.PI/2);

// Preserve the transverse bulk of R21 while matching both bone endpoints.
function segment(rig,end,width){
 const a=joint(rig,end),b=joint(flint,end),stretch=b.length()/a.length();
 const q=new Quaternion().setFromUnitVectors(new Vector3(0,-1,0),a.normalize());
 return new Matrix4().makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(a,b.normalize()))
  .multiply(new Matrix4().makeRotationFromQuaternion(q)).multiply(size(width,stretch,width))
  .multiply(new Matrix4().makeRotationFromQuaternion(q.invert()));
}
function transform(mesh,matrix){
 const positions=mesh.positions.slice(),normals=mesh.normals.slice(),indices=mesh.indices.slice();
 const normalMatrix=new Matrix3().getNormalMatrix(matrix),v=new Vector3();
 for(let i=0;i<positions.length;i+=3){
  v.fromArray(positions,i).applyMatrix4(matrix).toArray(positions,i);
  v.fromArray(normals,i).applyNormalMatrix(normalMatrix).toArray(normals,i);
 }
 if(matrix.determinant()<0)for(let i=0;i<indices.length;i+=3){
  const t=indices[i];indices[i]=indices[i+1];indices[i+1]=t;
 }
 return {positions,normals,indices};
}

// Fold F23's neutral phalanges into a compact gauntlet. Their complete
// parent chain is retained in grip space, without importing new tracks.
function clawBasis(rig,name){
 const center=shift(-1.9,1.6,-2.48).multiply(size(.46,.45,.365));
 if(name==='gripR')return center;
 const tip=name.startsWith('tip')||name==='thumbTipR';
 const root=tip?name.replace('thumbTip','thumb').replace(/^tip/,'finger'):name;
 const base=joint(rig,root);
 // Keep the thumb inside the plane of the Flint magazine.
 if(root==='thumbR')base.z-=3;
 // Compress the claw length after the first knuckle, so the palm stays
 // closed around a common grip and the hooked tips stay visible below it.
 center.multiply(shift(...base.toArray())).multiply(size(1,.72,1));
 if(tip)center.multiply(shift(...joint(rig,name).toArray()));
 return center;
}

export function heroArms(id){
 assert(Object.hasOwn(sources,id),'Unknown arm source '+id);
 const rig=model(sources[id]),parts=[];
 const lion=id==='regulus',wolf=id==='fenrir',knight=id==='paladin',tank=id==='rampart';
 const upper=tank?segment(rig,'elbowR',.63):new Matrix4();
 const fore=tank?segment(rig,'wristR',.73):new Matrix4();
 const fist=lion?shift(-.6,0,0).multiply(size(1.03,1.12,.89)).multiply(rotateHand)
  :tank?shift(0,4.9,0).multiply(size(.77,.8,.73)).multiply(rotateHand)
  :size(1.07,1.07,1.04);
 function pair(parent,label,tone,mesh,local=new Matrix4()){
  assert(materials.has(tone),tone);
  for(const side of ['L','R']){
   const matrix=side==='R'?local:size(-1,1,1).multiply(local);
   parts.push({name:id+'_'+parent+'_'+label.replaceAll('.','_')+'_'+side,parent:parent+side,
    tone,material:materials.get(tone),...transform(mesh,matrix)});
  }
 }
 for(const p of rig.parts){
  if(!p.parent.endsWith('R'))continue;
  const {name,parent}=p;
  if(parent==='shoulderR')pair('shoulder',name,
   /^(Deltoid|Arm_Upper|UpperArm)/.test(name)?'steel':p.tone,p,upper);
  else if(parent==='elbowR')pair('elbow',name,
   /^(Forearm|Bracer|Arm_Brace)/.test(name)?'crimson':p.tone,p,fore);
  else if(parent==='wristR'){
   if(tank&&/^(Finger|Fist|Thumb)/.test(name)){
    pair('grip',name,name.startsWith('Finger')?'steel':p.tone,p,fist);
   }else if(!(wolf&&name.startsWith('Hand.'))){
    // The large F23 Hand insert would hide the retargeted three-finger claw.
    pair('wrist',name,p.tone,p,wolf?size(.67,.78,.69):new Matrix4());
   }
  }else if(wolf&&/^(grip|finger\d|tip\d|thumb|thumbTip)R$/.test(parent)){
   pair('grip',name,/^(WristCowl|Brow)/.test(name)?'crimson':p.tone,p,clawBasis(rig,parent));
  }else if(parent==='gripR'){
   // P05's palm and back plate originally shared a depth plane.
   const handBasis=knight&&name.startsWith('Hand_Palm')?fist.clone().multiply(size(1,1,.925)):fist;
   pair('grip',name,name.startsWith('Armor_Digit')?'steel':p.tone,p,handBasis);
  }
 }

 // Armour profiles viewed from the outside. The long edges run parallel
 // to the forearm instead of sitting in a vertical screen-space plane.
 const guard=(name,tone,outline,x,depth)=>pair('elbow',name,tone,
  plate(outline.map(([z,y])=>[x-.24*y,y,z]),[depth,0,0],.11));
 const hand=(name,tone,outline,x,depth)=>pair('grip',name,tone,
  plate(outline.map(([z,y])=>[x,y,z]),[depth,0,0],.11));
 if(lion){
  pair('shoulder','BicepSleeve','steel',plate(
   [[-2,-.6,2.16],[5,-1,2],[6,-5,.4],[0,-6,0],[-2,-4,.8]],[0,0,6.3],.1));
  pair('wrist','Cinch','joint',plate(
   [[-4,1,3.7],[4,1,3.7],[4,-2.7,3.7],[1,-3.4,3.7],[-4,-2.7,3.7]],[0,0,6.8],.12));
  guard('Vambrace','crimson',[[-7,2],[4,-1],[8,-7],[3,-12],[-4,-8]],8.45,5.4);
  guard('Ridge','ivory',[[-6,.4],[3,-2],[6,-6],[-3,-3.2]],8.95,1.8);
  guard('Keystone','steel',[[-2,-4],[5,-6],[3,-10]],9,1.6);
  hand('KnuckleRidge','crimson',[[-4,2.5],[3,3],[4,.2],[0,-1.8],[-4,-.3]],6.85,3.5);
 }else if(wolf){
  guard('Cowl','ivory',[[-6,-4],[2,-1],[7,-6],[6,-13],[-4,-12]],7.2,4.3);
  guard('Inset','mask',[[-3,-6],[1,-3],[5,-7],[4,-12],[-3,-12]],7.7,1.9);
  guard('Slit','ion',[[-1.6,-7],[1,-4.8],[3.4,-7.5],[2.6,-11],[-1.5,-11]],8,1.1);
 }else if(knight){
  guard('Kite','ivory',[[-7,-3],[-2,1],[6,-2],[7,-7],[1,-14],[-6,-8]],8.3,5);
  guard('Field','crimson',[[-5,-4],[-2,-1],[4,-3],[5,-6],[1,-12],[-4,-7]],8.8,1.8);
  guard('Cross','ivory',[[-3,-4],[4,-5],[4,-6.5],[-3,-5.5]],9.2,1.2);
  guard('Spine','ivory',[[-.9,-2.5],[1,-2.7],[1,-10],[-.5,-7.5]],9.5,1.2);
  hand('Crest','crimson',[[-3,3],[3,3],[3,-1],[0,-3],[-3,-1]],6.2,2);
 }else{
  guard('Case','steel',[[-6,-3],[-3,-1],[7,-3],[8,-12],[5,-15],[-5,-12]],8.85,6);
  guard('Flange','crimson',[[-5,-4],[-2,-2],[6,-4],[6,-12],[-4,-10]],9.5,2.5);
  guard('Intake','mask',[[-4,-5],[5,-6],[5,-10],[-4,-9]],10,1.4);
  for(const z of [-3,0,3])guard('Louvre'+(z+3),'ion',
   [[z,-5.7-z*.11],[z+1.45,-5.9-z*.11],[z+1,-9.2-z*.11],[z-.45,-9-z*.11]],10.45,1.4);
  hand('Grille','crimson',[[-5,2],[-3,4],[3,4],[5,2],[4,-1],[-4,-1]],6.8,4);
 }
 return parts;
}
