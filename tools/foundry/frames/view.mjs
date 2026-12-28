import {previewFrame,cancelPreviewFrame,previewTime} from '../../../web/src/preview-frames.mjs';
import {bladeCenter,bladeSpan,cannonCenter,cannonSpan,rollerEffects,requestedPose} from '../roller-fx.mjs';
import * as T from '../../../assets/three/three.module.min.js';
import {GLTFLoader} from '../../../assets/three/GLTFLoader.js';
import {inkPass} from '../../../web/src/mechs/pixel-ink.mjs';
import {fieldFrame} from '../../../web/src/mechs/humanoid.mjs';
import {palette as rampart} from '../../../mechs/18-rampart/05-motion/palette.mjs';
import {loadFrames} from './core.mjs';
import {plateStudies} from './heron-plates.mjs';
import {loadStudio} from '../design.mjs';
import {spectra} from '../weapons/beam-blades.mjs';

const $=id=>document.getElementById(id), all=selector=>[...document.querySelectorAll(selector)];
const frames=['light','standard','heavy'];
const canvases=all('canvas');
const labels={dash:'롤러 대시',rest:'중립',hover:'부유',accelerate:'가속',brake:'제동',boost:'가속 · 제동',airSpecial:'기동형 도약 · C',
 attack:'공격',rollingShot:'C · 이동 사격',rush:'돌진',guard:'방어 전개',block:'특수 · 차단',beam:'특수 · 관통 빔',hit:'피격',down:'격파'};
const references=[
 {id:'05-regulus',props:['lance','boosterL','boosterR']},
 {id:'18-rampart',props:['shieldL','shieldR','boosterL','boosterR'],palette:rampart}
];
const camera=new T.OrthographicCamera(-1,1,1,-1,1,640);
const spectrum=new URLSearchParams(location.search).get('spectrum');
const loader=new GLTFLoader();
let lib,legacyLib,studio,renderer,originals,models,playing=false,lastTime,raf;
let assembly,studyFrame,studyIndex=0,focus='full';
let weapon='none',mode='frames',legacy=false,kit='',arms='auto',legs='auto';

// Preserve each original's native animation. The older lancer only has a
// combined boost clip, so use the corresponding half for each isolated phase.
function equivalent(id,key,t){
 if(key==='rollingShot'&&references.some(r=>r.id===id))key='attack';
 if(['dash','airSpecial'].includes(key)&&references.some(r=>r.id===id))key='boost';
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
 const roller=rollerEffects(scene,spec.clips,animations);
 const mixer=new T.AnimationMixer(scene);
 const pieces=[],plumes=[],equipment=[];
 scene.traverse(o=>{
  if(o.isMesh)pieces.push({o,gray:o.material});
  if(o.name.startsWith('Jet_'))plumes.push(o);
  if(spec.props?.includes(o.name)||o.name.startsWith('Pack_PackStrut'))equipment.push(o);
 });
 const sweep=roller?.sweep;
 const ink=inkPass(pieces,{position:new T.Vector3(-3,6,4)},{position:new T.Vector3(2,4,-4)},true,
  sweep?{...palette,...sweep.postPalette}:palette);
 const position=name=>scene.getObjectByName(name).getWorldPosition(new T.Vector3());
 const width=position('shoulderL').distanceTo(position('shoulderR'));
 const knee=position('kneeL').y;
 const seats=['pauldronL','pauldronR'].map(name=>scene.getObjectByName(name));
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
  const effects=!roller||$('effects').checked;
  for(const o of plumes)o.visible=key!=='rest'&&effects;
  roller?.animate(clip,phase,effects&&!$('mini').checked);
  const center=new T.Vector3(0,fieldFrame.centerY,0);
  // A long charge can move beyond the panel. Follow only the excess travel,
  // keeping the same spacing and scale for all three silhouettes.
  const travel=pelvis.getWorldPosition(new T.Vector3()).z-hip.z;
  center.z=travel-T.MathUtils.clamp(travel,-16,16);
  const y=T.MathUtils.degToRad(+$('yaw').value),p=T.MathUtils.degToRad(+$('pitch').value);
  if(roller?.sweep&&clip==='attack'&&focus==='full'&&!$('mini').checked){
   center.z=bladeCenter-roller.sweep.surge(phase);
  }else if(spec.clips?.beam?.muzzle&&focus==='full'&&!$('mini').checked){
   center.z=cannonCenter(clip,spec.clips.dash);
  }else if(roller&&focus==='full'&&!$('mini').checked){
   // Keep the same lens through the whole dash, with room for the muzzle.
   if(roller.floor&&['dash','boost','accelerate','brake'].includes(clip)){
    center.z=({rifle:32,spire:35,shield:13})[weapon]??0;
   }else if(['attack','rollingShot','rush','beam'].includes(clip)){
    if(weapon==='rifle'||weapon==='shield')center.z=36;
    else center.z+=({spire:25,lance:43})[weapon]??20;
   }
  }
  if(mode==='plates'&&!$('mini').checked){
   if(focus==='upper')center.copy(position('waist')).y+=7;
   if(focus==='shoulder'){
    const right=T.MathUtils.smoothstep(-Math.sin(y),0,.18);
    center.set(-7,2,0).applyMatrix4(seats[0].matrixWorld);
    center.lerp(new T.Vector3(7,2,0).applyMatrix4(seats[1].matrixWorld),right);
   }
  }
  if(focus==='feet'&&!$('mini').checked){
   center.copy(position('ankleL')).lerp(position('ankleR'),.5);
   center.y+=6;
   center.z-=5;
  }
  camera.position.set(-Math.sin(y)*Math.cos(p),Math.sin(p),Math.cos(y)*Math.cos(p)).multiplyScalar(280).add(center);
  camera.lookAt(center);camera.updateMatrixWorld();
  if(canvas.width!==size||canvas.height!==size)canvas.width=canvas.height=size;
  const render=ctx=>ink(renderer,scene,camera,ctx,size,lines);
  const cutting=sweep&&!$('mini').checked&&effects&&clip==='attack';
  if(sweep)sweep.paint(canvas,render,cutting&&focus==='full'?phase:0);
  else render(canvas.getContext('2d'));
  if(cutting)sweep.draw(canvas,camera,phase,focus==='full');
  if(!$('mini').checked)roller?.floor?.(canvas,camera,clip,phase,effects);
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
const selected=()=>models[mode==='plates'?studyIndex:frames.indexOf($('frame').value)];
const panels=()=>mode==='reference'?[originals[0],selected(),originals[1]]:models;
function pressed(selector,attr,value){
 for(const b of all(selector))b.setAttribute('aria-pressed',String(b.dataset[attr]===value));
}
function draw(){
 if(!models)return;
 const mini=$('mini').checked,t=+$('time').value/1000;
 const span=focus==='feet'?106:focus==='full'&&selected().clips?.beam?.muzzle?cannonSpan:
  focus==='full'&&selected().clips?.[$('motion').value]?.cuts?bladeSpan:
  focus==='full'&&(weapon==='shield'||weapon==='rifle')&&['attack','rollingShot'].includes($('motion').value)?208:
  mode==='plates'?{full:weapon==='none'?143:186,upper:110,shoulder:43}[focus]:186;
 const radius=(mini?fieldFrame.span:span*100/+$('zoom').value)/2;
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
 $('run').href='../index.html?frame='+$('frame').value+'&weapon='+(weapon==='rifle'?'rifle':'none');
 const study=mode==='plates';
 $('plateFocus').hidden=!study;
 $('legacyLabel').hidden=study;
 $('outfit').hidden=study||legacy;
 $('tools').classList.toggle('studies',study);
 $('export').textContent=study?plateStudies[studyIndex].id+' · GLB 저장 ↓':'GLB 저장 ↓';
 document.querySelector('h1').textContent=study?'헤론 D06 · 국장판':'공용 프레임 비교실';
 pressed('[data-mode]','mode',mode);
 document.querySelector('[data-weapon="cannon"]').textContent=legacy?'어깨포':'양손 중포';
 document.querySelector('[data-weapon="blades"]').textContent=legacy?'쌍날':'광선 쌍날';
 document.querySelector('[data-weapon="spire"]').hidden=legacy;
 pressed('[data-weapon]','weapon',legacy&&weapon==='spire'?'cannon':weapon);
 $('equipment').hidden=mode!=='reference';
 panels().forEach(({name,tag,width,knee,id},i)=>{
  const panel=canvases[i].parentElement;
  panel.classList.toggle('selected',study?i===studyIndex:id===$('frame').value);
  if(study){
   const option=plateStudies[i];
   const button=document.createElement('button');
   button.textContent=option.id+' · '+option.name;
   button.setAttribute('aria-pressed',String(i===studyIndex));
   button.onclick=()=>{studyIndex=i;caption()};
   const angle=document.createElement('small');angle.textContent=option.tag;
   panel.querySelector('figcaption').replaceChildren(button,angle);
   canvases[i].setAttribute('aria-label',option.name);
   const info=panel.querySelector('footer');
   info.textContent=option.note;info.title='이름이나 모델을 클릭해 저장할 안 선택';
   return;
  }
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
 if(now-lastTime>=(selected().clips?.[$('motion').value]?.cuts?14:33)){
  const clip=selected().actions.get($('motion').value).getClip();
  $('time').value=(+$('time').value+Math.min(now-lastTime,120)/clip.duration)%1000;
  lastTime=now;draw();
 }
 raf=previewFrame(tick);
}
function play(on){
 cancelPreviewFrame(raf);
 playing=on&&$('motion').value!=='rest';
 $('play').textContent=playing?'정지':'재생';
 if(playing){lastTime=previewTime();raf=previewFrame(tick)}
}
function dashZoom(){
 if(weapon==='cannon'&&!legacy)return 94;
 if(legs!=='roller2')return 139;
 return ({rifle:97,spire:86,lance:56,shield:82,twinShields:102,claws:96,blades:80})[weapon]??136;
}
function hasEffects(){
 const {dash,beam,attack,rollingShot}=models[0].clips;
 return !!(dash||beam?.muzzle||attack?.cuts||rollingShot||weapon==='shield');
}
function motionControls(){
 for(const id of ['play','peak','time'])$(id).disabled=$('motion').value==='rest';
}
// Studio-only kits carry their own paint, shoulder marks and propulsion.
// Use the same recipe as the workshop without changing archived SD-01/02 comparisons.
function compareBuild(library,frame,weapon,kit,arms,legs){
 const custom=kit==='assembly';
 if(library!==lib)return library.build(frame,weapon==='spire'?'cannon':weapon,{kit,arms,legs});
 let recipe=custom?studio.equip(studio.changeFrame(assembly,frame),'weapon',weapon):
  kit?studio.preset(new URLSearchParams({frame,weapon,kit})):
  studio.equip(studio.units.find(u=>u.id===frame).recipe,'weapon',weapon);
 if(weapon==='blades'&&!custom&&spectra.some(s=>s.id===spectrum))recipe.spectrum=spectrum;
 for(const [group,id] of [['arms',arms],['legs',legs]]){
  if(id===undefined)continue;
  const roller=group==='legs'&&studio.rollers.find(o=>o.id===id);
  if(roller){
   recipe=studio.equipGroup(recipe,group,roller.key);
   continue;
  }
  const donor=studio.kits.find(k=>k.id===id);
  recipe=studio.equipGroup(recipe,group,donor?.key??'base');
  // Calf-mounted nozzles must follow their legs even on a different torso.
  if(group==='legs')recipe=studio.equip(recipe,'jets',donor?.modules.jets?donor.key:'base');
 }
 return studio.build(recipe);
}
async function update(nextWeapon,nextMode,nextLegacy=legacy){
 if(nextMode==='plates')nextLegacy=false;
 const resume=playing;
 play(false);
 busy(true,'모델 불러오는 중…');
 try{
  if(nextMode==='reference'&&!originals)originals=await Promise.all(references.map(loadOriginal));
  if(nextMode==='plates'&&mode!=='plates'){
   framing('full');angle(48);
  }
  const nextKit=nextLegacy?'':$('armor').value;
  const nextArms=nextLegacy?'auto':$('arms').value,nextLegs=nextLegacy?'auto':$('legs').value;
  const study=nextMode==='plates',frame=$('frame').value;
  if(!models||study!==(mode==='plates')||(study&&studyFrame!==frame)||weapon!==nextWeapon||legacy!==nextLegacy||kit!==nextKit||arms!==nextArms||legs!==nextLegs){
   if(nextLegacy&&!legacyLib)legacyLib=await loadFrames({legacy:true,includeWeapons:true});
   const library=nextLegacy?legacyLib:lib;
   const previous=$('motion').value;
   const group=study?await Promise.all(plateStudies.map(({id})=>prepare({
    ...studio.build(studio.general(frame,nextWeapon),{heronPlate:id}),id
   }))):await Promise.all(frames.map((id,i)=>prepare({
    ...compareBuild(library,id,nextWeapon,nextKit,nextArms==='auto'?undefined:nextArms,
     nextLegs==='auto'?undefined:nextLegs),id,tag:id.toUpperCase(),name:$('frame').options[i].text
   })));
   const defaultDash=previous==='dash'&&focus==='full'&&+$('zoom').value===dashZoom();
   models?.forEach(model=>model.dispose());
   models=group;weapon=nextWeapon;legacy=nextLegacy;kit=nextKit;
   arms=nextArms;legs=nextLegs;
   studyFrame=study?frame:null;
   const names=Object.keys(labels).filter(key=>key==='rest'||models[0].actions.has(key));
   $('motion').replaceChildren(...names.map(key=>new Option(models[0].clips[key]?.label??labels[key],key)));
   $('motion').value=names.includes(previous)?previous:names.includes('dash')?'dash':'hover';
   if(previous!==$('motion').value)$('time').value=0;
   if(defaultDash&&$('motion').value==='dash')$('zoom').value=dashZoom();
   motionControls();
  }
  mode=nextMode;
  $('feet').hidden=mode!=='frames'||!models[0].actions.has('dash');
  $('effectsLabel').hidden=!hasEffects();
  $('legacy').checked=legacy;
  if($('feet').hidden&&focus==='feet')framing('full');
  caption();busy(false);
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
$('frame').onchange=()=>mode==='plates'?update(weapon,mode):caption();
function framing(next){
 focus=next;
 $('feet').setAttribute('aria-pressed',focus==='feet');
 pressed('[data-focus]','focus',focus);
 $('mini').checked=$('zoom').disabled=false;
 $('zoom').value=100;
}
for(const b of all('[data-focus]'))b.onclick=()=>{
 framing(b.dataset.focus);
 if(focus==='shoulder')angle(65);else draw();
};
$('motion').onchange=()=>{
 $('time').value=0;motionControls();play(playing);draw();
};
$('play').onclick=()=>play(!playing);
$('time').oninput=()=>{play(false);draw()};
$('peak').onclick=()=>{
 play(false);$('time').value=1000*(selected().clips[$('motion').value]?.peak??.5);draw();
};
$('mini').onchange=()=>{$('zoom').disabled=$('mini').checked;draw()};
$('effects').onchange=$('props').onchange=$('yaw').oninput=$('pitch').oninput=$('zoom').oninput=draw;
function elevation(yaw){return +yaw===30?6:0}
function angle(yaw){
 $('yaw').value=yaw;$('pitch').value=elevation(yaw);draw();
}
for(const b of all('[data-yaw]'))b.onclick=()=>angle(b.dataset.yaw);
$('feet').onclick=()=>{
 framing(focus==='feet'?'full':'feet');
 $('zoom').value=focus==='feet'?107:dashZoom();
 draw();
};
$('home').onclick=()=>{
 framing('full');angle(mode==='plates'?48:30);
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
   if(!dragged&&mode==='plates'&&p.pointerId===e.pointerId){
    studyIndex=canvases.indexOf(canvas);caption();
   }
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
 a.download=mode==='plates'?'heron-d06-'+studyFrame+'-'+weapon+'-'+selected().id+'.glb':[selected().id,kit,arms==='auto'?'':'arms-'+(arms||'base'),
  legs==='auto'?'':'legs-'+(legs||'base'),weapon,legacy?'legacy':''].filter(Boolean).join('-')+'.glb';a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),60000);
};
busy(true,'프레임 불러오는 중…');
try{
 lib=await loadFrames({includeWeapons:true});
 studio=await loadStudio(lib);
 renderer=new T.WebGLRenderer({alpha:true});
 const params=new URLSearchParams(location.search);
 if(location.hash.startsWith('#design=')){
  try{
   assembly=JSON.parse(decodeURIComponent(location.hash.slice(8)));
   studio.changeFrame(assembly,assembly.frame);
   $('armor').add(new Option('제작실 조합','assembly',false,true));
  }catch{throw Error('제작실에서 조합을 확인한 뒤 다시 열어 주세요.')}
 }
 for(const {id,name,modules} of studio.kits){
  $('armor').add(new Option(name,id,false,!assembly&&params.get('kit')===id));
  for(const {id:group,members} of studio.groups){
   if((group==='arms'||group==='legs')&&members.every(slot=>modules[slot]))$(group).add(new Option(name,id));
  }
 }
 for(const {id,label} of studio.rollers)$('legs').add(new Option(label,id));
 for(const group of ['arms','legs'])if(!assembly&&params.has(group)&&[...$(group).options].some(o=>o.value===params.get(group)))$(group).value=params.get(group);
 if(frames.includes(params.get('frame')))$('frame').value=params.get('frame');
 const initial=all('[data-weapon]').find(b=>b.dataset.weapon===params.get('weapon'));
 await update(initial?.dataset.weapon??weapon,['reference','plates'].includes(params.get('mode'))?params.get('mode'):mode);
 if(models){
  const pose=requestedPose(params,models[0].clips);
  if([...$('motion').options].some(o=>o.value===pose)){
   $('motion').value=pose;motionControls();
   if(hasEffects())play(true);
  }
  if($('motion').value==='dash'){$('zoom').value=dashZoom();play(true)}
  else if(models[0].clips.dash)$('zoom').value=({lance:68,spire:86})[weapon]??100;
  if(!$('feet').hidden&&params.get('focus')==='feet')$('feet').click();
  if(mode==='plates'&&['upper','shoulder'].includes(params.get('focus')))framing(params.get('focus'));
  const initialYaw=mode==='plates'?(focus==='shoulder'?65:48):models[0].clips?.[pose]?.cuts?89:30;
  angle(all('[data-yaw]').find(b=>b.dataset.yaw===params.get('yaw'))?.dataset.yaw??initialYaw);
 }
}catch(e){
 console.error(e);busy(true,e.message,true);
}
