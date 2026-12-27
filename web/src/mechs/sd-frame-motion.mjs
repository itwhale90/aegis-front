import {Quaternion as Q,Vector3 as V,Euler,MathUtils} from '../../../assets/three/three.module.min.js';
import {pulse} from './red-motion.mjs';

export const bodies={light:1,standard:0,heavy:-1};
const turn=(x,y=0,z=0)=>new Q().setFromEuler(new Euler(x,y,z));

export function movement(id,t){
 const smooth=MathUtils.smoothstep;
 return {
  wave:id==='hover'?Math.sin(2*Math.PI*t):0,
  speed:id==='boost'?pulse(t,0,.37,.55,.82):id==='accelerate'?smooth(t,0,.86):id==='brake'?1-smooth(t,0,.47):0,
  stop:id==='boost'?pulse(t,.55,.81,.82,1):id==='brake'?pulse(t,0,.47,.5,1):0,
  hit:id==='hit'?pulse(t,.2,.28,.32,.8):0,
  down:id==='down'?smooth(t,.16,.95):0
 };
}

// Convert a pilot's transform from the donor hip pivot to the target pivot.
// Only the output translation buffer is updated in place.
export function frameMotion(weight,m,hip,pivot,hull,waist,neck,position){
 const {speed,stop,hit,wave,down}=m;
 const pitch=weight*(.052+.073*speed-.088*stop-.079*hit+.005*wave);
 const root=turn(pitch,0,weight*.045*hit).multiply(hull);
 // Remove the old pivot before adding the new one. Changing leg length
 // must not translate a mech forward when the torso leans into a dash.
 const travel=position
  .add(hip.clone().applyQuaternion(hull)).sub(hip);
 travel.y+=weight*(1.6+.53*wave+.74*speed+.51*stop-.81*hit)*(1-down);
 travel.z-=weight*1.6*hit;
 travel.add(pivot).sub(pivot.clone().applyQuaternion(root));
 const delta=root.clone().multiply(waist).invert().multiply(hull).multiply(waist);
 return {root,delta,neck:new Q().slerp(delta,.7).multiply(neck)};
}

export const legStance=(s,weight,{speed,stop,hit})=>turn(weight*(.07*speed-.11*stop-.05*hit),0,-s*weight*.058);
