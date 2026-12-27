import * as T from '../../../assets/three/three.module.min.js';
import {GLTFLoader} from '../../../assets/three/GLTFLoader.js';
import {inkPass} from '../../../web/src/mechs/pixel-ink.mjs';
import {fieldFrame} from '../../../web/src/mechs/humanoid.mjs';
import {palette as rampart} from '../../../mechs/18-rampart/05-motion/palette.mjs';
import {loadFrames} from './core.mjs';

const $=id=>document.getElementById(id), all=selector=>[...document.querySelectorAll(selector)];
const frames=['light','standard','heavy'];
const canvases=all('canvas');
const labels={rest:'중립',hover:'부유',accelerate:'가속',brake:'제동',boost:'가속 · 제동',
 attack:'공격',rush:'돌진',guard:'방어 전개',block:'특수 · 차단',beam:'특수 · 관통 빔',hit:'피격',down:'격파'};
const references=[
 {id:'05-regulus',props:['lance','boosterL','boosterR']},
 {id:'18-rampart',props:['shieldL','shieldR','boosterL','boosterR'],palette:rampart}
];
const camera=new T.OrthographicCamera(-1,1,1,-1,1,640);
const loader=new GLTFLoader();
let lib,legacyLib,renderer,originals,models,playing=false,lastTime,raf;
let weapon='none',mode='frames',legacy=false,kit='',arms='auto',legs='auto';

// Preserve each original's native animation. The older lancer only has a
// combined boost clip, so use the corresponding half for each isolated phase.
function equivalent(id,key,t){
 if(id==='05-regulus'){
  if(key==='accelerate')return ['boost',t*.5];
  if(key==='brake')return ['boost',.5+t*.5];
  if(key==='attack')return ['thrust',t];
  if(key==='block'||key==='beam'||key==='guard')return ['rush',t];
 }
 if(id==='18-rampart'&&(key==='beam'||key==='rush'))return ['guard',t];
 return [key,t];
}
async function prepare(spec){
 const {bytes,id,palette}=spec;
 const {scene,animations}=await loader.parseAsync(bytes.slice().buffer,'');
 const mixer=new T.AnimationMixer(scene);
 const pieces=[],plumes=[],equipment=[];
 scene.traverse(o=>{
  if(o.isMesh)pieces.push({o,gray:o.material});
  if(o.name.startsWith('Jet_'))plumes.push(o);
  if(spec.props?.includes(o.name)||o.name.startsWith('Pack_PackStrut'))equipment.push(o);
 });
 const ink=inkPass(pieces,{position:new T.Vector3(-3,6,4)},{position:new T.Vector3(2,4,-4)},true,palette);
 const position=name=>scene.getObjectByName(name).getWorldPosition(new T.Vector3());
 const width=position('shoulderL').distanceTo(position('shoulderR'));
 const knee=position('kneeL').y;
 const pelvis=scene.getObjectByName('hipL'),hip=position('hipL');
 const actions=new Map(animations.map(clip=>[clip.name,mixer.clipAction(clip)]));
 let current;
 function draw(canvas,key,t,size,lines){
  const [clip,phase]=equivalent(id,key,t);
  const action=actions.get(clip);
  if(action!==current){
   mixer.stopAllAction();
   current=action;
   if(action){
    action.reset().setLoop(T.LoopOnce,1).play();
    action.clampWhenFinished=true;
   }
  }
  if(action){
   action.paused=false;
   mixer.setTime(action.getClip().duration*phase);
  }
  for(const o of equipment)o.visible=$('props').checked;
  for(const o of plumes)o.visible=key!=='rest';
  const center=new T.Vector3(0,fieldFrame.centerY,0);
  // A long charge can move beyond the panel. Follow only the excess travel,
  // keeping the same spacing and scale for all three silhouettes.
  const travel=pelvis.getWorldPosition(new T.Vector3()).z-hip.z;
  center.z=travel-T.MathUtils.clamp(travel,-16,16);
  const y=T.MathUtils.degToRad(+$('yaw').value),p=T.MathUtils.degToRad(+$('pitch').value);
  camera.position.set(-Math.sin(y)*Math.cos(p),Math.sin(p),Math.cos(y)*Math.cos(p)).multiplyScalar(280).add(center);
  camera.lookAt(center);camera.updateMatrixWorld();
  if(canvas.width!==size||canvas.height!==size)canvas.width=canvas.height=size;
  ink(renderer,scene,camera,canvas.getContext('2d'),size,lines);
 }
 function dispose(){
  mixer.stopAllAction();mixer.uncacheRoot(scene);ink.dispose();
  for(const {o,gray} of pieces){o.geometry.dispose();gray.dispose()}
 }
 return {...spec,width,knee,actions,draw,dispose};
}
async function loadOriginal(spec){
 const folder=new URL('../../../mechs/'+spec.id+'/',import.meta.url);
 const {model,name,version}=await fetch(new URL('mech.json',folder)).then(r=>r.json());
 const response=await fetch(new URL(model,folder));
 if(!response.ok)throw Error(name+' 원본 모델을 열 수 없습니다.');
 return prepare({...spec,name,tag:version,bytes:new Uint8Array(await response.arrayBuffer())});
}
const selected=()=>models[frames.indexOf($('frame').value)];
const panels=()=>mode==='frames'?models:[originals[0],selected(),originals[1]];
function pressed(selector,attr,value){
 for(const b of all(selector))b.setAttribute('aria-pressed',String(b.dataset[attr]===value));
}
function draw(){
 if(!models)return;
 const mini=$('mini').checked,t=+$('time').value/1000;
 const radius=(mini?fieldFrame.span:186*100/+$('zoom').value)/2;
 Object.assign(camera,{left:-radius,right:radius,top:radius,bottom:-radius});
 camera.updateProjectionMatrix();
 const lines=mini?fieldFrame.lines:{outer:3,inner:2};
 panels().forEach((model,i)=>model.draw(canvases[i],$('motion').value,t,mini?fieldFrame.size:344,lines));
 $('phase').value=Math.round(t*100)+'%';
 for(const id of ['yaw','pitch','zoom']){
  $(id).nextElementSibling.value=id==='zoom'&&mini?'—':$(id).value+(id==='zoom'?'%':'°');
 }
 pressed('[data-yaw]','yaw',+$('pitch').value===elevation($('yaw').value)?$('yaw').value:'');
}
function caption(){
 pressed('[data-mode]','mode',mode);
 pressed('[data-weapon]','weapon',weapon);
 $('equipment').hidden=mode!=='reference';
 panels().forEach(({name,tag,width,knee,id},i)=>{
  const panel=canvases[i].parentElement;
  panel.classList.toggle('selected',id===$('frame').value);
  canvases[i].setAttribute('aria-label',name);
  const code=document.createElement('small');code.textContent=tag;
  panel.querySelector('figcaption').replaceChildren(name,code);
  const info=panel.querySelector('footer');info.replaceChildren();
  for(const [label,value] of [['어깨 간격',width],['무릎 높이',knee]]){
   const metric=document.createElement('span'),num=document.createElement('b');
   num.textContent=value.toFixed(1);
   metric.append(label+' ',num);info.append(metric);
  }
  info.title='중립 자세 기준 · 모델 단위';
 });
 draw();
}
function busy(on,message='',error=false){
 $('tools').disabled=$('export').disabled=on;
 for(const button of all('[data-mode]'))button.disabled=on;
 $('status').textContent=message;
 $('status').classList.toggle('error',error);
}
function tick(now){
 if(now-lastTime>=33){
  const clip=selected().actions.get($('motion').value).getClip();
  $('time').value=(+$('time').value+Math.min(now-lastTime,120)/clip.duration)%1000;
  lastTime=now;draw();
 }
 raf=requestAnimationFrame(tick);
}
function play(on){
 cancelAnimationFrame(raf);
 playing=on&&$('motion').value!=='rest';
 $('play').textContent=playing?'정지':'재생';
 if(playing){lastTime=performance.now();raf=requestAnimationFrame(tick)}
}
function motionControls(){
 for(const id of ['play','peak','time'])$(id).disabled=$('motion').value==='rest';
}
async function update(nextWeapon,nextMode,nextLegacy=legacy){
 const resume=playing;
 play(false);
 busy(true,'모델 불러오는 중…');
 try{
  if(nextMode==='reference'&&!originals)originals=await Promise.all(references.map(loadOriginal));
  const nextKit=nextLegacy?'':$('armor').value;
  const nextArms=nextLegacy?'auto':$('arms').value,nextLegs=nextLegacy?'auto':$('legs').value;
  if(!models||weapon!==nextWeapon||legacy!==nextLegacy||kit!==nextKit||arms!==nextArms||legs!==nextLegs){
   if(nextLegacy&&!legacyLib)legacyLib=await loadFrames({legacy:true,includeWeapons:true});
   const library=nextLegacy?legacyLib:lib;
   const previous=$('motion').value;
   const group=await Promise.all(frames.map((id,i)=>prepare({
    ...library.build(id,nextWeapon,{kit:nextKit,arms:nextArms==='auto'?undefined:nextArms,
     legs:nextLegs==='auto'?undefined:nextLegs}),id,tag:id.toUpperCase(),name:$('frame').options[i].text
   })));
   models?.forEach(model=>model.dispose());
   models=group;weapon=nextWeapon;legacy=nextLegacy;kit=nextKit;
   arms=nextArms;legs=nextLegs;
   $('outfit').hidden=legacy;
   const names=Object.keys(labels).filter(key=>key==='rest'||selected().actions.has(key));
   $('motion').replaceChildren(...names.map(key=>new Option(selected().clips[key]?.label??labels[key],key)));
   $('motion').value=names.includes(previous)?previous:'hover';
   if(previous!==$('motion').value)$('time').value=0;
   motionControls();
  }
  mode=nextMode;caption();busy(false);
 }catch(e){
  $('legacy').checked=legacy;
  if(!legacy){$('armor').value=kit;$('arms').value=arms;$('legs').value=legs}
  console.error(e);busy(!models,e.message,true);
 }
 play(resume);
}
for(const b of all('[data-mode]'))b.onclick=()=>update(weapon,b.dataset.mode);
for(const b of all('[data-weapon]'))b.onclick=()=>update(b.dataset.weapon,mode);
$('legacy').onchange=()=>update(weapon,mode,$('legacy').checked);
$('armor').onchange=$('arms').onchange=$('legs').onchange=()=>update(weapon,mode);
$('frame').onchange=caption;
$('motion').onchange=()=>{
 $('time').value=0;motionControls();play(playing);draw();
};
$('play').onclick=()=>play(!playing);
$('time').oninput=()=>{play(false);draw()};
$('peak').onclick=()=>{
 play(false);$('time').value=1000*(selected().clips[$('motion').value]?.peak??.5);draw();
};
$('mini').onchange=()=>{$('zoom').disabled=$('mini').checked;draw()};
$('props').onchange=$('yaw').oninput=$('pitch').oninput=$('zoom').oninput=draw;
function elevation(yaw){return +yaw===30?6:0}
function angle(yaw){
 $('yaw').value=yaw;$('pitch').value=elevation(yaw);draw();
}
for(const b of all('[data-yaw]'))b.onclick=()=>angle(b.dataset.yaw);
$('home').onclick=()=>{
 $('mini').checked=$('zoom').disabled=false;$('zoom').value=100;angle(30);
};
for(const canvas of canvases){
 canvas.onpointerdown=e=>{
  if($('tools').disabled||!e.isPrimary)return;
  canvas.setPointerCapture(e.pointerId);
  const yaw=+$('yaw').value,pitch=+$('pitch').value;
  let dragged=false;
  canvas.onpointermove=p=>{
   if(p.pointerId!==e.pointerId)return;
   const x=p.clientX-e.clientX,y=p.clientY-e.clientY;
   if(!dragged&&Math.hypot(x,y)<3)return;
   dragged=true;
   $('yaw').value=T.MathUtils.euclideanModulo(yaw+x+180,360)-180;
   $('pitch').value=pitch+y;draw();
  };
  canvas.onpointerup=p=>{
   if(!dragged&&mode==='frames'&&p.pointerId===e.pointerId){
    $('frame').value=frames[canvases.indexOf(canvas)];caption();
   }
  };
 };
 canvas.onlostpointercapture=()=>{canvas.onpointermove=canvas.onpointerup=null};
}
$('export').onclick=()=>{
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([selected().bytes],{type:'model/gltf-binary'}));
 a.download=[selected().id,kit,arms==='auto'?'':'arms-'+(arms||'base'),
  legs==='auto'?'':'legs-'+(legs||'base'),weapon,legacy?'legacy':''].filter(Boolean).join('-')+'.glb';a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),60000);
};
busy(true,'프레임 불러오는 중…');
try{
 lib=await loadFrames({includeWeapons:true});
 renderer=new T.WebGLRenderer({alpha:true});
 const params=new URLSearchParams(location.search);
 for(const {id,name,limbs} of lib.kits){
  $('armor').add(new Option(name,id,false,params.get('kit')===id));
  if(limbs)for(const group of ['arms','legs'])$(group).add(new Option(name,id));
 }
 for(const group of ['arms','legs'])if(params.has(group)&&[...$(group).options].some(o=>o.value===params.get(group)))$(group).value=params.get(group);
 if(frames.includes(params.get('frame')))$('frame').value=params.get('frame');
 const initial=all('[data-weapon]').find(b=>b.dataset.weapon===params.get('weapon'));
 await update(initial?.dataset.weapon??weapon,params.get('mode')==='reference'?'reference':mode);
 if(models){
  if([...$('motion').options].some(o=>o.value===params.get('pose'))){
   $('motion').value=params.get('pose');motionControls();
  }
  angle(all('[data-yaw]').find(b=>b.dataset.yaw===params.get('yaw'))?.dataset.yaw??30);
 }
}catch(e){
 console.error(e);busy(true,e.message,true);
}
