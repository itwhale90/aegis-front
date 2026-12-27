import {previewFrame} from '../../web/src/preview-frames.mjs';
import {finishPanel} from './finish-panel.mjs';
import {previewFinish} from '../../web/src/mechs/finish.mjs';

const $=id=>document.getElementById(id);
const id=new URLSearchParams(location.search).get('id');

async function load(){
 if(!/^[0-9]{2,}-[a-z0-9-]+$/.test(id))throw Error('Invalid mech id');
 const base=new URL('../../mechs/'+id+'/',import.meta.url);
 const response=await fetch(new URL('mech.json',base));
 if(!response.ok)throw Error('Missing mech');
 const mech=await response.json();
 if(mech.id!==id)throw Error('Mismatched mech id');
 document.title=mech.name+' · 일러스트와 '+mech.version+' | AEGIS FRONT';
 $('check').hidden=!mech.battle&&!mech.fieldViewer;
 $('check').href='./mech-check.html?id='+id;
 $('number').textContent=id.split('-')[0];
 $('name').textContent=mech.name;
 $('english').textContent=mech.nameEn;

 const requested=mech.images.find(i=>i.id===location.hash.slice(1));
 if(requested?.alias)history.replaceState(null,'','#'+requested.alias);
 for(const image of mech.images){
  if(image.alias)continue;
  const b=document.createElement('button'),img=new Image();
  img.src=new URL(image.file,base).href;
  img.alt='';
  img.toggleAttribute('data-render',!!image.render);
  b.dataset.frame=image.frame;
  b.dataset.image=image.id;
  b.append(img,image.label);
  document.querySelector('aside').append(b);
 }
 for(const shot of mech.frames){
  const b=document.createElement('button');
  b.value=shot.id;
  b.textContent=shot.label;
  $('frames').append(b);
 }
 const adapter=await import(new URL(mech.viewer,base).href);
 init(mech,new URL(mech.model,base).href,adapter);
}

load().catch(error=>{
 document.querySelector('main').classList.add('unavailable');
 $('name').textContent='기체 정보를 불러올 수 없습니다';
 console.error(error);
});

function init(mech,modelURL,{clips,defaultLines,createView}){
 const canvas=$('rig');
 $('model-file').href=modelURL;
 $('model-file').textContent=mech.version+' ↓';
 $('model-file').title=mech.version+' 모델과 모션 '+Object.keys(clips).length+'종 저장';
 canvas.setAttribute('aria-label',mech.name+' '+mech.version+' 기체 회전');
 const views=new Map(mech.frames.map(v=>[v.id,v]));
 const images=new Map(mech.images.map(v=>[v.id,v]));
 const idle=Object.keys(clips)[0];
 const full=mech.frames[0].id;
 const frames=document.querySelectorAll('#frames button');
 const choices=document.querySelectorAll('[data-frame]');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let selected=Array.from(choices).find(b=>b.dataset.image===location.hash.slice(1))??choices[0];
 let frame=full,motion=idle,phase=0,playing=!reduced;
 let render,last=0,request=0,manualAngle=false;
 let bodyAngle,wasPlaying;

 const lines={...defaultLines};
 function setWidth(id,width){
  lines[id]=width;
  $(id).value=width;
  $(id).setAttribute('aria-valuetext',width+'px');
  document.querySelector('output[for="'+id+'"]').value=width+'px';
  queue();
 }
 for(const id of Object.keys(lines))$(id).oninput=e=>setWidth(id,e.target.valueAsNumber);
 $('reset-lines').onclick=()=>{
  for(const [id,width] of Object.entries(defaultLines))setWidth(id,width);
 };
 $('reset-lines').click();

 const scenes=$('scenes').querySelectorAll('button');
 for(const b of scenes){
  const background=b.value==='none'?'repeating-conic-gradient(#353746 0 25%,#222433 0 50%) 0 0 / 20px 20px':
   'url("'+new URL('../../art/backdrops/'+b.value+'.png',import.meta.url).href+'") center / cover';
  b.style.setProperty('--sample',background);
  b.onclick=()=>{
   document.querySelector('.compare').style.setProperty('--background',background);
   for(const item of scenes)item.setAttribute('aria-pressed',item===b);
  };
 }
 scenes[0].click();

 function frameView(name){
  const next=views.get(name);
  if(next.inspect&&!views.get(frame).inspect){
   bodyAngle=$('yaw').value;
   wasPlaying=playing;
   play(false);
  }else if(!next.inspect&&views.get(frame).inspect){
   $('yaw').value=bodyAngle;
   play(wasPlaying);
  }
  frame=name;
  $('art').classList.toggle('detail',!!next.inspect);
  const fallback=next.inspect&&!images.get(selected.dataset.image).detail;
  showArt(fallback?choices[0]:selected);
  if(next.inspect||!manualAngle){
   const image=images.get(selected.dataset.image);
   $('yaw').value=image.frame===name?image.yaw??next.yaw:next.yaw;
  }
  $('play').disabled=$('seek').disabled=!!next.inspect;
  for(const b of frames)b.setAttribute('aria-pressed',b.value===frame);
  queue();
 }
 function showArt(b){
  for(const other of choices)other.setAttribute('aria-pressed',other===b);
  const url=b.querySelector('img').src;
  const image=images.get(b.dataset.image);
  $('art').style.setProperty('--zoom',image.detail?.scale??1);
  $('art').style.setProperty('--origin',image.detail?.origin??'center');
  $('art').toggleAttribute('data-fade-bottom',image.fadeBottom!==false);
  $('art').dataset.format=image.file.endsWith('.svg')?'plan':image.frame;
  $('title').textContent=image.title??image.label;
  $('picture').toggleAttribute('data-render',!!image.render);
  $('source').hidden=!image.source;
  if(image.source)$('source').href=image.source;
  $('picture').alt=mech.name+' '+$('title').textContent;
  $('art-file').textContent=image.file.endsWith('.svg')?'SVG ↓':image.transparent===false?'PNG ↓':'투명 PNG ↓';
  $('picture').src=$('art-file').href=$('art').href=url;
 }
 for(const b of choices)b.onclick=()=>{
  selected=b;
  history.replaceState(null,'','#'+b.dataset.image);
  frameView(b.dataset.frame);
 };
 for(const b of frames)b.onclick=()=>frameView(b.value);
 window.addEventListener('hashchange',()=>{
  const image=images.get(location.hash.slice(1));
  if(image)Array.from(choices).find(b=>b.dataset.image===(image.alias??image.id))?.click();
 });

 function queue(){
  if(render&&!request&&!document.hidden)request=previewFrame(tick);
 }
 function tick(now){
  request=0;
  if(playing&&last)phase=(phase+(now-last)/1000/clips[motion].duration)%1;
  last=now;
  $('seek').value=Math.round(phase*1000);
  $('angle').textContent=$('yaw').value+'°';
  render({motion,phase,angle:+$('yaw').value*Math.PI/180,frame,card:selected.dataset.frame==='card',lines});
  if(playing)queue();
 }
 function play(on){
  playing=on;last=0;
  $('play').textContent=playing?'일시 정지':'재생';
  queue();
 }
 document.addEventListener('visibilitychange',()=>{last=0;queue()});
 $('play').onclick=()=>play(!playing);
 $('seek').oninput=e=>{phase=e.target.value/1000;play(false)};
 $('yaw').oninput=()=>{if(!views.get(frame).inspect)manualAngle=true;queue()};
 $('reset').onclick=()=>{
  if(views.get(frame).inspect){frameView(frame);return}
  manualAngle=false;
  frameView(selected.dataset.frame);
 };
 let drag;
 canvas.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  canvas.setPointerCapture(e.pointerId);
  drag={x:e.clientX,yaw:+$('yaw').value};
 };
 canvas.onpointermove=e=>{
  if(!drag||!canvas.hasPointerCapture(e.pointerId))return;
  if(!views.get(frame).inspect)manualAngle=true;
  const delta=(e.clientX-drag.x)*300/canvas.clientWidth;
  $('yaw').value=((Math.round(drag.yaw+delta)+180)%360+360)%360-180;
  queue();
 };
 canvas.onlostpointercapture=()=>{drag=null};
 for(const id of Object.keys(clips)){
  $('motion').add(new Option(clips[id].label,id));
 }
 $('motion').onchange=e=>{
  motion=e.target.value;
  phase=reduced?clips[motion].peak:0;
  frameView(motion===idle?selected.dataset.frame:full);
  play(!reduced);
 };

 frameView(selected.dataset.frame);
 createView(canvas,modelURL).then(view=>{
  render=view;
  finishPanel(mech.id,value=>{previewFinish(canvas,value);queue()});
  $('loading').hidden=true;
  document.querySelector('fieldset').disabled=false;
  play(playing);
 }).catch(error=>{
  $('loading').textContent='3D를 불러올 수 없습니다. WebGL을 확인해 주세요.';
  console.error(error);
 });
}
