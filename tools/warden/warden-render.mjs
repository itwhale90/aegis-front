import * as T from '../../assets/three/three.module.min.js';
import {sockets} from './warden-sockets.mjs';
export const size=208;
const scene=new T.Scene(),camera=new T.OrthographicCamera(-4.15,4.15,4.15,-4.15,9,19);
const sun=new T.DirectionalLight(0xfff2eb,2.45),rim=new T.DirectionalLight(0xb3dfff,1.7);
sun.position.set(-4,8,5);rim.position.set(4,3,-6);
scene.add(new T.HemisphereLight(0xfffaff,0xb3a6bf,1.7),sun,rim);
const renderer=new T.WebGLRenderer({alpha:true,antialias:false});
renderer.setSize(size,size,false);
const scratch=document.createElement('canvas');scratch.width=scratch.height=size;
const ctx=scratch.getContext('2d',{willReadFrequently:true});
// Pack linear orthographic depth and a rigid part ID in one unlit pass.
const depthMaterial=new T.ShaderMaterial({
 vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
 fragmentShader:'uniform float id;void main(){gl_FragColor=vec4(1.0-gl_FragCoord.z,id,0.,1.);}',
 uniforms:{id:{value:0}}
});
depthMaterial.onBeforeRender=(_renderer,_scene,_camera,_geometry,object)=>{
 depthMaterial.uniforms.id.value=(object.userData.partId??0)/255;
 depthMaterial.uniformsNeedUpdate=true;
};
function markParts(model){
 Object.values(sockets(model)).forEach((n,i)=>{
  n.traverse(o=>{if(o.isMesh)o.userData.partId=i+1});
 });
}

function capture(){
 renderer.render(scene,camera);
 ctx.globalCompositeOperation='copy';
 ctx.drawImage(renderer.domElement,0,0);
 return ctx.getImageData(0,0,size,size);
}
const palette=[0x170f20,0x352638,0x584259,0x765c73,0x97768c,0xc198a2,0xf4d5c9,0xffeee2].map(c=>[c>>16,c>>8&255,c&255]);
const steps=[31,63,92,117,145,179,221,256];
// Work in the 208 × 208 source grid so scaling keeps the same pixel steps.
const offsets=Array.from({length:7},(_,r)=>{
 const disk=[];
 for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++){
  if(x*x+y*y<=r*r)disk.push([x,y]);
 }
 return disk;
});
function stroke(d,src,depth,outer,inner){
 const paint=i=>{d[i]=22;d[i+1]=14;d[i+2]=34;d[i+3]=255};
 for(let i=0;i<src.length;i+=4){
  if(!src[i+3])continue;
  const x=(i/4)%size,y=Math.floor(i/(4*size));
  let silhouette=false,part=false;
  for(const j of [i-4,i+4,i-size*4,i+size*4]){
   if((!x&&j===i-4)||(x===size-1&&j===i+4)||j<0||j>=src.length)continue;
   if(!src[j+3])silhouette=true;
   else if(depth[j]-depth[i]>7 || (depth[i+1]!==depth[j+1]&&depth[j]>=depth[i]))part=true;
  }
  if(outer&&silhouette)for(const [dx,dy] of offsets[outer]){
   if(x+dx<0||x+dx>=size||y+dy<0||y+dy>=size)continue;
   const k=i+4*(dx+dy*size);
   if(!src[k+3])paint(k);
  }
  if(inner>1&&part)for(const [dx,dy] of offsets[inner-1]){
   if(x+dx<0||x+dx>=size||y+dy<0||y+dy>=size)continue;
   const k=i+4*(dx+dy*size);
   if(src[k+3]&&depth[k+1]===depth[i+1]&&depth[k]<=depth[i]+3&&src[k+2]-src[k]<36)paint(k);
  }
 }
}
// Compare orthographic depths in four directions. Darken the recessed side
// of a discontinuity and add short-range contact shadows on concave areas.
function finish(key,src,z,canvas,outer=2,inner=2,polish=false){
 const cel='RSUVWXY'.includes(key),ao='SUVWXY'.includes(key);
 const dst=canvas.getContext('2d');
 const out=dst.createImageData(size,size),d=out.data,c=src.data;
 for(let i=4*size;i<c.length-size*4;i+=4){
  if(c[i+3]<128){
   if(key!=='Y'&&(c[i-1]||c[i+7]||c[i-size*4+3]||c[i+size*4+3])){
    d[i]=22;d[i+1]=14;d[i+2]=34;d[i+3]=255;
   }
   continue;
  }
  let r=c[i],g=c[i+1],b=c[i+2];
  if(cel){
   if(b>r+36&&b>135){
    [r,g,b]=g>195?[94,233,255]:[26,138,255];
   }else if(r>190&&g>b*1.7&&b<110){
    [r,g,b]=polish?(g>185?[255,224,120]:[255,154,33]):[255,174,60];
   }else{
    const l=(r*3+g*5+b*2)/10;
    let band=0;
    while(l>=steps[band])band++;
    if(ao){
     let contact=0,edge=0;
     for(const step of [-4,4,-size*4,size*4]){
      const delta=z[i+step]-z[i];
      const seam=z[i+1]!==z[i+step+1]&&delta>=0;
      if(delta>7||seam)edge++;
      if(z[i+step*3]-z[i]>12)contact++;
     }
     if(edge&&(key!=='Y'||inner>0))band=Math.min(1,band);
     else if(contact>=2&&band>1)band--;
     else if(polish&&band===7&&l<239)band=6;
     else if(polish&&band>=3&&band<=6&&z[i]-z[i-4*size]>9)band++;
    }
    [r,g,b]=palette[band];
   }
  }
  d[i]=r;d[i+1]=g;d[i+2]=b;d[i+3]=255;
 }
 if(key==='Y')stroke(d,c,z,outer,inner);
 dst.putImageData(out,0,0);
}
export {scene,camera,depthMaterial,markParts,capture,finish};
