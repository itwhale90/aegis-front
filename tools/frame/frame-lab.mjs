import {mountWarden} from '../warden/warden-armor.mjs';
import * as T from '../../assets/three/three.module.min.js';
import {fields,preset,dimensions,parseProfiles,storageKey} from './frame-profiles.mjs';
import {frames,makeFrame,poseFrame,resizeFrame} from './humanoid-frame.mjs';

const $=s=>document.querySelector(s),stage=$('section'),slider=$('#turn input');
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
const armor=models.map(mountWarden);
const assembly=frames.length+1;
let layerIndex=2;
function layer(i){
 layerIndex=i;
 for(const show of armor)show(i===2);
 active('#layers',i);
 refresh();
}
const mask=document.createElement('canvas');
const renderer=new T.WebGLRenderer({alpha:true,antialias:false});
const scene=new T.Scene(),camera=new T.OrthographicCamera(-4,4,4,-4,.1,60);
const sun=new T.DirectionalLight(0xfff2eb,2.45),rim=new T.DirectionalLight(0xb3dfff,1.7);
sun.position.set(-4,8,5);rim.position.set(4,3,-6);
scene.add(new T.HemisphereLight(0xfffaff,0xb3a6bf,1.7),sun,rim);
let editSheet=false,editIndex=0;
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
 $('#turn output').value=angle+'°';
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
 const editing=index===-1,compare=index===assembly,sheet=editing?editSheet:index>0&&!compare;
 stage.classList.toggle('assembly',compare);
 $('#layers').hidden=compare;
 if(!compare)layer(layerIndex);
 active('#layout',index+1);
 $('#work').classList.toggle('edit',editing);
 stage.classList.toggle('sheet',sheet);
 $('#turn').hidden=sheet;
 for(let i=0;i<frames.length;i++){
  const dims=(editing||compare)&&i===editIndex?dimensions(data.draft):dimensions(preset(frames[i]));
  resizeFrame(models[i],dims);
  resizeFrame(diagrams[i].m,dims);
 }
 auto(false);
 stage.replaceChildren();
 const count=compare?3:sheet?angles.length:editing?1:frames.length;
 for(let i=0;i<count;i++){
  const p=frames[editing||compare?editIndex:index?index-1:i],card=document.createElement('article');
  const label=compare?$('#layers').children[i].textContent:sheet?$('#angles').children[i].textContent:p.name;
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
 const h=Math.min(238,Math.round(canvases[0].clientHeight*devicePixelRatio));
 const w=Math.round(h*canvases[0].clientWidth/canvases[0].clientHeight);
 if(!w||!h)return;
 if(renderer.domElement.width!==w||renderer.domElement.height!==h)renderer.setSize(w,h,false);
 const half=Math.max(4.08,3.48*h/w);
 camera.top=half;camera.bottom=-half;camera.right=half*w/h;camera.left=-camera.right;
 camera.updateProjectionMatrix();
 canvases.forEach((canvas,i)=>{
  const compare=layout===assembly;
  const idx=layout===-1||compare?editIndex:layout?layout-1:i;
  const bones=(compare?i:layerIndex)===0;
  if(compare)armor[idx](i===2);
  const model=bones?diagrams[idx].m:models[idx];
  poseFrame(model,hover,aim);
  if(bones)diagrams[idx].sync();
  scene.add(model.root);
  const a=stage.classList.contains('sheet')?angles[i]:angle;
  model.root.rotation.y=T.MathUtils.degToRad(a);
  model.root.position.x=-(.43*aim+.62*(1-aim)*hover)*Math.sin(model.root.rotation.y);
  camera.position.set(0,-.48,14);
  camera.lookAt(0,-.48,0);
  renderer.render(scene,camera);
  scene.remove(model.root);
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  const ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,w,h);
  ctx.drawImage(renderer.domElement,0,0);
  if(!bones){
   if(mask.width!==w||mask.height!==h){mask.width=w;mask.height=h}
   const ink=mask.getContext('2d');
   ink.globalCompositeOperation='copy';
   ink.drawImage(canvas,0,0);
   ink.globalCompositeOperation='source-in';
   ink.fillStyle='#160e22';
   ink.fillRect(0,0,w,h);
   ctx.globalCompositeOperation='destination-over';
   ctx.drawImage(mask,1,0);ctx.drawImage(mask,-1,0);
   ctx.drawImage(mask,0,1);ctx.drawImage(mask,0,-1);
   ctx.globalCompositeOperation='source-over';
  }
 });
}
for(const [id,select] of [['#layers',layer],['#layout',i=>display(i-1)],['#views',i=>{editSheet=!!i;active('#views',i);display(-1)}],['#angles',i=>{auto(false);rotate(angles[i])}],['#pose',i=>{
 pose=i;active('#pose',i);refresh();
}]]){
 [...$(id).children].forEach((el,i)=>el.onclick=()=>select(i));
}
slider.oninput=()=>{auto(false);rotate(+slider.value)};
$('#spin').onclick=()=>auto(!spin);
let drag;
stage.onpointerdown=e=>{
 if(stage.classList.contains('sheet')||e.target.tagName!=='CANVAS')return;
 auto(false);stage.setPointerCapture(e.pointerId);drag={x:e.clientX,angle};
};
stage.onpointermove=e=>{if(drag)rotate(drag.angle+(e.clientX-drag.x)*.8)};
stage.onlostpointercapture=()=>drag=null;
new ResizeObserver(refresh).observe(stage);
const base=$('#base'),saved=$('#saved'),nameInput=$('#name'),status=$('#status');
let data,previous,blocked=false;
try{
 previous=localStorage.getItem(storageKey);
 data=parseProfiles(previous);
}
catch{
 data=parseProfiles(null);blocked=true;
 status.textContent='저장소를 읽을 수 없어 이번에는 편집만 가능합니다.';
}
function persist(next){
 if(blocked)return false;
 try{
  if(localStorage.getItem(storageKey)!==previous){
   status.textContent='다른 탭에서 저장값이 변경됐어요. 새로고침 후 다시 시도하세요.';
   return false;
  }
  const encoded=JSON.stringify(next);
  localStorage.setItem(storageKey,encoded);
  previous=encoded;
  data=next;
  return true;
 }catch{
  status.textContent='저장 실패 · 브라우저 저장 공간과 권한을 확인하세요.';
  return false;
 }
}
for(const p of frames)base.add(new Option(p.id+' · '+p.name,p.id));
for(const [key,title,min,max] of fields){
 const label=document.createElement('label');
 label.innerHTML=`<span>${title}</span><input type="range" id="${key}" min="${min}" max="${max}" aria-label="${title}"><output></output>`;
 const input=label.querySelector('input');
 input.oninput=()=>{
  data.draft[key]=+input.value;
  input.nextElementSibling.value=input.value+'%';
  const dims=dimensions(data.draft);
  resizeFrame(models[editIndex],dims);
  resizeFrame(diagrams[editIndex].m,dims);
  if(!blocked)status.textContent='';
  refresh();
 };
 input.onchange=()=>persist(data);
 $('#dims').append(label);
}
function apply(draft){
 const {name,...shape}=draft;
 data.draft={...shape};
 base.value=shape.base;editIndex=base.selectedIndex;
 for(const [key] of fields){
  const input=$('#'+key);
  input.value=shape[key];input.nextElementSibling.value=input.value+'%';
 }
 display(-1);
}
function reset(){
 apply(preset(frames[base.selectedIndex]));
 nameInput.value='';
 if(persist(data))status.textContent='기본 비율로 복원했습니다.';
}
base.onchange=reset;
$('#reset').onclick=reset;
function list(selection){
 saved.replaceChildren();
 for(const item of data.saved)saved.add(new Option(item.name,item.name));
 if(!data.saved.length)saved.add(new Option('저장한 체형 없음',''));
 else if(selection)saved.value=selection;
 saved.disabled=$('#load').disabled=$('#remove').disabled=!data.saved.length;
 $('#save').disabled=blocked;
}
$('#store').onsubmit=e=>{
 e.preventDefault();
 const name=nameInput.value.trim();
 if(!name){status.textContent='체형 이름을 입력하세요.';return}
 const items=data.saved.slice(),idx=items.findIndex(s=>s.name===name);
 if(idx>=0&&!confirm(name+' 체형을 덮어쓸까요?'))return;
 items[idx<0?items.length:idx]={...data.draft,name};
 if(persist({...data,saved:items})){
  list(name);status.textContent=name+' · 이 브라우저에 저장했습니다.';
 }
};
$('#load').onclick=()=>{
 const item=data.saved.find(s=>s.name===saved.value);
 apply(item);nameInput.value=item.name;
 if(persist(data))status.textContent=item.name+' · 불러왔습니다.';
};
$('#remove').onclick=()=>{
 const name=saved.value;
 if(!confirm(name+' 체형을 삭제할까요?'))return;
 if(persist({...data,saved:data.saved.filter(s=>s.name!==name)})){
  if(nameInput.value.trim()===name)nameInput.value='';
  list();status.textContent=name+' · 삭제했습니다.';
 }
};
list();apply(data.draft);rotate(angle);layer(2);pose=1;hover=1;active('#pose',pose);
