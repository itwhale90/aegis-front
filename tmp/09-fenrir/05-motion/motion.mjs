import {clipSet} from '../../../src/mechs/humanoid.mjs';
import {sampleBody} from '../../../src/mechs/standard-rig.mjs';

export const clips=clipSet({rend:{label:'클로 베기',duration:1.55,peak:.47}});
const smooth=(x,a,b)=>{
 const k=Math.max(0,Math.min(1,(x-a)/(b-a)));
 return k*k*(3-2*k);
};
const cache=new WeakMap();
function parts(root){
 if(!cache.has(root)){
  const nodes={};
  root.traverse(o=>{if(!o.isMesh)nodes[o.name]=o});
  cache.set(root,nodes);
 }
 return cache.get(root);
}

export function sample(root,id,t){
 const b=parts(root),state=sampleBody(root,id,t,clips[id].peak);
 const {speed,hit,down}=state;
 const cycle=Math.sin(2*Math.PI*t);
 const prep=id==='rend'?smooth(t,0,.29)*(1-smooth(t,.30,.46)):0;
 const cut=id==='rend'?smooth(t,.3,.47)*(1-smooth(t,.53,.94)):0;
 const follow=id==='rend'?smooth(t,.47,.62)*(1-smooth(t,.64,1)):0;
 const reach=cut-.37*follow;
 const glide=id==='hover'?cycle:0;
 const power=Math.max(0,1-down)*(.64+.11*glide+.78*speed+.96*cut);
 b.waist.rotation.set(.19+.06*prep+.10*cut,.035-.47*prep+.5*cut+.34*follow,.055*prep-.14*cut);
 b.neck.rotation.set(-.17-.22*speed-.1*cut,.31*prep-.48*cut-.20*follow,0);
 for(const [side,sign] of [['L',-1],['R',1]]){
  const node=part=>b[part+side],strike=side==='L';
  const swing=strike?reach:-.34*cut;
  node('shoulder').rotation.z+=sign*(.77+.025*glide-.16*speed+.16*prep-.61*swing+.18*hit);
  node('shoulder').rotation.x+=.08+.43*speed+.63*prep*(strike?1:-.6)-1.33*swing;
  node('shoulder').rotation.y=strike?-.25*cut+.55*follow:0;
  node('elbow').rotation.x-=.10+.16*prep+.15*follow;
  node('wrist').rotation.x-=.20+.09*prep-.03*cut-.15*swing;
  node('wrist').rotation.z-=sign*(.59-.42*swing);
  node('wrist').rotation.y=sign*(.04-.07*swing);
  node('booster').rotation.x-=.50-.22*speed;
  node('booster').rotation.z-=sign*.10;
  node('booster').rotation.y=-sign*(.09+.13*speed)-.035;
  node('hip').rotation.x+=.09+sign*.22*cut;
  node('knee').rotation.x+=.07+.15*speed;
  node('ankle').rotation.x+=.08;
  node('jetMount').rotation.z=sign*.14;
  node('jetMount').rotation.y=-sign*.31;
  node('jetMount').rotation.x=-.51;
  node('nozzle').rotation.z=sign*.68;
  node('ankle').rotation.z+=sign*.1;
  node('hip').rotation.z-=sign*.04;
  const curl=.03*glide-.21*prep+.14*cut+.36*follow+.18*hit;
  for(let i=0;i<3;i++){
   const finger=node('finger'+i);
   if(!finger)continue;
   finger.rotation.z=sign*((i-1)*.055-curl*(.38+i*.09));
   finger.rotation.x=(1-i)*(.07+curl*.24);
   node('tip'+i).rotation.z=-sign*(curl*(1+i*.15));
  }
  if(node('thumb'))node('thumb').rotation.z=sign*curl*.82;
  if(node('thumbTip'))node('thumbTip').rotation.x=.09+curl*.86;
  node('nozzle').scale.set(.78,Math.max(power,.001),.78);
 }
 root.updateMatrixWorld(true);
 return state;
}
