import {createMechRenderer} from './mech-renderer.mjs';
import {makeWarden,poseWarden} from './warden-study.mjs';

const $=s=>document.querySelector(s);
const [old,next]=document.querySelectorAll('canvas');
const poses=[...$('#poses').children];
const {render,available}=createMechRenderer(true,{type:'study',model:makeWarden(),pose:poseWarden,project:()=>null});
const pressed=(s,v)=>$(s).setAttribute('aria-pressed',v);
const target={boost:0,aim:0,kick:0,fire:0};
const weights={...target};
let snapPose=false;
let mode=0,angle=48,spin=false,cycle=false,paused=false,ink=true,time=0,start=0,prev=0,dirty=true;
function choose(i){
 mode=i;snapPose=paused;start=time;dirty=true;
 poses.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
}
function pause(v){
 paused=v;
 $('#pause').textContent=v?'재개':'일시 정지';
}
function run(v){cycle=v;pressed('#cycle',v)}
function rotate(v){spin=v;pressed('#spin',v)}
function turn(a){
 angle=(a+360)%360;
 $('input').value=Math.round(angle);
 $('output').textContent=Math.round(angle)+'°';
 dirty=true;
}
poses.forEach((b,i)=>b.onclick=()=>{run(false);choose(i)});
$('#cycle').onclick=()=>{run(!cycle);if(cycle){pause(false);choose(0)}};
$('#pause').onclick=()=>pause(!paused);
$('#spin').onclick=()=>rotate(!spin);
$('#home').onclick=()=>{rotate(false);turn(48)};
$('#ink').onclick=()=>{ink=!ink;pressed('#ink',ink);dirty=true};
$('input').oninput=e=>{rotate(false);turn(+e.target.value)};
const stage=$('section');
let drag;
stage.onpointerdown=e=>{
 rotate(false);stage.setPointerCapture(e.pointerId);
 drag={x:e.clientX,angle};
};
stage.onpointermove=e=>{if(drag)turn(drag.angle+(e.clientX-drag.x)*.75)};
stage.onlostpointercapture=()=>drag=null;
choose(0);turn(angle);pressed('#ink',true);
function draw(now){
 requestAnimationFrame(draw);
 if(!dirty&&((paused&&!spin)||now-prev<33))return;
 const dt=Math.min(.08,(now-prev)/1000);prev=now;
 if(!paused)time+=dt;
 if(spin)turn(angle+dt*30);
 if(cycle&&time-start>[1.6,1.7,1.3,.18,.75][mode])choose((mode+1)%5);
 if(!paused||snapPose)updatePose(dt);
 snapPose=false;
 const view={detailSize:144,look:ink?'detail':'clean',yaw:-angle*Math.PI/180,pitch:.16,aligned:true};
 render(old,{...view,type:'line',clip:[0,1,0,2,3][mode],t:mode===1?.5:.22,aiming:mode>=2});
 render(next,{...view,type:'study',clip:weights,t:time});
 dirty=false;
}
function updatePose(dt){
 const phase=time-start;
 target.boost=mode===1?1:0;
 target.aim=mode>=2?1:0;
 target.kick=mode===4?1:0;
 const burst=mode===3&&(cycle||paused||(phase>.32&&(phase-.32)%.87<.18));
 target.fire=burst?1:0;
 for(const k in weights){
  const alpha=paused||k==='fire'?1:1-Math.exp(-dt*(k==='kick'?16:9));
  weights[k]+=(target[k]-weights[k])*alpha;
 }
}
if(available)requestAnimationFrame(draw);
else $('[role=alert]').textContent='3D 비교에는 WebGL 2가 필요합니다.';
