import {packageBase} from '../../../core/battle/roster.mjs';

export async function loadField(model,renderer){
 const base=packageBase(model);
 const {createFieldRig}=await import(new URL('05-motion/field.mjs',base).href);
 return createFieldRig(new URL(model.model,base).href,renderer);
}

// The FX clock triggers each round. Hold at the next shot until it fires,
// even when a delayed final round extends the interval between two shots.
export function rangedPhase({ranged,start,fire,speed},now){
 const {shots,round,windup,interval,recovery}=ranged;
 if(fire==null)return shots[0]*Math.min(1,(now-start)*speed/windup);
 const from=shots[round],next=shots[round+1];
 const elapsed=(now-fire)*speed;
 return from+((next??1)-from)*Math.min(1,elapsed/(next==null?recovery:interval));
}

// The combat engine has already resolved the turn. Always paint the contact pose
// once, even if a slow frame skips over the exact impact phase.
export async function playStrike(clip,draw,impact,release,speed=1,leadContact){
 const start=performance.now(),duration=clip.duration*1000*.53/speed;
 const leads=leadContact?clip.contacts?.filter(t=>t<clip.peak):null;
 let next=0;
 let hit,released=false;
 for(;;){
  const now=await new Promise(requestAnimationFrame);
  const t=Math.min(1,(now-start)/duration);
  // A dropped frame must not skip a shield tap or merge it with the final blow.
  if(leads&&next<leads.length&&t>=leads[next]){
   draw(leads[next]);
   leadContact(next++);
   continue;
  }
  if(!released&&t>=clip.peak-95/(duration*speed)){released=true;release?.();}
  if(!hit&&t>=clip.peak){
   draw(clip.peak);
   hit=Promise.resolve(impact());
  }else{
   draw(t);
   if(t===1)break;
  }
 }
 await hit;
}
