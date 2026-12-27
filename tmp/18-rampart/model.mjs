import * as T from '../../assets/three/three.module.min.js';
import {GLTFLoader} from '../../assets/three/GLTFLoader.js';
import {inkPass} from '../../web/src/mechs/pixel-ink.mjs';
import {palette as legacy} from './05-motion/palette-r11.mjs';
import {palette} from './05-motion/palette.mjs';
import {clips,sample} from './05-motion/motion.mjs';
const $=id=>document.getElementById(id),canvas=document.querySelector('.viewer canvas'),previous=$('previous');
const renderer=new T.WebGLRenderer({antialias:true,alpha:true}),camera=new T.OrthographicCamera(-80,80,80,-80,1,600);
const n=canvas.width,D=Math.PI/180;
renderer.setSize(n,n);
const models=new Map(),loader=new GLTFLoader();
const settings=await (await fetch('mech.json')).json();
const latest=Number(settings.study.modelRevision.slice(1));
for(const [id,label] of Object.entries({11:'쌍방패',13:'투구',14:'몸통',15:'팔·손',16:'하체',17:'등 장비',18:'명암',19:'동작',20:'최종 검수',21:'어깨 장갑'})){
 const name='R'+id+' · '+label;
 if(+id>11&&+id<=latest)$('rev').add(new Option(name,id));
 if(+id<latest)$('ref').prepend(new Option(name,'r'+id));
}
$('rev').value=String(latest);
const actions={rest:{label:'중립',peak:0,duration:1},...clips};
let active=null,move='hover',time=0,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,spin=false,dirty=true,last=0;
function setSpin(on){spin=on;$('spin').setAttribute('aria-pressed',on)}
function play(on){playing=on;$('play').textContent=on?'일시 정지':'재생';dirty=true}
function angles(yaw,pitch){
 $('yaw').value=((yaw%360+540)%360)-180;$('pitch').value=pitch;dirty=true;
}
function choose(id,on){
 move=id;time=on?0:actions[id].peak;
 for(const btn of $('motions').children)btn.setAttribute('aria-pressed',btn.dataset.id===id);
 play(id!=='rest'&&on);
}
for(const [id,a] of Object.entries(actions)){
 const btn=document.createElement('button');btn.dataset.id=id;btn.textContent=a.label;
 btn.onclick=()=>choose(id,true);$('motions').append(btn)
}
async function prepare(rev){
 if(!models.has(rev)){
  const file=String(rev>=6?rev:Math.min(rev,4)).padStart(2,'0');
  const url=rev===latest?settings.model:'04-model/r'+file+'.glb';
  const {scene}=await loader.loadAsync(url);
  scene.add(new T.HemisphereLight(0xfff6ef,0xb8c5ff,1.8));
  const key=new T.DirectionalLight(0xffeedb,2.2),rim=new T.DirectionalLight(0xabcaff,1.3);
  key.position.set(-3,6,4);rim.position.set(2,4,-4);scene.add(key,rim);scene.updateMatrixWorld(true);
  const objects=[];
  scene.traverse(o=>{
   if(!o.isMesh)return;
   const owner=o.parent.name;
   objects.push({o,gray:o.material,owner,jet:o.name.startsWith('Jet_')});
  });
  const ink=rev>=5?inkPass(objects,key,rim,true,rev>=18?palette:legacy):null;
  models.set(rev,{scene,objects,ink,rev});
 }
}
async function load(){
 const rev=+$('rev').value;
 $('status').hidden=false;active=null;
 await prepare(rev);
 if(rev!==+$('rev').value)return;
 active=models.get(rev);$('status').hidden=true;
 for(const btn of $('motions').children)btn.disabled=rev<6&&btn.dataset.id!=='rest';
 $('play').disabled=$('time').disabled=$('peak').disabled=rev<6;
 for(const id of ['shield','drum'])$(id).disabled=rev<3;
 for(const id of ['outline','inner'])$(id).disabled=rev<5;
 if($('focus').value!=='neck')$('focus').value='';
 for(const opt of $('focus').options)opt.disabled=rev<3&&/^(shield|booster)/.test(opt.value);
 $('fx').disabled=rev<6;
 if(rev<=compareRevision()){$('ref').value='main';reference()}
 if(rev<6)choose('rest',false);
 else if(move==='rest'&&$('ref').value==='main')choose('hover',true);
 if(['guard','shield','drum','unmounted','front'].includes($('ref').value))reference();
 dirty=true;
}
// Match the face to its own source framing. All illustrations are 1254px square.
const framing={main:[53.5,29.2,8.35],front:[50,29.7,8.8],guard:[50,28.2,8.2]};
function frameReference(){
 const face=$('focus').value==='neck';
 $('portrait').textContent=face?'전신':'얼굴';
 const frame=framing[$('ref').value],art=$('art');
 art.classList.toggle('closeup',face&&!!frame);
 if(face&&frame){
  const [x,y,px]=frame;
  art.style.setProperty('--ratio',1254/(53*px)*$('scale').value/100);
  art.style.setProperty('--cx',-x+'%');
  art.style.setProperty('--cy',-y+'%');
 }
}
$('portrait').onclick=()=>{
 $('focus').value=$('focus').value==='neck'?'':'neck';$('scale').value=100;dirty=true;
};
function draw(model,target){
 const {scene,objects,ink,rev}=model,ctx=target.getContext('2d');
 const focus=$('focus').value,isolated=focus.startsWith('shield')||focus.startsWith('booster');
 const pose=sample(scene,move,time,rev);
 for(const {o,owner,jet} of objects){
  o.visible=isolated?owner===focus:(!/^(shield|Jet_Impact)/.test(owner)||$('shield').checked)&&
  (!owner.startsWith('booster')||$('drum').checked)&&(!jet||($('fx').checked&&move!=='rest'&&pose.power>.01));
 }
 scene.updateMatrixWorld(true);
 const center=new T.Vector3(0,61-32*(pose.down||0),0);
 if(focus){
  const bounds=new T.Box3();
  scene.getObjectByName(focus).traverse(o=>{if(o.isMesh&&!o.name.startsWith('Jet_'))bounds.expandByObject(o,true)});
  if(!bounds.isEmpty())bounds.getCenter(center);
 }
 const yaw=-$('yaw').value*D,pitch=$('pitch').value*D;
 const span=(focus==='neck'?53:isolated?84:move==='down'?225:move==='rest'?150:['hit','attack'].includes(move)?194:176)*100/$('scale').value;
 camera.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(280).add(center);
 camera.lookAt(center);camera.updateMatrixWorld(true);
 Object.assign(camera,{left:-span/2,right:span/2,top:span/2,bottom:-span/2});camera.updateProjectionMatrix();
 if(ink)ink(renderer,scene,camera,ctx,n,{outer:+$('outline').value,inner:+$('inner').value});
 else{
  renderer.render(scene,camera);ctx.clearRect(0,0,n,n);ctx.drawImage(renderer.domElement,0,0);
 }
 $('time').value=time*1000;$('meter').textContent=Math.round(time*100)+'%';
 $('deg').textContent=Math.round($('yaw').value)+'°';
 for(const id of ['inner','outline'])$(id).nextElementSibling.textContent=$(id).value+'px';
}
function tick(now){
 const dt=Math.min(.1,(now-last)/1000);last=now;
 if(playing){
  time+=dt/actions[move].duration;
  if(time>=1&&['down','brake','accelerate'].includes(move)){time=1;play(false)}
  else time%=1;
 }
 if(spin)angles(+$('yaw').value+dt*36,+$('pitch').value);
 if(active&&(dirty||playing||spin)){
  frameReference();
  if(!previous.hidden&&models.has(compareRevision()))draw(models.get(compareRevision()),previous);
  draw(active,canvas);dirty=false;
 }
 requestAnimationFrame(tick)
}
function compareRevision(){const id=$('ref').value;return /^r[0-9]{2}$/.test(id)?Number(id.slice(1)):0}
function reference(){
 const id=$('ref').value;setSpin(false);
 const comparing=compareRevision()>0;
 previous.hidden=!comparing;$('art').hidden=comparing;dirty=true;
 $('original').textContent=comparing?id.toUpperCase()+' GLB ↓':'원본 ↗';
 $('original').toggleAttribute('download',comparing);
 if(comparing){
  $('original').href='04-model/'+id+'.glb';
  prepare(compareRevision()).then(()=>dirty=true);
  if(+$('rev').value<=compareRevision()){$('rev').value=String(latest);load()}
  return;
 }
 $('original').href=$('art').src=settings.images.find(i=>i.id===id).file;
 if(id==='guard'||id==='front'){angles(0,0);choose(id==='front'||+$('rev').value<6?'rest':'guard',false)}
 if(id==='unmounted'||id==='main'||id==='original'||id==='guard'||id==='front'){
  if($('focus').value!=='neck'||!framing[id])$('focus').value='';
  $('shield').checked=$('drum').checked=id!=='unmounted';
  if(id==='unmounted'){angles(0,0);choose('rest',false)}
 }
 if(id==='shield'||id==='drum'){
  if(+$('rev').value>=3)$('focus').value=id==='shield'?'shieldL':'boosterL';
  angles(id==='shield'?0:54,id==='shield'?0:8);choose('rest',false);
 }
 if(id==='main'||id==='original'){angles(27,11);if(+$('rev').value>=6)choose('hover',playing)}
}
function plan(){const id=$('blueprint').value;$('sheet').href=$('expand').href=$('doc').src='02-blueprint/'+id+(id==='overview'?'.png':'.svg')}
$('ref').onchange=reference;$('blueprint').onchange=plan;
$('rev').onchange=load;
$('time').oninput=()=>{time=$('time').value/1000;play(false)};
$('peak').onclick=()=>choose(move,false);
$('play').onclick=()=>{if(move==='rest')choose('hover',true);else if(time>=1)choose(move,true);else play(!playing)};
$('spin').onclick=()=>setSpin(!spin);
$('pair').onclick=()=>{$('pair').textContent=document.querySelector('.cards').classList.toggle('duo')?'도면 표시':'도면 숨김'};
$('reset').onclick=()=>{setSpin(false);angles(27,11);$('scale').value=100;$('focus').value=''};
for(const btn of document.querySelectorAll('[data-yaw]'))btn.onclick=()=>{setSpin(false);angles(+btn.dataset.yaw,+btn.dataset.pitch||0)};
document.addEventListener('input',()=>dirty=true);
function allowDrag(canvas){
let start;
canvas.onpointerdown=e=>{setSpin(false);canvas.setPointerCapture(e.pointerId);start=[e.clientX,e.clientY,+$('yaw').value,+$('pitch').value]};
canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))angles(start[2]+(e.clientX-start[0])*.65,start[3]+(e.clientY-start[1])*.45)};
}
allowDrag(previous);allowDrag(canvas);
$('pair').click();
angles(27,11);
choose('hover',playing);
const initialView=new URLSearchParams(location.search).get('view');
if(initialView==='shield'||initialView==='shield-compare')$('ref').value='shield';
if(initialView==='compare')$('ref').value='r11';
if(initialView==='shoulder')$('ref').value='r20';
reference();plan();await load();
if(initialView==='shield-compare'){$('rev').value='11';await load();$('ref').value='r10';reference()}
requestAnimationFrame(tick);
