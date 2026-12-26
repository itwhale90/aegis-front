// Render the gallery card and squad portrait directly from the released rig.
import {writeFileSync} from 'node:fs';
export async function portraits(page){
 await page.goto('http://127.0.0.1:4179/mech-viewer.html?id=18-rampart');
 const output=await page.evaluate(async()=>{
  const base=new URL('mechs/18-rampart/',location.href);
  const {createView}=await import(new URL('05-motion/view.mjs',base));
  const canvas=document.createElement('canvas');
  const render=await createView(canvas,new URL('04-model/model.glb',base).href);
  const files={};
  for(const [name,frame,angle,width,height] of [['portrait','face',19,288,288],['card','card',24,306,396]]){
   canvas.width=canvas.height=height;
   render({motion:'hover',phase:.25,angle:angle*Math.PI/180,lines:{outer:3,inner:2},frame});
   const print=document.createElement('canvas');
   print.width=width;print.height=height;
   print.getContext('2d').drawImage(canvas,(width-height)/2,0);
   files[name]=print.toDataURL().split(',')[1];
  }
  return files;
 });
 for(const [name,data] of Object.entries(output))writeFileSync(new URL('../03-illustration/'+name+'.png',import.meta.url),Buffer.from(data,'base64'));
}
