import {Euler,Quaternion as Q,Vector3 as V} from '../../../assets/three/three.module.min.js';
import {chain} from '../../../web/src/mechs/sd-rifle.mjs';

const turn=(pitch,yaw=0,bank=0)=>new Q().setFromEuler(new Euler(pitch,yaw,bank));
const align=(a,b)=>new Q().setFromUnitVectors(a.clone().normalize(),b.normalize());
function ease(u){
 u=Math.min(1,Math.max(0,u));
 return u*u*(3-2*u);
}

// The plate closes across the body before the wheels launch. At contact
// keep the face square, collapse the elbow, then brake under the chassis.
export function rollerShield(rig,links,frame,beat){
 const offsets=Object.fromEntries(Object.entries(links).map(([id,v])=>[id,new V(...v)]));
 const arm=chain(offsets,'R',[.92,-1,-.32]);
 const idle=rig.animations.find(c=>c.name==='hover');
 const rest={};
 for(const {target,sampler} of idle.channels)if(target.path==='rotation')
  rest[rig.nodes[target.node].name]=new Q().fromArray(idle.samplers[sampler].output);
 rest.waist.premultiply(rest.Hull);
 const broad=frame==='heavy',size=broad?1.13:frame==='light'?.94:1;
 return (t,set)=>{
  const pulse=(a,b,c,d)=>ease((t-a)/(b-a))*(1-ease((t-c)/(d-c)));
  const guard=pulse(.015,.242,.715,1);
  const wind=pulse(.008,.218,.24,.408);
  const drive=pulse(.20,.402,beat,beat+.142);
  const strike=pulse(beat-.115,beat,beat,beat+.085);
  const shock=pulse(beat,beat+.055,beat+.073,.728);
  const absorb=pulse(beat,beat+.038,beat+.062,.685)*(broad?.75:1);
  const brake=pulse(beat+.025,beat+.159,.685,.96);
  const stride=pulse(.05,.315,.665,.986);
  const run=Math.min(1,Math.max(0,(t-.235)/(beat-.235)));
  const roll=-6*wind+27*run*run*(1-ease((t-.64)/.36))-3*shock;
  const drop=9*wind+14*drive-3*strike+12*shock+7*brake;
  const surge=-5*wind+7*drive+(broad?0:2)*strike-4*shock-4*brake;
  const target=turn(.23+.46*drive-.19*strike-.29*shock-.21*brake,
   -.59-.13*strike+.1*brake,-.09*wind+.055*drive);
  const inv=target.clone().invert();
  const mix=(key,q)=>set(key,rest[key].clone().slerp(q,guard));
  mix('waist',target);
  mix('neck',inv.clone().multiply(turn(.065+.07*drive-.08*shock)));
  // The opposite gauntlet trails the hip, then swings forward on braking.
  const upper=align(offsets.elbowL,new V(-.43,-.84,-.34-.65*drive+.42*brake));
  const lower=align(offsets.wristL,new V(-.06,-.48,.65-1.02*drive+.42*brake));
  mix('shoulderL',inv.clone().multiply(upper));
  mix('elbowL',upper.invert().multiply(lower));
  mix('wristL',new Q());
  const center=new V(3*wind+3*brake,5.8+2*drive-2*shock,35+5*drive+3*strike-4*shock-2*absorb);
  center.multiplyScalar(size).applyQuaternion(inv);
  center.sub(arm.shoulder).clampLength(0,arm.max).add(arm.shoulder);
  const face=turn(-.095*wind+.105*drive*(1-strike)-.085*absorb,.08*wind+.09*brake);
  arm.place(center,inv.multiply(face),mix);
  return {drop,split:(broad?9:13)*stride,spread:6*stride,surge,roll,drive,wind,shock,brake};
 };
}
