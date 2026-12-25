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
 // Blend the open hover pose out before contact, preserving the strike pivot.
 const attack=id==='rend'?smooth(t,0,.29)*(1-smooth(t,.66,1)):0;
 const open=1-Math.max(attack,speed,down,hit);
 b.waist.rotation.set(.19+.09*open+.06*prep+.10*cut,.035+.035*open-.47*prep+.5*cut+.34*follow,.055*prep-.14*cut);
 b.neck.rotation.set(-.17-.22*speed-.1*cut,.04*open+.31*prep-.48*cut-.20*follow,0);
 for(const [side,sign] of [['L',-1],['R',1]]){
  const node=part=>b[part+side],strike=side==='L';
  const swing=strike?reach:-.34*cut;
  node('shoulder').rotation.z+=sign*(.77+.025*glide-.16*speed+.16*prep-.61*swing+.18*hit);
  node('shoulder').rotation.x+=.08+.43*speed+.63*prep*(strike?1:-.6)-1.33*swing;
  node('shoulder').rotation.y=(strike?-.25*cut+.55*follow:0)+sign*.065*open;
  node('elbow').rotation.x-=.10+.16*prep+.15*follow;
  node('wrist').rotation.x-=.20+.09*prep-.03*cut-.15*swing;
  node('wrist').rotation.z-=sign*(.59-.42*swing);
  node('wrist').rotation.y=sign*(.04-.07*swing);
  // The wrist turns the claws in, the elbow opens the palm away from the thigh.
  node('shoulder').rotation.z-=sign*.272*open;
  node('shoulder').rotation.x+=(.22-sign*.15)*open;
  node('elbow').rotation.set(node('elbow').rotation.x+.14*open,.05*sign*open,.495*sign*open);
  node('wrist').rotation.x+=(-.47+sign*.09)*open;
  node('wrist').rotation.y-=sign*.02*open;
  node('wrist').rotation.z-=sign*.05*open;
  node('booster').rotation.x-=.50+.05*open-.22*speed;
  node('booster').rotation.z-=sign*.10;
  node('booster').rotation.y=-sign*(.09+.13*speed)-.035;
  node('booster').rotation.z+=sign*.235*open;
  node('booster').rotation.y+=(sign*.05+.035)*open;
  node('hip').rotation.x+=.09+sign*.22*cut-.125*open;
  node('hip').rotation.y=.09*open;
  node('knee').rotation.x+=.07+.15*speed+.046*open;
  node('ankle').rotation.x+=.08+.34*open;
  node('jetMount').rotation.z=sign*(.14-.19*open);
  node('jetMount').rotation.y=-sign*(.31-.03*open);
  node('jetMount').rotation.x=-.51+.09*open;
  node('nozzle').rotation.z=sign*.68;
  node('ankle').rotation.z+=sign*.1;
  node('hip').rotation.z-=sign*(.04-.006*open);
  const curl=.03*glide-.21*prep+.14*cut+.36*follow+.18*hit;
  for(let i=0;i<3;i++){
   const finger=node('finger'+i);
   if(!finger)continue;
   finger.rotation.z=sign*((i-1)*.115-curl*(.38+i*.09));
   finger.rotation.x=(1-i)*(-.045+curl*.4);
   node('tip'+i).rotation.z=-sign*(curl*(1+i*.15)+open*(i===0?.13:.11));
  }
  if(node('thumb'))node('thumb').rotation.set(-.27*open,0,sign*(.08+curl*.82));
  if(node('thumbTip'))node('thumbTip').rotation.x=.09+curl*.86;
  node('nozzle').scale.set(.6,Math.max(power,.001),.6);
 }
 root.updateMatrixWorld(true);
 return state;
}
