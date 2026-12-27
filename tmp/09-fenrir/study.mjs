import * as T from '../../assets/three/three.module.min.js';
import {GLTFLoader} from '../../assets/three/GLTFLoader.js';
import {inkPass} from '../../web/src/mechs/pixel-ink.mjs';
import {sampleRegulus} from '../../mechs/05-regulus/05-motion/motion.mjs';
import {parents,fieldFrame} from '../../web/src/mechs/humanoid.mjs';
import {sample,clips} from './05-motion/motion.mjs';
import {palette} from './05-motion/palette.mjs';

import {palette as f22} from './05-motion/f22-palette.mjs';
import {palette as f21} from './05-motion/f21-palette.mjs';
import {palette as f15} from './05-motion/f15-palette.mjs';
import {palette as legacy} from './05-motion/f08-palette.mjs';
import {palette as initial} from './05-motion/f01-palette.mjs';
let clip='hover';
const $=q=>document.querySelector(q);
const yaw=$('#yaw'),tilt=$('#tilt'),status=$('[role=status]');
const names=Object.keys(parents),size=316;
const camera=new T.OrthographicCamera(-76,76,76,-76,1,600);
const center=new T.Vector3(0,fieldFrame.centerY,0);
const loader=new GLTFLoader();
const active=id=>$(id).getAttribute('aria-pressed')==='true';
const press=(id,on)=>$(id).setAttribute('aria-pressed',on);
const wrap=a=>((a+180)%360+360)%360-180;

const detail=$('#detail'),baseline=$('#baseline');
const focus={
 // Same orthographic scale for both versions, independent of pose.
 hips:[2.95,.525,.557],waist:[3,.568,.449],kneeL:[2.6,.40,.72],neck:[3.3,.58,.34],gripL:[2.35,.28,.52],gripR:[2.35,.78,.56],mantleL:[3.15,.382,.373],boosterL:[2.12,.31,.24]
};

async function model(url,i){
 const {scene:root,animations}=await loader.loadAsync(url);
 const mixer=i>=3?new T.AnimationMixer(root):null;
 let action;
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
 const ink=inkPass(meshes,{position:new T.Vector3(-3,6,4)},{position:new T.Vector3(2,4,-4)},true,i===0?undefined:i===3?initial:i===2?palette:i===6?f15:i===7?f21:i===8?f22:legacy);
 const pivots=Object.fromEntries(names.map(k=>[k,root.getObjectByName(k)]));
 function point(k){return pivots[k].getWorldPosition(new T.Vector3())}
 function draw(renderer,t){
  if(clip!=='neutral'){
   for(const [o] of bind)if(o.name.startsWith('Jet_'))o.visible=active('#fx');
   if(i===0){
    sampleRegulus(root,'hover',t,false,15);
   }
   else if(mixer){
    const name=i===3?'hover':clip;
    if(action?.getClip().name!==name){
     mixer.stopAllAction();
     action=mixer.clipAction(animations.find(a=>a.name===name));
     action.setLoop(T.LoopOnce,1);
     action.clampWhenFinished=true;
     action.reset().play();
    }
    action.paused=false;
    mixer.setTime(t*action.getClip().duration);
   }
   else sample(root,i===2?clip:'hover',t);
  }else{
   if(action){mixer.stopAllAction();action=null}
   for(const [o,p,q,s] of bind){
    o.position.copy(p);o.quaternion.copy(q);o.scale.copy(s);
    if(o.name.startsWith('Jet_'))o.visible=false;
   }
  }
  camera.clearViewOffset();
  if(detail.value){
   const [zoom]=focus[detail.value];
   const node=pivots[detail.value]??root.getObjectByName(detail.value)??pivots.shoulderL;
   const bounds=new T.Box3().setFromObject(node,true);
   const target=detail.value==='waist'?point('waist').lerp(point('neck'),.67)
    :detail.value==='hips'?point('hipL').lerp(point('hipR'),.5).lerp(point('kneeL').lerp(point('kneeR'),.5),.22)
    :bounds.isEmpty()?point(detail.value):bounds.getCenter(new T.Vector3());
   const p=target.project(camera);
   const crop=size/zoom;
   camera.setViewOffset(size,size,((1+p.x)*size-crop)/2,((1-p.y)*size-crop)/2,crop,crop);
  }
  ink(renderer,scene,camera,ctx,size,{outer:3,inner:(i===4||i===5)?3:2});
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
 const models=await Promise.all([base+source.model,'04-model/frame.glb',glb,'04-model/f01.glb','04-model/f07.glb','04-model/f08.glb','04-model/f15.glb','04-model/f21.glb','04-model/f22.glb'].map(model));
 const pos=models[2].point;
 const count=names.filter(k=>models.every(m=>pos(k).distanceTo(m.point(k))<.001)).length;
 $('#match').textContent=count+' / '+names.length;
 $('#span').textContent=pos('shoulderL').distanceTo(pos('shoulderR')).toFixed(2);
 $('#knee').textContent=pos('kneeL').y.toFixed(2);
 $('#nozzle').textContent=pos('nozzleL').y.toFixed(2);
 $('.stats').hidden=false;
 status.hidden=true;
 const seek=$('#seek');
 for(const [key,{label}] of Object.entries(clips)){
  if(key==='hover')continue;
  const button=document.createElement('button');
  button.dataset.clip=key;
  button.innerText=label.split(' · ')[0];
  button.setAttribute('aria-pressed','false');
  $('#poses').append(button);
 }
 let paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let phase=0,angle=+yaw.value,last=0,frame=0;
 function request(){
  if(!frame&&!document.hidden)frame=requestAnimationFrame(render);
 }
 function render(now){
  frame=0;
  const moving=!paused&&(clip!=='neutral'||active('#spin'));
  if(moving)request();
  if(moving&&last&&now-last<39)return;
  const dt=last?Math.min(.1,(now-last)/1000):0;
  last=now;
  if(!paused&&clip!=='neutral')phase=(phase+dt/clips[clip].duration)%1;
  seek.value=Math.round(phase*1000);
  seek.nextElementSibling.value=Math.round(phase*100)+'%';
  if(!paused&&active('#spin')){
   angle=wrap(angle+dt*26);yaw.value=Math.round(angle);
  }
  for(const slider of [yaw,tilt])slider.nextElementSibling.value=slider.value+'°';
  camera.zoom=({rend:.88,boost:.85,hit:.85,down:.83})[clip]??.91;
  camera.updateProjectionMatrix();
  const a=T.MathUtils.degToRad(angle),p=T.MathUtils.degToRad(+tilt.value);
  camera.position.set(-Math.sin(a)*Math.cos(p),Math.sin(p),Math.cos(a)*Math.cos(p)).multiplyScalar(200).add(center);
  camera.up.set(Math.sin(a)*Math.sin(p),Math.cos(p),-Math.cos(a)*Math.sin(p));
  camera.lookAt(center);camera.updateMatrixWorld(true);
  const ids=active('#pair')?[2]:active('#group')?[0,1,2]:[+baseline.value,2];
  for(const i of ids)models[i].draw(renderer,phase);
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
 baseline.onchange=()=>{
  for(const [i,card] of document.querySelectorAll('.before').entries())card.hidden=i+3!==+baseline.value;
  request();
 };
 detail.onchange=()=>{
  const [zoom,x,y]=focus[detail.value]??[1,.5,.5];
  $('.cards').classList.toggle('detail',!!detail.value);
  $('.ref img').style.transform=`scale(${zoom}) translate(${(0.5-x)*100}%,${(0.5-y)*100}%)`;
  request();
 };
 const tabs=['#evolution','#group','#pair'];
 for(const id of tabs)$(id).onclick=()=>{
  for(const other of tabs)press(other,other===id);
  $('.cards').className='cards '+(active('#pair')?'duo':active('#group')?'':'evolution');
  baseline.hidden=!active('#evolution');
  detail.onchange();
 };
 for(const id of ['#bones','#fx'])$(id).onclick=()=>{press(id,!active(id));request()};
 $('#poses').onclick=e=>{
  if(!e.target.dataset.clip)return;
  clip=e.target.dataset.clip;
  for(const b of $('#poses').children)b.setAttribute('aria-pressed',b.dataset.clip===clip);
  $('#active-pose span').textContent=clips[clip]?.label??'중립';
  seek.disabled=$('#peak').disabled=clip==='neutral';
  phase=paused?(clips[clip]?.peak??0):0;
  playback();
 };
 function scrub(t){
  phase=t;paused=true;playback();
 }
 seek.oninput=()=>scrub(+seek.value/1000);
 $('#peak').onclick=()=>scrub(clips[clip].peak);
 $('#spin').onclick=()=>{
  press('#spin',!active('#spin'));
  if(active('#spin'))paused=false;
  playback();
 };
 document.addEventListener('visibilitychange',playback);
 playback();
}
start().catch(error=>{status.hidden=false;status.textContent='3D 비교를 열 수 없습니다. '+error.message;console.error(error)});
