import * as T from '../assets/three/three.module.min.js';
import {group,plate as box,ivory,white,rose,steel,dark,joint,black} from './lancer-model.mjs';

const V=T.Vector3,down=new V(0,-1,0);
const light=color=>new T.MeshBasicMaterial({color});
const blue=light(0x26baff),rim=light(0x216dd1),ice=light(0xe3ffff);
function plume(parent,color,length,radius){
 const m=new T.Mesh(new T.ConeGeometry(radius,length,5),color);
 m.rotation.x=Math.PI/2;
 m.position.z=length/2;
 parent.add(m);
 return m;
}

// Local +Z points down the barrel. Both wrists are solved in chest space.
export function makeWarden(){
 const root=new T.Group(),hips=group(root,'Pelvis'),chest=group(hips,'Hull',0,.87,0);
 box(hips,joint,0,.08,0,1.42,.77,1.03,.16);
 box(hips,ivory,0,-.05,.48,.87,.73,.53,.13,.68,-.15);
 box(chest,dark,0,-.24,0,1.74,1.03,1.28,.2,.7);
 box(chest,ivory,0,.17,.18,1.98,1.12,1.61,.25,.81,-.14);
 box(chest,joint,0,-.2,.91,1.08,.5,.37,.09,.74,-.05);
 box(chest,rim,0,-.12,1.11,.58,.14,.05);
 box(chest,dark,0,.48,-.85,1.56,1.41,.6,.14);
 const head=group(chest,'Visor',0,1.03,.49);
 box(head,joint,0,0,0,1.08,.75,1.12,.17,.8,-.08);
 box(head,black,0,.01,.62,1.01,.55,.22,.09,.88);
 box(head,blue,0,-.025,.755,.84,.32,.07,.04,.88);
 box(head,white,0,.42,.04,1.21,.49,1.42,.12,.81,-.10);
 box(head,ivory,-.32,.85,-.32,.19,1.11,.27,.04,.67).rotation.x=-.18;
 const limbs=[];
 for(const side of [-1,1]){
  const pod=group(chest,'Vector pod',side*.94,1,-.81);
  box(pod,dark,0,0,0,1.06,.96,1.41,.2);
  box(pod,steel,0,.19,0,1.09,.69,1.45,.16);
  for(const sign of [-1,1]){
   box(pod,black,0,0,sign*.735,.83,.69,.14,.13);
   box(pod,blue,0,0,sign*.82,.56,.35,.06,.06);
  }
  const jet=group(pod,'Jet',0,0,-.85);
  jet.rotation.y=Math.PI;
  plume(jet,rim,2.25,.32);plume(jet,blue,1.51,.37);plume(jet,ice,.91,.38);
  const thigh=group(hips,'Thigh',side*.61,-.32,0);
  box(thigh,joint,0,-.53,0,.59,1.2,.66,.12);
  box(thigh,ivory,0,-.36,.11,.93,.97,1.06,.18,.78,-.18);
  const shin=group(thigh,'Shin',0,-1.05,.04);
  box(shin,joint,0,0,.04,.56,.61,.72,.12);
  box(shin,ivory,0,-.61,-.03,.79,1.12,.94,.14,.83,.11);
  box(shin,steel,0,-1.29,.04,.62,.83,.75,.11,.79,-.13);
  box(shin,dark,0,-1.63,.09,.53,.27,.56,.08);
  const shoulder=group(chest,'Pauldron',side*1.36,.32,0);
  box(shoulder,ivory,0,0,0,1.28,1.06,1.38,.22,.87,-.09);
  box(shoulder,rose,0,-.42,0,1.07,.31,1.2,.1);
  if(side<0){
   const badge=group(shoulder,'Insignia',-.54,0,.52);
   badge.rotation.y=-.78;
   box(badge,rim,0,0,0,.46,.46,.25,.02);
   box(badge,ivory,0,0,.14,.23,.21,.03);
  }
  const upper=group(chest,'Upper arm'),arm=group(chest,'Forearm'),hand=group(chest,'Grip');
  box(upper,joint,0,-.52,0,.54,1.16,.63,.13);
  box(upper,steel,0,-.8,.16,.41,.48,.56,.09);
  box(arm,ivory,0,-.4,0,.75,.86,.81,.16,.89);
  box(arm,dark,0,-.86,0,.51,.3,.55);
  box(hand,joint,0,0,0,.56,.51,.57,.1);
  for(const z of [-.16,.04,.24])box(hand,dark,side*.21,0,z,.22,.36,.16,.04);
  limbs.push({side,thigh,shin,shoulder,upper,arm,hand,pod,jet});
 }
 const gun=group(chest,'Carbine');
 box(gun,black,0,.02,0,.29,.81,.37);
 box(gun,dark,0,.51,.55,.64,.65,2.13,.1);
 box(gun,steel,0,.78,.56,.66,.23,1.84,.06);
 box(gun,black,0,.49,1.64,.47,.47,.07,.04);
 for(const s of [-1,1])for(const z of [.77,1.15])box(gun,blue,s*.331,.49,z,.04,.37,.26,.03);
 const flash=group(gun,'Muzzle',0,.49,1.69);
 plume(flash,light(0xff7c18),1.24,.31);
 plume(flash,light(0xffdf65),.84,.39);
 plume(flash,ice,.61,.41);
 for(let i=0;i<6;i++){
  const spark=group(flash,'Spark',0,0,.19);
  spark.rotation.set(0,.93,i*Math.PI/3,'ZXY');
  plume(spark,light(0xffae28),.63,.11);
 }
 return {root,hips,chest,head,limbs,gun,flash};
}

function link(part,a,b){
 const axis=b.clone().sub(a);
 part.position.copy(a);
 part.scale.y=axis.length();
 part.quaternion.setFromUnitVectors(down,axis.normalize());
}
export function poseWarden(m,{boost,aim,kick,fire},t){
 const {hips,chest,gun,flash}=m;
 hips.position.set(0,.11+Math.sin(t*2.6)*.088,boost*.59-kick*.16);
 hips.rotation.x=boost*.61-kick*.27;
 chest.rotation.x=.08+boost*.28+aim*.065-kick*.14;
 m.head.rotation.x=-.09-boost*.85+kick*.21;
 m.head.position.z=.49+boost*.35;
 gun.position.set(1.53-.98*aim,-1.64+aim*1.72+boost*1.09,.98+aim*.57+boost*.85-kick*.24);
 gun.rotation.x=.29*(1-aim)-chest.rotation.x-hips.rotation.x-kick*.23;
 flash.visible=fire>.01;
 flash.scale.setScalar(fire*(1+.09*Math.sin(t*24)));
 for(const {side,thigh,shin,shoulder,upper,arm,hand,pod,jet} of m.limbs){
  thigh.rotation.set(-.35+side*.16+boost*.59-kick*.45,0,side*.25);
  shin.rotation.x=.94-boost*.79-kick*.28;
  pod.position.y=1-boost*.49;
  pod.rotation.x=-.23-boost*.73;
  jet.scale.setScalar((.22+boost*.86)*(.95+.08*Math.sin(t*22+side)));
  shoulder.rotation.z=side*(.21-.12*aim);
  const wrist=new V(0,0,0);
  if(side<0)wrist.set(-.22,.035,.79);
  wrist.applyQuaternion(gun.quaternion).add(gun.position);
  if(side<0)wrist.lerp(new V(-1.88,-1.78,.31-boost*.45),1-aim);
  // Swing the support elbow forward as the wrist reaches the foregrip.
  const elbow=new V(side*(1.65-.52*aim),-.91+.74*aim+.14*boost,.14+.51*aim+.58*boost);
  if(side<0)elbow.lerp(new V(-.82,-.23,1.32-kick*.15),aim);
  link(upper,shoulder.position,elbow);
  link(arm,elbow,wrist);
  hand.position.copy(wrist);
  hand.rotation.x=gun.rotation.x*(side<0?aim:1);
 }
}
