import * as T from '../../../../assets/three/three.module.min.js';
import {GLTFLoader} from '../../../../assets/three/GLTFLoader.js';
import {inkPass} from '../../../../web/src/mechs/pixel-ink.mjs';
import {measureHead} from '../../../../scripts/mech/head-projection.mjs';
import {reference} from '../../42-heron-a/02-blueprint/reference.mjs';
import {clips} from '../../../parts/kits/heron/motion.mjs';
import {palette} from '../../../parts/kits/heron/palette.mjs';

const $=s=>document.querySelector(s), $$=s=>document.querySelectorAll(s);
const labels={carry:'원화 파지',rest:'비무장 중립',hover:'부유',accelerate:'가속',brake:'제동',boost:'이동',attack:'조준 · 5연사',hit:'피격',down:'격파'};
const state={id:'carry',phase:0,paused:false,spin:false};
const shot={full:[141,54],face:[44,'neck',3],torso:[99,'waist',10],grip:[74,'gripL',2],leg:[87,29],field:[364,58]};
const camera=new T.OrthographicCamera(-1,1,1,-1,1,700);
const renderer=new T.WebGLRenderer({alpha:true});
const rad=T.MathUtils.degToRad;
const params=new URLSearchParams(location.search);
const compare=params.get('compare')!=='ac';
const versions={a01:'기존',a02:'낮은 투구',a03:'파지',a04:'견갑',a05:'흉갑',a06:'하체',a07:'추진기',a08:'얼굴',a09:'명암',a10:'최종'};
function chosen(side,fallback){
 const id=params.get(side)?.toLowerCase();
 return Object.hasOwn(versions,id)?id:fallback;
}
const sides=[chosen('left','a02'),compare?chosen('right','a10'):'c'];
const aligned=()=>compare&&$('#align').checked&&state.id==='carry'&&$('#focus').value==='full';
document.body.classList.toggle('revision',compare);
if(compare){
 $('main').innerHTML='<figure class="reference"><figcaption><b>42A　기준 원화</b><a href="42A-heron.png" target="_blank">원본 ↗</a></figcaption><a class="picture" href="42A-heron.png" target="_blank"><img src="42A-heron.png" alt="헤론 A 원화"></a><footer><a href="42D-heron.png" target="_blank">선택한 D 원화 ↗</a></footer></figure>';
}else{
 $('#alignment').remove();
 $('#title').textContent='헤론 전열기　A · C';
 $('#mode').href='study.html';$('#mode').textContent='A 수정 전후';
}
const add=(el,name,go)=>{
 const b=document.createElement('button');b.textContent=name;b.onclick=go;$(el).append(b);return b;
};
const frame=() => clips[state.id]??clips.hover;
function files(version){
 const key=version==='c'?'c':'a',path='../../42-heron-'+key+'/';
 const current=version==='c'||version==='a10';
 return {key,path,current,model:path+'04-model/'+(current?'model':version)+'.glb',
         source:path+'06-production/'+(current?'heron':version)+'.blend'};
}
function makeCard(version,index){
 const {key}=files(version);
 const side=index?'right':'left';
 const card=document.createElement('figure');
 card.innerHTML=`<figcaption>${key==='c'?'<b>42C　기사형</b>':`<select id="${side}" aria-label="${index?'오른쪽':'왼쪽'} 기체 버전"></select>`}
 <nav></nav></figcaption>
 <div class="panes"><a class="art" target="_blank" href="42${key.toUpperCase()}-heron.png"><img src="42${key.toUpperCase()}-heron.png" alt="헤론 ${key} 기준 원화"></a><div class="turn"><canvas width="272" height="272"></canvas><span class="load-note" role="status"></span></div></div>
 <footer></footer>`;
 $('main').append(card);
 const select=card.querySelector('select');
 if(select){
  for(const [id,title] of Object.entries(versions))select.add(new Option(id.toUpperCase()+' · '+title,id));
  select.value=version;
  select.onchange=()=>replace(index,select.value);
 }
 return card;
}
function links(card,version){
 const {key,path,current,model,source}=files(version);
 card.querySelector('nav').innerHTML=`<a href="${source}" download="42-heron-${version}.blend">Blender ↓</a><a href="${model}" download="42-heron-${version}.glb">GLB ↓</a>`;
 card.querySelector('footer').innerHTML=current?
  `<a href="${path}02-blueprint/plan.svg" target="_blank">관절도 ↗</a><a href="${path}02-blueprint/armor.svg" target="_blank">비무장 ↗</a><a href="${path}02-blueprint/final.svg" target="_blank">무장 5면도 ↗</a><a href="/mech-detail.html?draft=42-heron-${key}" target="_blank">부위별 검수 ↗</a>`:
  `<a href="${path}02-blueprint/plan.svg" target="_blank">공통 관절도 ↗</a>`;
}
async function unit(card,version){
 const {model}=files(version);
 const colors=version==='a09'||version==='a10'?(await import('../../42-heron-a/05-motion/palette.mjs')).palette:palette;
 const {scene:root,animations}=await new GLTFLoader().loadAsync(model);
 for(const id of Object.keys(labels)){
  if(id!=='rest'&&!animations.some(clip=>clip.name===id))throw new Error(version+' · '+labels[id]+' 클립 누락');
 }
 const canvas=card.querySelector('canvas'),scene=new T.Scene(),entries=[],bones={};
 scene.add(root);
 root.getObjectByName('Hull').traverse(o=>{
  if(o.isMesh)entries.push({o,gray:o.material});
  else bones[o.name]=o;
 });
 const jets=entries.filter(({o})=>o.name.startsWith('Jet_'));
 let framing;
 if(compare){
  const calibration=new T.AnimationMixer(root);
  const clip=animations.find(c=>c.name===reference.clip);
  calibration.clipAction(clip).play();
  calibration.setTime(clip.duration*reference.phase);
  framing=measureHead(root,reference).framing;
  calibration.stopAllAction();calibration.uncacheRoot(root);
  root.updateMatrixWorld(true);
 }
 const ink=inkPass(entries,{position:new T.Vector3(-3,6,4)},{position:new T.Vector3(2,4,-4)},true,colors);
 // The GLB captures the motion that belonged to this revision, including both hand contacts.
 const mixer=new T.AnimationMixer(root);
 const actions=new Map(animations.map(clip=>[clip.name,mixer.clipAction(clip)]));
 let action;
 function pose(){
  const {id}=state;
  const next=id==='rest'?null:actions.get(id);
  if(action!==next){
   action?.stop();
   action=next;
   if(action){action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play()}
  }
  if(action){
   action.paused=false;action.time=action.getClip().duration*state.phase;
   mixer.update(0);
  }
  bones.weapon.visible=$('#gun').checked;
  for(const {o} of jets)o.visible=$('#jet').checked&&id!=='rest';
  root.updateMatrixWorld(true);
 }
 function draw(yaw,pitch,view,el=canvas){
  // Keep the frame stable for both rigs during recoil, including side views.
  const moving=view==='full'&&!['rest','carry'].includes(state.id);
  // Constant crown-to-toe calibration at the carry key, not a per-frame fit.
  const normalized=aligned()&&el===canvas?framing:null;
  const [span,focus,dy=0]=normalized??(moving?(state.id==='down'?[200,47]:[166,55]):shot[view]);
  const at=new T.Vector3(0,0,0);
  if(moving)at.set(state.id==='down'?-12:state.id==='hit'?-7:0,0,state.id==='hit'?0:7);
  if(typeof focus==='number')at.y=focus;
  else{bones[focus].getWorldPosition(at);at.y+=dy}
  const small=el!==canvas||view==='field';
  const n=el!==canvas?164:view==='field'?200:compare?384:$('#original').checked?290:380;
  if(el.width!==n)el.width=el.height=n;
  const angle=rad(-yaw),tilt=rad(pitch);
  camera.position.set(Math.sin(angle)*Math.cos(tilt),Math.sin(tilt),Math.cos(angle)*Math.cos(tilt)).multiplyScalar(300).add(at);
  camera.lookAt(at);camera.updateMatrixWorld(true);
  Object.assign(camera,{left:-span/2,right:span/2,top:span/2,bottom:-span/2});camera.updateProjectionMatrix();
  ink(renderer,scene,camera,el.getContext('2d'),n,small?{outer:1,inner:1}:{outer:+$('#outer').value,inner:+$('#inner').value});
 }
 function dispose(){
  mixer.stopAllAction();mixer.uncacheRoot(root);
  ink.dispose();
  for(const {o,gray} of entries){o.geometry.dispose();gray.dispose()}
 }
 return {pose,draw,dispose,version};
}
const cards=sides.map(makeCard),rigs=[null,null],requests=[0,0];
let dirty=true;
async function replace(index,version,initial=false){
 const card=cards[index],note=card.querySelector('.load-note'),request=++requests[index];
 card.setAttribute('aria-busy','true');
 note.textContent=version.toUpperCase()+' 불러오는 중…';
 try{
  const rig=await unit(card,version);
  if(request!==requests[index]){rig.dispose();return}
  rigs[index]?.dispose();rigs[index]=rig;
  links(card,version);
  note.textContent='';
  if(!initial){
   const url=new URL(location.href);
   url.searchParams.set(index?'right':'left',version);
   history.replaceState(null,'',url);
  }
 }catch(error){
  if(request!==requests[index])return;
  console.error(error);
  note.textContent=version.toUpperCase()+' 로드 실패';
  if(rigs[index])card.querySelector('select').value=rigs[index].version;
 }finally{
  if(request===requests[index]){card.setAttribute('aria-busy','false');dirty=true;sheet()}
 }
}
function show(){
 const yaw=+$('#yaw').value,pitch=+$('#pitch').value;
 $('#time').textContent=Math.round(state.phase*100)+'%';
 $('#timeline').value=Math.round(state.phase*1000);
 $('#yaw').nextElementSibling.textContent=yaw+'°';$('#pitch').nextElementSibling.textContent=pitch+'°';
 $('#play').textContent=state.paused?'재생':'일시 정지';
 $('#spin').setAttribute('aria-pressed',state.spin);
 if(compare){
  $('#alignment').hidden=state.id!=='carry'||$('#focus').value!=='full';
  document.body.classList.toggle('crop',$('#focus').value==='face');
 }
 $('#state').textContent=rigs.every(Boolean)?aligned()?'SD-02　·　전신 높이 기준':'SD-02　·　동일 배율':'모델 로드 실패';
 document.body.classList.toggle('solo',!$('#original').checked);
 for(const rig of rigs){
  if(!rig)continue;
  rig.pose();rig.draw(yaw,pitch,$('#focus').value);
 }
}
function orient(y,p=0){
 state.spin=false;$('#yaw').value=y;$('#pitch').value=p;dirty=true;
}
function stop(){state.paused=true;dirty=true}
function sheet(){
 if(!$('details').open||!rigs.every(Boolean))return;
 stop();show();
 $('#turns').replaceChildren();
 for(const rig of rigs){
  for(let y=0;y<360;y+=45){
   const q=y>180?y-360:y,b=add('#turns',rig.version.toUpperCase()+' · '+y+'°',()=>orient(q,10));
   const c=document.createElement('canvas');b.prepend(c);rig.draw(q,10,'full',c);
  }
 }
}
for(const [id,name] of Object.entries(labels)){
 const b=add('#actions',name,()=>{
  state.id=id;state.phase=0;state.paused=id==='rest';dirty=true;
  $('#gun').checked=id!=='rest';$('#jet').checked=id!=='rest';
  for(const other of $$('#actions button'))other.setAttribute('aria-pressed',other===b);
  if(id==='rest')orient(0);
  if(id==='attack'&&+$('#yaw').value===0)orient(55,8);
  if(id==='carry')orient(28,11);
  $('details').open=false;
 });
 b.setAttribute('aria-pressed',id===state.id);
}
for(const [title,y,p] of [['정면',0],['원화 각도',28,11],['측면',90],['후면',180],['상면',0,90]])add('#views',title,()=>orient(y,p));
$('#spin').onclick=()=>{state.spin=!state.spin;dirty=true};
$('#play').onclick=()=>{if(state.id==='rest')$('#actions button').click();else state.paused=!state.paused;dirty=true;$('details').open=false};
$('#peak').onclick=()=>{stop();state.phase=state.id==='rest'?0:frame().peak;sheet()};
$('details').ontoggle=sheet;
for(const el of $$('input,#focus'))el.oninput=()=>{
 if(el.id==='timeline'){stop();state.phase=+el.value/1000}
 if(['yaw','pitch'].includes(el.id))state.spin=false;
 dirty=true;sheet();
};
let drag;
$('main').onpointerdown=e=>{
 const pane=e.target.closest('.turn');if(!pane)return;
 drag={x:e.clientX,y:e.clientY,yaw:+$('#yaw').value,pitch:+$('#pitch').value};
 pane.setPointerCapture(e.pointerId);
};
$('main').onpointermove=e=>{
 if(!drag)return;
 const a=drag.yaw+(e.clientX-drag.x)*.8;
 orient(((a+540)%360)-180,drag.pitch+(e.clientY-drag.y)*.4);
};
$('main').onlostpointercapture=()=>drag=null;
let last=0,spin=0;
function loop(now){
 const dt=Math.min(.09,(now-last)/1000);
 if(dirty||dt>=1/30){
  last=now;
  if(!state.paused)state.phase=(state.phase+dt/frame().duration)%1;
  if(state.spin){spin+=dt*34;$('#yaw').value=((+$('#yaw').value+Math.floor(spin)+540)%360)-180;spin%=1}
  if(dirty||!state.paused||state.spin)show();
  dirty=false;
 }
 requestAnimationFrame(loop);
}
await Promise.all(sides.map((version,index)=>replace(index,version,true)));
show();
requestAnimationFrame(loop);
