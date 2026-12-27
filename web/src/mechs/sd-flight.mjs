// Shared SD-02 lower body pose for both sampled drafts and GLB animation tracks.
import {Euler,Quaternion,MathUtils,Vector3} from '../../../assets/three/three.module.min.js';

export const defaultFlight='D';
const {smoothstep,lerp,degToRad:rad}=MathUtils;
// World pitch in degrees [thigh, shin, shoe]. Positive sends a vertical
// link aft and tips the +Z foot axis down. L hangs long, R carries the knee.
const poses={
 light:{
  hover:[[-3,32,52],[-34,26,57]], cruise:[[52,71,103],[19,59,87]],
  brake:[[-25,5,13],[-54,-12,4]], spread:6, yaw:8, wave:1.15
 },
 standard:{
  hover:[[-2,28,43],[-31,24,48]], cruise:[[40,60,89],[12,45,71]],
  brake:[[-22,5,12],[-48,-8,5]], spread:7, yaw:10, wave:1
 },
 heavy:{
  hover:[[1,21,33],[-34,22,38]], cruise:[[30,51,74],[3,40,56]],
  brake:[[-19,3,10],[-41,-6,3]], spread:9, yaw:12, wave:.74
 }
};
// D keeps the feet at the same level by sharing the fore/aft offset
// between thigh and shin. The ankle is never translated or stretched.
const relaxed={
 light:{
  hover:[[-1,25,51],[-12,20,51]], cruise:[[52,69,103],[42,62,96]],
  brake:[[-36,2,10],[-45,-5,6]], spread:5, yaw:8, wave:.72
 },
 standard:{
  hover:[[-1,23,44],[-11,19,44]], cruise:[[40,58,89],[30,51,81]],
  brake:[[-30,5,12],[-39,-2,8]], spread:6, yaw:10, wave:.64
 },
 heavy:{
  hover:[[0,18,35],[-11,15,35]], cruise:[[30,49,74],[20,43,66]],
  brake:[[-24,4,10],[-33,-1,6]], spread:8, yaw:11, wave:.5
 }
};
const turn=(pitch,yaw,roll)=>new Quaternion().setFromEuler(new Euler(rad(pitch),rad(yaw),rad(roll),'YXZ'));
const flight=new Set(['hover','boost','accelerate','brake']);

// The split clips share the same cruise key as the full 2.2 s manoeuvre.
// Offset the joints in time, not the key endpoints or the weapon's clock.
function pose(profile,leg,clip,t){
 const phase=clip==='accelerate'?t*.5:clip==='brake' ? .5+t*.5 :clip==='boost'?t:0;
 const side=leg?1:-1;
 const wave=clip==='hover'?2*Math.PI*t:0;
 const [hip,knee,foot]=profile.hover[leg].map((base,i)=>{
  const lag=[0,.022,.044][i];
  const speed=smoothstep(phase,.04+lag,.4+lag)*(1-smoothstep(phase,.51+lag,.746+lag));
  const stop=smoothstep(phase,.53+lag,.746+lag)*(1-smoothstep(phase,.746+lag,1));
  const drift=[1.6,2.1,3.5][i]*profile.wave*Math.sin(wave-[.24,.52,.79][i]-.1*leg);
  return lerp(base+drift,profile.cruise[leg][i],speed)+(profile.brake[leg][i]-base-drift)*stop;
 });
 const thrust=smoothstep(phase,.015,.33)*(1-smoothstep(phase,.52,.74));
 const braking=smoothstep(phase,.52,.74)*(1-smoothstep(phase,.74,1));
 const tuck=1-.55*thrust;
 const roll=profile.spread*side*tuck,yaw=profile.yaw*side*tuck;
 const exhaust=new Vector3(side*(.43-.2*thrust),-.86+.64*thrust,-.5-.56*thrust+.98*braking).normalize();
 return [turn(hip,yaw*.45,roll),turn(knee,yaw*.65,roll*.45),turn(foot,yaw,-roll*.22),exhaust];
}

export function solveFlight(frame,variant,clip,t,read,write,outlets){
 const profile=(variant==='D'?relaxed:poses)[frame];
 // Ease into the authored hit pose, leaving its contact and recoil intact.
 const amount=flight.has(clip)?1:1-smoothstep(Math.min(t,1-t),0,.18);
 const root=read('Hull');
 for(const [leg,s] of ['L','R'].entries()){
  const [upper,lower,shoe,exhaust]=pose(profile,leg,clip,t);
  const hip='hip'+s,knee='knee'+s,ankle='ankle'+s,jet='jetMount'+s;
  const old=read(hip);
  const next=old.clone().slerp(root.clone().invert().multiply(upper),amount);
  write(hip,next);
  write(knee,read(knee).slerp(upper.invert().multiply(lower),amount));
  write(ankle,read(ankle).slerp(lower.invert().multiply(shoe),amount));
  // Swing the nozzle and its plume as one. A borrowed claw pose used to
  // point the heavy plume into the instep even under forward thrust.
  const tip='nozzle'+s,outlet=outlets[s],mount=read(jet);
  const aim=exhaust.applyQuaternion(root.clone().multiply(next).invert());
  const correction=new Quaternion().setFromUnitVectors(outlet.clone().applyQuaternion(mount),aim);
  write(jet,new Quaternion().slerp(correction,amount).multiply(mount));
  write(tip,read(tip).slerp(new Quaternion().setFromUnitVectors(new Vector3(0,-1,0),outlet),amount));
 }
}

// Drafts call sampleBody first, which resets the leg and mount rotations.
// Reset both nozzles too, so a seek never inherits a previous frame's aim.
export function applyFlightPose(root,frame,id,t){
 const node=k=>root.getObjectByName(k);
 const outlets={};
 for(const side of ['L','R']){
  const tip=node('nozzle'+side);
  outlets[side]=tip.position.clone().normalize();
  tip.quaternion.identity();
 }
 if(id==='down'||id==='rest')return;
 solveFlight(frame,defaultFlight,id,t,k=>node(k).quaternion.clone(),(k,q)=>node(k).quaternion.copy(q),outlets);
}
