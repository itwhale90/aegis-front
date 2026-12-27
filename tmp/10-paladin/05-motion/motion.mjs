import {Vector3 as V,Quaternion as Q,Euler} from '../../../assets/three/three.module.min.js';
import {clipSet} from '../../../web/src/mechs/humanoid.mjs';

export const clips=clipSet({
 accelerate:{label:'가속',duration:1.1,peak:.86},
 brake:{label:'감속',duration:1.2,peak:.47},
 attack:{label:'사선 베기',duration:1.2,peak:.5},
 combo:{label:'검방 연격',duration:2,peak:.7,contacts:[.2,.425,.7]},
 block:{label:'방패 방어',duration:1.2,peak:.4}
});

const smooth=(t,a,b)=>{
 const k=Math.min(1,Math.max(0,(t-a)/(b-a)));
 return k*k*(3-2*k);
};
const cache=new WeakMap();
function reset(root){
 if(!cache.has(root)){
  const nodes={},rest=[];
  root.traverse(o=>{
   if(o.isMesh)return;
   nodes[o.name]=o;
   rest.push([o,o.position.clone(),o.quaternion.clone(),o.scale.clone()]);
  });
  cache.set(root,{nodes,rest});
 }
 const {nodes,rest}=cache.get(root);
 for(const [joint,p,q,s] of rest){
  joint.position.copy(p);joint.quaternion.copy(q);joint.scale.copy(s);
 }
 return nodes;
}

// Wrist targets in waist space relative to the shoulder, then the implement's
// pitch, yaw and roll relative to the hull. Grips never detach from the hands.
const blade=[-12,-19,11,.31,.80,1.31], buckler=[7,-15,15,-.17,.1,.12];
const raised=[-17,1,15,-1.25,-.41,.87],cocked=[-18,-9,11,.41,-.69,.63];
const cut=[-3,-7,22,-.08,.214,1.08], across=[-7,-9,19,.36,1.55,1.37];
const uppercut=[5,-13,18,-.31,.13,.54], overhead=[-7,-10,20,.11,.307,1.23];
const open=[13,-16,2,.03,.75,.37], ward=[-5,-3,23.6,-.1,.04,.03];
const strikes={
 attack:{
  sword:[[0,blade],[.30,raised],[.39,[-13,8,18,-.89,-.33,.87]],[.50,cut],[.525,cut],[.67,across],[.76,across],[1,blade]],
  shield:[[0,buckler],[.29,[6,-12,17,-.25,.36,.13]],[.47,open],[.7,open],[1,buckler]]
 },
 combo:{
  sword:[[0,blade],[.19,cocked],[.29,cocked],[.36,[-10,-15,14,.34,.07,.76]],
   [.425,uppercut],[.445,uppercut],
   [.54,[-12,7,18,-1.08,.33,.8]],[.60,[-12,8,19,-1.35,-.37,.93]],
   [.7,overhead],[.72,overhead],[.81,[-7,-14,17,.44,.89,1.13]],[1,blade]],
  shield:[[0,buckler],[.10,[4,-10,15,-.17,.14,.02]],[.2,ward],[.222,ward],
   [.31,[6,-11,13,.06,.37,.21]],[.42,open],[.56,buckler],[.68,open],[.81,open],[1,buckler]]
 },
 block:{
  sword:[[0,blade],[.36,[-18,-9,11,.41,-.69,.63]],[.60,[-18,-10,6,.62,-.42,.82]],[1,blade]],
  shield:[[0,buckler],[.30,ward],[.40,ward],[.49,[-3,-6,20,-.33,.16,.07]],[.65,ward],[1,buckler]]
 }
};
function track(keys,t){
 let i=1;
 while(i<keys.length-1&&keys[i][0]<t)i++;
 const [a,p]=keys[i-1],[b,q]=keys[i],w=smooth(t,a,b);
 return p.map((v,j)=>v+(q[j]-v)*w);
}

// Two rigid links. Keep the sword elbow high and the shield elbow low as the
// sword crosses the centre line. Solve the wrist *after* torso rotation.
function arm(b,side,pose){
 const upper=b['shoulder'+side],fore=b['elbow'+side],wrist=b['wrist'+side];
 const [x,y,z,pitch,yaw,roll]=pose,sign=side==='L'?-1:1;
 const a=fore.position,bone=wrist.position;
 const reach=a.length()+bone.length(),target=new V(x,y,z).multiplyScalar(reach/25.27);
 const d=Math.min(target.length(),reach-.18),axis=target.normalize();
 const along=(a.lengthSq()-bone.lengthSq()+d*d)/(2*d);
 const pole=sign<0?new V(-.62,.87,-.27):new V(.6,-.77,-.81);
 const elbow=pole.addScaledVector(axis,-pole.dot(axis)).normalize()
  .multiplyScalar(Math.sqrt(Math.max(0,a.lengthSq()-along*along))).addScaledVector(axis,along);
 upper.quaternion.setFromUnitVectors(a.clone().normalize(),elbow.clone().normalize());
 const bend=new Q().setFromUnitVectors(bone.clone().normalize(),axis.multiplyScalar(d).sub(elbow).normalize());
 fore.quaternion.copy(upper.quaternion).invert().multiply(bend);
 const orientation=new Q().setFromEuler(new Euler(pitch,yaw,sign<0?0:roll,'YXZ'));
 const lower=b.waist.quaternion.clone().multiply(bend);
 wrist.quaternion.copy(lower).invert().multiply(orientation);
 // Let the palm roll the blade about the hilt without orbiting the wrist.
 if(sign<0)b.gripL.rotation.z=roll;
}

export function sample(root,id,t){
 const b=reset(root),h=b.Hull;
 if(id==='rest')return {power:0};
 const span=(a,c,d,e)=>smooth(t,a,c)*(1-smooth(t,d,e));
 const wave=id==='hover'?Math.sin(2*Math.PI*t):0;
 const lag=id==='hover'?Math.cos(2*Math.PI*t)-1:0;
 const speed=id==='boost'?span(0,.37,.55,.82):id==='accelerate'?smooth(t,0,.86):id==='brake'?1-smooth(t,0,.47):0;
 const brake=id==='boost'?span(.55,.81,.82,1):id==='brake'?span(0,.47,.5,1):0;
 const solo=id==='attack',combo=id==='combo';
 const wind=solo?span(0,.30,.34,.50):combo?span(.44,.60,.61,.70):0;
 const smash=solo?span(.33,.5,.525,.8):combo?span(.61,.7,.72,.9):0;
 const follow=solo?span(.5,.68,.70,1):combo?span(.7,.8,.815,1):0;
 const guard=id==='block'?span(.01,.28,.64,1):combo?span(.01,.195,.23,.4):0;
 const recoil=id==='block'?span(.4,.49,.51,.67):0;
 const bash=combo?span(.09,.20,.22,.32):0;
 const rise=combo?span(.29,.425,.435,.56):0;
 const vault=combo?span(.425,.56,.63,.76):0;
 const hit=id==='hit'?span(.21,.28,.31,.82):0;
 const down=id==='down'?smooth(t,.19,.94):0;
 const swivel=-.49*wind+.52*smash+.49*rise+.40*follow-.713*guard+.31*hit;
 const lift=2.2*wave+3*speed+1.9*brake+18*vault+(combo?13:7)*smash-7*rise-3.7*follow-2*recoil-3*hit-31*down;
 const push=6*smash+4*rise+8*bash-4*wind-7*recoil-8*hit;
 const power=(.78+.09*wave+.71*speed+.59*brake+.56*smash+.86*rise+.41*bash+.44*recoil)*(1-smooth(down,.03,.54));
 const pivot=b.hipL.position.y;
 h.rotation.set(.105+.011*wave+.40*speed-.36*brake+.12*smash-.12*rise+.14*bash-.19*recoil-.32*hit+.39*down,
  0,.09*wind-.115*follow+.025*wave+.17*hit-.7*down);
 h.position.set(0,-pivot,0).applyQuaternion(h.quaternion).add(new V(0,pivot+lift,push));
 b.waist.rotation.set(.025+.07*speed-.11*wind+.085*follow-.13*guard,swivel,0);
 b.neck.rotation.set(-.054-.29*speed+.19*brake+.12*wind-.09*smash+.185*down,-swivel*.78,-.08*wind);
 for(const s of [-1,1]){
  const side=s<0?'L':'R',node=part=>b[part+side];
  const hip=node('hip'),knee=node('knee'),ankle=node('ankle');
  hip.rotation.set(-.27+.123*s+.22*speed-.36*brake+.015*lag+.18*s*swivel-.25*s*vault-.15*hit+.33*down,
   .08*s,s*(.07+.10*guard+.08*brake+.06*smash));
  knee.rotation.x=.71-.17*speed+.12*brake+.13*wind+.14*vault-.03*lag-.37*down;
  ankle.rotation.set(.78+.035*wave-.39*speed-.33*brake-.12*wind,.085*s,.05*s);
  node('booster').rotation.set(-.34+.045*lag+.09*speed-.035*brake+.08*rise,-.06*s-.11*swivel,s*(.022+.14*wind+.09*brake+.14*down));
  const plate=node('pauldron');
  if(plate)plate.rotation.set(-.07*speed-.12*(s<0?wind:guard),0,s*(.055+.022*wave+.18*(s<0?wind:guard)));
  const mount=node('jetMount'),nozzle=node('nozzle');
  mount.position.x+=s*3.25;mount.position.z+=3.8;
  const axis=nozzle.position.clone().normalize();
  const jet=new V(s*(.66+.11*brake),-1+.32*speed,.09-1.41*speed+.18*brake-.18*smash).normalize();
  mount.quaternion.setFromUnitVectors(axis,jet.applyQuaternion(hip.quaternion.clone().invert()));
  nozzle.quaternion.setFromUnitVectors(new V(0,-1,0),axis);
  nozzle.scale.y=Math.max(.001,power);
  const pose=strikes[id];
  const hand=pose?track(s<0?pose.sword:pose.shield,t):(s<0?blade:buckler).slice();
  hand[0]+=s*(speed*2+brake*2+4*hit+6*down);
  hand[1]+=.84*wave+.35*lag+8*speed+6*brake+4*hit+9*down;
  hand[2]+=(s<0?-21:3)*speed+4*brake-3*hit-12*down;
  hand[3]+=.018*lag+(s<0?.35:.17)*speed+.25*brake+.36*hit+.76*down;
  hand[4]+=(s<0?-2.47:-.10)*speed+s*(.42*hit+.72*down);
  hand[5]+=s*(.09*brake+.35*down)+(s<0?-1.63*speed:0);
  arm(b,side,hand);
 }
 root.updateMatrixWorld(true);
 return {power,speed,brake,guard,hit,down};
}
