// Flatten each rigid limb of the actual web models in its rest pose. Retain
// pivots and contact patches for Godot, without an external glTF exporter.
import * as T from '../../assets/three/three.module.min.js';
import {makeEscort,poseEscort} from '../../web/src/mechs/escort-model.mjs';
import {makeLancer,animateLancer} from '../../web/src/mechs/lancer-model.mjs';
import {makeTempest,poseTempest} from '../../web/src/mechs/tempest-model.mjs';
const vec=v=>v.toArray().map(x=>Math.round(x*10000)/10000);
export function exportStandards(){
 const all={};
 for(const key of ['scout','shield','line','cannon','tempest']){
  const m=key==='cannon'?makeLancer({retro:true}):key==='tempest'?makeTempest():makeEscort(key);
  (key==='cannon'?animateLancer:key==='tempest'?poseTempest:poseEscort)(m,0,.1,true);
  m.root.updateMatrixWorld(true);
  const pivot=n=>n.getWorldPosition(new T.Vector3());
  const parts=new Map([[m.root,'base'],[m.chest,'chest']]);
  m.legs.forEach((leg,i)=>{parts.set(leg.leg??leg.hip,'hip'+i);parts.set(leg.shin??leg.knee,'knee'+i)});
  m.arms?.forEach(({arm},i)=>parts.set(arm,'arm'+i));
  const data={};
  for(const [n,id] of parts){
   let p=n.parent;
   while(p&&!parts.has(p))p=p.parent;
   data[id]={parent:parts.get(p)??'',pos:vec(pivot(n).sub(p?pivot(p):new T.Vector3())),v:[],colors:[]};
  }
  const box=new T.Box3();
  m.root.traverse(n=>{
   if(!n.isMesh||!n.visible||n.name==='Ink'||n.material.side===T.BackSide)return;
   let p=n;
   while(!parts.has(p))p=p.parent;
   const part=data[parts.get(p)],o=pivot(p),g=n.geometry;
   const c=n.material.color.clone();
   if(n.material.emissive?.getHex())c.lerp(n.material.emissive,.55);
   const color=n.userData.paintLevel===1||n.userData.shoulder?'team':c.getHexString();
   const count=g.index?.count??g.attributes.position.count;
   part.colors.push([part.v.length/3,color]);
   for(let i=0;i<count;i++){
    const v=new T.Vector3().fromBufferAttribute(g.attributes.position,g.index?g.index.getX(i):i).applyMatrix4(n.matrixWorld);
    box.expandByPoint(v);
    part.v.push(...vec(v.sub(o)));
   }
  });
  const scale=({line:1.49,scout:1.35,shield:1.53,cannon:1.49,tempest:1.65})[key]/(box.max.y-box.min.y);
  // Keep each effect socket in joint space. Aiming and recoil change its world position.
  const socket=m.arms?.[key==='shield'?1:0].arm??m.chest;
  const muzzle={parent:parts.get(socket),offset:vec(pivot(m.muzzle).sub(pivot(socket)))};
  const tubes=m.pods?.map(pod=>pod.tubes.map(t=>vec(pivot(t).sub(pivot(m.chest)))));
  all[key]={parts:data,muzzle,tubes,scale,floor:box.min.y,weight:({scout:.82,shield:1.55,line:1,cannon:1.27,tempest:1.22})[key]};
 }
 return all;
}
