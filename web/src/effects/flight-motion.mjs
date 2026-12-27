import {chassis} from '../../../core/battle/data.mjs';
export const pilots=[
 ['line','워든',300,130,14,'#77c6ff'],
 ['shield','아이기스',380,160,9,'#6ae8cd'],
 ['scout','스트라이더',240,105,29,'#ffb452'],
 ['cannon','랜서',400,170,7,'#c9a2ff'],
 ['tempest','템페스트',330,140,16,'#70ebf5']
].map(([type,name,first,extra,lean,color],i)=>({type,name,first,extra,lean,color,lane:i-2}));

// Integrate a trapezoidal velocity profile. Distance remains one even with asymmetric ramps.
export function flightPose(t,a,b){
 t=Math.max(0,Math.min(1,t));
 const peak=1/(1-(a+b)/2);
 if(t<a)return {distance:peak*t*t/(2*a),power:t/a};
 if(t>1-b)return {distance:1-peak*(1-t)**2/(2*b),power:(1-t)/b};
 return {distance:peak*(t-a/2),power:1};
}
export const duration=(pilot,cells,speed)=>(pilot.first+pilot.extra*(cells-1))/speed;

export const battleSpeed=.8;
export function flightTime(type,cells){
 const pilot=pilots.find(p=>p.type===chassis(type));
 return duration(pilot,Math.max(1,cells),battleSpeed);
}
// Sample the same acceleration and braking curve as the flight lab.
export const flightEasing=globalThis.CSS&&!CSS.supports('animation-timing-function','linear(0, 1)')?'ease-in-out':'linear('+Array.from({length:41},(_,i)=>flightPose(i/40,.24,.30).distance.toFixed(5)).join(',')+')';
