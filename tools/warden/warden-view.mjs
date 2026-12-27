import {createMechRenderer} from '../../web/src/mechs/mech-renderer.mjs';
import {setupFit,directions} from './warden-fit.mjs';
import {wardenStudy} from './warden-variants.mjs';

const $=s=>document.querySelector(s);
const panels=[...document.querySelectorAll('article')];
const poses=[...$('#poses').children];
const {render,available}=createMechRenderer(true,wardenStudy());
const pressed=(s,v)=>$(s).setAttribute('aria-pressed',v);
const target={boost:0,aim:0,kick:0,fire:0};
const weights={...target};
let snapPose=false;
let mode=0,angle=0,spin=false,cycle=false,paused=false,ink=true,time=0,start=0,prev=0,dirty=true;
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
 const ref=$('.ref');
 const dir=directions.find(d=>d.angle===angle)??directions[0];
 if(ref.dataset.angle!==String(dir.angle)){
  ref.dataset.angle=dir.angle;
  ref.style.setProperty('--ref-x',((dir.x-5)/(1536-370)*100)+'%');
  ref.previousElementSibling.lastChild.textContent='　원화 · '+dir.label;
 }
 $('input').value=Math.round(angle);
 $('output').textContent=Math.round(angle)+'°';
 dirty=true;
}
poses.forEach((b,i)=>b.onclick=()=>{run(false);choose(i)});
$('#cycle').onclick=()=>{run(!cycle);if(cycle){pause(false);choose(0)}};
$('#pause').onclick=()=>pause(!paused);
$('#spin').onclick=()=>rotate(!spin);
$('#home').onclick=()=>{rotate(false);turn(36)};
$('#ink').onclick=()=>{ink=!ink;pressed('#ink',ink);dirty=true};
$('input').oninput=e=>{rotate(false);turn(+e.target.value)};
const stage=$('section');
const settings={};
const controls=$('#tune');
for(const input of controls.querySelectorAll('input')){
 input.oninput=()=>{
  settings[input.name]=Number(input.value);
  input.nextElementSibling.textContent=input.value+(input.name==='size'?'px':input.name==='brightness'?'%':'');
  dirty=true;
 };
 input.oninput();
}
$('#reset').onclick=()=>controls.querySelectorAll('input').forEach(input=>{
 input.value=input.defaultValue;input.oninput();
});
const dimensions=setupFit(render,()=>{dirty=true});
const buffer=document.createElement('canvas');
const [left,right]=document.querySelectorAll('.pick select');
for(const p of panels)for(const menu of [left,right]){
 menu.add(new Option(p.querySelector('h2').textContent.replace('　',' '),p.dataset.key));
}
left.value='N';right.value='O';
let mono=false,lighting=true;
$('#lighting').onclick=()=>{lighting=!lighting;pressed('#lighting',lighting);dirty=true};
function compare(keys,button){
 for(const panel of panels){
  panel.hidden=!keys.includes(panel.dataset.key);
  panel.style.order=keys.indexOf(panel.dataset.key);
 }
 if(keys.length===2){left.value=keys[0];right.value=keys[1];$('#pair').disabled=false}
 $('#lighting').hidden=!keys.includes('I')||mono;
 for(const b of document.querySelectorAll('[data-compare]'))b.setAttribute('aria-pressed',b===button);
 stage.classList.toggle('pair',keys.length===2);
 stage.classList.toggle('trio',keys.length===3);
 stage.classList.toggle('sheet',keys.length===6);
 const pixel=/[EFGHI]/.test(keys);
 controls.hidden=!pixel||mono;
 $('#ink').hidden=pixel||mono;
 dirty=true;
}
for(const b of document.querySelectorAll('[data-compare]'))b.onclick=()=>compare(b.dataset.compare,b);
$('#pair').onclick=()=>compare(left.value+right.value);
for(const menu of [left,right])menu.onchange=()=>{$('#pair').disabled=left.value===right.value};
$('#flat').onclick=()=>{
 mono=!mono;pressed('#flat',mono);stage.classList.toggle('flat',mono);
 const keys=panels.filter(p=>!p.hidden).sort((a,b)=>a.style.order-b.style.order).map(p=>p.dataset.key).join('');
 compare(keys,$('[data-compare][aria-pressed=true]'));
};
document.querySelector('[data-compare]').click();
for(const b of document.querySelectorAll('[data-angle]'))b.onclick=()=>{rotate(false);turn(+b.dataset.angle)};
$('#more').onclick=()=>{$('#legacy').hidden=!$('#legacy').hidden};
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
 if($('#fit').open)return;
 if(!dirty&&((paused&&!spin)||now-prev<33))return;
 const dt=Math.min(.08,(now-prev)/1000);prev=now;
 if(!paused)time+=dt;
 if(spin)turn(angle+dt*30);
 if(cycle&&time-start>[1.6,1.7,1.3,.18,.75][mode])choose((mode+1)%5);
 if(!paused||snapPose)updatePose(dt);
 snapPose=false;
 const view={detailSize:144,look:ink?'detail':'clean',yaw:-angle*Math.PI/180,pitch:.16,aligned:true};
 const live=panels.filter(p=>!p.hidden&&p.dataset.key!=='R');
 if(live.some(p=>p.dataset.key==='I'))view.framing=.79;
 const outputs=live.filter(p=>'EFGH'.includes(p.dataset.key)).map(p=>[p.dataset.key,p.querySelector('canvas')]);
 if(!mono&&outputs.length){
  const d=$('[data-key=D]');
  render(d.hidden?buffer:d.querySelector('canvas'),{...view,type:'study',look:'detail',detailSize:192,clip:{variant:'D',weights,ink:true,settings,outputs},t:time});
 }
 for(const panel of live){
  const canvas=panel.querySelector('canvas'),variant=panel.dataset.key;
  if(mono){
   const type=variant==='X'?'line':'study';
   render(canvas,{...view,type,look:'clean',clip:type==='line'?[0,1,0,2,3][mode]:{variant,weights,dimensions,ink:false},aiming:mode>=2,t:type==='line'?(mode===1?.5:.22):time});
  }else if(variant==='I'){
   const style=lighting?'H':'G';
   render(buffer,{...view,type:'study',clip:{variant,weights,ink:true,settings,outputs:[[style,canvas]]},t:time});
  }else if(outputs.length&&'DEFGH'.includes(variant))continue;
  else if(variant==='X')render(canvas,{...view,type:'line',clip:[0,1,0,2,3][mode],t:mode===1?.5:.22,aiming:mode>=2});
  else render(canvas,{...view,type:'study',detailSize:variant==='D'?192:144,clip:{variant,weights,dimensions,ink},t:time});
 }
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
