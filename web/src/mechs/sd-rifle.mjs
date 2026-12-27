// Flint's barrel points down local +Z. All anchors below use the grip as origin.
// Solve in waist space, then bake local rotations into the private SD-02 clip.
import {Euler,MathUtils,Quaternion as Q,Vector3 as V} from '../../../assets/three/three.module.min.js';
import {burst,pulse} from './red-motion.mjs';
import {bodies,movement,frameMotion,legStance} from './sd-frame-motion.mjs';
import {applyFlightPose} from './sd-flight.mjs';
import {clips as rifleClips,sample as flint} from '../../../mechs/37-flint/05-motion/motion.mjs';

export {rifleClips};
export const defaultRifle='hybrid';
const {lerp,degToRad:rad}=MathUtils;
const turn=(x,y,z=0)=>new Q().setFromEuler(new Euler(rad(x),rad(y),rad(z),'YXZ'));
const align=(link,dir)=>new Q().setFromUnitVectors(link.clone().normalize(),dir.clone().normalize());
const sizes={
 light:{hold:[-12,3,20],seat:25,palm:4},
 standard:{hold:[-14,4,23],seat:27,palm:5},
 heavy:{hold:[-16,4,29],seat:30,palm:6.6}
};

export function chain(links,side,pole=[.64,-1,-.55]){
 const [shoulder,upper,lower,cuff]=['shoulder','elbow','wrist','grip'].map(k=>links[k+side]);
 const sign=side==='L'?-1:1;
 const a=upper.length(),b=lower.length()+(side==='R'?cuff.length():0);
 const max=a+b-.35;
 return {shoulder,max,cuff:cuff.length(),place(target,orientation,write,handle){
  const dir=target.clone().sub(shoulder);
  const d=dir.length();
  if(d>max+.01||d<=Math.abs(a-b))throw Error('소총 파지 거리 초과 · '+side+' '+d.toFixed(2));
  dir.normalize();
  const along=(a*a+d*d-b*b)/(2*d);
  const bend=new V(sign*pole[0],pole[1],pole[2]);
  bend.addScaledVector(dir,-bend.dot(dir)).normalize().multiplyScalar(Math.sqrt(a*a-along*along)).addScaledVector(dir,along);
  const reach=dir.multiplyScalar(d).sub(bend);
  const up=align(upper,bend),fore=align(lower,reach),wrist=align(cuff,handle??reach);
  write('shoulder'+side,up);
  write('elbow'+side,up.invert().multiply(fore));
  write('wrist'+side,fore.invert().multiply(wrist));
  write('grip'+side,wrist.invert().multiply(orientation));
 }};
}

// If the support palm is out of reach, move the whole rifle inwards.
// Both hands stay locked to their own contact point, even during recoil.
export function constrain(grip,delta,left,right){
 const v=new V();
 for(let i=0;i<12;i++){
  const error=v.copy(grip).add(delta).sub(right.shoulder).length()-right.max;
  if(error>0)grip.addScaledVector(v.normalize(),-error);
  const excess=v.copy(grip).sub(left.shoulder).length()-left.max;
  if(excess>0)grip.addScaledVector(v.normalize(),-excess);
  if(error<.001&&excess<.001)break;
 }
}

// Aim from the trigger hand. Keeping the cuff below the breech prevents
// the gauntlet from swallowing the stock when the barrel is depressed.
export const gripOffset=(left,gun,handle=[0,.64,.77])=>new V(...handle).normalize().multiplyScalar(left.cuff).applyQuaternion(gun);

export function rifleSolver(links,frame,variant=defaultRifle,shots=rifleClips.attack.shots,carry){
 if(!['A','B','C','D',defaultRifle].includes(variant))throw Error('미등록 소총 파지 시안');
 // Optional two-hand display pose. Keep the existing travel and attack poses independent.
 const ctx={variant,shots,size:sizes[frame],carry,left:chain(links,'L',carry?.pole),right:chain(links,'R',carry?.pole)};
 return (id,t,read,write)=>pose(ctx,id,t,read,write);
}

function pose(ctx,id,t,read,write){
 const {variant,left,right,size,shots}=ctx;
 const hybrid=variant===defaultRifle;
 const changing=hybrid&&id==='attack';
 const two=changing||variant==='C'||variant==='D',high=variant==='D',low=hybrid||variant==='B';
 const {speed,stop:brake,wave}=movement(id,t);
 const aim=id==='attack'?pulse(t,0,.205,.7,1):0;
 const kick=id==='attack'?burst(t,shots):0;
 const flinch=id==='hit'?pulse(t,.2,.28,.32,.85):0;
 const hull=read('Hull'),old=read('waist'),head=old.clone().multiply(read('neck'));
 // Bring the support shoulder forward before extending the barrel.
 const lift=changing?pulse(t,0,.19,.71,1):aim;
 const swivel=two?lerp(ctx.carry?.swivel??(changing?3:high?-13:-52),-71,lift):lerp(3,8,aim);
 const waist=turn(1+speed*3-4*aim,swivel+flinch*8);
 write('waist',waist);
 const inv=waist.clone().invert();
 write('neck',inv.clone().multiply(head));
 hull.invert();
 const recoil=kick*(two?1.45:1.55);
 if(two){
  const ready=turn((ctx.carry?.pitch??(high?-11:8))+speed*3-brake*4+wave*.7-12*flinch,(ctx.carry?.yaw??(high?82:84))+speed*2,ctx.carry?.roll??0);
  // Interpolate toward the *final* shoulder line. Using the turning
  // waist a second time swings the barrel away mid-raise and snaps the elbow.
  const sight=turn(changing?1-4*aim:-3,-71).invert().multiply(hull).multiply(turn(-3.7*kick,0));
  const gun=changing?sight:ready.slerp(sight,aim);
  const hand=new V(...(ctx.carry?.hold??size.hold));
  hand.y+=lerp((high?-1.5:1)+wave*.4+speed+brake,3,aim)+flinch*3;
  hand.z+=lerp(high?1:0,1,aim);
  hand.add(new V(0,0,-recoil).applyQuaternion(gun));
  const seat=new V(2.5,1.3-size.palm,size.seat).applyQuaternion(gun);
  const handle=gripOffset(left,gun,ctx.carry?.handle);
  hand.sub(handle);
  constrain(hand,seat.clone().add(handle),left,right);
  const support=hand.clone().add(handle).add(seat);
  const palm=gun.clone().multiply(turn(0,0,-85));
  if(changing){
   // In waist space carry the support hand under the barrel, then leave
   // both contact points locked through all five shots and the final kick.
   const reach=lift;
   const arc=4*reach*(1-reach);
   const lowWrist=new V(-.12,-.66,.62).multiplyScalar(left.max).add(left.shoulder);
   const free=new V(.28,-.79,.27).multiplyScalar(right.max).add(right.shoulder);
   hand.lerp(lowWrist,1-reach);
   hand.z+=1.8*arc;
   support.lerp(free,1-reach);
   support.y-=2*arc;support.z+=2*arc;
   palm.slerp(turn(-12,9,6),1-reach);
   // Keep the bore on the forward plane even as the torso swivels.
   gun.copy(inv).multiply(hull).multiply(turn(31*(1-reach)-3.7*kick,0));
  }
  left.place(hand,gun,write,gripOffset(left,gun,ctx.carry?.handle));
  right.place(support,palm,write);
 }else{
  const pitch=lerp((low?31:4)+speed*12-brake*6+wave*.6,0,aim)-5*kick-19*flinch;
  const gun=inv.multiply(hull).multiply(turn(pitch,0));
  const forward=lerp((low ? .62 : .75)-.005*speed+.08*brake,.87,aim);
  const down=lerp((low ? -.66 : -.49)+wave*.016-.085*speed+.06*brake,-.16,aim);
  const hand=new V(-.12+.12*aim,down,forward).multiplyScalar(left.max).add(left.shoulder);
  hand.add(new V(0,0,-recoil).applyQuaternion(gun));
  const handle=gripOffset(left,gun);
  left.place(hand,gun,write,handle);
  const free=new V(.28,-.79+.05*wave,.27-.46*speed+.19*brake+.11*aim);
  right.place(free.multiplyScalar(right.max).add(right.shoulder),turn(-12+22*speed,9,6),write);
 }
}

// Draft playback and the 60 Hz Blender export share the same solver as
// the foundry. Flint supplies timing and recoil, not the arm lengths.
const rigs=new WeakMap();
export function sampleRifle(root,frame,id,t){
 const state=flint(root,id,t);
 if(id==='rest'||id==='down')return state;
 let rig=rigs.get(root);
 if(!rig||rig.frame!==frame){
  const bones={},links={};
  root.getObjectByName('Hull').traverse(o=>{
   if(!o.isMesh){bones[o.name]=o;links[o.name]=o.position.clone()}
  });
  rig={frame,bones,pivot:new V(0,links.hipL.y,0),solve:rifleSolver(links,frame)};
  rigs.set(root,rig);
 }
 const {bones,pivot,solve}=rig;
 const weight=bodies[frame],m=movement(id,t);
 const {Hull,waist,neck}=bones;
 const adjusted=frameMotion(weight,m,pivot,pivot,Hull.quaternion,waist.quaternion,neck.quaternion,Hull.position);
 Hull.quaternion.copy(adjusted.root);
 neck.quaternion.copy(adjusted.neck);
 for(const side of ['L','R']){
  const leg=bones['hip'+side].quaternion,jet=bones['jetMount'+side].quaternion;
  const prev=leg.clone();
  leg.premultiply(legStance(side==='L'?-1:1,weight,m));
  jet.premultiply(leg.clone().invert().multiply(prev));
 }
 applyFlightPose(root,frame,id,t);
 solve(id,t,k=>bones[k].quaternion.clone(),(k,q)=>bones[k].quaternion.copy(q));
 root.updateMatrixWorld(true);
 return state;
}
