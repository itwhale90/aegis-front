import {previewFrame,previewTime} from '../../web/src/preview-frames.mjs';
import * as T from '../../assets/three/three.module.min.js';
import {makeTempest,poseTempest,seconds} from '../../web/src/mechs/tempest-model.mjs';

const $=s=>document.querySelector(s),canvas=$('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
const surface=document.createElement('canvas');
const gl=surface.getContext('webgl2',{antialias:true,alpha:true});
if(!gl)$('#status').textContent='WebGL 2 지원이 필요합니다.';
else start();

function start(){
 const renderer=new T.WebGLRenderer({canvas:surface,context:gl,antialias:true,alpha:true});
 renderer.setSize(768,768,false);
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-5,5,5,-5,.1,70);
 const model=makeTempest();
 const sun=new T.DirectionalLight(0xffeee1,2.4);
 sun.position.set(-4,8,3);
 scene.add(model.root,sun,new T.HemisphereLight(0xfff1ff,0x907890,1.8));
 const shadow=new T.Mesh(new T.CircleGeometry(1.5,48),new T.MeshBasicMaterial({color:0x070811}));
 shadow.rotation.x=-Math.PI/2;shadow.position.y=-3.81;scene.add(shadow);
 function plume(parent,r,h,color){
  const mesh=new T.Mesh(new T.ConeGeometry(r,h,8),new T.MeshBasicMaterial({color}));
  mesh.rotation.x=Math.PI;mesh.position.y=-h/2;parent.add(mesh);
  return mesh;
 }
 for(const jet of model.jets)plume(jet,.18,.69,0x46faff);
 const shots=model.pods.flatMap(({tubes},side)=>tubes.map((port,i)=>{
  const rocket=new T.Group();
  const body=new T.Mesh(new T.CylinderGeometry(.108,.108,.96,10),new T.MeshStandardMaterial({color:0xffe6d5}));
  const fins=new T.Mesh(new T.BoxGeometry(.48,.21,.055),new T.MeshStandardMaterial({color:0x395467}));
  fins.position.y=-.35;
  rocket.add(body,fins);
  const cross=fins.clone();cross.rotation.y=Math.PI/2;rocket.add(cross);rocket.rotation.x=Math.PI/2;
  const tip=plume(rocket,.135,.35,0xff6049);tip.rotation.x=0;tip.position.y=.65;
  plume(rocket,.115,1.24,0xffb742).position.y=-1.1;
  port.add(rocket);
  return {rocket,port,time:.26+(2*i+side)/24};
 }));
 const bolt=plume(model.muzzle,.19,3,0x77ffff);
 bolt.rotation.x=Math.PI/2;bolt.position.set(0,0,1.5);
 const flash=new T.PointLight(0x39e9ff,0,4);
 model.muzzle.add(flash);
 let clip=0,age=0,paused=matchMedia('(prefers-reduced-motion: reduce)').matches,spin=false,pixel=true,last=previewTime();
 let yaw=-32,pitch=12,drag=null,dirty=true;
 const slider=$('input');
 const pause=$('#pause'),rotate=$('#spin');
 function update(){
  dirty=true;
  pause.textContent=paused?'재생':'일시 정지';
  rotate.setAttribute('aria-pressed',spin);
  $('#pixel').setAttribute('aria-pressed',pixel);
  document.querySelectorAll('nav button').forEach((b,i)=>b.setAttribute('aria-pressed',i===clip));
 }
 document.querySelectorAll('nav button').forEach((b,i)=>b.onclick=()=>{clip=i;age=0;paused=false;update()});
 pause.onclick=()=>{paused=!paused;update()};
 rotate.onclick=()=>{spin=!spin;update()};
 $('#pixel').onclick=()=>{pixel=!pixel;update()};
 $('#home').onclick=()=>{spin=false;yaw=-32;pitch=12;update()};
 slider.oninput=()=>{spin=false;yaw=Number(slider.value);update()};
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,yaw,pitch};spin=false;update()};
 canvas.onpointermove=e=>{
  if(!drag)return;
  yaw=drag.yaw-(e.clientX-drag.x)*.6;
  pitch=T.MathUtils.clamp(drag.pitch+(e.clientY-drag.y)*.35,-12,65);
  dirty=true;
 };
 canvas.onlostpointercapture=()=>{drag=null};
 function draw(now){
  previewFrame(draw);
  const dt=Math.min((now-last)/1000,.1);last=now;
  if(document.hidden||(!dirty&&paused&&!spin))return;
  dirty=false;
  if(!paused)age+=dt;
  if(spin)yaw+=dt*30;
  yaw=T.MathUtils.euclideanModulo(yaw+180,360)-180;
  slider.value=Math.round(yaw);$('output').value=Math.round(yaw)+'°';
  const t=age/seconds[clip]%1;
  const {boost,burst,volley}=poseTempest(model,clip,t);
  for(const jet of model.jets)jet.scale.y=1+boost*1.1+.1*Math.sin(age*25);
  for(const {rocket,port,time} of shots){
   const elapsed=t-time;
   rocket.visible=clip===3&&elapsed>=0&&elapsed<.19;
   rocket.position.z=.38+Math.max(0,elapsed)*62;
   for(const part of port.children)if(part!==rocket)part.visible=clip!==3||elapsed<0||t>.95;
  }
  bolt.visible=burst>.56;
  flash.intensity=burst*4;
  const a=yaw*Math.PI/180,b=pitch*Math.PI/180;
  camera.position.set(Math.sin(a)*Math.cos(b)*18,Math.sin(b)*18,Math.cos(a)*Math.cos(b)*18);
  camera.lookAt(0,0,0);
  // Leave room above the pods during launch.
  camera.top=5+2*volley;
  camera.left=-5-volley;
  camera.right=5+volley;
  camera.updateProjectionMatrix();
  renderer.render(scene,camera);
  const size=pixel?216:768;
  if(canvas.width!==size)canvas.width=canvas.height=size;
  ctx.clearRect(0,0,size,size);ctx.imageSmoothingQuality='high';
  ctx.drawImage(surface,0,0,size,size);
  if(pixel)ink(ctx,size);
 }
 update();previewFrame(draw);
}

// Retain the concept's sea-green panels instead of remapping them to the squad's ivory palette.
function ink(ctx,n){
 const frame=ctx.getImageData(0,0,n,n),p=frame.data;
 const alpha=new Uint8Array(n*n);
 for(let i=0;i<alpha.length;i++)alpha[i]=p[i*4+3];
 for(let j=0;j<alpha.length;j++){
  const i=j*4;
  if(alpha[j]<128){
   if(alpha[j-1]>=128||alpha[j+1]>=128||alpha[j-n]>=128||alpha[j+n]>=128)p.set([14,10,27,255],i);
   else p[i+3]=0;
  }else{
   for(let k=i;k<i+3;k++)p[k]=Math.round(p[k]/16)*16;
   p[i+3]=255;
  }
 }
 ctx.putImageData(frame,0,0);
}
