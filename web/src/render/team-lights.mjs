import {baseSpriteSource} from '../mechs/sprites.mjs';
// Recolor chromatic lights in the original crop, preserving panel shading and alpha.
export async function paintLights(type){
 const {url,frame:[x,y,w,h]}=baseSpriteSource(type);
 const image=new Image();
 image.src=url;
 await image.decode();
 const canvas=document.createElement('canvas');
 canvas.width=w;
 canvas.height=h;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 ctx.drawImage(image,x,y,w,h,0,0,w,h);
 const original=ctx.getImageData(0,0,w,h);
 const variants={};
 for(const [team,color] of Object.entries({ally:[.12,.74,1],enemy:[1,.18,.08]})){
  const pixels=ctx.createImageData(w,h);
  const data=pixels.data;
  data.set(original.data);
  for(let i=0;i<data.length;i+=4){
   const r=data[i],g=data[i+1],b=data[i+2];
   const high=Math.max(r,g,b),low=Math.min(r,g,b);
   const colored=b>r+24 || (g>r+22&&b>r+20) || (r>b+55&&g>b+22);
   if(!colored||high<85)continue;
   for(let channel=0;channel<3;channel++){
    data[i+channel]=low+(high-low)*color[channel];
   }
  }
  ctx.putImageData(pixels,0,0);
  variants[team]=URL.createObjectURL(await new Promise(resolve=>canvas.toBlob(resolve)));
 }
 return [type,variants];
}
