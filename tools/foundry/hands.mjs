import {previewFrame} from '../../web/src/preview-frames.mjs';
import * as T from '../../assets/three/three.module.min.js';
import {handParts} from '../../production/parts/kits/heron-d/hands.mjs';

const $=id=>document.getElementById(id);
const styles={A:'군용 표준형',B:'기사형',C:'중장갑형'};
const poses={H01:'반쯤 쥔 손',H02:'쥔 주먹',H03:'방아쇠 파지',H04:'보조손 받침',H05:'봉 파지'};
const params=new URLSearchParams(location.search);
const pick=(choices,key,fallback)=>Object.hasOwn(choices,params.get(key))?params.get(key):fallback;
let style=pick(styles,'style','A'),pose=pick(poses,'pose','H02'),side=params.get('side')==='L'?'L':'R';
const cards=[],camera=new T.OrthographicCamera(-10,10,10,-10,.1,100);
const scene=new T.Scene();
scene.add(new T.HemisphereLight(0xf4fbff,0x9eb2d9,1.8));
for(const [x,y,z,intensity,color] of [[4,7,5,2,0xfff0df],[-5,2,-6,2.4,0xb5dfff],[-5,3,5,1.17,0xfff2e3]]){
 const light=new T.DirectionalLight(color,intensity);
 light.position.set(x,y,z);
 scene.add(light);
}
const paints={ivory:0xe0dbcc,steel:0x727d94,joint:0x414961,mask:0x1b2332,crimson:0xba4051};
const materials=new Map();
function model(s,p){
 const group=new T.Group();
 for(const part of handParts(s,p,side)){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(part.positions,3));
  geo.setAttribute('normal',new T.BufferAttribute(part.normals,3));
  geo.setIndex(new T.BufferAttribute(part.indices,1));
  if(!materials.has(part.tone))materials.set(part.tone,new T.MeshStandardMaterial({
   color:paints[part.tone]??0x909aad,roughness:.59,metalness:.18
  }));
  group.add(new T.Mesh(geo,materials.get(part.tone)));
 }
 return group;
}
let renderer,angle=0,auto=false,dirty=true,last=0;
const sign=()=>side==='R'?1:-1;
function spin(on){
 auto=on;
 $('auto').setAttribute('aria-pressed',String(on));
}
function orient(a,t){
 angle=((a+540)%360+360)%360-180;
 $('yaw').value=Math.round(angle);
 $('tilt').value=Math.round(t);
 dirty=true;
}
function reset(){
 spin(false);
 orient(32*sign(),14);
 $('zoom').value=100;
}
function refresh(){
 for(const c of cards){
  const s=c.isStyle?c.key:style,p=c.isStyle?pose:c.key;
  c.button.setAttribute('aria-pressed',String(s===style&&p===pose));
  c.canvas.setAttribute('aria-label',[styles[s],poses[p],side==='R'?'오른손':'왼손'].join(' '));
  const code=s+p+side;
  if(code!==c.code){
   c.group?.children.forEach(mesh=>mesh.geometry.dispose());
   c.group=model(s,p);
   c.code=code;
  }
 }
 $('assembly').href='index.html?imperial=A&hands='+style+'&focus=grip'+side;
 $('assembly').textContent=style+'형 장착 비교 ↗';
 $('poseName').textContent=pose+' · '+poses[pose];
 $('styleName').textContent=style+' · '+styles[style];
 $('side').textContent=side==='R'?'오른손 ⇄':'왼손 ⇄';
 history.replaceState(null,'','?'+new URLSearchParams({style,pose,side}));
 dirty=true;
}
function card(id,key,name){
 const article=document.createElement('article'),isStyle=id==='styles';
 article.innerHTML='<canvas></canvas><button><b>'+key+'</b>'+name+'</button>';
 $(id).append(article);
 const canvas=article.querySelector('canvas'),button=article.querySelector('button');
 canvas.width=480;canvas.height=480;
 button.onclick=()=>{if(isStyle)style=key;else pose=key;refresh()};
 let drag;
 canvas.onpointerdown=e=>{
  spin(false);
  canvas.setPointerCapture(e.pointerId);
  drag={x:e.clientX,y:e.clientY,a:angle,t:+$('tilt').value};
 };
 canvas.onpointermove=e=>{
  if(!drag||!canvas.hasPointerCapture(e.pointerId))return;
  const rate=200/canvas.clientWidth;
  orient(drag.a-(e.clientX-drag.x)*rate,drag.t+(e.clientY-drag.y)*rate);
 };
 canvas.onlostpointercapture=()=>{drag=null};
 canvas.onwheel=e=>{e.preventDefault();$('zoom').value=+$('zoom').value-8*Math.sign(e.deltaY);dirty=true};
 cards.push({key,button,isStyle,canvas,ctx:canvas.getContext('2d')});
}
// One WebGL context for both comparisons. The camera retains the same
// origin and vertical scale across models so hand sizes stay comparable.
function draw(){
 const r=Math.PI/180,a=angle*r,t=+$('tilt').value*r,half=735/+$('zoom').value;
 camera.position.set(Math.sin(a)*Math.cos(t),Math.sin(t),Math.cos(a)*Math.cos(t)).multiplyScalar(35);
 camera.lookAt(0,0,0);
 for(const out of document.querySelectorAll('output')){
  const key=out.getAttribute('for');
  out.value=$(key).value+(key==='zoom'?'%':'°');
 }
 for(const {canvas,ctx,group} of cards){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)continue;
  const height=Math.min(600,Math.max(220,Math.round(h*devicePixelRatio))),width=Math.round(height*w/h);
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
  Object.assign(camera,{top:half,bottom:-half,left:-half*w/h,right:half*w/h});
  camera.updateProjectionMatrix();
  if(renderer.domElement.width!==width||renderer.domElement.height!==height)renderer.setSize(width,height,false);
  scene.add(group);
  renderer.render(scene,camera);
  ctx.clearRect(0,0,width,height);
  ctx.drawImage(renderer.domElement,0,0);
  scene.remove(group);
 }
}
function loop(now){
 if(dirty||(auto&&now-last>=1000/30)){
  if(auto)orient(angle+Math.min(100,now-last)*.032,+$('tilt').value);
  draw();dirty=false;last=now;
 }
 previewFrame(loop);
}
try{
 renderer=new T.WebGLRenderer({alpha:true,antialias:true});
 for(const [key,name] of Object.entries(styles))card('styles',key,name);
 for(const [key,name] of Object.entries(poses))card('poses',key,name);
 $('side').onclick=()=>{side=side==='R'?'L':'R';orient(-angle,+$('tilt').value);refresh()};
 $('back').onclick=()=>{spin(false);orient(90*sign(),0)};
 $('palm').onclick=()=>{spin(false);orient(-90*sign(),0)};
 $('auto').onclick=()=>spin(!auto);
 $('reset').onclick=reset;
 for(const key of ['yaw','tilt','zoom'])$(key).oninput=()=>{
  if(key==='yaw'){spin(false);angle=+$('yaw').value}
  dirty=true;
 };
 window.addEventListener('resize',()=>dirty=true);
 reset();refresh();loop(0);
}catch(e){
 $('error').textContent='3D 검수실을 열 수 없습니다. '+e.message;
 throw e;
}
