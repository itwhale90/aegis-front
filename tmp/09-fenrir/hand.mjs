import * as T from '../../assets/three/three.module.min.js';
import {GLTFLoader} from '../../assets/three/GLTFLoader.js';
import {inkPass} from '../../web/src/mechs/pixel-ink.mjs';
import {palette} from './05-motion/palette.mjs';
import {poseHand} from './05-motion/motion.mjs';

const $=s=>document.querySelector(s);
const yaw=$('#yaw'),tilt=$('#tilt'),curl=$('#curl');
const span=57,size=316;
const views=[['손등',90],['측면',0],['손바닥',-90],['사선',46]];
async function start(){
 const {scene:root}=await new GLTFLoader().loadAsync('04-model/model.glb');
 const renderer=new T.WebGLRenderer({alpha:true});
 const camera=new T.OrthographicCamera(-span/2,span/2,span/2,-span/2,1,240);
 const hands={};
 for(const side of ['L','R']){
  const scene=new T.Scene(),grip=root.getObjectByName('grip'+side);
  scene.add(grip);
  grip.position.set(side==='L'?6:-6,12,-6);
  const meshes=[];
  grip.traverse(o=>{if(o.isMesh)meshes.push({o,gray:o.material})});
  const ink=inkPass(meshes,{position:new T.Vector3(-3,6,4)},{position:new T.Vector3(2,4,-4)},true,palette);
  hands[side]={scene,ink};
 }
 const panels=views.map(([name,base],i)=>{
  const card=document.createElement('article');
  card.innerHTML='<h2><i>0'+(i+1)+'</i>'+name+'<small></small></h2><div class="stage"><canvas aria-label="'+name+'" width="'+size+'" height="'+size+'"></canvas></div>';
  $('.hands').append(card);
  const c=card.querySelector('canvas');
  let start;
  c.onpointerdown=e=>{
   if(e.button!==0||!e.isPrimary)return;
   c.setPointerCapture(e.pointerId);
   start=[e.clientX,e.clientY,+yaw.value,+tilt.value];
  };
  c.onpointermove=e=>{
   if(!c.hasPointerCapture(e.pointerId))return;
   const [x,y,a,p]=start;
   yaw.value=wrap(a+(e.clientX-x)*240/c.clientWidth);
   tilt.value=p+(e.clientY-y)*120/c.clientWidth;
   draw();
  };
  return {ctx:c.getContext('2d'),base,label:card.querySelector('small')};
 });
 const wrap=n=>((n+180)%360+360)%360-180;
 function draw(){
  const side=$('#side').value,{scene,ink}=hands[side];
  const n=+curl.value;
  // Interpolate between the actual open, floating, strike and follow-through poses.
  const flex=n<=32?(n-32)*.21/32:n<=55?(n-32)*.14/23:.14+(n-55)*.22/45;
  poseHand(scene,side,flex,Math.max(0,1-Math.abs(n-32)/(n<32?32:23)));
  for(const b of document.querySelectorAll('[data-pose]'))b.setAttribute('aria-pressed',+b.dataset.pose===n);
  for(const r of [curl,yaw,tilt])r.nextElementSibling.value=r.value+(r===curl?'%':'°');
  for(const {ctx,base,label} of panels){
   const angle=wrap(+yaw.value+(side==='L'?base:-base));
   const a=angle*Math.PI/180,p=tilt.value*Math.PI/180;
   label.textContent=angle+'°';
   camera.position.set(-Math.sin(a)*Math.cos(p),Math.sin(p),Math.cos(a)*Math.cos(p)).multiplyScalar(120);
   camera.up.set(Math.sin(a)*Math.sin(p),Math.cos(p),-Math.cos(a)*Math.sin(p));
   camera.lookAt(0,0,0);
   ink(renderer,scene,camera,ctx,size,{outer:3,inner:2});
  }
 }
 for(const b of document.querySelectorAll('[data-pose]'))b.onclick=()=>{curl.value=b.dataset.pose;draw()};
 for(const el of [yaw,tilt,curl,$('#side')])el.oninput=draw;
 $('#reset').onclick=()=>{yaw.value=tilt.value=0;draw()};
 draw();
 $('[role=status]').hidden=true;
}
start().catch(e=>{$('[role=status]').textContent=e.message;console.error(e)});
