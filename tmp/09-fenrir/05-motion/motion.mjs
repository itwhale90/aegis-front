import {clipSet} from '../../../web/src/mechs/humanoid.mjs';
import {sampleBody} from '../../../web/src/mechs/standard-rig.mjs';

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
  // During hover the forearm extends along its narrow sliding link.
  const wrist=node('wrist');
  wrist.userData.bindY??=wrist.position.y;
  wrist.position.y=wrist.userData.bindY-(node('claw')?8*open:0);
  // The wrist turns the claws in, the elbow opens the palm away from the thigh.
  node('shoulder').rotation.z-=sign*.125*open;
  node('shoulder').rotation.x+=(.078-sign*.065)*open;
  node('elbow').rotation.set(node('elbow').rotation.x+.14*open,.05*sign*open,.255*sign*open);
  node('wrist').rotation.x+=(-.79+sign*.025)*open;
  node('wrist').rotation.z-=sign*.16*open;
  node('wrist').rotation.y-=sign*.52*open;

  node('booster').rotation.x-=.50+.05*open-.22*speed;
  node('booster').rotation.z-=sign*.10;
  node('booster').rotation.y=-sign*(.09+.13*speed)-.035;
  node('booster').rotation.z+=sign*.235*open;
  node('booster').rotation.y+=(sign*.05+.035)*open;
  node('hip').rotation.x+=.09+sign*.22*cut-.039*open;
  node('hip').rotation.y=.09*open;
  node('knee').rotation.x+=.07+.15*speed-.055*open;
  node('ankle').rotation.x+=.08+.41*open;
  node('jetMount').rotation.z=sign*(.14-.19*open);
  node('jetMount').rotation.y=-sign*(.31-.03*open);
  node('jetMount').rotation.x=-.51+.09*open;
  node('nozzle').rotation.z=sign*.68;
  node('ankle').rotation.z+=sign*.1;
  node('hip').rotation.z-=sign*(.04-.006*open);
  // Flex the three digits in the palm plane. No camera-dependent offsets.
  // At the follow-through, cut still has weight. Limit their combined flexion.
  const curl=.03*glide-.21*prep+.14*cut+(.36-.14*smooth(t,.5,.60))*follow+.18*hit;
  if(node('claw'))poseHand(root,side,curl,open);
  node('nozzle').scale.set(.6,Math.max(power,.001),.6);
 }
 root.updateMatrixWorld(true);
 return state;
}

export function poseHand(root,side,curl,open=1){
 const nodes=parts(root),sign=side==='L'?-1:1;
 for(let i=0;i<3;i++){
  const finger=nodes['finger'+i+side];
  if(!finger)continue;
  finger.rotation.z=-sign*curl*(.47+.04*(i-1));
  finger.rotation.x=(1-i)*.045;
  nodes['tip'+i+side].rotation.z=-sign*(curl*1.15+open*.045);
 }
 nodes['thumb'+side].rotation.set(-.08*open,0,sign*(.05+curl*.36));
 nodes['thumbTip'+side].rotation.z=sign*curl*.55;
}
