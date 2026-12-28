import {Quaternion as Q,Vector3 as V} from '../../../assets/three/three.module.min.js';
import {chain,constrain,gripOffset} from '../../../web/src/mechs/sd-rifle.mjs';

const pitch=a=>new Q().setFromAxisAngle(new V(1,0,0),a);
const yaw=a=>new Q().setFromAxisAngle(new V(0,1,0),a);
const ease=(a,b,t)=>{
 const u=Math.max(0,Math.min(1,(t-a)/(b-a)));
 return u*u*(3-2*u);
};
function pulse(t,a,b,c,d){
 return ease(a,b,t)*(1-ease(c,d,t));
}

// A common whole number of turns for radii 6, 5 and 2.5. The bench
// scrolls past the rig; the tactical board measures real wheel travel.
export function firingDistance(t,scale=1){
 return Math.PI*60*scale*ease(0,1,t);
}

export function addFiringClips(rig,clips){
 const stationary=rig.animations.find(a=>a.name==='attack');
 const moving=structuredClone(stationary);
 moving.name='rollingShot';
 clips.attack={...clips.attack,label:'B · 정지 사격'};
 clips.rollingShot={...clips.attack,label:'C · 이동 사격',duration:1.4};
 const input=Float32Array.from(stationary.samplers[0].input,v=>v/clips.attack.duration*clips.rollingShot.duration);
 for(const s of moving.samplers)s.input=input;
 rig.animations.push(moving);
}

// The compact stock and a palm on the side of the magazine well allow
// both arms to stay within reach without pulling the firing shoulder back.
const fit={
 light:{grip:[-9,5.5,18],seat:[6.5,0,11],turn:.40},
 standard:{grip:[-9,6,19],seat:[7,0,11],turn:.47},
 heavy:{grip:[-13,9,24],seat:[7.6,-1,15],turn:.40}
};

export function rollerRifle(rig,frame,links,shots){
 const vectors=Object.fromEntries(Object.entries(links).map(([k,v])=>[k,new V(...v)]));
 const trigger=chain(vectors,'L',[.37,-1,-.23]);
 const support=chain(vectors,'R',[.35,-1,.04]);
 const idle=rig.animations.find(a=>a.name==='hover');
 const base={};
 for(const {target,sampler} of idle.channels)if(target.path==='rotation'){
  base[rig.nodes[target.node].name]=new Q().fromArray(idle.samplers[sampler].output);
 }
 base.waist.premultiply(base.Hull);
 const config=fit[frame];
 const handAxis=p=>p.waist.clone().multiply(p.shoulderL).multiply(p.elbowL).multiply(p.wristL);
 const carry=handAxis(base).multiply(base.gripL);
 return (t,moving,set)=>{
  const ready=pulse(t,0,.186,.70,.99);
  const stance=pulse(t,.008,.212,.64,.98);
  const drive=moving?pulse(t,.04,.218,.61,.82):0;
  const brake=moving?pulse(t,.617,.784,.784,1):0;
  const impulse=delay=>Math.max(...shots.map((s,i)=>{
   const last=i===shots.length-1;
   // Hold level through the first key at or after each muzzle flash.
   const onset=Math.ceil(s*60)/60;
   return (last?1.32:1)*pulse(t-delay,onset,s+.034,s+.043,s+(last?.135:.088));
  }));
  const mass=(shots.length===1?1.45:1)*{light:1.1,standard:1,heavy:.94}[frame];
  const kick=mass*impulse(0),settle=mass*impulse(.018);
  const lean=.228+.29*drive-.24*brake-.032*settle;
  const waist=yaw(-config.turn).multiply(pitch(lean));
  const gun=waist.clone().invert().multiply(pitch(-.05*kick));
  const handle=gripOffset(trigger,gun);
  const seat=new V(...config.seat).applyQuaternion(gun);
  const hand=new V(...config.grip).sub(handle).add(new V(0,0,-1.45*kick).applyQuaternion(gun));
  constrain(hand,seat.clone().add(handle),trigger,support);
  const pose={waist,neck:waist.clone().invert().multiply(pitch(.045-.015*kick))};
  const write=(k,q)=>pose[k]=q.clone();
  trigger.place(hand,gun,write,handle);
  support.place(hand.clone().add(handle).add(seat),gun.clone().multiply(pitch(.075+.025*settle)),write);
  for(const [key,q] of Object.entries(pose)){
   // The support arm catches up before the first round and releases first.
   const blend=key.endsWith('R')?pulse(t,.012,.181,.70,.947):ready;
   pose[key]=base[key].clone().slerp(q,blend);
  }
  // Interpolating each joint in isolation makes the muzzle arc sideways.
  // Resolve the grip last, along the shortest world-space sight line.
  pose.gripL=handAxis(pose).invert().multiply(carry.clone().slerp(pitch(-.05*kick),ready));
  for(const [key,q] of Object.entries(pose))set(key,q);
  for(const side of ['L','R'])set('pauldron'+side,base['pauldron'+side]);
  return {
   drop:6.3*stance+5.6*drive+6.8*brake+1.06*settle,
   split:moving?13.4*pulse(t,.06,.218,.615,.88):6.6*stance,
   surge:2.8*stance+3*drive-6*brake-1.32*settle,
   roll:moving?18*pulse(t,.15,.68,.68,.94)-7*pulse(t,0,.14,.14,.43):0,
   road:moving?firingDistance(t):0
  };
 };
}
