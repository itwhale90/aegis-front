import {MathUtils,Mesh,MeshBasicMaterial,OctahedronGeometry,Vector3,CylinderGeometry} from '../../assets/three/three.module.min.js';
import {drawRoad} from './frames/road.mjs';
import {firingDistance} from './frames/roller-rifle.mjs';
import {drawTracks,drawWake} from './frames/run-fx.mjs';
import {bladeSweep} from './blade-fx.mjs';

export function requestedPose(params,clips){
 const key=params.get('pose')??params.get('motion');
 if(key==='guard'&&!clips.guard&&clips.block)return 'block';
 return key==='rest'||Object.hasOwn(clips,key)?key:null;
}

const fade=(t,a,b,c,d)=>MathUtils.smoothstep(t,a,b)*(1-MathUtils.smoothstep(t,c,d));

// Hold the camera steady for an entire clip, reserving space for long
// flight packs on a hit and for the forward flash during braced fire.
export const cannonSpan=232;
export const bladeSpan=222,bladeCenter=16;
export function cannonCenter(key,grounded){
 if(['attack','beam'].includes(key))return grounded?18:21;
 if(['hit','down'].includes(key))return 14;
 return grounded?32:20;
}

// A short pressure flash for the shell, a gathering charge and a stable
// column for the beam. All distances are local to the recoiling barrel.
function heavyFlash(gun,clips){
 const parts=[];
 function shape(geometry,tone,angle=0){
  const o=new Mesh(geometry,new MeshBasicMaterial());
  o.userData={targetTone:tone,previewEffect:true};
  o.visible=false;o.rotation.z=angle;
  parts.push(o);gun.add(o);
  return o;
 }
 const glow=shape(new OctahedronGeometry(),'ion');
 const flame=shape(new OctahedronGeometry().translate(0,0,1),'core');
 const column=shape(new CylinderGeometry(2.2,3.1,1,8).rotateX(Math.PI/2).translate(0,0,.5),'ion');
 const rays=Array.from({length:6},(_,i)=>shape(new OctahedronGeometry(),i%2?'ion':'core',i*Math.PI/3+.18));
 return (key,t,on)=>{
  for(const o of parts)o.visible=false;
  const clip=clips[key];
  if(!on||!clip?.muzzle)return;
  const beam=key==='beam',age=(t-clip.shots[0])*clip.duration;
  const charge=beam?fade(age,-.36,-.055,-.02,.035):0;
  const blast=fade(age,-.001,0,.014,.13);
  const pulse=beam?fade(age,-.001,0,.19,.29):0;
  if(!charge&&!blast&&!pulse)return;
  for(const o of parts)o.position.fromArray(clip.muzzle);
  if(charge||pulse){
   glow.visible=true;
   glow.position.z+=2;
   glow.scale.setScalar(5*charge+6*pulse);
  }
  if(pulse>.1){
   column.visible=true;
   // Below two pixels the near end vanishes in the outline pass.
   const width=Math.max(.46,pulse);
   column.scale.set(width,width,135);
  }
  if(blast||pulse){
   flame.visible=true;
   flame.scale.set(7*blast+2*pulse,7*blast+2*pulse,8*blast+1.5*pulse);
  }
  for(const ray of rays){
   if(!charge&&!blast)break;
   const r=blast?9+(1-blast)*9:21-15*charge;
   ray.visible=true;
   ray.position.x+=Math.cos(ray.rotation.z)*r;
   ray.position.y+=Math.sin(ray.rotation.z)*r;
   ray.position.z+=3;
   ray.scale.set(6*blast+3*charge,1.4*blast+charge,1.6*blast+charge);
  }
 };
}

// Local effects share the weapon's transform and depth test. They are built
// after GLB assembly, excluded from framing, and disposed with the ink pass.
export function rollerEffects(scene,clips,animations=[]){
 const node=name=>scene.getObjectByName(name);
 const wheels=['L','R'].map(s=>node('rollerDrive'+s));
 const grounded=wheels.every(Boolean);
 const rifle=node('weapon'),cannon=node('cannon'),twin=node('shieldL'),shield=node('shieldR'),blades=node('bladeR');
 const heavy=rifle&&clips?.beam?.muzzle&&heavyFlash(rifle,clips);
 const sweep=clips?.attack?.cuts&&bladeSweep(scene,clips.attack,animations.find(a=>a.name==='attack'));
 if(!grounded&&!heavy&&!sweep&&!clips?.attack?.tip&&!clips?.rollingShot&&!(shield&&!twin))return;
 const sparks=[];
 function ray(parent,offset,size,angle,tone,trigger){
  const o=new Mesh(new OctahedronGeometry(),new MeshBasicMaterial());
  o.userData={targetTone:tone,previewEffect:true};
  o.geometry.scale(...size).translate(0,0,size[2]-.25);
  o.position.fromArray(offset);o.rotation.z=angle;o.visible=false;
  parent.add(o);sparks.push({o,trigger});
 }
 if(!heavy&&clips?.attack?.shots&&!clips.attack.salvo&&rifle){
  const at=clips.attack.tip??[0,6,cannon?31.53:48.35];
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
  if(heavy)return heavy(key,t,on);
  const clip=clips?.[key];
  const impact=shield&&['attack','block','guard'].includes(key);
  const effect=impact?'shield':key==='rollingShot'?'attack':key;
  const duration=impact ? .15 : key==='beam' ? .23 : .055;
  const events=impact?[clip?.peak]:clip?.shots??[];
  const age=on&&clip?Math.min(...events.filter(at=>at<=t+.00001).map(at=>(t-at)*clip.duration)):Infinity;
  for(const {o,trigger} of sparks){
   o.visible=trigger===effect&&age<duration;
   if(o.visible)o.scale.setScalar(1-.86*age/duration);
  }
 }
 function floor(canvas,camera,key,t,on){
  const clip=clips?.[key],peak=clip?.peak??.5;
  const rolling=['dash','boost','accelerate','brake'].includes(key);
  const phase=rolling?(key==='accelerate'?t*.5:key==='brake'? .5+t*.5:t):0;
  let power=fade(phase,.09,.28,.58,.82),launch=fade(phase,.09,.23,.23,.46),brake=fade(phase,.58,.79,.79,1);
  const firing=key==='rollingShot',cutting=sweep&&key==='attack';
  if(cutting){
   const seconds=t*clip.duration;
   power=fade(seconds,.31,.42,.75,.97);
   launch=fade(seconds,.30,.36,.39,.49);
   brake=fade(seconds,.78,.89,1.0,1.15);
  }else if(firing){
   // Keep the bright sparks at launch and braking. The five muzzle
   // flashes should be the focal point during the steady glide.
   power=.48*fade(t,.04,.20,.62,.83);
   launch=.68*fade(t,.04,.13,.13,.22);
   brake=.84*fade(t,.62,.75,.75,.88);
  }else if(shield&&!twin&&key==='attack'){
   power=fade(t,.23,.405,peak,peak+.07);
   launch=fade(t,.20,.27,.30,.43);
   brake=fade(t,peak,peak+.065,peak+.13,peak+.255);
  }else if(key==='rush'||(key==='attack'&&!clip?.shots)){
   const start=peak*.48,stop=blades?peak+.12:peak;
   power=fade(t,start,peak-.08,stop,stop+.14);
   launch=fade(t,start,start+.09,start+.09,peak);
   brake=fade(t,stop,stop+.09,stop+.09,stop+.31);
  }else if(heavy&&clip?.muzzle){
   power=.68*fade(t,peak+.015,peak+.046,peak+.08,peak+.18);
   brake=.98*fade(t,peak+.038,peak+.115,peak+.15,peak+.26);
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
   if(key==='hit'||key==='beam'||(heavy&&key==='attack'))f.negate();
   // Looking straight down the lane foreshortens the streaks, too.
   power*=Math.hypot(f.x,f.y);
   const wake={roller:true,ms:t*(clip?.duration??1)*1000,power,launch,brake,anchors,
    unit:66*w/(camera.right-camera.left),dir:[f.x,-f.y]};
   scratch??=document.createElement('canvas');
   if(scratch.width!==w||scratch.height!==w)scratch.width=scratch.height=w;
   const layer=scratch.getContext('2d');layer.clearRect(0,0,w,w);
   if(cutting&&brake>0)drawTracks(layer,{...wake,amount:brake},{t:Math.min(1,t/.88),duration:clip.duration*1000});
   drawWake(layer,wake);
   ctx.save();ctx.globalCompositeOperation='destination-over';ctx.drawImage(scratch,0,0);ctx.restore();
   drawWake(ctx,{...wake,front:true});
  }
  drawRoad(canvas,camera,firing||cutting?t:phase,scene,firing?firingDistance:cutting?sweep.distance:undefined);
 }
 return {animate,floor:grounded?floor:null,sweep};
}
