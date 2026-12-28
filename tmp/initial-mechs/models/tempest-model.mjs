import * as T from '../../../assets/three/three.module.min.js';
import {group,plate,piston,ivory,white,steel,dark,joint,black} from './lancer-model.mjs';

const jade=0x438b80,sea=0x72b5a1,deep=0x254e54,red=0xf36251;
const light=new T.MeshBasicMaterial({color:0x46ffff});
const flare=new T.MeshBasicMaterial({color:0xff7859});
export const clips=['Hover','Boost','Rifle','Salvo'];
export const seconds=[3,2,1.6,1.32];
const tau=Math.PI*2;
function launcher(parent,side){
 const mount=group(parent,'PodPivot'+side,side*1.68,2.24,-.88);
 piston(mount,joint,[0,-1.24,0],[0,0,0],.27);
 plate(mount,steel,0,-.63,0,.6,.45,.62);
 const rack=group(mount,'Launcher'+side);
 plate(rack,dark,0,0,-.15,1.68,1.32,1.86,.2);
 plate(rack,jade,0,0,-.25,1.78,1.36,1.35,.2);
 plate(rack,ivory,0,.09,-.35,1.84,1.07,.95,.17);
 plate(rack,white,0,.61,.12,1.53,.18,1.56,.07);
 plate(rack,red,0,.715,.19,.58,.06,.51,.025);
 plate(rack,ivory,0,0,.69,1.72,1.38,.36,.16);
 plate(rack,black,0,0,.88,1.58,1.17,.12,.12);
 plate(rack,joint,0,0,-1.13,1.46,1,.18,.11);
 for(let row=-1;row<=1;row++)plate(rack,steel,0,.24*row,-1.24,1.11,.09,.1,.03);
 plate(rack,red,side*.93,.1,-.31,.045,.54,.15,.02).rotation.x=.4;
 const tubes=[];
 for(let i=0;i<6;i++){
  const port=group(rack,'Tube'+side+'_'+i,(i%3-1)*.47,i<3?.25:-.25,.96);
  plate(port,red,0,0,0,.394,.39,.13,.04);
  plate(port,0x9e3738,0,0,.077,.052,.385,.025,.01).rotation.z=-.69;
  tubes.push(port);
 }
 return {rack,tubes};
}
function thruster(parent,side,small){
 const motor=group(parent,(small?'Inner':'Outer')+'Jet'+side,side*(small?.94:2.52),small?-.94:-1.15,-.86);
 motor.rotation.z=side*(small?.1:.31);
 motor.rotation.x=-.28;
 if(small)motor.scale.setScalar(.67);
 piston(motor,dark,[0,.76,0],[0,-.81,0],.41);
 plate(motor,jade,0,.02,0,.94,1.26,.98,.15,.85);
 plate(motor,white,side*.46,.08,0,.18,1.45,.95,.07);
 plate(motor,red,0,-.15,.48,.57,.13,.12,.04).rotation.z=side*.21;
 piston(motor,steel,[0,-.65,0],[0,-.91,0],.435);
 piston(motor,black,[0,-.92,0],[0,-.97,0],.36);
 piston(motor,light,[0,-.97,0],[0,-1,0],.27);
 if(!small){
  const wing=group(motor,'Stabilizer'+side,side*.42,.33,-.05);
  wing.rotation.z=-side*.74;
  plate(wing,ivory,side*.5,0,0,1.1,.38,.62,.075);
  plate(wing,red,side*.97,0,0,.31,.39,.63,.07);
 }
 return group(motor,(small?'InnerExhaust':'OuterExhaust')+side,0,-1,0);
}
function rifle(hand){
 const gun=group(hand,'Receiver',0,.37,.03);
 plate(gun,joint,0,0,.47,.65,.63,2.16,.09);
 plate(gun,ivory,0,.17,.37,.68,.31,1.86,.06);
 plate(gun,steel,0,.53,.37,.54,.54,.61,.08);
 plate(gun,black,0,.54,.7,.46,.4,.08,.05);
 plate(gun,light,0,.54,.76,.3,.21,.04,.03);
 const slide=group(gun,'RifleSlide',0,0,.96);
 plate(slide,dark,0,-.16,.68,.73,.62,1.6,.1);
 plate(slide,ivory,0,.04,.68,.81,.67,1.58,.09);
 plate(slide,sea,0,0,1.48,.84,.82,.32,.1);
 plate(slide,black,0,0,1.67,.61,.6,.12,.08);
 plate(slide,light,0,0,1.75,.22,.41,.04,.025);
 for(let i=0;i<3;i++)plate(slide,red,-.42,.04,.3+i*.27,.065,.34,.11,.02).rotation.x=-.38;
 return {slide,muzzle:group(slide,'Muzzle',0,0,1.79)};
}
export function makeTempest(){
 const root=new T.Group();root.name='Tempest';
 root.scale.set(.90,1,1.06);
 const hips=group(root,'Pelvis',0,0,0);
 const chest=group(hips,'Torso',0,.96,0);
 const pods=[],jets=[],legs=[];
 let weapon;
 plate(hips,dark,0,0,0,1.78,.82,1.11,.18);
 plate(hips,ivory,0,0,.5,1.08,.86,.72,.13,.6,-.16);
 plate(hips,red,0,.19,.87,.46,.12,.06,.02);
 plate(chest,joint,0,0,0,2.05,1.23,1.24,.24,.77);
 plate(chest,white,0,.16,.41,1.94,.88,1.15,.18,.58,-.13);
 plate(chest,dark,0,-.23,.85,.9,.59,.46,.09,.61);
 plate(chest,red,0,0,1.09,.51,.21,.07,.04);
 plate(chest,deep,0,.17,-.85,1.92,1.66,.76,.19);
 plate(chest,dark,0,.2,-1.27,.89,1.37,.3,.09);
 for(let i=-1;i<=1;i++)plate(chest,sea,0,.18+i*.31,-1.45,.61,.11,.12,.04);
 const head=group(chest,'Helmet',0,1.02,.31);
 plate(head,joint,0,0,0,1.03,.88,1.04,.18,.67,-.09);
 plate(head,deep,0,-.09,.46,.88,.51,.52,.1,.75,-.06);
 plate(head,light,0,.015,.75,.65,.185,.065,.04);
 plate(head,red,0,.36,.17,1.01,.49,1.2,.15,.64,-.11);
 plate(head,0xff9971,0,.59,.08,.24,.12,.93,.035,.73,-.095);
 for(const s of [-1,1]){
  const horn=group(head,'Crest'+s,s*.33,.45,.16);
  horn.rotation.set(.48,-s*.55,0);
  plate(horn,ivory,0,0,-.63,.08,.08,1.44,.026,3.9);
  plate(head,white,s*.58,.12,-.26,.13,.12,1.2,.04,3,-.15).rotation.y=-s*.46;
  plate(chest,jade,s*.8,.23,.62,.77,.59,.86,.11,.74,-.15);
  plate(chest,black,s*.8,.04,1.04,.53,.26,.1,.05);
  plate(chest,light,s*.8,.05,1.11,.36,.095,.04,.02);
  piston(chest,joint,[s*.5,.17,-.83],[s*1.7,1.21,-.88],.26);
  pods.push(launcher(chest,s));
  const shoulder=group(chest,'Shoulder'+s,s*1.57,.52,0);
  shoulder.rotation.z=s*.31;
  plate(shoulder,jade,0,0,0,1.37,1.04,1.37,.22,.84);
  plate(shoulder,ivory,0,.17,0,1.19,1.13,1.44,.22,.85,-.07);
  plate(shoulder,deep,0,-.11,.69,.81,.62,.13,.08);
  plate(shoulder,red,0,-.18,.79,.26,.42,.14,.045);
  plate(shoulder,deep,s*.66,0,.04,.26,.87,.87,.1);
  plate(shoulder,light,s*.805,0,.09,.05,.42,.21,.02).rotation.x=.29;
  const arm=group(shoulder,'Elbow'+s,0,-.95,0);
  piston(arm,joint,[0,.8,0],[0,-.58,0],.36);
  plate(arm,steel,0,.13,0,.8,.4,.81,.07);
  plate(arm,jade,0,-.56,0,.95,.99,.91,.15);
  plate(arm,ivory,0,-.67,.19,1.01,1.08,.86,.17,.91);
  for(const z of [0,.23])plate(arm,red,s*.514,-.69,z,.066,.49,.12,.03).rotation.x=.29;
  const fist=group(arm,'Fist'+s,0,-1.37,.18);
  plate(fist,joint,0,0,0,.77,.76,.77,.15);
  for(let j=-1;j<=1;j++)plate(fist,steel,-.2,j*.21,.33,.43,.17,.24,.04);
  if(s===1){
   shoulder.rotation.z=.1;arm.rotation.x=-1.32;
   fist.rotation.set(1.32,0,-.1);
   weapon=rifle(fist);
  }else arm.rotation.x=-.52;
  const wing=group(chest,'Wing'+s,s*2,.09,-.94);
  wing.rotation.z=s*.26;
  plate(wing,jade,s*.55,0,0,1.67,.36,.8);
  plate(wing,ivory,s*.55,.21,0,1.66,.2,.78);
  plate(wing,red,s*1.36,.08,0,.3,.45,.8);
  plate(hips,jade,s*.89,.02,.1,.64,.8,1.14,.13,.8,-.15).rotation.z=s*.35;
  plate(hips,light,s*.9,.02,.71,.23,.38,.06,.03);
  const leg=group(hips,'Hip'+s,s*.73,-.28,0);
  plate(leg,ivory,0,-.48,0,.94,1.04,.91,.18,.88);
  const knee=group(leg,'Knee'+s,0,-1,.03);
  plate(knee,joint,0,0,.15,.94,.84,.95,.15);
  plate(knee,red,0,0,.66,.41,.64,.19,.08);
  plate(knee,ivory,0,-.71,-.02,.86,1.32,.99,.14,.73,.06);
  plate(knee,jade,s*.39,-.56,-.14,.26,.81,.91,.08);
  const foot=group(knee,'Ankle'+s,0,-1.41,0);
  plate(foot,joint,0,-.29,0,.54,.91,.66,.1,.87);
  plate(foot,white,0,-.15,.24,.52,.62,.46,.08,.78);
  legs.push({leg,knee,foot,s});
  piston(hips,dark,[s*.72,-.4,-.55],[s*2.48,-1.08,-.86],.22);
  jets.push(thruster(hips,s,false),thruster(hips,s,true));
 }
 return {root,hips,chest,pods,jets,legs,...weapon};
}
export function poseTempest(model,clip,t){
 const {hips,chest,legs,pods,slide}=model;
 const boost=clip===1?Math.sin(t*Math.PI)**2:0;
 const burst=clip===2?Math.max(0,1-Math.abs(t-.4)*10):0;
 const volley=clip===3?Math.min(1,t*5,(1-t)*5):0;
 hips.position.y=.085*Math.sin(t*tau)+boost*.23;
 chest.rotation.x=.17*boost-.1*burst;
 slide.position.z=.96-.24*burst;
 for(const {leg,knee,foot,s} of legs){
  leg.rotation.set(-.47+s*.09+boost*.32,0,s*.14);
  knee.rotation.x=.94+boost*.24;
  foot.rotation.x=.13;
 }
 for(const [i,{rack}] of pods.entries()){
  const kick=volley*Math.max(0,Math.cos((t-.26-i*.042)*tau*12));
  rack.rotation.x=-.37*volley;
  rack.position.z=-kick*.14;
 }
 return {boost,burst,volley};
}

export function tempestRenderer(model=makeTempest()){
 const ports=Array.from({length:12},(_,i)=>model.pods[i%2].tubes[i>>1]);
 return {type:'tempest',model,pose:poseTempest,project(camera){
  const muzzle=model.muzzle.getWorldPosition(new T.Vector3()).project(camera);
  muzzle.ports=ports.map(port=>port.getWorldPosition(new T.Vector3()).project(camera));
  return muzzle;
 }};
}
