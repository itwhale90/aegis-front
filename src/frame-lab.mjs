import * as T from '../assets/three/three.module.min.js';
import {frames,makeFrame,poseFrame} from './humanoid-frame.mjs';

const $=s=>document.querySelector(s),stage=$('section'),slider=$('input');
const models=frames.map(makeFrame),angles=[0,36,90,180];
function skeleton(m){
 const light=color=>new T.MeshBasicMaterial({color});
 const rod=light(0x89d6df),pin=light(0xffb657);
 const joints=new Set(),links=[];
 const bar=new T.CylinderGeometry(.045,.045,1,8),ball=new T.SphereGeometry(.106,12,8);
 const up=new T.Vector3(0,1,0);
 function chain(...nodes){
  nodes.forEach((node,i)=>{
   if(!joints.has(node)){
    joints.add(node);
    node.add(new T.Mesh(ball,pin));
   }
   if(i){
    const parent=nodes[i-1],line=new T.Mesh(bar,rod);
    parent.add(line);
    links.push({line,node});
   }
  });
 }
 chain(m.hips,m.chest,m.head);
 for(const l of m.limbs){
  chain(m.chest,l.shoulder);
  chain(l.upper,l.fore,l.hand);
  chain(m.hips,l.thigh,l.shin,l.foot);
 }
 return ()=>{
  for(const {line,node} of links){
   line.scale.y=node.position.length();
   line.position.copy(node.position).multiplyScalar(.5);
   if(line.scale.y)line.quaternion.setFromUnitVectors(up,node.position.clone().normalize());
  }
 };
}
const diagrams=frames.map(p=>{
 const m=makeFrame(p);
 m.root.traverse(o=>{if(o.isMesh)o.visible=false});
 return {m,sync:skeleton(m)};
});
let bones=false;
$('#bones').onclick=()=>{
 bones=!bones;pressed($('#bones'),bones);refresh();
};
const renderer=new T.WebGLRenderer({alpha:true,antialias:false});
const scene=new T.Scene(),camera=new T.OrthographicCamera(-4,4,4,-4,.1,60);
const sun=new T.DirectionalLight(0xfff2eb,2.45),rim=new T.DirectionalLight(0xb3dfff,1.7);
sun.position.set(-4,8,5);rim.position.set(4,3,-6);
scene.add(new T.HemisphereLight(0xfffaff,0xb3a6bf,1.7),sun,rim);
let orbit=36,layout=0,angle=36,spin=false,aim=0,hover=0,pose=0,last=0,frame;
const pressed=(el,v)=>el.setAttribute('aria-pressed',v);
function active(id,i){
 [...$(id).children].forEach((el,j)=>pressed(el,j===i));
}
function refresh(){
 if(!frame)frame=requestAnimationFrame(draw);
}
function rotate(v){
 orbit=(v%360+360)%360;
 angle=Math.floor(orbit);
 slider.value=angle;
 $('output').value=angle+'°';
 active('#angles',angles.indexOf(angle));
 refresh();
}
function auto(value){
 spin=value;
 pressed($('#spin'),spin);
 refresh();
}
function display(index){
 layout=index;
 active('#layout',index);
 stage.classList.toggle('sheet',!!index);
 $('#turn').hidden=!!index;
 auto(false);
 stage.replaceChildren();
 for(let i=0;i<(index?4:3);i++){
  const p=frames[index?index-1:i],card=document.createElement('article');
  const label=index?$('#angles').children[i].textContent:p.name;
  const stats=[['어깨',p.span/frames[0].span],['팔',p.arm],['다리',p.leg]];
  card.innerHTML=`<div class="head"><span><b>${p.id}</b>${label}</span></div>
   <canvas aria-label="${p.id} ${label}"></canvas>
   <div class="stats">${stats.map(([k,v])=>`<span>${k}<strong>${Math.round(100*v)}</strong></span>`).join('')}</div>`;
  stage.append(card);
 }
 refresh();
}
function draw(now){
 frame=null;
 const dt=Math.min(50,now-last);last=now;
 if(spin)rotate(orbit+dt*.04);
 const approach=(v,t)=>v+Math.sign(t-v)*Math.min(Math.abs(t-v),dt/380);
 hover=approach(hover,Number(pose>0));
 aim=approach(aim,Number(pose===2));
 if(hover!==Number(pose>0)||aim!==Number(pose===2))refresh();
 const canvases=stage.querySelectorAll('canvas');
 const h=Math.min(520,Math.round(canvases[0].clientHeight*devicePixelRatio));
 const w=Math.round(h*canvases[0].clientWidth/canvases[0].clientHeight);
 if(!w||!h)return;
 if(renderer.domElement.width!==w||renderer.domElement.height!==h)renderer.setSize(w,h,false);
 const half=Math.max(3.96,3.35*h/w);
 camera.top=half;camera.bottom=-half;camera.right=half*w/h;camera.left=-camera.right;
 camera.updateProjectionMatrix();
 canvases.forEach((canvas,i)=>{
  const idx=layout?layout-1:i;
  const model=bones?diagrams[idx].m:models[idx];
  poseFrame(model,hover,aim);
  if(bones)diagrams[idx].sync();
  scene.add(model.root);
  const a=layout?angles[i]:angle;
  model.root.rotation.y=T.MathUtils.degToRad(a);
  model.root.position.x=-.43*aim*Math.sin(model.root.rotation.y);
  camera.position.set(0,-.48,14);
  camera.lookAt(0,-.48,0);
  renderer.render(scene,camera);
  scene.remove(model.root);
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  const ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,w,h);
  ctx.drawImage(renderer.domElement,0,0);
 });
}
for(const [id,select] of [['#layout',display],['#angles',i=>{auto(false);rotate(angles[i])}],['#pose',i=>{
 pose=i;active('#pose',i);refresh();
}]]){
 [...$(id).children].forEach((el,i)=>el.onclick=()=>select(i));
}
slider.oninput=()=>{auto(false);rotate(+slider.value)};
$('#spin').onclick=()=>auto(!spin);
let drag;
stage.onpointerdown=e=>{
 if(layout||e.target.tagName!=='CANVAS')return;
 auto(false);stage.setPointerCapture(e.pointerId);drag={x:e.clientX,angle};
};
stage.onpointermove=e=>{if(drag)rotate(drag.angle+(e.clientX-drag.x)*.8)};
stage.onlostpointercapture=()=>drag=null;
new ResizeObserver(refresh).observe(stage);
display(0);rotate(angle);active('#pose',0);
