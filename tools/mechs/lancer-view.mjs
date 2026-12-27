import * as T from '../../assets/three/three.module.min.js';
import {makeLancer,animateLancer,durations} from '../../web/src/mechs/lancer-model.mjs';

const $=selector=>document.querySelector(selector);
const canvas=$('canvas');
let renderer;
try{
 renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
}catch(error){
 $('#fail').hidden=false;
 throw error;
}
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
const scene=new T.Scene(),camera=new T.OrthographicCamera(-4,4,4,-4,.1,90);
const model=makeLancer();
const {root,chest,muzzle,glow}=model;
scene.add(root,new T.HemisphereLight(0xfff1ff,0x907890,1.65));
function light(color,power,x,y,z){
 const lamp=new T.DirectionalLight(color,power);
 lamp.position.set(x,y,z);
 scene.add(lamp);
}
light(0xffeee1,2.15,-4,8,3);
light(0xb994ff,2.2,4,4,-6);
const pad=new T.Group();
scene.add(pad);
for(const [radius,width] of [[2.94,.015],[3,.008],[2.32,.008]]){
 const ring=new T.Mesh(new T.RingGeometry(radius-width,radius,128),new T.MeshBasicMaterial({color:0x9a8bb7,transparent:true,opacity:.45,side:T.DoubleSide}));
 ring.rotation.x=-Math.PI/2;
 pad.add(ring);
}
const shadow=new T.Mesh(new T.CircleGeometry(1,64),new T.MeshBasicMaterial({color:0x080512,transparent:true,opacity:.48}));
shadow.rotation.x=-Math.PI/2;
shadow.scale.set(2.24,1.4,1);
pad.add(shadow);
const fx=new T.Group();
muzzle.add(fx);
const flash=new T.PointLight(0xd885ff,0,6);
fx.add(flash);
function ray(parent,radius,length,color,opacity){
 const material=new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending});
 const beam=new T.Mesh(new T.CylinderGeometry(radius,radius*.8,length,16),material);
 beam.rotation.x=Math.PI/2;
 beam.position.z=length/2;
 parent.add(beam);
 return beam;
}
ray(fx,.125,30,0xffeeff,1);
ray(fx,.22,30,0xb632ff,.52);
ray(fx,.34,30,0x942aff,.18);
const sparks=[];
for(let i=0;i<16;i++){
 const angle=i*Math.PI/8;
 const streak=ray(fx,.014,.24+(i%4)*.07,0xffcaff,1);
 streak.rotation.set(0,0,0);
 streak.rotation.z=angle;
 sparks.push(streak);
}
const pulse=new T.Mesh(new T.TorusGeometry(.5,.017,6,48),new T.MeshBasicMaterial({color:0xfbd1ff,transparent:true}));
fx.add(pulse);
const jets=[];
for(const side of [-1,1]){
 const jet=new T.Group();
 chest.add(jet);
 jet.position.set(.89*side,.46,-1.71);
 jet.rotation.y=Math.PI;
 ray(jet,.12,1.36,0xebadff,.86);
 ray(jet,.22,1.1,0xa038ff,.35);
 jets.push(jet);
}
let yaw=-.66,pitch=.19,zoom=1,spin=false,playing=true,slow=false,clip=0,time=0;
const clamp=T.MathUtils.clamp;
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
const timeline=$('input');
function pose(t){
 const {phase,drive,fire,age,charge,drift}=animateLancer(model,clip,t);
 for(const jet of jets)jet.scale.set(1,1,.02+drive*(1+.06*Math.cos(phase*18)));
 shadow.scale.set(2.24-.25*drive,1.4-.15*drive,1);
 glow.emissiveIntensity=1.05+.21*drift+charge*3;
 fx.visible=fire&&age>=0&&age<.19;
 if(fx.visible){
  const power=1-smooth(.09,.19,age);
  fx.scale.set(power,power,1);
  flash.intensity=power*8;
  pulse.scale.setScalar(.44+age*12);
  pulse.material.opacity=1-smooth(.03,.15,age);
  sparks.forEach((spark,i)=>{
   const dist=.3+age*(4+i%5);
   spark.position.set(-Math.sin(spark.rotation.z)*dist,Math.cos(spark.rotation.z)*dist,.1);
   spark.visible=age<.105;
  });
 }
}
function toggle(button,value){button.setAttribute('aria-pressed',String(value));}
function play(value){playing=value;$('#play').textContent=value?'일시 정지':'재생';}
$('#play').onclick=()=>play(!playing);
$('#slow').onclick=()=>toggle($('#slow'),slow=!slow);
$('#spin').onclick=()=>toggle($('#spin'),spin=!spin);
$('#ref').onclick=()=>{
 const reference=$('figure');
 reference.hidden=!reference.hidden;
 toggle($('#ref'),!reference.hidden);
};
$('#reset').onclick=()=>{yaw=-.66;pitch=.19;zoom=1;toggle($('#spin'),spin=false);};
$('#back').onclick=()=>{yaw=Math.PI;pitch=.14;toggle($('#spin'),spin=false);};
function scale(factor){zoom=clamp(zoom*factor,.55,2.6);}
$('#in').onclick=()=>scale(1.18);
$('#out').onclick=()=>scale(1/1.18);
timeline.oninput=()=>{play(false);time=timeline.value/1000;};
const buttons=[...$('#clips').children];
buttons.forEach((button,i)=>button.onclick=()=>{
 clip=i;time=0;play(true);
 buttons.forEach(b=>toggle(b,b===button));
});
const points=new Map();
function distance(){
 const [a,b]=points.values();
 return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
}
canvas.onpointerdown=e=>{
 canvas.setPointerCapture(e.pointerId);
 points.set(e.pointerId,e);
 toggle($('#spin'),spin=false);
};
canvas.onpointermove=e=>{
 const last=points.get(e.pointerId);
 if(!last)return;
 const previous=points.size===2?distance():0;
 points.set(e.pointerId,e);
 if(previous>4)scale(distance()/previous);
 if(points.size===1){
  yaw-=(e.clientX-last.clientX)*.012;
  pitch=clamp(pitch+(e.clientY-last.clientY)*.009,-1.32,1.45);
 }
};
canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>points.delete(e.pointerId);
canvas.oncontextmenu=e=>e.preventDefault();
canvas.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.0012));};
new ResizeObserver(()=>renderer.setSize(canvas.clientWidth,canvas.clientHeight,false)).observe(canvas);
let previous=performance.now();
renderer.setAnimationLoop(now=>{
 const dt=Math.min(.06,(now-previous)/1000);
 previous=now;
 if(spin)yaw+=dt*.52;
 if(playing)time=(time+dt*(slow ? .5 : 1)/durations[clip])%1;
 timeline.value=time*1000;
 pose(time);
 const aspect=canvas.clientWidth/canvas.clientHeight;
 const half=Math.max(3.18+Math.max(0,Math.sin(pitch)*Math.cos(yaw-.52)*-2.6),4.2/aspect)/zoom;
 camera.top=half;camera.bottom=-half;camera.right=half*aspect;camera.left=-camera.right;
 camera.updateProjectionMatrix();
 const center=new T.Vector3(.32,2.06,.36);
 camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(20).add(center);
 camera.lookAt(center);
 $('output').value=Math.round(T.MathUtils.euclideanModulo(yaw,Math.PI*2)*180/Math.PI)%360+'° · '+Math.round(100*zoom)+'%';
 renderer.render(scene,camera);
});
