import * as T from '../assets/three/three.module.min.js';
import {GLTFLoader} from '../assets/three/GLTFLoader.js';
import {inkPass} from './regulus-ink.mjs';
import {clips,sampleRegulus} from './regulus-motion.mjs';
import {contactPoints,sweepPath} from './regulus-target.mjs';

const $=id=>document.getElementById(id);
const canvas=$('rig'),size=canvas.width,g=canvas.getContext('2d');
const frames=document.querySelectorAll('#frames button');
const choices=document.querySelectorAll('[data-frame]');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let selected=choices[0],frame='full',motion='hover',phase=0,playing=!reduced;
let render,last=0,request=0,manualAngle=false;

function frameView(name){
 frame=name;
 if(!manualAngle)$('yaw').value=frame==='face'?19:$('yaw').defaultValue;
 for(const b of frames)b.setAttribute('aria-pressed',b.value===frame);
 queue();
}
for(const b of choices)b.onclick=()=>{
 selected=b;
 for(const other of choices)other.setAttribute('aria-pressed',other===selected);
 const url=b.querySelector('img').src;
 $('title').textContent=b.textContent;
 $('picture').alt='레귤루스 '+b.textContent;
 $('picture').src=$('png').href=$('art').href=url;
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
 render(+$('yaw').value*Math.PI/180);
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
$('yaw').oninput=()=>{manualAngle=true;queue()};
$('reset').onclick=()=>{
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
 manualAngle=true;
 const delta=(e.clientX-drag.x)*300/canvas.clientWidth;
 $('yaw').value=((Math.round(drag.yaw+delta)+180)%360+360)%360-180;
 queue();
};
canvas.onlostpointercapture=()=>{drag=null};
for(const id of ['hover','boost','thrust','rush']){
 $('motion').add(new Option(clips[id].label,id));
}
$('motion').onchange=e=>{
 motion=e.target.value;
 phase=reduced?clips[motion].peak:0;
 frameView(motion==='hover'?selected.dataset.frame:'full');
 play(!reduced);
};

// Keep the same R15 pose sampler, palette and effect passes as the dual motion study.
async function createView(){
 const [{scene:root},{effects},{finishEffects}]=await Promise.all([
  new GLTFLoader().loadAsync('art/regulus/regulus-r10.glb'),
  import('./regulus-effects.mjs'),import('./regulus-finish.mjs')
 ]);
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,600);
 const renderer=new T.WebGLRenderer({alpha:true,antialias:false});
 renderer.setSize(size,size,false);
 scene.add(root);
 const key=new T.DirectionalLight(),rim=new T.DirectionalLight();
 key.position.set(-3,6,4);rim.position.set(2,4,-4);
 const meshes=[];
 root.traverse(o=>{if(o.isMesh)meshes.push({o,gray:o.material})});
 const ink=inkPass(meshes,key,rim,true);
 const contacts=contactPoints(root,14),path=sweepPath(root,14);
 const at=name=>root.getObjectByName(name).getWorldPosition(new T.Vector3());
 const project=v=>{
  const p=v.clone().project(camera);
  return [Math.round((1+p.x)*size/2),Math.round((1-p.y)*size/2)];
 };
 // Use a fixed gate for attacks. Close-ups instead follow the neck through the motion.
 const gates={hover:[151,59,5],boost:[222,62,14],thrust:[272,62,44],rush:[326,66,60]};
 return angle=>{
  const state=sampleRegulus(root,motion,phase,false,15);
  let [span,y,z]=gates[motion];
  const center=new T.Vector3(0,y,z);
  if(frame!=='full'){
   center.copy(at('neck'));
   span=frame==='face'?48:121;
   center.y+=frame==='face'?13:-15;
  }
  Object.assign(camera,{left:-span/2,right:span/2,top:span/2,bottom:-span/2});
  camera.position.set(-265*Math.sin(angle),0,265*Math.cos(angle)).add(center);
  camera.lookAt(center);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  ink(renderer,scene,camera,g,size);
  if(frame==='full'){
   effects(g,motion,phase,state,project,at,root,size/span,contacts[motion],path);
   finishEffects(g,phase,state,project,at,root,size/span,contacts[motion]);
  }
 };
}
createView().then(view=>{
 render=view;
 $('loading').hidden=true;
 document.querySelector('fieldset').disabled=false;
 play(playing);
}).catch(error=>{
 $('loading').textContent='3D를 불러올 수 없습니다. WebGL을 확인해 주세요.';
 console.error(error);
});
