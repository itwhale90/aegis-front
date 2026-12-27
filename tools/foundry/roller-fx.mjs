import {MathUtils,Mesh,MeshBasicMaterial,OctahedronGeometry,Vector3} from '../../assets/three/three.module.min.js';
import {drawRoad} from './frames/road.mjs';
import {drawWake} from './frames/run-fx.mjs';

export function requestedPose(params,clips){
 const key=params.get('pose')??params.get('motion');
 if(key==='guard'&&!clips.guard&&clips.block)return 'block';
 return key==='rest'||Object.hasOwn(clips,key)?key:null;
}

const fade=(t,a,b,c,d)=>MathUtils.smoothstep(t,a,b)*(1-MathUtils.smoothstep(t,c,d));

// Local effects share the weapon's transform and depth test. They are built
// after GLB assembly, excluded from framing, and disposed with the ink pass.
export function rollerEffects(scene,clips){
 const node=name=>scene.getObjectByName(name);
 const wheels=['L','R'].map(s=>node('rollerDrive'+s));
 if(wheels.some(w=>!w))return;
 const rifle=node('weapon'),cannon=node('cannon'),twin=node('shieldL'),shield=node('shieldR'),blades=node('bladeR');
 const sparks=[];
 function ray(parent,offset,size,angle,tone,trigger){
  const o=new Mesh(new OctahedronGeometry(),new MeshBasicMaterial());
  o.userData={targetTone:tone,previewEffect:true};
  o.geometry.scale(...size).translate(0,0,size[2]-.25);
  o.position.fromArray(offset);o.rotation.z=angle;o.visible=false;
  parent.add(o);sparks.push({o,trigger});
 }
 if(clips?.attack?.shots&&rifle){
  const at=[0,6,cannon?31.53:48.35];
  ray(rifle,at,[3.4,3.4,9],0,'core','attack');
  for(const a of [.4,1.97])ray(rifle,at,[6,.9,3],a,'ion','attack');
 }
 if(cannon&&clips?.beam){
  ray(cannon,[0,0,86],[5,5,13],0,'core','beam');
  ray(cannon,[0,0,86],[2,2,78],0,'ion','beam');
 }
 if(shield){
  for(const plate of twin?[twin,shield]:[shield]){
   const at=twin?[plate===twin?-2:2,3,19.65]:[0,0,19];
   for(const a of [.32,1.89])ray(plate,at,[twin?16:23,1.6,2.5],a,'ion','shield');
   ray(plate,at,[4,4,4],0,'core','shield');
  }
 }
 let scratch;
 function animate(key,t,on){
  const clip=clips?.[key];
  const impact=shield&&['attack','block','guard'].includes(key);
  const duration=impact ? .15 : key==='beam' ? .23 : .055;
  const events=impact?[clip?.peak]:clip?.shots??[];
  const age=on&&clip?Math.min(...events.filter(at=>at<=t+.00001).map(at=>(t-at)*clip.duration)):Infinity;
  for(const {o,trigger} of sparks){
   o.visible=trigger===(impact?'shield':key)&&age<duration;
   if(o.visible)o.scale.setScalar(1-.86*age/duration);
  }
 }
 function floor(canvas,camera,key,t,on){
  const clip=clips?.[key],peak=clip?.peak??.5;
  const rolling=['dash','boost','accelerate','brake'].includes(key);
  const phase=rolling?(key==='accelerate'?t*.5:key==='brake'? .5+t*.5:t):0;
  let power=fade(phase,.09,.28,.58,.82),launch=fade(phase,.09,.23,.23,.46),brake=fade(phase,.58,.79,.79,1);
  if(key==='rush'||(key==='attack'&&!clip?.shots)){
   const start=peak*.48,stop=blades?peak+.12:peak;
   power=fade(t,start,peak-.08,stop,stop+.14);
   launch=fade(t,start,start+.09,start+.09,peak);
   brake=fade(t,stop,stop+.09,stop+.09,stop+.31);
  }else if(['block','guard','hit','beam'].includes(key)){
   brake=.65*fade(t,peak-.03,peak,peak,peak+.22);
  }
  if(on&&power+launch+brake>0){
   const ctx=canvas.getContext('2d'),w=canvas.width;
   const anchors=wheels.map(wheel=>{
    const p=wheel.getWorldPosition(new Vector3()).setY(0).project(camera);
    return [(1+p.x)*w/2,(1-p.y)*w/2];
   });
   const f=new Vector3(0,0,1).transformDirection(camera.matrixWorldInverse);
   if(key==='hit'||key==='beam')f.negate();
   // Looking straight down the lane foreshortens the streaks, too.
   power*=Math.hypot(f.x,f.y);
   const wake={roller:true,ms:t*(clip?.duration??1)*1000,power,launch,brake,anchors,
    unit:66*w/(camera.right-camera.left),dir:[f.x,-f.y]};
   scratch??=document.createElement('canvas');
   if(scratch.width!==w||scratch.height!==w)scratch.width=scratch.height=w;
   const layer=scratch.getContext('2d');layer.clearRect(0,0,w,w);
   drawWake(layer,wake);
   ctx.save();ctx.globalCompositeOperation='destination-over';ctx.drawImage(scratch,0,0);ctx.restore();
   drawWake(ctx,{...wake,front:true});
  }
  drawRoad(canvas,camera,phase,scene);
 }
 return {animate,floor};
}
