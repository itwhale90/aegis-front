import {Vector3,MathUtils} from '../../../assets/three/three.module.min.js';
import {fieldFrame} from '../../../web/src/mechs/humanoid.mjs';
import {standardRig} from '../../../web/src/mechs/standard-rig.mjs';
import {clips,sample} from './motion.mjs';
import {palette} from './palette.mjs';

export const {createView}=standardRig(clips,sample,palette);

// Measure contact on the animated sockets once. A shield punch must travel
// farther than a sword strike to hit the same target on the same tile.
function measureCombo(root,rig){
 const contacts=clips.combo.contacts.map((phase,i)=>{
  sample(root,'combo',phase);
  const socket=i===0?rig.secondary:rig;
  const point=new Vector3(...socket.tip);
  if(socket.length)point.setLength(socket.length);
  root.getObjectByName(socket.weapon).localToWorld(point);
  point.y-=fieldFrame.centerY;
  return point;
 });
 sample(root,'rest',0);
 return contacts;
}

function project(point,yaw,pitch){
 const scale=fieldFrame.size/fieldFrame.span;
 const side=point.x*Math.cos(yaw)-point.z*Math.sin(yaw);
 const depth=point.x*Math.sin(yaw)+point.z*Math.cos(yaw);
 return {x:side*scale,y:(depth*Math.sin(pitch)-point.y*Math.cos(pitch))*scale};
}

export async function createFieldRig(url,renderer){
 if(!renderer)return standardRig(clips,sample,palette).createFieldRig(url);
 let root;
 const rendererRig=standardRig(clips,sample,palette,scene=>{root=scene});
 const [field,{rig}]=await Promise.all([
  rendererRig.createFieldRig(url,renderer),
  fetch(new URL('../mech.json',url)).then(r=>r.json())
 ]);
 const contacts=measureCombo(root,rig);
 return {...field,draw(canvas,yaw,pitch,id,t,target,...args){
  if(!target||id!=='combo')return field.draw(canvas,yaw,pitch,id,t,target,...args);
  const tip=field.draw(canvas,yaw,pitch,id,t,null,...args);
  const [bash,rise,cut]=clips.combo.contacts;
  const [first,second,last]=contacts.map(p=>project(p,yaw,pitch));
  const a=MathUtils.smoothstep(t,bash+.023,rise), b=MathUtils.smoothstep(t,rise+.025,cut);
  const drive=MathUtils.smoothstep(t,.055,bash)*(1-MathUtils.smoothstep(t,cut+.04,1));
  const shift=axis=>drive*(target[axis]-MathUtils.lerp(MathUtils.lerp(first[axis],second[axis],a),last[axis],b));
  canvas.style.transform='translate('+shift('x')+'px,'+shift('y')+'px)';
  if(t<=bash+.023){
   const p=root.getObjectByName(rig.secondary.weapon).localToWorld(new Vector3(...rig.secondary.tip));
   p.y-=fieldFrame.centerY;
   const shield=project(p,yaw,pitch);
   return {x:shield.x/55,y:-shield.y/55};
  }
  return tip;
 }};
}
