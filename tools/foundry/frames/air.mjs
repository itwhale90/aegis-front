import {previewFrame,previewTime} from '../../../web/src/preview-frames.mjs';
import {WebGLRenderer,Vector3} from '../../../assets/three/three.module.min.js';
import {loadStudio} from '../design.mjs';
import {preview} from '../preview.mjs';
import {airStudy,beats} from './air-motion.mjs';

const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
const types=[
 ['original','기존','이전 기본형','변경 전 부유 이동'],
 ['B','B','고속 돌입형','상체를 낮추고 양발로 역추진'],
 ['C','C','애니메이션형','몸통 회전과 엇갈린 무릎'],
 ['mix','B+D+B','제작실 기본','B 급가속 · D 순항 · B 급제동']
];
for(const key of ['frame','weapon','focus','speed','yaw','pitch','zoom']){
 const el=$(key),v=params.get(key);
 if(v!==null&&(!el.options||[...el.options].some(o=>o.value===v)))el.value=v;
}
const grid=$('grid'),views=new Map(),rad=Math.PI/180;
let studio,renderer,last=0,auto=false,revision=0,duration=2.2;
let time=beats[Number(params.get('beat'))-1]?.[1]??0,playing=!time;
function play(value){
 playing=value;$('play').textContent=value?'일시 정지':'재생';
 last=previewTime();
}
function rotate(value){auto=value;$('auto').setAttribute('aria-pressed',auto)}
function seek(value){
 play(false);time=value;draw();
}
for(const [i,[label,t]] of beats.entries()){
 const button=document.createElement('button');
 button.innerHTML='<i>0'+(i+1)+'</i>'+label;
 button.onclick=()=>seek(t);
 $('beats').append(button);
}
for(const [id,badge,name,detail] of types){
 const el=document.createElement('article');
 el.dataset.id=id;
 el.innerHTML='<div class="title"><button><i>'+badge+'</i>'+name+'<span>'+detail+'</span></button><a>GLB ↓</a></div><figure><canvas aria-label="'+name+'"></canvas></figure>';
 el.querySelector('button').onclick=()=>{
  $('focus').value=id==='original'||$('focus').value===id?'all':id;
  focus();
 };
 const canvas=el.querySelector('canvas');
 canvas.onpointerdown=e=>{
  rotate(false);
  canvas.setPointerCapture(e.pointerId);
  const yaw=+$('yaw').value,pitch=+$('pitch').value;
  canvas.onpointermove=m=>{
   if(!canvas.hasPointerCapture(m.pointerId))return;
   $('yaw').value=((yaw+(m.clientX-e.clientX)*.7+540)%360)-180;
   $('pitch').value=pitch+(m.clientY-e.clientY)*.4;
   draw();
  };
 };
 grid.append(el);
}
function focus(){
 const choice=$('focus').value;
 for(const el of grid.children)el.hidden=choice!=='all'&&!['original',choice].includes(el.dataset.id);
 grid.classList.toggle('pair',choice!=='all');
 draw();
}
// Camera follows the same flight path in every view. Project passing markers
// on the ground plane so their direction reverses on the opposite side.
function runway(canvas,t,yaw,pitch,span){
 const ctx=canvas.getContext('2d'),scale=canvas.width/span;
 const ramp=(a,b)=>Math.max(0,Math.min(1,(t-a)/(b-a)));
 const a=ramp(.08,.25),b=ramp(.6,.82),speed=a-b;
 const path=1400*(.085*a*a+Math.max(0,t-.25)-.11*b*b-Math.max(0,t-.82));
 ctx.save();
 ctx.globalCompositeOperation='destination-over';
 ctx.translate(canvas.width/2,canvas.height/2);
 ctx.scale(scale,scale);
 const dx=Math.sin(yaw),dy=-Math.cos(yaw)*Math.sin(pitch);
 const ground=66*Math.cos(pitch);
 ctx.fillStyle='#050c1990';
 ctx.beginPath();ctx.ellipse(0,ground,21,3+13*Math.abs(Math.sin(pitch)),0,0,Math.PI*2);ctx.fill();
 if(speed>0){
  ctx.lineWidth=.7;ctx.strokeStyle='rgba(136,208,250,'+speed*.39+')';
  ctx.beginPath();
  for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
   const x=34*i,z=58*j+((i*79-path)%58);
   const u=x*Math.cos(yaw)+z*dx,v=ground+z*dy+x*dx*Math.sin(pitch)+i*2;
   ctx.moveTo(u,v);ctx.lineTo(u+dx*26*speed,v+dy*26*speed);
  }
  ctx.stroke();
 }
 ctx.restore();
}
function draw(){
 const t=Math.min(1,time),yaw=+$('yaw').value,pitch=+$('pitch').value,zoom=+$('zoom').value;
 $('time').value=t*1000;$('secs').value=(t*duration).toFixed(2)+' s';
 $('angle').value=yaw+'°';$('tilt').value=pitch+'°';$('size').value=zoom+'%';
 for(const b of document.querySelectorAll('[data-yaw]'))b.setAttribute('aria-pressed',+b.dataset.yaw===yaw);
 const beat=[.145,.345,.705,.897,1.01].findIndex(v=>t<v);
 [...$('beats').children].forEach((el,i)=>el.setAttribute('aria-pressed',i===beat));
 const span=186*($('frame').value==='heavy'?1.09:1)*100/zoom;
 const pan=new Vector3(0,-3,0);
 for(const el of grid.children){
  const view=views.get(el.dataset.id);
  if(el.hidden||!view)continue;
  const canvas=el.querySelector('canvas');
  view.draw(canvas,'boost',t,yaw*rad,pitch*rad,span,{},pan);
  runway(canvas,t,yaw*rad,pitch*rad,span);
 }
}
function loop(now){
 if((playing||auto)&&!document.hidden&&grid.ariaBusy==='false'&&now-last>=1000/60-1){
  const dt=Math.min(.12,(now-last)/1000);
  if(playing)time=(time+dt*Number($('speed').value)/duration)%1.18;
  if(auto)$('yaw').value=((+$('yaw').value+dt*40+540)%360)-180;
  last=now;draw();
 }
 previewFrame(loop);
}
function fail(e){$('status').className='error';$('status').textContent=e.message;console.error(e)}
async function build(){
 const ticket=++revision;
 grid.ariaBusy='true';$('status').textContent='헤론 조립 중…';
 const frame=$('frame').value,weapon=$('weapon').value;
 const built=studio.build(studio.preset(new URLSearchParams({kit:'heron-d',legs:'base',frame,weapon})),{air:false});
 for(const el of grid.children){
  const id=el.dataset.id;
  const {bytes,palette,clips}=airStudy(built,id);
  const view=await preview(renderer,bytes,palette,{resolution:360,road:false,jetsOn:()=>$('jets').checked,clips,lines:{outer:2,inner:1}});
  if(ticket!==revision){view.dispose();return}
  duration=view.animations.find(a=>a.name==='boost').duration;
  views.get(id)?.dispose();
  views.set(id,view);
  const link=el.querySelector('a');
  if(link.href)URL.revokeObjectURL(link.href);
  link.href=URL.createObjectURL(new Blob([bytes],{type:'model/gltf-binary'}));
  link.download=['heron',frame,weapon,id].join('-')+'.glb';
 }
 $('status').className='';$('status').textContent='동일 배율　·　'+duration.toFixed(2)+'초 동기화';
 last=previewTime();focus();grid.ariaBusy='false';
}
for(const key of ['frame','weapon'])$(key).onchange=()=>build().catch(fail);
$('focus').onchange=focus;
$('time').oninput=()=>seek(+$('time').value/1000);
$('play').onclick=()=>{if(!playing&&time>=1)time=0;play(!playing)};
$('replay').onclick=()=>{time=0;play(true);draw()};
$('auto').onclick=()=>rotate(!auto);
for(const key of ['yaw','pitch','zoom','jets'])$(key).oninput=()=>{rotate(false);draw()};
for(const b of document.querySelectorAll('[data-yaw]'))b.onclick=()=>{
 rotate(false);$('yaw').value=b.dataset.yaw;$('pitch').value=b.dataset.yaw==='65'?6:0;draw();
};
try{
 play(playing);
 renderer=new WebGLRenderer({alpha:true});
 studio=await loadStudio();
 await build();previewFrame(loop);
}catch(e){fail(e)}
