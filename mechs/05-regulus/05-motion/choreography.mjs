import {shaftAxis} from './setup.mjs';
import {Quaternion,Vector3} from '../../../assets/three/three.module.min.js';
import {setRegulusPose} from './pose.mjs';

const clamp=t=>Math.min(1,Math.max(0,t));
const ease=t=>clamp(t)**2*(3-2*clamp(t));
const xAxis=new Vector3(1,0,0), yAxis=new Vector3(0,1,0);
const axis=shaftAxis();

// Anchor the hand in world space at rest. Swing around the outside of the
// thigh in yaw, avoiding a shortest-arc flip when the lance points aft.
function aimHand(b,yaw,pitch,amount){
 const wrist=b.wristL;
 const rest=wrist.quaternion.clone();
 const grip=b.elbowL.getWorldQuaternion(new Quaternion()).multiply(rest);
 const dir=axis.clone().applyQuaternion(b.lance.quaternion).applyQuaternion(grip);
 return ()=>{
  const target=new Quaternion().setFromAxisAngle(yAxis,yaw)
   .multiply(new Quaternion().setFromAxisAngle(xAxis,Math.asin(dir.y)-pitch))
   .multiply(new Quaternion().setFromAxisAngle(yAxis,-Math.atan2(dir.x,dir.z)))
   .multiply(grip);
  wrist.quaternion.copy(rest).slerp(b.elbowL.getWorldQuaternion(new Quaternion()).invert().multiply(target),amount);
 };
}

function flight(b,t,dynamic){
 const rise=(a,z)=>ease((t-a)/(z-a));
 const pulse=(a,p,q,z)=>rise(a,p)*(1-rise(q,z));
 const drive=(lag=0)=>pulse(.035+lag,.30+lag,.545+lag,.745+lag);
 const brake=(lag=0)=>pulse(.585+lag,.758+lag,.775+lag,.99+lag);
 const d=drive(),stop=brake();
 const legs=drive(dynamic ? .045:0),feet=brake(dynamic?-.035:0);
 const trail=drive(dynamic ? .064:0),drag=brake(dynamic?-.05:0);
 const bank=dynamic?pulse(.025,.145,.15,.32):0;
 const settle=dynamic?pulse(.79,.904,.91,1):0;
 const glide=dynamic?pulse(.18,.39,.42,.64):0;
 const tilt=.135+.62*d-.43*stop+.12*settle+.047*glide;
 const turn=pulse(.01,.29,.525,.806);
 const aim=aimHand(b,1.00-3.80*turn-.74*drag,-.45+.20*turn+.31*drag,pulse(0,.075,.81,.985));
 const body=b.Regulus_R1;
 body.rotation.set(tilt,-.09*d,-.065*d+.055*stop-.12*bank+.09*glide);
 b.waist.rotation.set(.08*d,-.18*d+.09*stop,.09*d);
 b.neck.rotation.set(-.98*(tilt-.135),.15*d-.23*stop,.06*d);
 for(const s of [-1,1]){
  const side=s<0?'L':'R';
  b['hip'+side].rotation.x+=(s<0 ? .87:-.42)*legs-(s<0 ? .64:.24)*feet;
  b['hip'+side].rotation.z+=s*(.09*legs+.13*feet);
  b['knee'+side].rotation.x+=(s<0?-.92:.04)*legs-.34*feet;
  b['ankle'+side].rotation.x+=.49*trail-.34*feet;
  b['jetMount'+side].rotation.x+=(s<0?-.34:.72)*d-(s<0 ? .38:.74)*feet;
  b['booster'+side].rotation.z+=s*(.24*trail-.34*stop+.13*glide);
 }
 b.shoulderL.rotation.x+=.5*trail-.54*drag;
 b.shoulderL.rotation.z-=.34*turn+.17*drag;
 b.elbowL.rotation.x+=.29*trail-.24*drag;
 b.shoulderR.rotation.x+=.56*trail+.25*stop;
 b.shoulderR.rotation.z+=.43*d+.91*stop;
 b.elbowR.rotation.x+=.16*trail-.35*stop;
 const speed=dynamic?pulse(.012,.211,.57,.719):d;
 const force=1+speed*1.12+bank*.6+feet*.85;
 aim();
 return {speed,force,brake:feet,aim:0,stab:0,
  z:dynamic?(-5*bank+31*rise(.085,.66)+6*pulse(.56,.716,.72,.858))*(1-rise(.78,1)):31*d+9*stop,
  y:5*d-3*bank+6*feet-2*settle+3*glide};
}

function attack(b,rush,seconds,dynamic){
 const hold=rush ? .078:.055;
 const t=seconds<0?seconds:Math.max(0,seconds-hold);
 const ramp=(a,z)=>ease((t-a)/(z-a));
 const pulse=(a,p,q,z)=>ramp(a,p)*(1-ramp(q,z));
 const wind=rush?-.91:-.65, start=rush?-.24:-.17;
 const loadIn=ramp(wind,start-.08);
 // Every joint hits the same contact frame. R14 leads with the pelvis,
 // delays the hand, then carries momentum upward into the outside recovery.
 function phase(delay){
  const k=clamp(1+t/(-start-(dynamic?delay:0)));
  const launch=dynamic?k**1.85:ease(k);
  const end=rush ? .76:.69;
  const retract=ramp(.10+(dynamic?delay:0),end);
  return {load:loadIn*(1-launch),hit:launch*(1-retract),launch};
 }
 const {load,hit,launch}=phase(0),arm=phase(.075),leg=phase(.042);
 const lift=rush?pulse(.025,.255,.287,.689):0;
 const punch=dynamic?pulse(0,.095,.10,.31):0;
 const recoil=dynamic?pulse(.055,.155,.18,.48):0;
 const recover=dynamic?pulse(.22,.50,.53,rush ? .80:.78):0;
 const power=pulse(start-.06,start+.112,.04,.19);
 const aim=pulse(wind+.015,start-.1,.26,rush ? .83:.79);
 const tip=aimHand(b,.025+.045*load-1.50*lift-.25*recover,
  (rush ? .015:.045)-(rush ? .17:.025)*load+.15*lift-.1*recover,aim);
 const hull=b.Regulus_R1;
 const pitch=.135+.1*load+(rush ? .81:.24)*hit-.52*lift-.16*recoil-.15*recover;
 const twist=-.58*load+(rush?-.09:.32)*hit-.58*lift-.14*recover;
 hull.rotation.set(pitch,-.13*load+.05*hit,-.17*load+(rush ? .09:.15)*hit+.35*lift);
 b.waist.rotation.set(.03*load,twist,-.13*load+.12*hit);
 b.neck.rotation.set(-.99*(pitch-.135),-.86*twist+.09*load-.19*hit,.14*load-.17*lift);
 for(const s of [-1,1]){
  const side=s<0?'L':'R';
  b['hip'+side].rotation.x+=s*.61*leg.load+(rush?(s<0 ? .75:-.05):(s<0 ? .99:-.83))*leg.hit+s*.46*lift-.22*recover;
  b['hip'+side].rotation.z+=s*(.13*load+.17*hit+.22*lift);
  b['knee'+side].rotation.x+=.32*leg.load+(rush?(s<0?-.92:-.34):(s<0?-.72:.19))*leg.hit+.3*recover;
  b['ankle'+side].rotation.x+=.41*leg.hit-.14*recover;
  b['jetMount'+side].rotation.x+=(rush?(s<0?-.53:-.13):(s<0 ? .01:.83))*hit-.22*recover;
  b['booster'+side].rotation.z+=s*(.18*load-.14*hit-.47*lift);
  b['booster'+side].rotation.x+=(rush?-.35:.31)*hit;
 }
 b.shoulderL.rotation.x+=.86*arm.load-(rush?1.82:2.66)*arm.hit+.34*lift+.09*recoil;
 b.shoulderL.rotation.y=(rush ? .28:.42)*arm.hit;
 b.shoulderL.rotation.z-=.46*arm.load-.06*arm.hit+.35*lift+.27*recover;
 b.elbowL.rotation.x+=-.91*arm.load+(rush?-.24:.70)*arm.hit-.56*lift-.51*recover;
 b.shoulderR.rotation.x+=-.98*arm.load+(rush ? .56:.96)*arm.hit-.72*lift;
 b.shoulderR.rotation.z+=.41*load+.73*hit+.36*lift;
 b.elbowR.rotation.x+=-.62*arm.load+.36*arm.hit-.26*recover;
 tip();
 return {speed:power*(rush?1:.54),force:1+.27*load+power*(rush?1.42:.84)+.44*recover,
  aim,stab:hit,attack:{rush,seconds,hold,load,launch,lift,power},
  z:-(rush?18:10)*load+(rush?52:16)*hit+(rush?13:3)*punch-5*recoil+5*recover,
  y:-8*load+(rush?5:1)*hit+18*lift+2*recover};
}

export function choreograph(root,b,id,t,clip,version){
 setRegulusPose(root,true);
 const hull=b.Regulus_R1;
 hull.scale.setScalar(1);
 // Restore yaw and roll before measuring the neutral hand, even after a reverse seek.
 hull.rotation.set(hull.rotation.x,0,0);
 b.waist.rotation.set(0,0,0);
 const state=id==='boost'?flight(b,t,version>=14):attack(b,id==='rush',(t-clip.peak)*clip.duration,version>=14);
 const pivot=b.hipL.position.y;
 hull.position.set(0,-pivot,0).applyQuaternion(hull.quaternion).add(new Vector3(0,pivot+state.y,state.z));
 return {...state,peak:clip.peak,burst:0,shock:0,fail:0,flash:0};
}
