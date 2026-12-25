import {defaultLines} from './regulus-ink.mjs';
import {clips} from './regulus-motion.mjs';
import {createRegulusView,regulusFile} from './regulus-view.mjs';

const $=id=>document.getElementById(id);
const canvas=$('rig');
$('model-file').href=regulusFile;
const frames=document.querySelectorAll('#frames button');
const choices=document.querySelectorAll('[data-frame]');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let selected=choices[0],frame='full',motion='hover',phase=0,playing=!reduced;
let render,last=0,request=0,manualAngle=false;
let bodyAngle,wasPlaying;

const lines={...defaultLines};
function setWidth(id,width){
 lines[id]=width;
 $(id).value=width;
 $(id).setAttribute('aria-valuetext',width+'px');
 document.querySelector('output[for="'+id+'"]').value=width+'px';
 queue();
}
for(const id of Object.keys(lines))$(id).oninput=e=>setWidth(id,e.target.valueAsNumber);
$('reset-lines').onclick=()=>{
 for(const [id,width] of Object.entries(defaultLines))setWidth(id,width);
};
$('reset-lines').click();

const scenes=$('scenes').querySelectorAll('button');
for(const b of scenes){
 const background=b.value==='none'?'repeating-conic-gradient(#353746 0 25%,#222433 0 50%) 0 0 / 20px 20px':
  'url("'+new URL('../art/backdrops/'+b.value+'.png',import.meta.url).href+'") center / cover';
 b.style.setProperty('--sample',background);
 b.onclick=()=>{
  document.querySelector('.compare').style.setProperty('--background',background);
  for(const item of scenes)item.setAttribute('aria-pressed',item===b);
 };
}
scenes[0].click();

function frameView(name){
 if(name==='lance'&&frame!=='lance'){
  // Compare the same section of the illustration with the grip-relative 3D blade.
  bodyAngle=$('yaw').value;wasPlaying=playing;
  play(false);
 }else if(name!=='lance'&&frame==='lance'){
  $('yaw').value=bodyAngle;play(wasPlaying);
 }
 frame=name;
 $('art').classList.toggle('detail',frame==='lance');
 const needBlade=frame==='lance'&&(selected.dataset.frame==='face'||selected.hasAttribute('data-original')||selected.hasAttribute('data-plan'));
 showArt(needBlade?choices[0]:selected);
 if(frame==='lance')$('yaw').value=0;
 else if(!manualAngle)$('yaw').value=frame==='face'?19:$('yaw').defaultValue;
 $('play').disabled=$('seek').disabled=frame==='lance';
 for(const b of frames)b.setAttribute('aria-pressed',b.value===frame);
 queue();
}
function showArt(b){
 for(const other of choices)other.setAttribute('aria-pressed',other===b);
 const url=b.querySelector('img').src;
 const plan=b.hasAttribute('data-plan');
 $('art').dataset.format=plan?'plan':b.dataset.frame;
 $('title').textContent=plan?'R1 설계도':b.textContent;
 $('picture').alt=plan?'레귤루스 R1 정면·측면 관절 정렬도':'레귤루스 '+b.textContent;
 $('art-file').textContent=plan?'SVG ↓':'투명 PNG ↓';
 $('picture').src=$('art-file').href=$('art').href=url;
}
for(const b of choices)b.onclick=()=>{
 selected=b;
 frameView(b.dataset.frame);
};
for(const b of frames)b.onclick=()=>frameView(b.value);

function queue(){
 if(render&&!request&&!document.hidden)request=requestAnimationFrame(tick);
}
function tick(now){
 request=0;
 if(playing&&last)phase=(phase+(now-last)/1000/clips[motion].duration)%1;
 last=now;
 $('seek').value=Math.round(phase*1000);
 $('angle').textContent=$('yaw').value+'°';
 render({motion,phase,angle:+$('yaw').value*Math.PI/180,frame,card:selected.dataset.frame==='card',lines});
 if(playing)queue();
}
function play(on){
 playing=on;last=0;
 $('play').textContent=playing?'일시 정지':'재생';
 queue();
}
document.addEventListener('visibilitychange',()=>{last=0;queue()});
$('play').onclick=()=>play(!playing);
$('seek').oninput=e=>{phase=e.target.value/1000;play(false)};
$('yaw').oninput=()=>{if(frame!=='lance')manualAngle=true;queue()};
$('reset').onclick=()=>{
 if(frame==='lance'){frameView('lance');return}
 manualAngle=false;
 frameView(selected.dataset.frame);
};
let drag;
canvas.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0)return;
 canvas.setPointerCapture(e.pointerId);
 drag={x:e.clientX,yaw:+$('yaw').value};
};
canvas.onpointermove=e=>{
 if(!drag||!canvas.hasPointerCapture(e.pointerId))return;
 if(frame!=='lance')manualAngle=true;
 const delta=(e.clientX-drag.x)*300/canvas.clientWidth;
 $('yaw').value=((Math.round(drag.yaw+delta)+180)%360+360)%360-180;
 queue();
};
canvas.onlostpointercapture=()=>{drag=null};
for(const id of Object.keys(clips)){
 $('motion').add(new Option(clips[id].label,id));
}
$('motion').onchange=e=>{
 motion=e.target.value;
 phase=reduced?clips[motion].peak:0;
 frameView(motion==='hover'?selected.dataset.frame:'full');
 play(!reduced);
};

createRegulusView(canvas).then(view=>{
 render=view;
 $('loading').hidden=true;
 document.querySelector('fieldset').disabled=false;
 play(playing);
}).catch(error=>{
 $('loading').textContent='3D를 불러올 수 없습니다. WebGL을 확인해 주세요.';
 console.error(error);
});
