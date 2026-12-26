import {Vector3 as V,Quaternion as Q} from '../../../assets/three/three.module.min.js';
import {clipSet} from '../../../src/mechs/humanoid.mjs';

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
export function sample(root,id,t,revision=7){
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
 const drive=punch-.25*recoil;
 const close=revision>=7?guard*smooth(guard,.38,.93):guard;
 const active=1-Math.max(guard,punch,down);
 // Resting shields sit beside the ribs. Swing forward before closing across the chest.
 const stand=revision>=7?active*(1-speed)*(1-brake)*(1-hit)*(1-prep):0;
 const lift=1.75*idle+3*speed+2*brake-2*prep-3*block-4*hit-29*down;
 h.rotation.set(.045+.28*speed-.19*brake+.1*prep+.14*drive-.15*block-.31*hit+.29*down,
  0,.02*idle+.17*hit-.58*down);
 h.position.set(0,-51,0).applyQuaternion(h.quaternion).add(new V(0,51+lift,6*drive-3*prep-6*hit-6*block));
 b.waist.rotation.set(.018+.075*speed-.06*brake-.085*guard,-.36*prep+.48*drive-.19*hit,.075*prep-.085*drive);
 b.neck.rotation.set(-.05-.23*speed+.1*brake+.11*down,.28*prep-.32*drive,.055*hit);
 const power=(.75+.065*Math.sin(6*Math.PI*t)+.08*idle+.78*speed+.47*brake+.72*punch+.54*block)*(1-smooth(down,.08,.55));
 for(const s of [-1,1]){
  const get=n=>b[n+(s<0?'L':'R')];
  const hip=get('hip'),knee=get('knee'),ankle=get('ankle'),jet=get('jetMount'),nozzle=get('nozzle');
  hip.rotation.set(-.36-s*.10*active-.06*stand+.22*speed-.35*brake+.025*idle-.14*guard+s*.19*punch-.22*hit+.4*down, s*(.085+.11*guard), s*(.005+.435*guard+.08*brake));
  knee.rotation.x= .86+.14*stand-.20*speed+.26*brake+s*.05*active-.18*guard-.4*down;
  ankle.rotation.x=.69-.56*speed-.50*brake-.17*guard;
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
  reach(get('shoulder'),get('elbow'),get('wrist'),delta,new V(s*(.18+guard+1.1*bash),-.32-.5*guard,-1+.55*guard));
  const shield=get('shield');
  shield.rotation.set(-.07*active-.035*stand+.06*speed-.18*brake-.14*withdraw-.35*hit-.65*released,
    s*(.14*active+.29*speed+.2*withdraw+.6*hit-.03*bash),
    s*(.14*active+.28*speed+.15*hit+.8*released));
  shield.position.add(new V(s*14*released,-28*released,6*released));
 }
 return {speed,brake,guard,block,hit,down,prep,punch,power};
}
