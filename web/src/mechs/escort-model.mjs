import * as T from '../../../assets/three/three.module.min.js';
import {group,plate,piston,ivory,white,rose,steel,dark,joint,black,gold} from './lancer-model.mjs';

// The forearm pivots at the elbow. The grip, trigger hand and muzzle share a frame.
function makeRifle(hand,glow){
 const gun=group(hand,'Rifle',0,-1.02,.08);
 gun.rotation.x=Math.PI/2;
 plate(gun,black,0,.04,0,.32,1.04,.34,.05);
 for(const y of [-.12,.09])plate(gun,steel,-.15,y,.06,.59,.18,.54,.045);
 plate(gun,ivory,-.48,-.03,.02,.27,.57,.64,.055);
 plate(gun,joint,0,.59,.36,.56,.58,1.9,.09);
 plate(gun,dark,0,.54,-.81,.42,.42,.65,.06);
 plate(gun,black,0,.54,-1.12,.49,.53,.19,.06);
 plate(gun,steel,0,-.13,.91,.42,1.12,.52,.07).rotation.x=-.25;
 plate(gun,ivory,0,.63,1.39,.63,.52,1.48,.09,.83);
 plate(gun,black,0,1,.53,.34,.32,.8,.065);
 plate(gun,glow,0,1,.95,.25,.19,.05,.03);
 for(const side of [-1,1])plate(gun,glow,side*.316,.63,1.34,.05,.15,.72,.025);
 piston(gun,joint,[0,.55,2],[0,.55,3.03],.16);
 plate(gun,dark,0,.55,3,.46,.48,.64,.065);
 plate(gun,black,0,.55,3.34,.38,.4,.09,.05);
 plate(gun,glow,0,.55,3.4,.18,.18,.035,.03);
 return group(gun,'Muzzle',0,.55,3.42);
}

// +Z is forward. Pair the limbs around the pelvis; the far arm carries the shield.
export function makeEscort(type){
 const heavy=type==='shield',fast=type==='scout';
 const root=new T.Group(),hips=group(root,'Pelvis',0,1.84,0);
 const chest=group(hips,'Hull',0,.82,0);
 const glow=new T.MeshStandardMaterial({emissive:0x158aff});
 const hot=new T.MeshBasicMaterial({color:0xffac25});
 const width=heavy?2.24:fast?1.42:1.85;
 plate(hips,joint,0,0,0,width*.82,.8,1.08,.18);
 plate(hips,rose,0,.04,.39,width*.73,.66,.69,.12,.74,-.13);
 plate(chest,dark,0,-.16,0,width,1.1,1.36,.24,.72);
 plate(chest,ivory,0,.1,.19,width,1.06,1.55,.23,.8,-.1);
 plate(chest,steel,0,-.32,.86,width*.58,.42,.47,.09,.69,-.08);
 const head=group(chest,'Sensor',0,.83,.38);
 plate(head,black,0,0,.04,fast ? .81:1.05,.7,1.19,.14,.8,-.08);
 plate(head,glow,0,-.03,.65,fast ? .6:.8,.34,.11,.04,.86);
 plate(head,white,0,.37,.02,fast ? .98:1.2,.48,1.46,.11,.81,-.17);
 if(type==='line')plate(head,ivory,-.33,.88,-.34,.18,1.18,.22,.04,.68).rotation.x=-.28;
 const legs=[],arms=[];
 let muzzle;
 for(const side of [-1,1]){
  const leg=group(hips,'Thigh',side*width*.35,-.54,0);
  leg.rotation.z=side*.31;
  plate(leg,ivory,0,-.28,.15,fast ? .51:.79,.86,1,.14,.81,-.21);
  plate(leg,joint,0,-.72,.17,.5,.52,.67,.11);
  const shin=group(leg,'Boot',0,-.86,.14);
  plate(shin,ivory,0,-.5,0,fast ? .48:.73,1.16,.85,.13,.8,.05).userData.paintLevel=type==='line'?0:2;
  plate(shin,steel,0,-1.16,-.08,fast ? .38:.58,.75,.63,.1,.76,-.1);
  plate(shin,dark,0,-1.53,-.07,fast ? .32:.49,.21,.53,.05);
  plate(shin,black,0,.02,.38,.42,.52,.24,.07);
  plate(shin,heavy?hot:glow,0,.02,.52,.24,.37,.08,.035);
  if(fast||heavy){
   plate(shin,dark,side*.29,-.32,-.31,.52,.96,.65,.12);
   plate(shin,fast?hot:glow,side*.29,-.82,-.31,.34,.09,.45,.04);
  }
  legs.push({leg,shin,side});
  const pod=group(chest,'Booster',side*width*.49,fast ? .62:1.05,-.72);
  pod.rotation.x=-.18;
  plate(pod,dark,0,0,0,fast ? .78:.96,.94,1.13,.18);
  plate(pod,steel,0,.13,0,fast ? .84:1,.77,1.19,.15).userData.paintLevel=1;
  for(const end of [-1,1]){
   plate(pod,black,0,0,end*.6,.76,.6,.12,.1);
   plate(pod,fast?hot:glow,0,0,end*.68,.5,.32,.06,.065);
  }
  if(fast){
   const fin=group(head,'Swept fin',side*.42,.47,-.17);
   fin.rotation.x=.76;
   fin.rotation.y=-side*.3;
   plate(fin,white,0,0,-.65,.19,.38,1.68,.06,1.3,-.08);
  }
  const arm=group(chest,'Arm',side*(width/2+.37),.38,0);
  const span=fast ? .78:heavy?1.39:1.16;
  plate(arm,joint,0,-.45,0,.54,1.23,.63,.14);
  plate(arm,ivory,0,0,.05,span,span*.74,span*1.09,.21,.82,-.09).userData.shoulder=true;
  plate(arm,rose,0,-span*.31,.05,span*.91,.32,span,.08);
  if(heavy){
   plate(arm,white,0,.35,.18,1.03,.45,1.29,.13,.86);
   plate(arm,dark,side*.69,.02,0,.1,.52,.76,.08);
   for(const z of [-.15,.15])plate(arm,hot,side*.75,.02,z,.06,.31,.115,.02);
  }
  if(type==='line')plate(arm,glow,side*span*.51,0,.05,.06,.29,.42,.03);
  piston(arm,heavy?gold:steel,[0,-.43,.23],[0,-1.1,.24],.14);
  const hand=group(arm,'Gauntlet',0,-1.16,0);
  plate(hand,ivory,0,-.16,0,span*.66,.87,span*.72,.13,.86);
  plate(hand,dark,0,-.71,.09,span*.5,.46,.52,.09);
  arms.push({arm,hand,side});
  if(heavy&&side===1){
   const shield=group(hand,'Bulwark',.28,.1,.67);
   plate(shield,ivory,0,0,0,2.05,4.0,.57,.27,.95);
   plate(shield,dark,0,0,.27,1.83,3.48,.23,.22);
   plate(shield,steel,0,0,.38,1.52,3.21,.16,.16).userData.paintLevel=2;
   // Reinforce the rim, keep the illuminated spine recessed between the rails.
   plate(shield,joint,0,.04,.47,.58,2.52,.16,.11);
   plate(shield,glow,0,.04,.57,.24,1.85,.07,.045);
   for(const sign of [-1,1]){
    plate(shield,ivory,0,sign*1.64,.38,1.79,.55,.39,.13);
    plate(shield,rose,sign*.76,0,.47,.23,2.65,.24,.065);
    plate(shield,dark,sign*.94,.73,.12,.25,.72,.68,.055);
   }
   plate(shield,white,0,1.47,.57,.86,.23,.12,.04).userData.paintLevel=1;
   muzzle=group(shield,'Contact',0,0,.62);
  }else if(fast){
   const blade=group(hand,'Blade',0,-.71,.22);
   plate(blade,joint,0,0,.14,.36,.45,.68,.06);
   plate(blade,glow,0,0,1.45,.33,.56,2.18,.06,.06);
   plate(blade,new T.MeshBasicMaterial({color:0xe6fbff}),0,0,1.43,.345,.16,2.04,.035,.06);
   if(side<0)muzzle=group(blade,'Tip',0,0,2.54);
  }else if(type==='line'&&side===-1){
   muzzle=makeRifle(hand,glow);
  }
 }
 return {root,hips,chest,glow,legs,arms,muzzle,type};
}

export function poseEscort(model,clip,t,aiming){
 const {hips,legs,arms,type}=model;
 const flight=clip===1?Math.sin(t*Math.PI):0;
 const impact=clip===3?Math.max(0,1-(t-.22)*6):0;
 hips.rotation.y=aiming?0:type==='line' ? -.08 : -.31;
 hips.rotation.x=.13*flight;
 hips.position.y=2.07+.19*flight;
 for(const {leg,shin,side} of legs){
  leg.rotation.x=-.23+side*.09+flight*.28;
  shin.rotation.x=.86+flight*.26;
 }
 for(const {arm,hand,side} of arms){
  if(type==='line'&&side===-1){
   arm.rotation.z=0;
   arm.rotation.x=-.31;
   hand.rotation.set(-Math.PI/2+.31+(aiming?0:.02)-impact*.09,0,0,'YXZ');
   hand.rotation.y=aiming?0:.49;
   hand.position.z=.44-impact*.27;
   continue;
  }
  const equipped=side===1&&type==='shield';
  arm.rotation.z=side*(equipped ? .29:type==='scout' ? .55:.31);
  arm.rotation.x=equipped?-.48:.23+flight*.38;
  hand.rotation.x=equipped ? .48:type==='scout' ? .66:-.47;
  hand.rotation.y=type==='scout'?side*.14:0;
  hand.position.z=equipped?(aiming ? .61:.23)-impact*.34:0;
 }
}
