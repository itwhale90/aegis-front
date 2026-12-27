import {Vector3} from '../../../assets/three/three.module.min.js';
import {fieldFrame} from '../../../web/src/mechs/humanoid.mjs';
import {wheelScale,rollers} from '../../../production/parts/kits/heron-d/roller.mjs';
import {preview} from '../preview.mjs';
import {travel,wheelAngle,tileUnits} from './run-motion.mjs';

const span=300;
const sides=['L','R'];
const axles=rollers.find(r=>r.id==='roller2').axles;
const canvas=()=>document.createElement('canvas');

// Reuse the workshop's assembled GLBs, ink pass and animation sampler.
// The only field-specific bone override is rolling on the real road.
export async function createRunner(studio,renderer,frame,weapon,roller){
 const recipe=studio.preset(new URLSearchParams({kit:'heron-d',frame,weapon,legs:roller?'roller2':''}));
 const {bytes,palette}=studio.build(recipe);
 const clip=roller?'dash':'boost',scale=wheelScale[frame];
 const buffer=canvas(),cache=new Map();
 let tileZ=0,anchors,tires,withFx=true;
 function effects(scene){
  const joint=name=>scene.getObjectByName(name);
  const position=o=>o.getWorldPosition(new Vector3());
  const wheels=roller?axles.flatMap(({id,radius})=>sides.map(s=>({node:joint(id+s),radius}))):[];
  return ()=>{
   for(const wheel of wheels){
    const z=position(wheel.node).z;
    wheel.origin??=z;
    wheel.node.rotation.x=wheelAngle(tileZ,z-wheel.origin,scale,wheel.radius);
   }
   tires=roller?wheels.map(w=>position(w.node).setY(0)):[];
   anchors=roller?tires.slice(0,2):sides.map(s=>position(joint('vernier'+s)));
  };
 }
 const model=await preview(renderer,bytes,palette,{resolution:296,lines:{outer:2,inner:1},effects,road:false,jetsOn:()=>withFx});
 // Establish the contact plane at rest even when the first draw is mid-clip.
 model.draw(buffer,clip,0,Math.PI/2,0,span,{});
 let previous='';
 function draw(view,ms,cells,speed,on){
  const key=[view.yaw,cells,speed,on].join('/');
  if(key!==previous){cache.clear();previous=key}
  const tick=Math.round(travel(cells,speed,ms,roller).t*96);
  if(cache.has(tick))return cache.get(tick);
  const t=tick/96;
  const {duration}=travel(cells,speed,0,roller);
  tileZ=travel(cells,speed,t*duration,roller).distance*cells;
  withFx=on;
  model.draw(buffer,clip,t,view.yaw,view.pitch,span,{});
  const image=canvas();image.width=image.height=buffer.width;
  image.getContext('2d').drawImage(buffer,0,0);
  const data={image,anchors,tires};cache.set(tick,data);return data;
 }
 return {draw,dispose:model.dispose};
}

export function placement(data,view,x,y,unit,roller){
 const u=unit/tileUnits,h=roller?0:16;
 const {pitch,yaw}=view;
 const c=Math.cos(pitch),s=Math.sin(pitch);
 const project=v=>[x+u*(v.x*Math.cos(yaw)+v.z*Math.sin(yaw)),
  y+u*((v.z*Math.cos(yaw)-v.x*Math.sin(yaw))*s-(h+v.y)*c)];
 const anchors=data.anchors.map(project),tires=data.tires.map(project);
 function shadow(ctx,p,w,d){
  ctx.fillStyle='#05131f98';ctx.beginPath();ctx.ellipse(...p,w*u,d*u*s,0,0,Math.PI*2);ctx.fill();
 }
 return {anchors,
  under(ctx){
   shadow(ctx,project(new Vector3(0,-h,0)),roller?33:27,roller?22:19);
   for(const p of tires)shadow(ctx,p,8,5);
  },
  paint(ctx){
   const size=span*u;
   ctx.drawImage(data.image,Math.round(x-size/2),Math.round(y-size/2-u*(fieldFrame.centerY+h)*c),size,size);
  }
 };
}
