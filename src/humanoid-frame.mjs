import * as T from '../assets/three/three.module.min.js';
import {group,plate as box,piston,steel,dark,joint,black,rose,ivory,gold} from './lancer-model.mjs';

export const frames=[
 {id:'A',name:'표준형',span:1.28,core:1,hip:.59,bulk:1,arm:1,leg:1},
 {id:'B',name:'슬림형',span:1.12,core:.84,hip:.50,bulk:.81,arm:1.07,leg:1.12},
 {id:'C',name:'중장갑 대응형',span:1.53,core:1.17,hip:.72,bulk:1.24,arm:1.06,leg:.98}
];
const V=T.Vector3, down=new V(0,-1,0);
const cyan=new T.MeshBasicMaterial({color:0x56e4ff});
function hinge(parent,r){
 piston(parent,black,[-r,0,0],[r,0,0],r);
 for(const s of [-1,1]){
  piston(parent,steel,[s*r,0,0],[s*r*1.12,0,0],r*.78);
  piston(parent,gold,[s*r*1.12,0,0],[s*r*1.15,0,0],r*.38);
 }
}
// The pivot is at the proximal joint. Never scale a posed bone.
function link(node,length,r,side,lower){
 box(node,joint,0,-length*.5,0,r*1.45,length*.86,r*1.45,.09);
 box(node,lower?steel:dark,0,-length*.45,0,r*2,length*.56,r*1.94,.12,.84);
 box(node,lower?ivory:rose,0,-length*.41,r*.79,r*1.34,length*.43,r*.55,.065,.76);
 box(node,black,0,-length*.72,0,r*1.83,.12,r*1.82,.05);
 piston(node,gold,[side*r*.82,-length*.24,-r*.56],[side*r*.82,-length*.87,-r*.56],.048);
 piston(node,black,[side*r*.82,-length*.24,-r*.56],[side*r*.82,-length*.52,-r*.56],.073);
}
export function makeFrame(p){
 const root=new T.Group(),hips=group(root,'Pelvis'),chest=group(hips,'Chest',0,1.05,0);
 const head=group(chest,'Head',0,1.01,.19), limbs=[];
 const b=p.bulk,w=p.core;
 box(hips,joint,0,0,0,p.hip*2+.12,.55,.83,.14);
 box(hips,steel,0,-.03,.35,.67*w,.59,.48,.12,.65,-.08);
 for(let i=0;i<3;i++)box(hips,i===1?steel:dark,0,.32+.17*i,0,.83*w,.17,.69,.06);
 box(chest,joint,0,.09,0,1.66*w,.98,1.04,.17,.72,-.10);
 box(chest,steel,0,.32,.23,1.7*w,.55,.85,.14,.8,-.08);
 box(chest,black,0,.07,.59,.84*w,.37,.23,.07,.78);
 box(chest,cyan,0,.12,.711,.49*w,.072,.03);
 box(chest,dark,0,.25,-.61,1.18*w,1.13,.48,.14);
 for(let i=0;i<4;i++)box(chest,black,0,.57-i*.19,-.87,.67*w,.10,.09,.02);
 box(head,black,0,-.27,0,.53,.59,.49);
 box(head,dark,0,.02,0,.91,.65,.91,.14,.79);
 box(head,ivory,0,.27,0,.98,.31,1.03,.10,.84,-.04);
 box(head,black,0,0,.46,.8,.34,.17,.06);
 box(head,cyan,0,0,.56,.56,.14,.045,.02);
 box(head,steel,0,.54,-.26,.14,.51,.21,.03).rotation.x=-.22;
 const gun=group(chest,'Rifle');
 box(gun,black,0,.31,.22,.48,.48,1.43,.07);
 box(gun,steel,0,.48,.23,.53,.24,1.36,.06);
 box(gun,dark,0,.31,1.15,.36,.35,.7,.045);
 box(gun,black,0,.31,1.51,.43,.44,.26,.04);
 box(gun,cyan,0,.31,1.65,.17,.16,.04);
 box(gun,black,0,.02,0,.18,.56,.21);
 box(gun,black,-.24,.1,.54,.54,.21,.27);
 const grips=[group(gun,'Support',-.46,.03,.54),group(gun,'Grip')];
 const muzzle=group(gun,'Muzzle',0,.31,1.68);
 for(const s of [-1,1]){
  const shoulder=group(chest,'Shoulder',s*p.span,.33,0);
  piston(chest,joint,[0,.33,0],[s*p.span,.33,0],.25*b);
  hinge(shoulder,.37*b);
  box(shoulder,steel,0,.15,0,.83*b,.55*b,.84*b,.14);
  box(shoulder,ivory,0,.26,.32*b,.66*b,.26,.37*b,.07);
  box(shoulder,black,0,.06,.44*b,.45*b,.22,.1,.04);
  box(shoulder,cyan,0,.06,.5*b,.22,.08,.03);
  box(chest,steel,s*.68*w,.52,-.63,.44*b,.84,.65,.09);
  box(chest,cyan,s*.68*w,.64,-.97,.25,.12,.04);
  const a=1.29*p.arm,f=1.19*p.arm;
  const upper=group(shoulder,'Upper'),fore=group(upper,'Elbow',0,-a,0),hand=group(fore,'Wrist',0,-f,0);
  link(upper,a,.23*b,s,false);hinge(fore,.239*b);link(fore,f,.29*b,s,true);
  box(hand,joint,0,-.03,0,.53*b,.5*b,.55*b,.09);
  for(let i=-1;i<=1;i++)box(hand,steel,s*.12*b,-.075*b,i*.17*b,.4*b,.31*b,.14*b,.04);
  box(hand,dark,-s*.19*b,.03,.16,.25,.26,.28,.05);
  const thigh=group(hips,'Hip',s*p.hip,-.16,0);
  const shin=group(thigh,'Knee',0,-1.32*p.leg,0),foot=group(shin,'Ankle',0,-1.46*p.leg,0);
  hinge(thigh,.28*b);link(thigh,1.32*p.leg,.33*b,s,false);
  hinge(shin,.29*b);link(shin,1.46*p.leg,.32*b,s,true);
  box(shin,steel,0,-.01,.29*b,.46*b,.46,.19,.08,.81);
  hinge(foot,.20*b);
  box(foot,dark,0,-.19,.10,.51*b,.46,.79,.09,.74,-.09);
  box(foot,steel,0,-.29,.42,.42*b,.32,.4,.07,.73,-.10);
  limbs.push({s,shoulder,upper,fore,hand,a,f,thigh,shin,foot});
 }
 return {root,hips,chest,head,limbs,gun,grips,muzzle,p};
}

// Intersect the two reach spheres and choose the elbow on the outward side.
function reach(l,target){
 const {s,a,f,upper,fore,shoulder}=l;
 const axis=target.clone().sub(shoulder.position),d=axis.length();
 if(d>a+f||d<=Math.abs(a-f))throw RangeError('손잡이가 가동 범위를 벗어났습니다');
 axis.normalize();
 const along=(a*a-f*f+d*d)/(2*d);
 const bend=new V(s*.66,-1,-.74);
 bend.addScaledVector(axis,-bend.dot(axis)).normalize();
 const elbow=axis.clone().multiplyScalar(along).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along)));
 upper.quaternion.setFromUnitVectors(down,elbow.clone().normalize());
 const distal=axis.multiplyScalar(d).sub(elbow).normalize().applyQuaternion(upper.quaternion.clone().invert());
 fore.quaternion.setFromUnitVectors(down,distal);
}
export function poseFrame(m,hover,aim){
 const {hips,chest,head,gun,p}=m;
 hips.position.y=.12*hover;
 chest.rotation.x=.075*hover;
 head.rotation.x=-chest.rotation.x;
 gun.visible=aim>0;
 gun.position.set(.59,-.31,1.26);
 for(const l of m.limbs){
  const {s,thigh,shin,foot,hand,fore,upper}=l;
  thigh.rotation.set(-.12+hover*(-.29+s*.14),0,s*.15);
  shin.rotation.x=.21+hover*(.64-s*.12);
  foot.rotation.x=-.09+hover*.52;
  const target=new V(s*(p.span+.33),.33-(l.a+l.f)*.924,.34+.19*hover);
  target.lerp(m.grips[s<0?0:1].position.clone().add(gun.position),aim);
  reach(l,target);
  if(s>0)gun.position.copy(target);
  hand.quaternion.copy(upper.quaternion).multiply(fore.quaternion).invert();
 }
 m.root.updateMatrixWorld(true);
}
