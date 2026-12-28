import {CLASSES,DIRS,weaponFor} from './data.mjs';
import {reachable,inShotRange,traceBeam} from './rules.mjs';
import {mapOf,terrain,elevationAt} from '../maps/stages.mjs';
import {hasAbility} from './roster.mjs';

// Heuristic for the next reply, not a guaranteed damage preview. Each opponent
// contributes its strongest option once, regardless of firing positions.
// Keep one layer per opponent so a hypothetical kill costs one subtraction.
export function dangerMap(s,foes){
 const {width:w,height:h}=mapOf(s);
 const sum=new Float32Array(w*h),layers=new Map();
 for(const u of foes){
  if(u.hp<=0)continue;
  const layer=new Float32Array(w*h),spec=CLASSES[u.type];
  layers.set(u.id,layer);
  const beam=u.type==='cannon',rocket=u.type==='tempest',sniper=u.type==='sniper';
  const jump=u.type==='scout',melee=!!weaponFor(u).attackKind;
  const radius=rocket?spec.salvoRange+1:jump?4:sniper?spec.range+1:spec.shotRange??spec.range;
  const fixed=hasAbility(u,'precision');
  const p={x:0,y:0};
  for(const pos of [u,...reachable(s,u.id)]){
   const moving=pos!==u,weight=moving ? .42 : 1;
   const a=moving?{...u,x:pos.x,y:pos.y,moved:true}:u;
   const z=sniper?elevationAt(s,a.x,a.y):0;
   if(beam){
    const board=moving?{...s,units:{...s.units,[u.id]:a}}:s;
    for(const dir of Object.keys(DIRS)){
     const {cells,stop}=traceBeam(board,u.id,dir);
     for(const c of cells){
      if(stop&&c.x===stop.x&&c.y===stop.y&&stop.kind!=='shield')break;
      const i=c.y*w+c.x;
      layer[i]=Math.max(layer[i],weight*(u.charged?3:2));
     }
    }
   }
   for(let y=Math.max(0,a.y-radius);y<=Math.min(h-1,a.y+radius);y++){
    const dy=Math.abs(y-a.y),span=radius-dy;
    for(let x=Math.max(0,a.x-span);x<=Math.min(w-1,a.x+span);x++){
     const d=dy+Math.abs(x-a.x),i=y*w+x;
     if(!d)continue;
     let value;
     if(rocket)value=weight*(d<2||d>spec.salvoRange?1:spec.centerDamage);
     // Conservative jump envelope avoids enumerating every walk × jump path.
     else if(jump&&d>1)value=.32*spec.damage;
     else{
      p.x=x;p.y=y;
      if(!inShotRange(s,a,p))continue;
      const bonus=sniper?Number(z>elevationAt(s,x,y)):Number(fixed&&!moving);
      const cover=Number(!melee&&terrain(x,y,s)==='cover');
      value=weight*Math.max(1,(spec.shotDamage??spec.damage)+bonus-cover);
     }
     if(value>layer[i])layer[i]=value;
    }
   }
  }
  for(let i=0;i<sum.length;i++)sum[i]+=layer[i];
 }
 const estimate=(p,actor,excludedId)=>{
  const i=p.y*w+p.x;
  return Math.max(0,sum[i]-(layers.get(excludedId)?.[i]??0));
 };
 estimate.remove=id=>{
  const layer=layers.get(id);
  if(!layer)return;
  for(let i=0;i<sum.length;i++)sum[i]-=layer[i];
  layers.delete(id);
 };
 return estimate;
}
