import * as T from '../assets/three/three.module.min.js';
import {GLTFLoader} from '../assets/three/GLTFLoader.js';
import {inkPass} from './regulus-ink.mjs';
import {clips,sampleRegulus} from './regulus-motion.mjs';
import {contactPoints,trainingDrone,sweepPath} from './regulus-target.mjs';
import {effects} from './regulus-effects.mjs';

const $=id=>document.getElementById(id);
const button=(el,on)=>el.setAttribute('aria-pressed',String(on));
const canvas=$('main'),scratch=document.createElement('canvas'),ctx=scratch.getContext('2d');
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,480);
const renderer=new T.WebGLRenderer({alpha:true,antialias:false});
const key=new T.DirectionalLight(),rim=new T.DirectionalLight();
key.position.set(-3,6,4);rim.position.set(2,4,-4);
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let id='hover',time=0,playing=!reduced,loop=true,fx=true,last=0,request,gridDirty=false;
let root,ink,contacts,path,training,legacy=false,target=true;
const angles=[0,45,90,135,180,-135,-90,-45];
const focus={hover:0,boost:17,thrust:36,rush:55,hit:-4,down:-4};

function view(c,clip,t,yaw,mode='main'){
 const w=c.width,h=c.height,g=c.getContext('2d');
 const a=yaw*Math.PI/180;
 const state=sampleRegulus(root,clip,t,legacy&&mode!=='card');
 const wide=!!contacts[clip]&&mode==='main'&&target;
 const duel=!!state.attack&&wide;
 const visibility=Math.min(1,Math.max(0,(Math.abs(Math.sin(a))-.22)/.25));
 training.drone.visible=duel&&visibility>0;training.drone.scale.setScalar(visibility);
 if(duel)training.place(contacts[clip],state.attack);
 const preview=mode==='card';
 const span=wide?(clip==='rush'?340:298):Math.max((clip==='down'?174:preview?146:164)*w/h,clip==='rush'?288:clip==='thrust'?228:clip==='boost'?196:151);
 const center=(wide?(clip==='rush'?75:57):focus[clip])*Math.sin(a);
 // Match the square ink pass to a wide film gate. Keep the subject's
 // travel visible with one fixed focal point throughout each sequence.
 const y=clip==='down'?49:contacts[clip]?65:58;
 Object.assign(camera,{left:center-span/2,right:center+span/2,top:span/2,bottom:-span/2});
 camera.position.set(-200*Math.sin(a),y,200*Math.cos(a));camera.lookAt(0,y,0);
 camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
 const project=v=>{
  const p=v.clone().project(camera);
  return [Math.round((p.x+1)*w/2),Math.round(h/2-p.y*w/2)];
 };
 const point=name=>root.getObjectByName(name).getWorldPosition(new T.Vector3());
 const body=point('Regulus_R1'),base=project(new T.Vector3(body.x,-6,body.z));
 g.clearRect(0,0,w,h);
 g.imageSmoothingEnabled=false;
 g.save();
 if(state.attack&&fx&&!reduced&&mode==='main'){
  const {seconds,hold,rush}=state.attack;
  if(seconds>=hold&&seconds<hold+.115){
   const f=(seconds-hold)/.115;
   g.translate(Math.round(Math.sin(a)*Math.sin(f*8)*((rush?5:3)*(1-f))),0);
  }
 }
 if(!preview&&state.burst<.96){
  g.fillStyle='#05091a8c';g.beginPath();g.ellipse(...base,Math.round(18*w/span),Math.ceil(2.2*w/span),0,0,Math.PI*2);g.fill();
 }
 if(state.burst<1){
  if(scratch.width!==w){
   scratch.width=scratch.height=w;renderer.setSize(w,w,false);
  }
  ink(renderer,scene,camera,ctx,w);
  g.drawImage(scratch,0,(h-w)/2);
 }
 if((fx||preview)&&mode!=='grid')effects(g,clip,t,state,project,point,root,w/span,contacts[clip],path);
 g.restore();

}
function paint(){
 const t=time/clips[id].duration,yaw=Number($('yaw').value);
 $('seek').value=Math.round(t*1000);
 $('angle').textContent=yaw+'°';
 $('clock').textContent=time.toFixed(2)+' / '+clips[id].duration.toFixed(2)+' s';
 $('title').textContent=clips[id].label+(contacts[id]&&legacy?' · 이전':'');
 $('phase').textContent=String(Math.round(t*100)).padStart(2,'0')+' %';
 if(gridDirty&&!$('grid').hidden){
  for(const [i,c] of $('grid').querySelectorAll('canvas').entries())view(c,id,t,angles[i],'grid');
  gridDirty=false;
 }
 view(canvas,id,t,yaw);
}
function tick(now){
 request=0;
 if(playing&&last){
  time+=(now-last)*.001*Number($('speed').value);
  if(time>=clips[id].duration){
   if(loop)time%=clips[id].duration;
   else{time=clips[id].duration;play(false)}
  }
 }
 last=now;
 paint();
 if(playing)queue();
}
function queue(){if(root&&!request)request=requestAnimationFrame(tick)}
function multi(show){
 $('grid').hidden=!show;button($('multi'),show);
 if(show){play(false);gridDirty=true;queue()}
}
function play(on){
 if(on&&time>=clips[id].duration)time=0;
 if(on)multi(false);
 playing=on;last=0;$('play').textContent=on?'일시 정지':'재생';
 queue();
}
function seek(t){
 play(false);time=t*clips[id].duration;gridDirty=true;queue();
}
function angle(v){$('yaw').value=v;queue()}
function select(name){
 id=name;time=0;
 $('duel').hidden=!contacts[id];
 $('title').textContent=clips[name].label;
 for(const b of $('clips').children)button(b,b.dataset.id===name);
 if(!$('grid').hidden||reduced)seek(clips[name].peak);
 else play(true);
}
function frameButton(parent,label,action,width,height){
 const b=document.createElement('button'),c=document.createElement('canvas');
 c.width=width;c.height=height;b.append(c);
 const span=document.createElement('span');span.textContent=label;b.append(span);
 b.onclick=action;parent.append(b);
 return b;
}
async function init(){
 const file=await new GLTFLoader().loadAsync('art/regulus/regulus-r10.glb');
 root=file.scene;scene.add(root);
 const meshes=[];root.traverse(o=>{if(o.isMesh)meshes.push({o,gray:o.material})});
 contacts=contactPoints(root);path=sweepPath(root);
 training=trainingDrone(meshes);scene.add(training.drone);
 ink=inkPass(meshes,key,rim,true);
 $('previous').onclick=()=>{
  button($('previous'),legacy=!legacy);$('target').disabled=legacy;
  gridDirty=true;queue();
 };
 $('target').onclick=()=>{button($('target'),target=!target);queue()};
 for(const [i,name] of Object.keys(clips).entries()){
  const b=frameButton($('clips'),clips[name].label,()=>select(name),154,108);
  b.dataset.id=name;
  const num=document.createElement('small');num.textContent='0'+(i+1);b.lastChild.prepend(num);
  view(b.firstChild,name,clips[name].peak,name==='rush'||name==='thrust'?65:35,'card');
 }
 for(const a of angles)frameButton($('grid'),a+'°',()=>angle(a),136,122);
 $('play').onclick=()=>play(!playing);
 $('loop').onclick=()=>button($('loop'),loop=!loop);
 $('peak').onclick=()=>seek(clips[id].peak);
 $('home').onclick=()=>angle(35);
 $('multi').onclick=()=>multi($('grid').hidden);
 $('fx').onclick=()=>{button($('fx'),fx=!fx);queue()};
 $('seek').oninput=e=>seek(+e.target.value/1000);
 $('yaw').oninput=queue;
 let origin;
 canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);
  origin=[e.clientX,+$('yaw').value];
 };
 canvas.onpointermove=e=>{
  if(origin&&canvas.hasPointerCapture(e.pointerId))angle((origin[1]+(e.clientX-origin[0])*300/canvas.clientWidth+3780)%360-180);
 };
 $('png').onclick=()=>{
  $('png').href=canvas.toDataURL();
  $('png').download='regulus-'+id+'-'+Math.round(time*1000)+'ms.png';
 };
 document.addEventListener('visibilitychange',()=>{last=0});
 select('rush');
}
init().catch(e=>{$('title').textContent='로딩 오류';$('status').textContent=e.message;console.error(e)});
