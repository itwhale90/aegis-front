import {layer,aligned,reference,directions,points,marks} from './warden-fit.mjs';
import {Vector3} from '../../assets/three/three.module.min.js';
import {createMechRenderer} from '../../web/src/mechs/mech-renderer.mjs';
import {wardenStudy} from './warden-variants.mjs';

// [K value, maximum change]. Keep a single rig and fixed camera per view.
const limits={width:[.89,.13],depth:[.81,.12],legs:[112,13],thigh:[1,.14],hip:[0,.22],
 stagger:[0,.17],spread:[0,.14],knee:[0,.21],armX:[0,.27],armY:[0,.27],
 gunX:[0,.28],gunY:[0,.25],barrel:[0,.2],weapon:[107,16],span:[1.4,.16],
 slope:[0,.22],shoulders:[102,15],torso:[.995,.12],waist:[90,14],pods:[.94,.18],
 podY:[0,.19],head:[95,12],face:[0,.2],neck:[1.12,.12],yaw:[0,.48],lean:[0,.14],roll:[0,.085],podZ:[0,.22],ankle:[0,.18],stride:[0,.19],shoulderY:[0,.16]};
const pixels=ctx=>ctx.getImageData(0,0,480,480).data;
const light=(p,i)=>(p[i]+p[i+1]*2+p[i+2])/4;
function score(a,b){
 let intersection=0,union=0,color=0,edges=0;
 const hit=[0,0,0,0],all=[0,0,0,0];
 // Local windows compare the helmet, trunk, legs and arm areas.
 for(let y=34;y<446;y+=3)for(let x=3;x<477;x+=3){
  const i=4*(480*y+x),r=a[i+3]>127,s=b[i+3]>127;
  if(!r&&!s)continue;
  const region=y<127?0:y>305?2:x<166||x>308?3:1;
  union++;all[region]++;
  if(!r||!s)continue;
  hit[region]++;intersection++;
  color+=Math.abs(light(a,i)-light(b,i));
  if(a[i+15]>127&&b[i+15]>127)
   edges+=Math.abs(Math.abs(light(a,i)-light(a,i+12))-Math.abs(light(b,i)-light(b,i+12)));
 }
 const local=hit.reduce((v,h,i)=>v+h/Math.max(1,all[i]),0)/4;
 return .35*intersection/union+.25*local+.1*(1-color/(intersection*255))+.1*(1-edges/(intersection*255));
}

// Run from the local study page in a WebGL2 browser, outside the game loop.
export async function optimize(){
 const image=new Image();image.src='art/warden/01-model.png';await image.decode();
 const {render}=createMechRenderer(true,wardenStudy());
 const src=layer(),model=layer();
 const refs=directions.map(dir=>{
  const ctx=layer(),fit=reference(image,ctx,dir);
  return {dir,fit,data:pixels(ctx)};
 });
 function evaluate(trial,weights){
  let total=0;
  for(const [i,w] of weights.entries()){
   const {dir,fit,data}=refs[i];
   const {active,camera}=render(src.canvas,{type:'study',look:'detail',detailSize:144,
    yaw:-dir.angle*Math.PI/180,pitch:.16,aligned:true,t:0,
    clip:{variant:'M',dimensions:{trial},weights:{boost:0,aim:0,kick:0,fire:0},ink:true}});
   const box=aligned(model,src);
   total+=w*score(data,pixels(model));
   if(i===0){
    const nodes=points(active);
    for(const [j,[node,x=0,y=0,z=0]] of nodes.entries()){
     const p=node.localToWorld(new Vector3(x,y,z)).project(camera);
     const dx=box.x+(p.x+1)*72*box.scale-fit.x-(marks[j][0]-dir.x)*fit.scale;
     const dy=box.y+(1-p.y)*72*box.scale-fit.y-(marks[j][1]-75)*fit.scale;
     total+=.2*Math.max(0,1-Math.hypot(dx,dy)/100)/nodes.length;
    }
   }
  }
  return total;
 }
 function search(weights,seed={}){
  let best=seed,value=evaluate(best,weights);
  for(const step of [.55,.35,.2,.1]){
   for(const [name,[base,range]] of Object.entries(limits)){
    const cur=best[name]??base;
    for(const sign of [-1,1]){
     const next=+(cur+sign*step*range).toFixed(5);
     if(Math.abs(next-base)>range)continue;
     const trial={...best,[name]:next},v=evaluate(trial,weights);
     if(v>value){value=v;best=trial}
    }
   }
  }
  return best;
 }
 const multi=[.4,.25,.2,.15];
 const M=search([1]),N=search(multi);
 return {M:search([1],M),N:search(multi,N)};
}
