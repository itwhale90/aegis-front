import {shaftAxis,weaponLength} from './setup.mjs';
import {Vector3,Quaternion} from '../../../assets/three/three.module.min.js';
import {setRegulusPose} from './pose.mjs';

const axis=shaftAxis();
const ease=x=>x*x*(3-2*x);
const unit=x=>Math.max(0,Math.min(1,x));
export const bladePoint=(root,d=weaponLength)=>root.getObjectByName('lance').localToWorld(axis.clone().multiplyScalar(d));

// Seconds relative to contact. Preserve the same hit frame at every playback rate.
export function strike(root,b,rush,seconds){
 const hold=rush ? .078 : .055, wind=rush?-.88:-.63, release=rush?-.198:-.145;
 const t=seconds<0?seconds:Math.max(0,seconds-hold);
 const ramp=(a,z)=>ease(unit((t-a)/(z-a)));
 const pulse=(a,p,q,z)=>ramp(a,p)*(1-ramp(q,z));
 const windup=ramp(wind,release-.07);
 const launch=unit((t-release)/-release);
 // Accelerate all the way to contact, then hold the chain from hip to point.
 const strike=launch**2*(1-ramp(.135,rush ? .73 : .62));
 const load=windup*(1-launch**1.8);
 const aim=pulse(wind+.025,release-.09,.33,rush ? .85 : .74);
 const recoil=pulse(0,.075,.087,.24);
 const lift=rush?pulse(.045,.218,.254,.566):0;
 const settle=pulse(.24,.48,.49,rush ? .84 : .72);
 const power=pulse(release-.09,release+.06,.018,.18);
 const speed=power*(rush?1:.54);
 const force=1+.27*load+1.57*speed+.42*settle;
 setRegulusPose(root,true);
 const hull=b.Regulus_R1;
 hull.scale.setScalar(1);
 const pitch=.135+.08*load+(rush ? .39 : .20)*strike-.14*recoil-.23*lift-.095*settle;
 hull.rotation.set(pitch,-.16*load+.04*strike,-.10*load+.08*strike-.12*lift);
 const z=-(rush?18:9)*load+(rush?52:14)*strike-5*recoil+6*lift;
 const y=-7*load+(rush?7:2)*strike+5*lift+3*settle;
 const pivot=b.hipL.position.y;
 hull.position.set(0,-pivot,0).applyQuaternion(hull.quaternion).add(new Vector3(0,pivot+y,z));
 const twist=-.42*load+.19*strike-.15*recoil+.14*lift;
 b.waist.rotation.set(.04*load-.05*recoil,twist,-.12*load+.055*strike);
 b.neck.rotation.set(-.73*(pitch-.135)-.08*lift,-.84*twist+.1*load-.085*strike,-hull.rotation.z*.68);
 for(const sign of [-1,1]){
  const side=sign<0?'L':'R';
  const hip=b['hip'+side],jet=b['jetMount'+side];
  hip.rotation.x+=sign*(.45*load-.38*strike)+(rush ? .38 : .2)*strike-.14*settle;
  hip.rotation.z+=sign*(.06*load+.055*strike);
  b['knee'+side].rotation.x+=.26*load-(rush ? .39 : .24)*strike-.12*settle;
  b['ankle'+side].rotation.x+=.23*strike;
  jet.rotation.x+=.13*speed-.22*settle+.11*strike*sign;
  b['booster'+side].rotation.z+=sign*(.18*load-.18*strike+.12*lift);
 }
 // Cock the elbow behind the chest and bring the free arm forward as a guard.
 // On release, open that hand back to counterbalance the lance arm.
 b.shoulderL.rotation.x+=.69*load-1.58*strike+.16*recoil-.22*lift;
 b.shoulderL.rotation.z-=.26*load+.07*strike+.21*settle;
 b.elbowL.rotation.x+=-.72*load+.06*strike-.43*lift-.39*settle;
 b.shoulderR.rotation.x+=-.79*load+.69*strike-.18*lift;
 b.shoulderR.rotation.z+=.27*load+.47*strike;
 b.elbowR.rotation.x+=-.73*load+.1*strike-.21*settle;
 // Keep the weapon rigid relative to the palm. Solve the wrist in elbow
 // space after the arm has moved. At full extension the point faces +Z.
 hull.updateMatrixWorld(true);
 const local=axis.clone().applyQuaternion(b.lance.quaternion).applyQuaternion(b.wristL.quaternion);
 const goal=new Vector3(.055+.09*load-.12*lift,(rush ? .096 : .025)+(rush?-.23:.012)*load+.30*lift-.06*recoil,1)
  .normalize().transformDirection(b.elbowL.matrixWorld.clone().invert());
 const turn=new Quaternion().setFromUnitVectors(local,goal);
 b.wristL.quaternion.premultiply(new Quaternion().slerp(turn,aim));
 return {speed,force,aim,stab:strike,burst:0,shock:0,fail:0,flash:recoil,
  attack:{rush,seconds,hold,load,launch,lift,power}};
}
