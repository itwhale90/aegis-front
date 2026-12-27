import {flightTime,flightPose} from '../../../web/src/effects/flight-motion.mjs';
import {roadDistance} from './dash.mjs';

export const clamp=t=>Math.max(0,Math.min(1,t));
export const tileUnits=100;
const smooth=t=>clamp(t)**2*(3-2*clamp(t));

export function travel(cells,speed,ms,roller){
 const duration=flightTime('line',cells)/(roller?speed:1);
 const t=clamp(ms/duration);
 const phase=clamp((t-.08)/.84);
 // At 100% use exactly the same trajectory for a pose-only comparison.
 const flight=flightPose(t,.24,.30);
 const mix=roller?smooth(Math.abs(speed-1)*5):0;
 const power=flight.power+(4*phase*(1-phase)-flight.power)*mix;
 const dash=roadDistance(t,1)/roadDistance(1,1);
 const distance=flight.distance+(dash-flight.distance)*mix;
 const launch=smooth((t-.07)/.12)*(1-smooth((t-.19)/.18));
 const brake=smooth((t-.61)/.17)*(1-smooth((t-.78)/.22));
 const state=ms<=0?'대기':ms>=duration?'도착':t<.28?'가속':t<(roller?.62:.70)?'질주':'제동';
 return {duration,t,power,distance,launch,brake,state};
}

// Include the actual stride and surge at each axle in addition to map travel.
export function wheelAngle(tiles,offset,scale,radius){
 return (tiles*tileUnits+offset)/(scale*radius);
}
