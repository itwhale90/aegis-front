const base=new URL('../../mechs/05-regulus/',import.meta.url);
let assets;
export function regulusAssets(){
 return assets??=fetch(new URL('mech.json',base)).then(response=>response.json()).then(mech=>{
  for(const {id,file} of mech.images){
   if(id!=='plan')document.body.style.setProperty('--regulus-'+id,'url("'+new URL(file,base).href+'")');
  }
  return new URL(mech.model,base).href;
 });
}

export async function loadRegulus(renderer){
 const [url,{createFieldRig}]=await Promise.all([regulusAssets(),import('../../mechs/05-regulus/05-motion/field.mjs')]);
 return createFieldRig(url,renderer);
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
