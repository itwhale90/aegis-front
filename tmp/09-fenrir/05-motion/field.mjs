import * as T from '../../../assets/three/three.module.min.js';
import {standardRig} from '../../../web/src/mechs/standard-rig.mjs';
import {clips,sample} from './motion.mjs';
import {palette} from './palette.mjs';

// The rear outlets are children of the swivelling packs. Build the field-only
// jets at their actual exit planes so depth testing hides the far plume.
function prepareField(root){
 const packs=['L','R'].map(side=>root.getObjectByName('booster'+side));
 const legs=['L','R'].map(side=>root.getObjectByName('nozzle'+side));
 const jets=[];
 root.traverse(mesh=>{
  if(mesh.isMesh&&mesh.name.startsWith('TurboLight'))jets.push(mesh);
 });
 const mounts=jets.map(outlet=>{
  const box=new T.Box3().setFromBufferAttribute(outlet.geometry.attributes.position);
  const mount=new T.Group();
  box.getCenter(mount.position);
  mount.position.z=box.min.z;
  outlet.add(mount);
  for(const [name,radius,length] of [['ion',7.5,39],['core',5,27]]){
   const cone=new T.ConeGeometry(radius,length,6).translate(0,length/2,0).rotateX(-Math.PI/2);
   const flame=new T.Mesh(cone,new T.MeshBasicMaterial());
   flame.name='Jet_'+name;
   flame.userData.targetTone=name;
   flame.position.z=name==='core'?-6:0;
   mount.add(flame);
  }
  return mount;
 });
 return ({speed})=>{
  // Counter the forward pitch so the nozzles push along the road.
  for(const pack of packs)pack.rotation.x-=.60*speed;
  for(const mount of mounts){
   mount.visible=speed>.025;
   mount.scale.set(.72+speed*.28,.72+speed*.28,speed);
  }
  for(const nozzle of legs)nozzle.scale.y*=1+.4*speed;
 };
}
export const {createFieldRig}=standardRig(clips,sample,palette,prepareField);
