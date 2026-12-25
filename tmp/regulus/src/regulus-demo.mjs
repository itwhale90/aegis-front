import {createRegulusView,regulusFile} from './regulus-view.mjs';
import {clips} from './regulus-motion.mjs';
export {regulusFile};

export async function createRegulusDemo(canvas){
 const draw=await createRegulusView(canvas,{training:true});
 const angle=58*Math.PI/180;
 let heldPose;
 return (mode,elapsed,gentle)=>{
  const id=mode==='attack'?'rush':mode==='move'?'boost':'hover';
  const clip=clips[id],t=Math.max(0,elapsed)/(clip.duration*1000);
  const done=!!mode&&t>=1;
  const motion=done?'hover':id;
  // Reduced motion shows the key pose without speed lines, flashes or camera movement.
  const phase=gentle?clips[motion].peak:done?0:t%1;
  if(!gentle||heldPose!==motion)draw({motion,phase,angle,fx:!gentle});
  heldPose=gentle?motion:null;
  return {label:clips[motion].label,done};
 };
}
