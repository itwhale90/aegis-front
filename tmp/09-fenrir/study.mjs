import * as T from '../../assets/three/three.module.min.js';
import {GLTFLoader} from '../../assets/three/GLTFLoader.js';
import {inkPass} from '../../src/mechs/pixel-ink.mjs';
import {sampleRegulus} from '../../mechs/05-regulus/05-motion/motion.mjs';
import {parents,fieldFrame} from '../../src/mechs/humanoid.mjs';
import {sample,clips} from './05-motion/motion.mjs';
import {palette} from './05-motion/palette.mjs';

const $=q=>document.querySelector(q);
const yaw=$('#yaw'),tilt=$('#tilt'),status=$('[role=status]');
const names=Object.keys(parents),size=248;
const camera=new T.OrthographicCamera(-76,76,76,-76,1,600);
const center=new T.Vector3(0,fieldFrame.centerY,0);
const loader=new GLTFLoader();
const active=id=>$(id).getAttribute('aria-pressed')==='true';
const press=(id,on)=>$(id).setAttribute('aria-pressed',on);
const wrap=a=>((a+180)%360+360)%360-180;

async function model(url,i){
 const root=(await loader.loadAsync(url)).scene;
 const canvas=document.querySelectorAll('canvas')[i];
 canvas.width=canvas.height=size;
 canvas.setAttribute('aria-label',canvas.closest('article').querySelector('h2').innerText);
 const ctx=canvas.getContext('2d');
 const scene=new T.Scene(),meshes=[],bind=[];
 scene.add(root);
 root.traverse(o=>{
  if(o.isMesh)meshes.push({o,gray:o.material});
  if(!o.isMesh||o.name.startsWith('Jet_'))bind.push([o,o.position.clone(),o.quaternion.clone(),o.scale.clone()]);
 });
 const ink=inkPass(meshes,{position:new T.Vector3(-3,6,4)},{position:new T.Vector3(2,4,-4)},true,i===0?undefined:palette);
 const pivots=Object.fromEntries(names.map(k=>[k,root.getObjectByName(k)]));
 function point(k){return pivots[k].getWorldPosition(new T.Vector3())}
 function draw(renderer,t){
  if(active('#hover')){
   if(i===0){
    for(const [o] of bind)if(o.name.startsWith('Jet_'))o.visible=true;
    sampleRegulus(root,'hover',t,false,15);
   }
   else sample(root,'hover',t);
  }else{
   for(const [o,p,q,s] of bind){
    o.position.copy(p);o.quaternion.copy(q);o.scale.copy(s);
    if(o.name.startsWith('Jet_'))o.visible=false;
   }
  }
  ink(renderer,scene,camera,ctx,size,{outer:2,inner:2});
  if(!active('#bones'))return;
  const pts={};
  // Inactive crest and fin tips are reference markers, not moving pivots.
  const display=names.filter(k=>!/^crest|^packTop/.test(k));
  for(const k of display){
   const {x,y}=point(k).project(camera);
   pts[k]=[(x+1)*size/2,(1-y)*size/2];
  }
  ctx.beginPath();
  for(const k of display)if(parents[k]){
   ctx.moveTo(...pts[parents[k]]);ctx.lineTo(...pts[k]);
  }
  ctx.strokeStyle='#001923';ctx.lineWidth=3;ctx.stroke();
  ctx.strokeStyle='#86fff3';ctx.lineWidth=1.5;ctx.stroke();
  ctx.strokeStyle='#061928';ctx.fillStyle='#a3fff6';
  for(const p of Object.values(pts)){
   ctx.beginPath();ctx.arc(...p,3,0,Math.PI*2);ctx.fill();ctx.stroke();
  }
 }
 return {point,draw};
}

async function start(){
 const {study,model:glb}=await fetch('mech.json').then(r=>r.json());
 $('.ref img').src=$('.ref a').href='../../'+study.original;
 const base='../../mechs/'+study.source+'/';
 const source=await fetch(base+'mech.json').then(r=>r.json());
 const renderer=new T.WebGLRenderer({alpha:true});
 const models=await Promise.all([base+source.model,'04-model/frame.glb',glb].map(model));
 const pos=models[2].point;
 const count=names.filter(k=>models.every(m=>pos(k).distanceTo(m.point(k))<.001)).length;
 $('#match').textContent=count+' / '+names.length;
 $('#span').textContent=pos('shoulderL').distanceTo(pos('shoulderR')).toFixed(2);
 $('#knee').textContent=pos('kneeL').y.toFixed(2);
 $('#nozzle').textContent=pos('nozzleL').y.toFixed(2);
 $('.stats').hidden=false;
 status.hidden=true;
 let paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let phase=0,angle=+yaw.value,last=0,frame=0;
 function request(){
  if(!frame&&!document.hidden)frame=requestAnimationFrame(render);
 }
 function render(now){
  frame=0;
  const moving=!paused&&(active('#hover')||active('#spin'));
  if(moving)request();
  if(moving&&last&&now-last<39)return;
  const dt=last?Math.min(.1,(now-last)/1000):0;
  last=now;
  if(!paused&&active('#hover'))phase=(phase+dt/clips.hover.duration)%1;
  if(!paused&&active('#spin')){
   angle=wrap(angle+dt*26);yaw.value=Math.round(angle);
  }
  for(const slider of [yaw,tilt])slider.nextElementSibling.value=slider.value+'°';
  const a=T.MathUtils.degToRad(angle),p=T.MathUtils.degToRad(+tilt.value);
  camera.position.set(-Math.sin(a)*Math.cos(p),Math.sin(p),Math.cos(a)*Math.cos(p)).multiplyScalar(200).add(center);
  camera.up.set(Math.sin(a)*Math.sin(p),Math.cos(p),-Math.cos(a)*Math.sin(p));
  camera.lookAt(center);camera.updateMatrixWorld(true);
  for(const m of active('#pair')?[models[2]]:models)m.draw(renderer,phase);
 }
 function view(a,p){
  press('#spin',false);yaw.value=a;angle=+yaw.value;tilt.value=p;request();
 }
 for(const slider of [yaw,tilt])slider.oninput=()=>view(yaw.value,tilt.value);
 for(const canvas of document.querySelectorAll('canvas')){
  let start;
  canvas.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0)return;
   canvas.setPointerCapture(e.pointerId);
   start=[e.clientX,e.clientY,angle,+tilt.value];
  };
  canvas.onpointermove=e=>{
   if(!canvas.hasPointerCapture(e.pointerId))return;
   const [x,y,a,p]=start;
   view(wrap(a+(e.clientX-x)*250/canvas.clientWidth),p+(e.clientY-y)*120/canvas.clientWidth);
  };
 }
 $('#angles').onclick=e=>{
  if(e.target.id==='reset')view(yaw.defaultValue,tilt.defaultValue);
  const a=e.target.dataset.angle;
  if(a)view(a==='top'?0:a,a==='top'?90:0);
 };
 function playback(){
  $('#pause').innerText=paused?'재생':'일시 정지';
  last=0;request();
 }
 $('#pause').onclick=()=>{paused=!paused;playback()};
 for(const ids of [['#group','#pair'],['#hover','#neutral']]){
  for(const id of ids)$(id).onclick=()=>{
   for(const other of ids)press(other,other===id);
   $('.cards').classList.toggle('duo',active('#pair'));request();
  };
 }
 $('#bones').onclick=()=>{press('#bones',!active('#bones'));request()};
 $('#spin').onclick=()=>{
  press('#spin',!active('#spin'));
  if(active('#spin'))paused=false;
  playback();
 };
 document.addEventListener('visibilitychange',playback);
 playback();
}
start().catch(error=>{status.hidden=false;status.textContent='3D 비교를 열 수 없습니다. '+error.message;console.error(error)});
