import {Vector3 as V,Quaternion as Q} from '../../../assets/three/three.module.min.js';
import {clipSet} from '../../../web/src/mechs/humanoid.mjs';

export const clips=clipSet({
 accelerate:{label:'가속',duration:1.3,peak:.86},
 brake:{label:'감속',duration:1.32,peak:.45},
 attack:{label:'실드 배시',duration:1.72,peak:.46},
 guard:{label:'방어 전개',duration:2.45,peak:.51},
 block:{label:'공격 차단',duration:1.96,peak:.49}
});
const smooth=(t,a,b)=>{const u=Math.min(1,Math.max(0,(t-a)/(b-a)));return u*u*(3-2*u)};
const cache=new WeakMap();
function joints(root){
 if(!cache.has(root)){
  const nodes={};
  root.traverse(o=>{if(!o.isMesh)nodes[o.name]=o});
  const rest=Object.values(nodes).map(o=>[o,o.position.clone(),o.quaternion.clone(),o.scale.clone()]);
  cache.set(root,{nodes,rest});
 }
 const {nodes,rest}=cache.get(root);
 for(const [o,p,q,s] of rest){o.position.copy(p);o.quaternion.copy(q);o.scale.copy(s)}
 return nodes;
}
// Two rigid links. Solve in the waist frame so body pitch cannot change arm length.
export function reach(upper,fore,hand,delta,pole){
 const a=fore.position,b=hand.position;
 const target=a.clone().add(b).add(delta),d=target.length(),axis=target.normalize();
 if(d>=a.length()+b.length()||d<=Math.abs(a.length()-b.length()))throw Error('Arm outside reach: '+d);
 const along=(a.lengthSq()-b.lengthSq()+d*d)/(2*d);
 const elbow=pole.addScaledVector(axis,-pole.dot(axis)).normalize()
   .multiplyScalar(Math.sqrt(a.lengthSq()-along*along)).addScaledVector(axis,along);
 upper.quaternion.setFromUnitVectors(a.clone().normalize(),elbow.clone().normalize());
 const lower=new Q().setFromUnitVectors(b.clone().normalize(),axis.multiplyScalar(d).sub(elbow).normalize());
 fore.quaternion.copy(upper.quaternion).invert().multiply(lower);
 hand.quaternion.copy(lower).invert();
}
export function sample(root,id,t,revision=21){
 const b=joints(root),h=b.Hull;
 const span=(a,b,c,d)=>smooth(t,a,b)*(1-smooth(t,c,d));
 if(id==='rest')return {power:0};
 const wave=Math.sin(Math.PI*2*t),idle=id==='hover'?wave:0;
 const speed=id==='accelerate'?smooth(t,0,.86):id==='brake'?1-smooth(t,0,.46):id==='boost'?span(0,.39,.54,.81):0;
 const brake=id==='brake'?span(.05,.45,.47,1):id==='boost'?span(.58,.8,.81,1):0;
 const guard=id==='guard'?span(.05,.38,.68,.99):id==='block'?span(0,.32,.69,1):0;
 const block=id==='block'?span(.485,.53,.54,.68):0;
 const hit=id==='hit'?span(.24,.31,.33,.8):0;
 const down=id==='down'?smooth(t,.22,.97):0;
 const prep=id==='attack'?span(.01,.27,.29,.46):0;
 const punch=id==='attack'?span(.29,.46,.51,.89):0;
 const recoil=id==='attack'?span(.47,.57,.58,.78):0;
 // Let the arm settle after impact while the trunk arrests its travel.
 const weighted=revision>=19;
 const settle=weighted&&id==='attack'?span(.57,.68,.71,.94):0;
 const absorb=weighted&&id==='block'?span(.515,.575,.59,.77):0;
 const drive=punch-.25*recoil-.085*settle;
 const close=revision>=7?guard*smooth(guard,.38,.93):guard;
 const active=1-Math.max(guard,punch,down);
 // Resting shields sit beside the ribs. Swing forward before closing across the chest.
 const stand=revision>=7?active*(1-speed)*(1-brake)*(1-hit)*(1-prep):0;
 // Carry the same pose through the starts and recoveries of every clip.
 const carry=revision>=10?stand:0;
 // Straighten the plates early in the guard so their lower corners clear the chest.
 const open=carry*(1-smooth(guard,0,.32));
 const lag=id==='hover'?Math.cos(2*Math.PI*t)-1:0;
 const follow=weighted?lag*.5:0;
 const lift=1.75*idle+3*speed+2*brake-2*prep-3*block-4*hit-29*down;
 h.rotation.set(.045+carry*(.082+.012*idle)+.28*speed-.19*brake+.1*prep+.14*drive-.15*block-.31*hit+.29*down,
  0,.02*idle+.17*hit-.58*down);
 h.position.set(0,-51,0).applyQuaternion(h.quaternion).add(new V(0,51+lift,6*drive-3*prep-6*hit-6*block));
 b.waist.rotation.set(.018+.075*speed-.06*brake-.085*guard,.063*carry-.36*prep+.48*drive-.19*hit,.075*prep-.085*drive);
 b.neck.rotation.set(-.05+carry*(.017-.018*idle)-.23*speed+.1*brake+.11*down,-.02*carry+.28*prep-.32*drive,.055*hit);
 if(weighted){
  h.position.y+=.48*follow-1.15*absorb+.72*settle;
  h.position.z+=1.6*settle-1.4*absorb;
  b.neck.rotation.x+=.019*follow-.054*prep+.073*recoil+.09*absorb;
  b.neck.rotation.y+=.085*settle;
  b.waist.rotation.y+=.04*prep-.072*recoil;
 }
 const power=(.75+.065*Math.sin(6*Math.PI*t)+.08*idle+.78*speed+.47*brake+.72*punch+.54*block)*(1-smooth(down,.08,.55));
 for(const s of [-1,1]){
  const get=n=>b[n+(s<0?'L':'R')];
  const hip=get('hip'),knee=get('knee'),ankle=get('ankle'),jet=get('jetMount'),nozzle=get('nozzle');
  hip.rotation.set(-.36+carry*(-.061+.21*s-.018*lag)-s*.10*active-.06*stand+.22*speed-.35*brake+.025*idle-.14*guard+s*.19*punch-.22*hit+.4*down, s*(.085+.11*guard), s*(.005+carry*.075+.435*guard+.08*brake));
  knee.rotation.x= .86+carry*(-.255-.077*s+.023*lag)+.14*stand-.20*speed+.26*brake+s*.05*active-.18*guard-.4*down;
  ankle.rotation.x=.69+carry*(.515+.038*idle)-.56*speed-.50*brake-.17*guard;
  if(weighted){
   // Keep the toe pointed below the ankle as the two knees counterbalance.
   hip.rotation.x+=carry*(.085-.065*s)+.12*s*prep-.08*s*recoil;
   knee.rotation.x+=carry*(.018*s-.063)+.13*absorb+.11*prep-.07*settle;
   ankle.rotation.x-=carry*(.53+.04*s)+.12*prep+.14*absorb;
   ankle.rotation.y+=s*.07*carry;
   if(revision>=20){
    ankle.rotation.x+=.165*carry;
    ankle.rotation.z+=s*.067*carry;
    hip.rotation.z+=s*.045*carry;
   }
  }
  // The common skeleton mounts the nozzle on the thigh. Follow the shin around the knee.
  jet.position.sub(knee.position).applyQuaternion(knee.quaternion).add(knee.position);
  // Gimballed outlets. Tilt with thrust, rather than burying the jet under the ankle.
  jet.position.x+=s*(1.85+guard*1.45);
  const direction=new V(s*(.67+.12*speed+.12*guard),-.94+.16*speed,-.01-1.19*speed+.15*brake).normalize();
  jet.quaternion.setFromUnitVectors(nozzle.position.clone().normalize(),direction.applyQuaternion(hip.quaternion.clone().invert()));
  nozzle.quaternion.setFromUnitVectors(new V(0,-1,0),nozzle.position.clone().normalize());
  nozzle.scale.set(1,Math.max(.001,power),1);
  const left=s<0;
  const spark=get('Jet_Impact');
  if(spark){
   const pulse=id==='block'?span(.452,.488,.504,.606):id==='attack'?span(.431,.46,.477,.563):0;
   spark.position.x+=guard*16.35;
   spark.scale.setScalar(.001+pulse);
   spark.rotation.z=.47*pulse;
  }
  const bash=left?punch:0;
  const withdraw=left?prep:punch;
  const advance=4*guard*(1-guard);
  const released=down*(left?1:.8);
  const delta=new V(s*(-31.65*close-12*bash+3*withdraw+3*speed+4*hit),
    3+1.4*idle-3*stand+9*speed+4*brake+6*advance+13*bash+3*withdraw-3.35*guard-4*down,
    1+17*guard+9*advance+(revision>=7?3*guard-6.4*stand*(1-guard)-8*prep:0)+30*bash-6*withdraw-11*speed+9*brake-4*hit);
  // Raise and spread the fists, letting the elbows drift out on the upstroke.
  delta.x+=s*open*(.45+.32*idle);
  delta.y+=open*(.73-1.66*idle+.5*lag);
  delta.z+=open*(5.7+.52*lag);
  if(weighted){
   delta.y+=open*(.38*s+.55*follow)+1.45*settle-1.2*absorb;
   delta.z+=open*.92*s+(left?-2.1*recoil+1.1*settle:2*prep);
  }
  reach(get('shoulder'),get('elbow'),get('wrist'),delta,new V(s*(.18+.36*open+guard+1.1*bash),-.32-.5*guard,-1+.55*guard));
  const shield=get('shield');
  shield.rotation.set(-.07*active-.035*stand+.06*speed-.18*brake-.14*withdraw-.35*hit-.65*released,
    s*(.14*active+.29*speed+.2*withdraw+.6*hit-.03*bash),
    s*(.14*active+.28*speed+.15*hit+.8*released));
  if(weighted){
   shield.rotation.x+=.025*follow*open+(left?.075*recoil-.052*settle:0);
   shield.rotation.y+=s*(.04*prep+.028*settle+.046*open);
  }
  if(open){
   // Split cant between wrist and shield swivel without uncoupling the grip.
   const hand=get('wrist'),roll=s*open*(.103+.012*idle),yaw=s*open*(.095+.008*lag);
   shield.rotation.x-=.011*open;
   shield.rotation.y+=yaw;
   shield.rotation.z+=roll;
   const turn=new Q().setFromAxisAngle(new V(0,1,0),yaw*.85)
    .multiply(new Q().setFromAxisAngle(new V(0,0,1),roll*.84));
   hand.quaternion.multiply(turn);
   shield.quaternion.premultiply(turn.invert());
  }
  shield.position.add(new V(s*14*released,-28*released,6*released));
 }
 return {speed,brake,guard,block,hit,down,prep,punch,power};
}
