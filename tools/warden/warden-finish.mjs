import * as T from '../../assets/three/three.module.min.js';
import {GLTFLoader} from '../../assets/three/GLTFLoader.js';
import {makeFrame,frames,poseFrame} from '../frame/humanoid-frame.mjs';
import {mountWarden} from './warden-armor.mjs';
import {size,scene,camera,depthMaterial,markParts,capture,finish} from './warden-render.mjs';
import {attachBlender} from './warden-sockets.mjs';

const $=s=>document.querySelector(s),stage=$('section');
const cards={},labels={P:'현재 장갑',Q:'정밀 장갑',R:'Q · 셀 셰이딩',S:'R · 음영과 경계',T:'Blender',U:'Blender · 픽셀',V:'신규 설계 · 픽셀',W:'얼굴과 손목',X:'슬림 헬멧',Y:'외곽선 조절'};
const [left,right]=document.querySelectorAll('select');
for(const [key,label] of Object.entries(labels)){
 const badge=key==='Y'?'X+':key;
 const card=document.createElement('article');
 card.innerHTML=`<h2><b>${badge}</b>${label}</h2><canvas width="${size}" height="${size}" aria-label="${label}"></canvas>`;
 stage.append(card);
 cards[key]=card;
 for(const select of [left,right])select.add(new Option(badge,key));
}
left.value='X';right.value='Y';
const pressed=(b,on)=>b.setAttribute('aria-pressed',on);
const activate=(nav,index)=>[...$(nav).children].forEach((b,i)=>pressed(b,i===index));
let mode=2,focus=0;
function compare(next){
 mode=next;
 const pair=mode!==0;
 stage.classList.toggle('pair',mode===1);
 stage.classList.toggle('reference',mode===2);
 $('#reference').hidden=mode!==2;
 for(const [key,card] of Object.entries(cards)){
  card.hidden=pair&&key!==left.value&&key!==right.value;
  card.style.order=pair&&key===right.value?1:0;
 }
 $('#ink').hidden=cards.Y.hidden;
 [...$('#pair').querySelectorAll('button')].forEach((b,i)=>pressed(b,i===mode));
 refresh();
}
[...$('#pair').querySelectorAll('button')].forEach((b,i)=>b.onclick=()=>compare(i));
[...$('#detail').children].forEach((b,i)=>b.onclick=()=>{
 focus=i;activate('#detail',i);$('#reference').dataset.focus=i;refresh();
});
for(const s of [left,right])s.onchange=()=>{
 if(left.value===right.value)(s===left?right:left).value=s.value==='U'?'S':'U';
 compare(mode||1);
};

const w=frames.find(p=>p.id==='W'),models=[makeFrame(w),makeFrame(w)];
mountWarden(models[0])(true);
mountWarden(models[1],true)(true);
markParts(models[1]);
const outline=$('#outline'),seamWidth=$('#seam');
function updateInk(){
 for(const slider of [outline,seamWidth]){
  slider.nextElementSibling.value=slider.value+' px';
 }
 refresh();
}
outline.oninput=seamWidth.oninput=updateInk;
$('#resetInk').onclick=()=>{
 for(const slider of [outline,seamWidth])slider.value=slider.defaultValue;
 updateInk();
};
let yaw=36,pose=1,aim=0,hover=1,spin=false,frame,last=0;
const views=[0,36,90,180];
function refresh(){if(!frame)frame=requestAnimationFrame(draw)}
function turn(v){
 yaw=(v%360+360)%360;
 $('#yaw').value=Math.floor(yaw);$('#degrees').value=Math.floor(yaw)+'°';
 activate('#angle',views.indexOf(yaw));refresh();
}
function auto(v){spin=v;pressed($('#spin'),v);refresh()}
function draw(now){
 frame=null;
 const dt=Math.min(55,now-last);last=now;
 if(spin)turn(yaw+dt*.036);
 const step=(v,t)=>v+Math.sign(t-v)*Math.min(Math.abs(t-v),dt/380);
 hover=step(hover,Number(pose>0));aim=step(aim,Number(pose===2));
 if(hover!==Number(pose>0)||aim!==Number(pose===2))refresh();
 camera.zoom=[1,2.92,3.3,3.3][focus];camera.updateProjectionMatrix();
 models.forEach((m,i)=>{
  const keys=[...['P','QRS','TU','V','W','XY'][i]].filter(k=>!cards[k].hidden);
  if(!keys.length)return;
  poseFrame(m,hover,aim);
  m.root.rotation.y=T.MathUtils.degToRad(yaw);
  m.root.position.x=-(.43*aim+.62*(1-aim)*hover)*Math.sin(m.root.rotation.y);
  const center=new T.Vector3(0,-.48,0);
  if(focus){
   const pivot=focus===1?m.head:m.limbs[focus-2].hand;
   pivot.getWorldPosition(center);
   if(focus===1)center.add(new T.Vector3(0,0,.24).applyQuaternion(m.root.quaternion));
   center.y+=focus===1 ? .36 : .25;
  }
  const tilt=mode===2 ? .09 : 0;
  camera.position.set(center.x,center.y+14*Math.sin(tilt),center.z+14*Math.cos(tilt));
  camera.lookAt(center);
  scene.add(m.root);
  const src=capture();
  let depth;
  if(keys.some(k=>'SUVWXY'.includes(k))){
   scene.overrideMaterial=depthMaterial;
   depth=capture().data;
   scene.overrideMaterial=null;
  }
  for(const k of keys)finish(k,src,depth,cards[k].querySelector('canvas'),outline.valueAsNumber,seamWidth.valueAsNumber);
  scene.remove(m.root);
 });
}
let drag;
stage.onpointerdown=e=>{
 if(e.target.closest('#reference'))return;
 auto(false);stage.setPointerCapture(e.pointerId);drag={x:e.clientX,yaw};
};
stage.onpointermove=e=>{if(drag)turn(drag.yaw+(e.clientX-drag.x)*.75)};
stage.onlostpointercapture=()=>drag=null;
$('#yaw').oninput=e=>{auto(false);turn(+e.target.value)};
$('#spin').onclick=()=>auto(!spin);
[...$('#angle').children].forEach((b,i)=>b.onclick=()=>{auto(false);turn(views[i])});
[...$('#pose').children].forEach((b,i)=>b.onclick=()=>{pose=i;activate('#pose',pose);refresh()});
updateInk();compare(2);activate('#detail',0);turn(36);activate('#pose',1);auto(false);
try{
 for(const stem of ['warden','warden-v','warden-w','warden-x']){
  const gltf=await new GLTFLoader().loadAsync('assets/warden/'+stem+'.glb');
  const model=makeFrame(w);
  attachBlender(model,gltf.scene);
  markParts(model);
  models.push(model);
 }
 $('#state').hidden=true;
 refresh();
}catch(error){
 $('#state').textContent='Blender 모델을 불러오지 못했습니다. '+error.message;
}
