import {previewFrame} from '../../../web/src/preview-frames.mjs';
import {WebGLRenderer,MathUtils,Mesh,MeshBasicMaterial,OctahedronGeometry} from '../../../assets/three/three.module.min.js';
import {fieldFrame} from '../../../web/src/mechs/humanoid.mjs';
import {loadStudio} from '../design.mjs';
import {preview,framing} from '../preview.mjs';

const $=id=>document.getElementById(id),rad=MathUtils.degToRad;
const query=new URLSearchParams(location.search);
const frames={light:['경량','#60eed1'],standard:['표준','#c7aeff'],heavy:['중장','#ffb65b']};
const poses={
 original:['기존','#a9b9cf'],A:['정방향','#79caff'],B:['하단 경계','#ffc575'],
 C:['양손 준비','#77e4ca'],D:['가슴 앞 파지','#cbb0ff'],hybrid:['기본 B → C','#77e4ca']
};
const studies=['A','B','C','D'];
// Aim and recovery are inspection windows on the real burst, including its
// last kick. Replay the short windows at quarter speed before user scaling.
const windows={aim:[0,.215,.21],recoil:[.58,1,.622]};
const cache=new Map();
let studio,renderer,frame,clip,focus,phase=0,rows=[],playing=false,spin=false,last=0,angle=0;
const field=()=>focus==='field';
const group=id=>Array.from($(id).children);
function init(id,key,fallback){
 return group(id).find(b=>b.value===query.get(key))?.value??fallback;
}
function button(group,label,value,accent){
 const b=document.createElement('button');
 b.textContent=label;b.value=value;
 if(accent)b.style.setProperty('--accent',accent);
 $(group).append(b);
}
function select(id,value){
 for(const b of group(id))b.setAttribute('aria-pressed',b.value===String(value));
}
function bind(id,change){
 $(id).onclick=e=>{if(e.target.tagName==='BUTTON')change(e.target.value)};
}
function syncURL(){
 const url=new URL(location.href);
 for(const [k,v] of Object.entries({frame,compare:$('variants').value,clip,view:focus,yaw:$('yaw').value,pitch:$('pitch').value}))url.searchParams.set(k,v);
 history.replaceState(null,'',url);
}
function play(on){
 playing=on;last=0;
 $('play').textContent=on?'일시 정지':'재생';
}
function rotate(on){
 spin=on;angle=+$('yaw').value;
 $('spin').setAttribute('aria-pressed',on);
}
function camera(yaw,pitch){
 rotate(false);
 $('yaw').value=yaw;$('pitch').value=pitch;
 draw();
}
function mode(id){
 const change=field()!==(id==='field');
 focus=id;select('focus',id);
 $('stages').classList.toggle('field',field());
 $('zoom').disabled=field();$('zoom').value=100;
 if(change)$('pitch').value=field()?29:9;
 draw();
}
function motion(id){
 clip=id;phase=id==='hover' ? .25 : 0;
 select('clips',clip);play(true);draw();
}
function drag(canvas){
 let start;
 canvas.onpointerdown=e=>{
  if(!e.isPrimary)return;
  canvas.setPointerCapture(e.pointerId);rotate(false);
  start=[e.clientX,e.clientY,+$('yaw').value,+$('pitch').value];
 };
 canvas.onlostpointercapture=()=>{start=null;syncURL()};
 canvas.onpointermove=e=>{
  if(!start||!canvas.hasPointerCapture(e.pointerId))return;
  const [x,y,a,p]=start;
  camera(MathUtils.euclideanModulo(a+(e.clientX-x)*.72,360),p+(e.clientY-y)*.42);
 };
}
function busy(message){
 $('controls').disabled=Boolean(message);
 $('status').hidden=!message;$('status').textContent=message;
}
// Use the actual muzzle socket and depth test. Inspection lights are never
// written into the GLB and cannot shift the camera when a round goes off.
function muzzle(scene,shots){
 const rays=[[3.7,3.7,8],[6,1,3],[1,6,3]].map(([x,y,z],i)=>{
  const ray=new Mesh(new OctahedronGeometry(),new MeshBasicMaterial());
  ray.userData={targetTone:i?'ion':'core',previewEffect:true};
  ray.geometry.scale(x,y,z).translate(0,0,z-.5);
  ray.position.set(0,6,48);ray.rotation.z=.48;
  scene.getObjectByName('weapon').add(ray);
  return ray;
 });
 return (name,t)=>{
  const age=name==='attack'&&$('flash').checked?Math.min(...shots.filter(at=>at<=t+.00001).map(at=>t-at)):Infinity;
  for(const ray of rays){
   ray.visible=age<.042;
   if(ray.visible)ray.scale.setScalar(1-age*18);
  }
 };
}
async function prepare(body,rifle){
 const key=body+'-'+rifle;
 if(cache.has(key))return cache.get(key);
 const recipe=studio.preset(new URLSearchParams({frame:body,weapon:'rifle'}));
 const {bytes,palette,clips}=studio.build(recipe,{rifle});
 const model=await preview(renderer,bytes,palette,{jetsOn:()=>$('jets').checked,mini:field,resolution:320,
  effects:scene=>muzzle(scene,clips.attack.shots)});
 const figure=document.createElement('figure'),canvas=document.createElement('canvas');
 figure.style.setProperty('--tint',poses[rifle][1]);
 canvas.dataset.rifle=rifle;
 const label=frames[body][0]+' '+(rifle==='original'?'기존':rifle==='hybrid'?'기본':rifle);
 canvas.setAttribute('aria-label',label);drag(canvas);
 const footer=document.createElement('footer'),link=document.createElement('a'),caption=document.createElement('span');
 caption.textContent=poses[rifle][0];
 link.href=URL.createObjectURL(new Blob([bytes],{type:'model/gltf-binary'}));
 link.download=body+'-rifle-'+rifle+'.glb';link.textContent='GLB ↓';
 link.setAttribute('aria-label',label+' GLB 저장');
 footer.append(label,caption,link);figure.append(canvas,footer);
 const card={model,figure,canvas,clips};
 cache.set(key,card);
 return card;
}
async function refresh(){
 busy('기체 조립 중…');
 const choice=$('variants').value;
 const variants=choice==='all'?['original',...studies]:choice==='hybrid'||choice.length===1?['original',choice]:[...choice];
 select('units',frame);
 $('controls').classList.toggle('fleet',frame==='all');
 $('controls').classList.toggle('many',variants.length>2);
 $('controls').style.setProperty('--columns',variants.length);
 $('studio').href='../index.html?weapon=rifle&frame='+(frame==='all'?'standard':frame);
 $('headings').replaceChildren();
 for(const id of variants){
  const title=document.createElement('h2');
  title.style.setProperty('--tint',poses[id][1]);
  if(studies.includes(id)){
   const badge=document.createElement('b');badge.textContent=id;title.append(badge);
  }
  title.append(poses[id][0]);$('headings').append(title);
 }
 rows=[];$('stages').replaceChildren();
 for(const body of Object.keys(frames)){
  if(frame!=='all'&&body!==frame)continue;
  const strip=document.createElement('div'),row=[];
  strip.className='strip';strip.dataset.frame=body;strip.style.setProperty('--accent',frames[body][1]);
  for(const rifle of variants){
   const card=await prepare(body,rifle);row.push(card);strip.append(card.figure);
  }
  rows.push(row);$('stages').append(strip);
 }
 last=0;busy('');draw();
}
function draw(){
 if($('controls').disabled)return;
 const yaw=+$('yaw').value,pitch=+$('pitch').value;
 select('views',pitch===89&&yaw===0?'top':yaw%360);
 for(const id of ['yaw','pitch','zoom'])document.querySelector('output[for='+id+']').value=$(id).value+(id==='zoom'?'%':'°');
 $('progress').value=Math.round(phase*100)+'%';$('time').value=Math.round(phase*1000);
 const [start,end]=windows[clip]??[0,1];
 const key=windows[clip]?'attack':clip,t=MathUtils.lerp(start,end,phase);
 const detail=focus==='grip',base=detail?108:181,span=field()?fieldFrame.span:base*100/+$('zoom').value;
 for(const row of rows){
  // A shared camera keeps the silhouettes comparable. For a grip close-up
  // center each card on the same point along the receiver, including recoil.
  // Frame the whole burst once per angle, including clearance for the flash.
  // Following the moving muzzle would cancel the recoil on screen.
  let pan;
  if(!detail&&!field()){
   if(key==='attack'){
    if(row.aim?.yaw!==yaw||row.aim?.pitch!==pitch){
     const samples=row.flatMap(c=>[0,.1,.4,.622].map(u=>[c.model,key,u]));
     row.aim={yaw,pitch,pan:framing(samples,rad(yaw),rad(pitch),base-24)};
    }
    pan=row.aim.pan;
   }else pan=framing(row.map(c=>[c.model,key,t]),rad(yaw),rad(pitch),base);
  }
  const shot=detail?{focus:'weapon',offset:[0,5,15]}:{};
  for(const {model,canvas} of row)model.draw(canvas,key,t,rad(yaw),rad(pitch),span,shot,pan);
 }
}
function tick(now){
 const elapsed=last?Math.min(100,now-last):0;
 last=now;
 if(!$('controls').disabled&&!document.hidden&&(playing||spin)){
  if(playing){
   const cut=windows[clip],data=rows[0][0].clips[cut?'attack':clip];
   const duration=data.duration*(cut?4*(cut[1]-cut[0]):1);
   phase+=elapsed*.001*+$('speed').value/duration;
   if(phase>=1&&clip!=='hover'&&clip!=='attack'){
    phase=1;play(false);
   }else phase%=1;
  }
  if(spin){angle=(angle+elapsed*.04)%360;$('yaw').value=angle}
  draw();
 }
 previewFrame(tick);
}
function failure(error){busy('조립 오류 · '+error.message);console.error(error)}

for(const [id,[name,color]] of Object.entries(frames))button('units',name,id,color);
button('units','전체','all');
for(const [n,title] of ['정면','45°','측면','135°','후면','225°','270°','315°'].entries())button('views',title,n*45);
button('views','상면','top');
$('variants').add(new Option('기존 + 기본 B → C','hybrid'));
$('variants').add(new Option('기존 + A–D 전체','all'));
for(const id of studies)$('variants').add(new Option('기존 + '+id+' '+poses[id][0],id));
for(const pair of ['AB','AC','AD','BC','BD','CD'])$('variants').add(new Option(pair[0]+' + '+pair[1],pair));

bind('units',id=>{frame=id;syncURL();refresh().catch(failure)});
bind('clips',id=>{motion(id);syncURL()});
bind('focus',id=>{mode(id);syncURL()});
bind('views',id=>{if(id==='top')camera(0,89);else camera(+id,field()?29:0);syncURL()});
$('spin').onclick=()=>rotate(!spin);
$('reset').onclick=()=>{mode('full');camera(35,9);syncURL()};
$('time').oninput=()=>{play(false);phase=+$('time').value/1000;draw()};
$('play').onclick=()=>{if(phase===1)phase=0;play(!playing)};
$('peak').onclick=()=>{
 play(false);
 const cut=windows[clip];
 phase=cut?(cut[2]-cut[0])/(cut[1]-cut[0]):rows[0][0].clips[clip].peak;
 draw();
};
$('jets').onchange=$('flash').onchange=draw;
$('variants').onchange=()=>{syncURL();refresh().catch(failure)};
for(const id of ['yaw','pitch','zoom']){
 $(id).oninput=()=>{rotate(false);draw()};
 $(id).onchange=syncURL;
}
try{
 renderer=new WebGLRenderer();
 $('stages').style.setProperty('--pixels',fieldFrame.size+'px');
 studio=await loadStudio();
 frame=init('units','frame','all');
 $('variants').value=init('variants','compare',matchMedia('(max-width:650px)').matches?'C':'all');
 mode(init('focus','view','full'));motion(init('clips','clip','hover'));
 for(const id of ['yaw','pitch'])if(query.has(id)&&Number.isFinite(+query.get(id)))$(id).value=query.get(id);
 await refresh();
 previewFrame(tick);
}catch(e){failure(e)}
