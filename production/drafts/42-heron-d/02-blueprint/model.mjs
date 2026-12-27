import * as T from '../../../../assets/three/three.module.min.js';
import {GLTFLoader} from '../../../../assets/three/GLTFLoader.js';
import {inkPass} from '../../../../web/src/mechs/pixel-ink.mjs';
import {clips,sample} from '../05-motion/motion.mjs';
import {palette} from '../05-motion/palette.mjs';

const $=s=>document.querySelector(s);
const labels={rest:'중립',carry:'원화 파지',hover:'부유',accelerate:'가속',brake:'제동',boost:'이동',attack:'조준 · 5연사',hit:'피격',down:'격파'};
const state={part:'all',id:'rest',phase:0,paused:true,spin:false};
const shots={face:[40,'neck',4],torso:[91,'waist',11],waist:[65,'waist',-9],grip:[80,'gripL',2],leg:[85,29],field:[364,58]};
const wrap=y=>T.MathUtils.euclideanModulo(y+180,360)-180;
const rad=T.MathUtils.degToRad;
const add=(target,title,fn)=>{
 const button=document.createElement('button');
 button.textContent=title;button.onclick=fn;$(target).append(button);return button;
};
let dirty=true;
function cropReference(){
 const id=$('#ref').value,part=state.part;
 const regions={
  front:{arms:[.271,.391,1.83],legs:[.416,.666,1.73],torso:[.50,.333,2.52]},
  side:{arms:[.487,.387,1.92],legs:[.504,.681,1.85],torso:[.493,.365,2.28]},
  hover:{arms:[.369,.389,2.1],legs:[.385,.697,1.88],torso:[.49,.36,2.09]}
 };
 const area=regions[id][part],img=$('#picture');
 if(!area||part!=='torso'&&$('#pair').value==='both'){img.style.transform='';return}
 let [x,y,z]=area;
 if($('#pair').value==='R'&&part!=='torso'){
   if(id==='front')x=1-x;
   if(id==='hover'){x=part==='arms' ? .648 : .63;y=part==='arms' ? .381 : .689}
 }
 img.style.transform='scale('+z+') translate('+((.5-x)*100)+'%,'+((.5-y)*100)+'%)';
}
function selectPart(part){
 state.part=part;
 for(const btn of document.querySelectorAll('[data-part]'))btn.setAttribute('aria-pressed',btn.dataset.part===part);
 $('#pair').hidden=part==='all'||part==='torso';
 $('#partFile').hidden=part==='all';
 if(part!=='all')$('#partFile').href='../../../parts/kits/heron-d/'+part+'.glb';
 $('#focus').disabled=$('#gun').disabled=part!=='all';
 $('#jet').disabled=part!=='all'&&part!=='legs';
 $('#focus').value='full';
 cropReference();dirty=true;
}
function reference(id){
 $('#ref').value=id;
 const path='../01-reference/'+id+'-d05.png';
 $('#art').href=$('#open').href=path;
 $('#picture').src=path;
 cropReference();
 $('#picture').alt='헤론 '+$('#ref').selectedOptions[0].text;
}
function orient(y,p=0){
 state.spin=false;$('#yaw').value=y;$('#pitch').value=p;dirty=true;
}
function setMotion(id){
 state.id=id;state.phase=0;state.paused=id==='rest';dirty=true;
 $('#gun').checked=id!=='rest';
 $('#pose').textContent='D06 '+labels[id];
 $('details').open=false;
 for(const el of document.querySelectorAll('#actions button'))el.setAttribute('aria-pressed',el.dataset.clip===id);
 for(const key of ['play','peak','timeline'])$('#'+key).disabled=id==='rest';
 if(id==='rest'){orient(0);reference('front')}
 else{
  if(id==='carry'||id==='hover')orient(28,11);
  if(id==='attack')orient(65,8);
  reference('hover');
 }
}
function reset(){
 $('#pair').value='L';
 selectPart('all');
 $('#focus').value='full';$('#jet').checked=true;
 $('#outer').value=$('#inner').value=2;
 setMotion('rest');
}
function controls(){
 for(const [id,name] of Object.entries(labels))if(id==='rest'||clips[id]){
  add('#actions',name,()=>setMotion(id)).dataset.clip=id;
 }
 for(const [title,y,p=0,ref] of [['정면',0,0,'front'],['사선',28,11,'hover'],['측면',90,0,'side'],['반대편',-90],['후면',180],['상면',0,90]]){
  add('#views',title,()=>{orient(y,p);if(ref)reference(ref)});
 }
 $('#reset').onclick=reset;
 for(const btn of document.querySelectorAll('[data-part]'))btn.onclick=()=>selectPart(btn.dataset.part);
 $('#pair').onchange=()=>{cropReference();dirty=true};
 $('#ref').onchange=e=>reference(e.target.value);
 $('#play').onclick=()=>{state.paused=!state.paused;dirty=true;$('details').open=false};
 $('#peak').onclick=()=>{state.paused=true;state.phase=clips[state.id].peak;dirty=true};
 $('#spin').onclick=()=>{state.spin=!state.spin;dirty=true};
 $('details').ontoggle=()=>{if($('details').open){state.paused=true;state.spin=false;dirty=true}};
 for(const el of document.querySelectorAll('input,#focus'))el.oninput=()=>{
  if(el.id==='timeline'){state.phase=+el.value/1000;state.paused=true}
  if(['yaw','pitch'].includes(el.id))state.spin=false;
  dirty=true;
 };
 const turn=$('#turn');
 let drag;
 turn.onpointerdown=e=>{
  if(!e.isPrimary)return;
  drag={x:e.clientX,y:e.clientY,yaw:+$('#yaw').value,pitch:+$('#pitch').value};
  turn.setPointerCapture(e.pointerId);
 };
 turn.onpointermove=e=>{
  if(!drag||!e.isPrimary)return;
  orient(wrap(drag.yaw+(e.clientX-drag.x)*.8),drag.pitch+(e.clientY-drag.y)*.4);
 };
 turn.onlostpointercapture=()=>drag=null;
 reset();
}

async function start(){
 const {scene:root,animations}=await new GLTFLoader().loadAsync('../04-model/model.glb?v=D06');
 const canvas=$('#turn canvas'),scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,700);
 const renderer=new T.WebGLRenderer({alpha:true});
 const entries=[],nodes={},rest=[];
 scene.add(root);
 root.getObjectByName('Hull').traverse(o=>{
  if(o.isMesh)entries.push({o,gray:o.material});
  else{
   nodes[o.name]=o;
   rest.push([o,o.position.clone(),o.quaternion.clone(),o.scale.clone()]);
  }
 });
 for(const item of entries){
  let node=item.o.parent;
  while(node&&!/^(pauldron|shoulder|hip)[LR]$/.test(node.name))node=node.parent;
  item.side=node?.name.slice(-1);
  item.jet=item.o.name.startsWith('Jet_');
 }
 const box=new T.Box3(),volume=new T.Box3(),extent=new T.Vector3(),centerPart=new T.Vector3();
 let partSpan=0;
 const ink=inkPass(entries,{position:new T.Vector3(-3,6,4)},{position:new T.Vector3(2,4,-4)},true,palette);
 const mixer=new T.AnimationMixer(root);
 const actions=new Map(animations.map(clip=>[clip.name,mixer.clipAction(clip)]));
 let current,prev;
 function pose(){
  const {id,phase}=state;
  const armed=$('#gun').checked;
  const key=id==='rest'&&armed&&state.part==='all'?'armed':id;
  if(key!==prev){
   current?.stop();
   for(const [o,p,q,s] of rest){o.position.copy(p);o.quaternion.copy(q);o.scale.copy(s)}
   current=actions.get(key);
   if(current){current.setLoop(T.LoopOnce,1);current.clampWhenFinished=true;current.play()}
   prev=key;
  }
  if(current){
   current.paused=false;current.time=phase*current.getClip().duration;mixer.update(0);
  }else if(id!=='rest')sample(root,id,phase);
  const group=state.part,pair=$('#pair').value,fire=id!=='rest'&&$('#jet').checked;
  if(nodes.weapon)nodes.weapon.visible=group==='all'&&armed;
  root.updateMatrixWorld(true);
  volume.makeEmpty();
  for(const {o,side,jet} of entries){
   o.visible=(group==='all'||(o.userData.part===group&&(!side||pair==='both'||side===pair)))&&(!jet||fire);
   if(group==='all'||!o.visible)continue;
   if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
   volume.union(box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld));
  }
  if(group!=='all'){
   volume.getCenter(centerPart);volume.getSize(extent);
   const span=1.16*Math.max(extent.x,extent.y,extent.z);
   partSpan=id==='rest'?span:Math.max(span,{arms:71,legs:82,torso:53}[group]);
  }
 }
 function draw(el,yaw,pitch,focus){
  const {id}=state;
  const spanY=id==='rest'?[125.4,52.5]:id==='carry'?[141,54]:id==='down'?[202,47]:[168,55];
  let [span,center,offset=0]=shots[focus]??spanY;
  const at=new T.Vector3();
  if(typeof center==='number')at.y=center;
  else {nodes[center].getWorldPosition(at);at.y+=offset}
  if(focus==='full'&&id!=='rest'&&id!=='carry')at.add(new T.Vector3(id==='down'?-12:id==='hit'?-7:0,0,id==='hit'?0:7));
  if(state.part!=='all'){span=partSpan;at.copy(centerPart)}
  const a=rad(-yaw),b=rad(pitch);
  camera.position.set(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)).multiplyScalar(300).add(at);
  camera.lookAt(at);camera.updateMatrixWorld(true);
  Object.assign(camera,{left:-span/2,right:span/2,top:span/2,bottom:-span/2});
  camera.updateProjectionMatrix();
  const size=el!==canvas?164:focus==='field'?200:384;
  if(el.width!==size)el.width=el.height=size;
  const lines=size<384?{outer:1,inner:1}:{outer:+$('#outer').value,inner:+$('#inner').value};
  ink(renderer,scene,camera,el.getContext('2d'),size,lines);
 }
 controls();
 const turns=[];
 for(let i=0;i<360;i+=45){
  const y=i>180?i-360:i;
  const button=add('#turns',i+'°',()=>orient(y,0));
  const el=document.createElement('canvas');button.prepend(el);turns.push([el,y]);
 }
 function paint(){
  $('#time').textContent=Math.round(state.phase*100)+'%';
  $('#timeline').value=Math.round(state.phase*1000);
  $('#play').textContent=state.paused?'재생':'일시 정지';
  $('#spin').setAttribute('aria-pressed',state.spin);
  for(const id of ['yaw','pitch','outer','inner']){
   const el=$('#'+id);el.nextElementSibling.textContent=el.value+(['yaw','pitch'].includes(id)?'°':'px');
  }
  pose();
  draw(canvas,+$('#yaw').value,+$('#pitch').value,$('#focus').value);
  if(dirty&&$('details').open)for(const [el,y] of turns)draw(el,y,0,'full');
  dirty=false;
 }
 let last=0,spin=0;
 function loop(now){
  const dt=Math.min(.09,(now-last)/1000);
  if(dirty||dt>=1/30){
   last=now;
   if(!state.paused)state.phase=(state.phase+dt/clips[state.id].duration)%1;
   if(state.spin){spin+=dt*34;$('#yaw').value=wrap(+$('#yaw').value+Math.floor(spin));spin%=1}
   if(dirty||!state.paused||state.spin)paint();
  }
  requestAnimationFrame(loop);
 }
 paint();
 $('#status').textContent='';
 $('#controls').disabled=false;
 requestAnimationFrame(loop);
}
start().catch(error=>{console.error(error);$('#status').textContent='모델을 불러오지 못했습니다.'});
