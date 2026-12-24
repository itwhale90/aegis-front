import * as T from '../assets/three/three.module.min.js';
import {GLTFLoader} from '../assets/three/GLTFLoader.js';
import {inkPass} from './regulus-ink.mjs';
import {clips,sampleRegulus} from './regulus-motion.mjs';
import {contactPoints,trainingDrone,sweepPath} from './regulus-target.mjs';
import {effects} from './regulus-effects.mjs';
import {finishEffects} from './regulus-finish.mjs';

const $=id=>document.getElementById(id);
const press=(b,v)=>b.setAttribute('aria-pressed',String(v));
const versions=['R12 · 기존','R13 · 자세','R14 · 관성','R15 · 연출'];
const panels=Array.from(document.querySelectorAll('section'),s=>({
 canvas:s.querySelector('canvas'),select:s.querySelector('select'),link:s.querySelector('a')
}));
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,550);
const buffer=document.createElement('canvas'),size=panels[0].canvas.width;
buffer.width=buffer.height=size;
const ctx=buffer.getContext('2d');
let renderer,root,ink,training,jets;
const samples=new Map();
const at=name=>root.getObjectByName(name).getWorldPosition(new T.Vector3());
function paths(v){
 const key=Math.min(v,14);
 if(!samples.has(key))samples.set(key,{contacts:contactPoints(root,key),path:sweepPath(root,key)});
 return samples.get(key);
}
let id='rush',t=.50,fx=true,target=true,loop=true,playing=false,last=0,frame=0;
const poseSets={
 boost:{부유:0,점화:.16,가속:.41,감속:.758,복귀:.94},
 thrust:{당기기:.31,발동:.411,명중:.44,반동:.56,회수:.76},
 rush:{압축:.35,돌진:.473,명중:.50,상승:.64,회수:.79}
};

function draw({canvas,select},a){
 const v=Number(select.value),{contacts,path}=paths(v);
 const state=sampleRegulus(root,id,t,false,v);
 const contact=contacts[id],duel=target&&!!contact;
 const visibility=T.MathUtils.clamp((Math.abs(Math.sin(a))-.22)/.25,0,1);
 training.drone.visible=duel&&visibility>0;
 if(duel){training.drone.scale.setScalar(visibility);training.place(contact,state.attack)}
 for(const o of jets)o.visible=fx;
 // Identical scale and pivot on both sides, fixed through the entire clip.
 const [span,z]=id==='rush'?(duel?[356,72]:[326,60]):id==='thrust'?(duel?[316,58]:[272,44]):[310,20];
 const center=z*Math.sin(a),h=canvas.height,scale=size/span;
 Object.assign(camera,{left:center-span/2,right:center+span/2,top:span/2,bottom:-span/2});
 const height=id==='rush'?66:62;
 camera.position.set(-265*Math.sin(a),height,265*Math.cos(a));camera.lookAt(0,height,0);
 camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
 const project=v=>{
  const p=v.clone().project(camera);
  return [Math.round((p.x+1)*size/2),Math.round(h/2-p.y*size/2)];
 };
 const g=canvas.getContext('2d');
 g.clearRect(0,0,size,h);g.save();
 if(fx&&!reduced&&state.attack){
  const {seconds,hold,rush}=state.attack;
  const f=(seconds-hold)/.115;
  if(f>=0&&f<1)g.translate(Math.round(Math.sin(a)*Math.sin(f*8)*((rush?5:3)*(1-f))),0);
 }
 const base=at('Regulus_R1');base.y=-6;
 g.fillStyle='#05091a8c';g.beginPath();g.ellipse(...project(base),18*scale,2.2*scale,0,0,Math.PI*2);g.fill();
 ink(renderer,scene,camera,ctx,size);
 g.drawImage(buffer,0,(h-size)/2);
 if(fx){
  effects(g,id,t,state,project,at,root,scale,contact,path);
  if(v===15)finishEffects(g,t,state,project,at,root,scale,contact);
 }
 g.restore();
}
function paint(){
 const angle=Number($('yaw').value);
 for(const panel of panels)draw(panel,angle*Math.PI/180);
 $('degrees').textContent=angle+'°';
 $('seek').value=Math.round(t*1000);
 const duration=clips[id].duration;
 $('clock').textContent=(duration*t).toFixed(2)+(innerWidth>680?' / '+duration.toFixed(2):'')+' s';
 for(const b of $('angles').children)press(b,Number(b.value)===angle);
 for(const b of $('poses').children)press(b,Math.abs(Number(b.value)-t)<.002);
 for(const b of document.querySelectorAll('[data-act]'))press(b,b.dataset.act===(id==='boost'&&t>=.56?'brake':id));
}
function queue(){if(!frame&&ink)frame=requestAnimationFrame(tick)}
function tick(now){
 frame=0;
 if(playing&&last&&!document.hidden){
  t+=(now-last)*.001*Number($('speed').value)/clips[id].duration;
  if(t>=1){
   if(loop)t%=1;
   else {t=1;play(false)}
  }
 }
 last=now;paint();if(playing)queue();
}
function play(on){
 if(on&&t>=1)t=0;
 playing=on;last=0;$('play').textContent=on?'일시 정지':'재생';queue();
}
function seek(value){t=value;play(false)}
function options(parent,items,action){
 parent.replaceChildren();
 for(const [label,value] of Object.entries(items)){
  const b=document.createElement('button');b.value=value;b.textContent=label;
  b.onclick=()=>action(value);parent.append(b);
 }
}
function selectAction(act){
 const brake=act==='brake';
 id=brake?'boost':act;
 options($('poses'),poseSets[id],seek);
 $('target').disabled=id==='boost';
 t=reduced?(brake ? .758:clips[id].peak):(brake ? .54:0);
 play(!reduced);
}
function setAngle(v){$('yaw').value=((Math.round(v)+540)%360)-180;queue()}
function bind(panel,index){
 const {select,link,canvas}=panel;
 versions.forEach((label,i)=>select.add(new Option(label,i+12)));
 select.value=index?15:12;
 select.onchange=()=>{
  const v=Math.min(14,Number(select.value));
  link.href='art/regulus/regulus-r'+v+'.glb';
  link.title='R'+v+' 관절 모션 6종';
  queue();
 };
 select.onchange();
 let origin;
 canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);
  origin=[e.clientX,Number($('yaw').value)];
 };
 canvas.onpointermove=e=>{
  if(origin&&canvas.hasPointerCapture(e.pointerId))setAngle(origin[1]+(e.clientX-origin[0])*300/canvas.clientWidth);
 };
}
function capture(){
 const result=document.createElement('canvas'),g=result.getContext('2d');
 result.width=size*2+3;result.height=panels[0].canvas.height+40;
 g.fillStyle='#0b1020';g.fillRect(0,0,result.width,result.height);
 panels.forEach(({canvas,select},i)=>{
  const x=i*(size+3);
  g.fillStyle='#1c253a';g.fillRect(x,0,size,result.height);
  g.font='bold 14px system-ui';g.fillStyle='#ffce86';g.fillText(select.selectedOptions[0].text,x+14,24);
  g.font='13px system-ui';g.fillStyle='#c4cfe0';
  g.fillText(clips[id].label+'    '+$('degrees').textContent+'    '+(t*clips[id].duration).toFixed(2)+'s',x+205,24);
  g.drawImage(canvas,x,40);
 });
 $('capture').href=result.toDataURL();
}
async function init(){
 renderer=new T.WebGLRenderer({alpha:true,antialias:false});
 renderer.setSize(size,size,false);
 root=(await new GLTFLoader().loadAsync('art/regulus/regulus-r10.glb')).scene;
 scene.add(root);
 const meshes=[];jets=[];
 root.traverse(o=>{
  if(o.isMesh)meshes.push({o,gray:o.material});
  if(o.name.startsWith('Jet_'))jets.push(o);
 });
 training=trainingDrone(meshes);scene.add(training.drone);
 const key=new T.DirectionalLight(),rim=new T.DirectionalLight();
 key.position.set(-3,6,4);rim.position.set(2,4,-4);
 ink=inkPass(meshes,key,rim,true);
 panels.forEach(bind);
 for(const b of document.querySelectorAll('[data-act]'))b.onclick=()=>selectAction(b.dataset.act);
 options($('angles'),Object.fromEntries([0,45,90,135,-180,-135,-90,-45,57].map(a=>[a===57?'기본':a+'°',a])),setAngle);
 window.addEventListener('resize',queue);
 $('seek').oninput=e=>seek(e.target.value/1000);
 $('yaw').oninput=queue;
 $('play').onclick=()=>play(!playing);
 $('loop').onclick=()=>press($('loop'),loop=!loop);
 $('target').onclick=()=>{press($('target'),target=!target);queue()};
 $('fx').onclick=()=>{press($('fx'),fx=!fx);queue()};
 $('capture').onclick=capture;
 document.addEventListener('visibilitychange',()=>{last=0});
 $('note').textContent='R15는 R14의 관절 동작을 공유합니다. 픽셀 효과는 웹에서만 재생됩니다.';
 selectAction('rush');
}
init().catch(e=>{$('note').textContent='모션을 불러오지 못했습니다. '+e.message;console.error(e)});
