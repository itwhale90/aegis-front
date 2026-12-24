import {choreograph} from './regulus-choreography.mjs';
import {strike} from './regulus-strike.mjs';
import {Vector3} from '../assets/three/three.module.min.js';
import {setRegulusPose} from './regulus-pose.mjs';

export const clips={
 hover:{label:'부유',duration:2.4,peak:.25},
 boost:{label:'가속 · 감속',duration:2.2,peak:.41},
 thrust:{label:'창 찌르기',duration:1.6,peak:.44},
 rush:{label:'돌진 공격',duration:2,peak:.5},
 hit:{label:'피격 · 반동',duration:1.5,peak:.28},
 down:{label:'격파',duration:2.4,peak:.56}
};
const smooth=(x,a,b)=>{
 const t=Math.min(1,Math.max(0,(x-a)/(b-a)));
 return t*t*(3-2*t);
};
const cache=new WeakMap();
function rig(root){
 if(!cache.has(root)){
  const nodes={},jets=[];
  root.traverse(o=>{
   if(!o.isMesh)nodes[o.name]=o;
   if(o.name.startsWith('Jet_'))jets.push(o);
  });
  cache.set(root,{nodes,jets});
 }
 return cache.get(root);
}

function setFlames(b,jets,force){
 for(const jet of jets){
  const outlet=b['nozzle'+jet.parent.name.at(-1)].position;
  const scale=Math.max(.001,force);
  jet.scale.setScalar(scale);
  jet.position.copy(outlet).multiplyScalar(1-scale);
 }
}

// Sample absolute phase so that seeking backwards, pausing and exporting agree.
export function sampleRegulus(root,id,t,legacy=false,version=12){
 const {nodes:b,jets}=rig(root);
 if(version>=13&&['thrust','rush','boost'].includes(id)){
  const state=choreograph(root,b,id,t,clips[id],version);
  setFlames(b,jets,state.force);
  b.Regulus_R1.updateMatrixWorld(true);
  return state;
 }
 if(!legacy&&(id==='rush'||id==='thrust')){
  const {duration,peak}=clips[id];
  const state=strike(root,b,id==='rush',(t-peak)*duration);
  setFlames(b,jets,state.force);
  b.Regulus_R1.updateMatrixWorld(true);
  return {...state,peak};
 }
 const ramp=(a,z)=>smooth(t,a,z);
 const pulse=(a,p,q,z)=>ramp(a,p)*(1-ramp(q,z));
 const cycle=t*2*Math.PI,breath=Math.sin(cycle);
 const idle=id==='hover'?1:0;
 const drive=id==='boost'?pulse(.06,.28,.55,.81):0;
 const brake=id==='boost'?pulse(.52,.7,.75,.96):0;
 const rush=id==='rush',attack=rush||id==='thrust',peak=clips[id].peak;
 const ready=attack?pulse(.025,.26,.32,peak):0;
 const aim=attack?pulse(.055,.29,peak+.12,.94):0;
 const stab=attack?pulse(rush ? .32 : .29,peak,peak+.055,.84):0;
 const kick=attack?pulse(peak,peak+.09,peak+.105,peak+.25):0;
 const impact=id==='hit'||id==='down';
 const shock=impact?pulse(.18,.236,.28,.59):0;
 const recover=id==='hit'?pulse(.41,.59,.63,.91):0;
 const fail=id==='down'?ramp(.31,.72):0;
 const burst=id==='down'?ramp(.53,.67):0;
 const speed=drive+(rush?stab:0);
 const force=(1+.1*Math.sin(5*cycle)+1.18*speed+.38*ready+.46*brake-.51*shock)*(1-ramp(.27,.51)*Number(id==='down'));
 setRegulusPose(root,true);
 const body=b.Regulus_R1;
 body.scale.setScalar(1);
 const incline=.135+.035*idle*breath+.32*speed-.19*brake+.115*stab-.24*shock+.09*recover+.44*fail;
 body.rotation.set(incline,-.1*shock,.13*shock-.24*fail);
 const z=drive*31+brake*8-ready*(rush?19:8)+stab*(rush?50:10)-kick*4-shock*12+recover*2-fail*14;
 const y=idle*2.35*breath+drive*4.8-brake*2-ready*4+stab*3+shock*2-recover*2-22*fail;
 // Rotate about the pelvis. Keep the pivot on its flight path as the hull pitches.
 const center=b.hipL.position.y;
 body.position.set(0,-center,0).applyQuaternion(body.quaternion).add(new Vector3(0,center+y,z));
 b.waist.rotation.set(.06*ready-.07*shock,-.28*ready+.29*stab+.17*shock,.06*ready-.055*stab);
 b.neck.rotation.set(-.56*(incline-.135)+.13*fail,-.75*b.waist.rotation.y,.09*shock);
 for(const s of [-1,1]){
  const side=s<0?'L':'R',hip=b['hip'+side],jet=b['jetMount'+side];
  hip.rotation.x+=.27*speed+s*(.15*ready-.29*stab)-.16*brake-.18*shock+.04*s*idle*breath;
  b['knee'+side].rotation.x+=.15*speed+.15*ready+.21*shock-.08*brake-.18*fail;
  b['ankle'+side].rotation.x+=.18*speed-.06*idle*breath;
  jet.rotation.x+=.17*speed-.34*brake;
  const pack=b['booster'+side];
  pack.rotation.z+=s*(.024*breath*idle+.14*ready-.15*speed+.27*burst);
  const shoulder=b['shoulder'+side];
  shoulder.rotation.z+=s*(.035*idle*breath+.11*aim+.2*shock+.36*fail);
  shoulder.rotation.x+=.31*drive-.17*brake+.025*idle*breath+.25*shock;
  b['elbow'+side].rotation.x+=-.22*shock+.25*fail;
 }
 b.shoulderL.rotation.x+=.41*ready-1.12*stab+.18*kick-.48*drive;
 b.elbowL.rotation.x+=-.5*ready+.15*stab;
 b.shoulderR.rotation.x+=-.55*ready+.3*stab;
 b.elbowR.rotation.x+=-.37*ready-.18*stab;
 // The left wrist rolls with the lance. Compensate arm rotation to align
 // the point with +Z at impact, independent of the camera angle.
 b.wristL.rotation.y=-.59*aim;
 b.wristL.rotation.x+=.77*stab+.18*drive;
 body.updateMatrixWorld(true);
 const weapon=b.lance;
 if(aim||drive){
  const axis=new Vector3(.78,-.34,.70).normalize();
  const local=axis.clone().applyQuaternion(weapon.quaternion);
  const goal=new Vector3(.035+.23*drive,.035-.075*kick-.26*drive,1).normalize().transformDirection(b.gripL.matrixWorld.clone().invert());
  const delta=weapon.quaternion.clone().setFromUnitVectors(local,goal);
  weapon.quaternion.premultiply(delta.slerp(delta.clone().identity(),1-aim-.55*drive));
 }
 setFlames(b,jets,force);
 const shrink=Math.max(.001,1-burst);
 body.scale.setScalar(shrink);
 body.position.add(new Vector3(0,center*(1-shrink),0).applyQuaternion(body.quaternion));
 body.updateMatrixWorld(true);
 return {speed,force,shock,fail,burst,aim,stab,peak,flash:impact?pulse(.18,.21,.24,.315):kick};
}
