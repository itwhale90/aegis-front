import {Vector3 as V,Quaternion as Q,Euler,MathUtils} from '../../../assets/three/three.module.min.js';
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

// R15 joints stay neutral in rest. Each leg lists hip pitch, knee flexion
// and ankle pitch (radians), from L to R. Negative hip brings the knee up.
// Travel timing reshapes the pose within the existing tactical movement window.
const profiles={
 line:{
  pitch:.09,height:0,spread:.11,legs:[[-.24,.66,.59],[-.64,1.04,.65]],
  drive:.38,stop:.36,trail:.22,step:.34,weight:1,response:1
 },
 shield:{
  pitch:.045,height:-4,spread:.32,legs:[[-.47,.76,.38],[-.39,.68,.37]],
  drive:.25,stop:.19,trail:.12,step:.18,weight:.58,response:1.55
 },
 scout:{
  pitch:.34,height:3,spread:.18,legs:[[.09,.42,.5],[-.87,1.18,.61]],
  drive:.44,stop:.6,trail:.35,step:.54,weight:1.23,response:.65
 },
 cannon:{
  pitch:.075,height:-1,spread:.26,legs:[[-.52,.88,.39],[-.18,.64,.56]],
  drive:.31,stop:.26,trail:.16,step:.29,weight:.85,response:1.24
 }
};

export function pilot({profile,stance,gesture,armMount=false}){
 const p=profiles[profile];
 if(!p)throw Error('Unknown flight profile '+profile);
 return (root,id,t)=>{
  const b=reset(root),h=b.Hull;
  if(id==='rest'){root.updateMatrixWorld(true);return {power:0};}
  const wave=id==='hover'?Math.sin(2*Math.PI*t):0;
  const lag=id==='hover'?Math.cos(2*Math.PI*t)-1:0;
  const travel=id==='boost'?pulse(t,0,.37,.55,.82):id==='accelerate'?smooth(t,0,.86):id==='brake'?1-smooth(t,0,.47):0;
  const speed=travel**p.response;
  const brake=(id==='boost'?pulse(t,.55,.81,.82,1):id==='brake'?pulse(t,0,.47,.5,1):0)**p.response;
  const hit=id==='hit'?p.weight*pulse(t,.2,.28,.32,.61+.22*p.response):0;
  const down=id==='down'?smooth(t,.16,.95):0;
  const {hands,turn=0,push=0,lift=0,lean=0,roll=0,brace=0,stride=0,thrust=0,wingPitch=0,legSweep=0,cannon}=gesture(id,t,speed,brake);
  const swivel=stance+turn+.22*hit;
  const pitch=p.pitch+.015*p.weight*wave+p.drive*speed-p.stop*brake+lean-.32*hit+.47*down;
  const power=(.73+.075*wave+.78*speed+.64*brake+.65*thrust)*(1-smooth(down,.02,.58));
  const pivot=b.hipL.position.y;
  h.rotation.set(pitch,0,roll+p.weight*.021*wave+.17*hit-.73*down);
  const height=pivot+p.height+p.weight*(2.1*wave+3*speed+1.9*brake)+lift-3*hit-31*down;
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
   const [thigh,knee,foot]=p.legs[s<0?0:1];
   const bend=thigh+p.trail*speed-p.step*brake+.016*lag+.14*s*turn-.13*hit+.32*down+s*stride+legSweep;
   hip.rotation.set(bend,s*(.06+p.spread*.32),s*(p.spread+.12*brace+.08*brake-.05*speed));
   node('knee').rotation.x=knee-.21*speed+.16*brake+.12*brace-.03*lag-.28*down-.55*s*stride;
   node('ankle').rotation.set(foot+.033*wave-.29*speed-.21*brake-.12*brace,.085*s,.05*s);
   // Keep the scout's wing spar swept back when it dives.
   const wing=profile==='scout'?-.19-.34*speed+wingPitch:0;
   node('booster').rotation.set(-.31+wing+.035*lag+.12*speed-.06*brake,-.07*s-.11*turn,s*(.03+.1*brake+.14*down));
   node('pauldron').rotation.set(-.08*speed-.11*brace,0,s*(.055+.02*wave+.13*brace));
   const axis=nozzle.position.clone().normalize();
   const jet=new V(s*(.61+.09*brake),-1+.32*speed,-.11-1.36*speed+.3*brake-.43*thrust).normalize();
   mount.quaternion.setFromUnitVectors(axis,jet.applyQuaternion(hip.quaternion.clone().invert()));
   nozzle.quaternion.setFromUnitVectors(new V(0,-1,0),axis);
   nozzle.scale.y=Math.max(.001,power);
   const hand=hands[s<0?0:1].slice();
   if(armMount){
    // Direct upper and lower arm angles in torso space. Hardware bolted
    // to the bracer moves with the elbow, never with an independent grip.
    const [pitch,yaw,roll,forePitch,foreYaw,foreRoll]=hand;
    const swing=.024*wave-.28*hit+.45*down;
    const spread=s*(.19*hit+.21*down);
    const upper=node('shoulder'),lower=node('elbow');
    upper.rotation.set(pitch+swing,yaw,roll+spread,'YZX');
    lower.quaternion.copy(upper.quaternion).invert().multiply(new Q().setFromEuler(
      new Euler(forePitch+swing,foreYaw,foreRoll+spread,'YZX')));
    continue;
   }
   hand[0]+=s*(3*hit+5*down);
   hand[1]+=.68*wave+.28*lag+4*hit+7*down;
   hand[2]+=profile==='line'&&s<0 ? 4*hit+2*down : -2*hit-7*down;
   hand[3]+=.019*lag-.27*hit+.76*down;
   hand[4]+=s*(.33*hit+.54*down);
   hand[5]+=s*.33*down;
   arm(b,side,s,hand,torso);
   // A pistol grip sits forward of the cuff. Preserve the link length
   // and the authored weapon orientation while clearing the forearm.
   if((s<0&&(profile==='line'||profile==='cannon'))||(s>0&&profile==='shield')){
    const angle=profile==='shield'?1.15:1.5;
    node('wrist').rotateX(-angle);
    node('grip').rotateX(angle);
   }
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
