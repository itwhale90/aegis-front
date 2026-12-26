import {Vector3 as V,Quaternion as Q,Euler,MathUtils} from '../../assets/three/three.module.min.js';
import {clipSet} from './humanoid.mjs';

export const flightClips=special=>clipSet({
 accelerate:{label:'가속',duration:1.1,peak:.86},
 brake:{label:'감속',duration:1.2,peak:.47},
 ...special
});
const smooth=MathUtils.smoothstep;
export const pulse=(t,a,b,c,d)=>smooth(t,a,b)*(1-smooth(t,c,d));
export function track(t,keys){
 let i=1;
 while(i<keys.length-1&&t>keys[i][0])i++;
 const [a,first]=keys[i-1],[b,last]=keys[i],u=smooth(t,a,b);
 return first.map((x,j)=>MathUtils.lerp(x,last[j],u));
}

// Wrist targets are shoulder-relative in torso space. Keep the wrist angles in
// field space so the rifle can stay on target through hip and chest movement.
function arm(nodes,side,sign,pose,torso){
 const upper=nodes['shoulder'+side],lower=nodes['elbow'+side],hand=nodes['wrist'+side];
 const [x,y,z,pitch,yaw,roll]=pose,a=lower.position,b=hand.position;
 const axis=new V(x,y,z),reach=a.length()+b.length();
 const d=MathUtils.clamp(axis.length()*reach/25.27,Math.abs(a.length()-b.length())+.1,reach-.12);
 const along=(a.lengthSq()-b.lengthSq()+d*d)/(2*d);
 axis.normalize();
 const bend=new V(sign*.88,-.62,-.93);
 bend.addScaledVector(axis,-bend.dot(axis)).normalize()
  .multiplyScalar(Math.sqrt(Math.max(0,a.lengthSq()-along*along))).addScaledVector(axis,along);
 upper.quaternion.setFromUnitVectors(a.clone().normalize(),bend.clone().normalize());
 const fore=new Q().setFromUnitVectors(b.clone().normalize(),axis.multiplyScalar(d).sub(bend).normalize());
 lower.quaternion.copy(upper.quaternion).invert().multiply(fore);
 hand.quaternion.copy(torso).multiply(fore).invert().multiply(new Q().setFromEuler(new Euler(pitch,yaw,roll,'YXZ')));
}

const cache=new WeakMap();
function reset(root){
 if(!cache.has(root)){
  const nodes={},rest=[];
  root.getObjectByName('Hull').traverse(o=>{
   if(o.isMesh)return;
   nodes[o.name]=o;
   rest.push([o,o.position.clone(),o.quaternion.clone(),o.scale.clone()]);
  });
  cache.set(root,{nodes,rest});
 }
 const {nodes,rest}=cache.get(root);
 for(const [o,p,q,s] of rest){
  o.position.copy(p);o.quaternion.copy(q);o.scale.copy(s);
 }
 return nodes;
}

// Each machine supplies its hand tracks and weight transfer. Acceleration ends
// on the first braking frame, and all ordinary clips return to hover at rest.
export function pilot({agility,stance,gesture}){
 return (root,id,t)=>{
  const b=reset(root),h=b.Hull;
  if(id==='rest'){root.updateMatrixWorld(true);return {power:0};}
  const wave=id==='hover'?Math.sin(2*Math.PI*t):0;
  const lag=id==='hover'?Math.cos(2*Math.PI*t)-1:0;
  const speed=id==='boost'?pulse(t,0,.37,.55,.82):id==='accelerate'?smooth(t,0,.86):id==='brake'?1-smooth(t,0,.47):0;
  const brake=id==='boost'?pulse(t,.55,.81,.82,1):id==='brake'?pulse(t,0,.47,.5,1):0;
  const hit=id==='hit'?pulse(t,.2,.28,.32,.84):0;
  const down=id==='down'?smooth(t,.16,.95):0;
  const {hands,turn=0,push=0,lift=0,lean=0,roll=0,brace=0,thrust=0,cannon}=gesture(id,t,speed,brake);
  const swivel=stance+turn+.22*hit;
  const pitch=.105+agility*(.012*wave+.39*speed-.34*brake)+lean-.32*hit+.47*down;
  const power=(.73+.075*wave+.78*speed+.64*brake+.65*thrust)*(1-smooth(down,.02,.58));
  const pivot=b.hipL.position.y;
  h.rotation.set(pitch,0,roll+.021*wave+.17*hit-.73*down);
  const height=pivot+agility*(2.1*wave+3*speed+1.9*brake)+lift-3*hit-31*down;
  h.position.set(0,-pivot,0).applyQuaternion(h.quaternion).add(new V(0,height,push-8*hit));
  b.waist.rotation.set(.02+.055*speed-.07*brace,swivel,0);
  b.neck.rotation.set(-pitch*.68+.31*down,-swivel*.82,-roll*.66);
  const torso=h.quaternion.clone().multiply(b.waist.quaternion);
  if(cannon){
   const [elevation,recoil]=cannon;
   b.cannon.quaternion.copy(torso).invert().multiply(new Q().setFromEuler(new Euler(elevation+.42*down,0,0)));
   b.cannon.translateZ(-recoil);
   // Tuck the left cap below the moving rail and its rear housing.
   b.pauldronL.position.y-=2.5*(brace+down);
  }
  for(const s of [-1,1]){
   const side=s<0?'L':'R',node=part=>b[part+side];
   const hip=node('hip'),mount=node('jetMount'),nozzle=node('nozzle');
   hip.rotation.set(-.28+s*.12+.23*speed-.34*brake+.016*lag+.19*s*turn-.13*hit+.32*down,
    .085*s,s*(.08+.11*brace+.09*brake));
   node('knee').rotation.x=.72-.2*speed+.14*brake+.09*brace-.03*lag-.38*down;
   node('ankle').rotation.set(.76+.033*wave-.39*speed-.33*brake-.13*brace,.085*s,.05*s);
   node('booster').rotation.set(-.31+.035*lag+.12*speed-.06*brake,-.07*s-.11*turn,s*(.03+.1*brake+.14*down));
   node('pauldron').rotation.set(-.08*speed-.11*brace,0,s*(.055+.02*wave+.13*brace));
   const axis=nozzle.position.clone().normalize();
   const jet=new V(s*(.61+.09*brake),-1+.32*speed,-.11-1.36*speed+.3*brake-.43*thrust).normalize();
   mount.quaternion.setFromUnitVectors(axis,jet.applyQuaternion(hip.quaternion.clone().invert()));
   nozzle.quaternion.setFromUnitVectors(new V(0,-1,0),axis);
   nozzle.scale.y=Math.max(.001,power);
   const hand=hands[s<0?0:1].slice();
   hand[0]+=s*(3*hit+5*down);
   hand[1]+=.68*wave+.28*lag+4*hit+7*down;
   hand[2]-=2*hit+7*down;
   hand[3]+=.019*lag-.27*hit+.76*down;
   hand[4]+=s*(.33*hit+.54*down);
   hand[5]+=s*.33*down;
   arm(b,side,s,hand,torso);
  }
  root.updateMatrixWorld(true);
  return {power,speed,brake,hit,down};
 };
}

// Let the muzzle settle on the 60 Hz samples bracketing each off-frame
// discharge. A longer return stroke distinguishes the last round.
export function burst(t,shots){
 return shots.reduce((amount,at,i)=>{
  const last=i===shots.length-1;
  return amount+pulse(t,at+.012,at+.04,at+.044,last?at+.16:shots[i+1]-.012)*(last?1.55:1);
 },0);
}
