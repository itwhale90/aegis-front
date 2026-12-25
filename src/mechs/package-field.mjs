import {packageBase} from '../battle/roster.mjs';

export async function loadField(model,renderer){
 const base=packageBase(model);
 const {createFieldRig}=await import(new URL('05-motion/field.mjs',base).href);
 return createFieldRig(new URL(model.model,base).href,renderer);
}

// The combat engine has already resolved the turn. Always paint the contact pose
// once, even if a slow frame skips over the exact impact phase.
export async function playStrike(clip,draw,impact,release,speed=1){
 const start=performance.now(),duration=clip.duration*1000*.53/speed;
 let hit,released=false;
 for(;;){
  const now=await new Promise(requestAnimationFrame);
  const t=Math.min(1,(now-start)/duration);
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
