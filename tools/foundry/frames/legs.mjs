import {WebGLRenderer} from '../../../assets/three/three.module.min.js';
import {loadStudio} from '../design.mjs';
import {preview} from '../preview.mjs';
import {studies,buildStudies} from './leg-studies.mjs';

const $=id=>document.getElementById(id),rad=a=>a*Math.PI/180;
const params=new URLSearchParams(location.search);
let lib,renderer,models=[],drag,raf,close=false;
const cards=studies.map(({id,letter,name,note})=>{
 const figure=document.createElement('figure');
 figure.innerHTML='<figcaption><b>'+letter+'</b><span>'+name+'</span><a download>GLB ↓</a></figcaption>'+
  '<canvas aria-label="'+name+'"></canvas><footer>'+note+'</footer>';
 const canvas=figure.querySelector('canvas'),save=figure.querySelector('a');
 canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);
  drag={x:e.clientX,y:e.clientY,yaw:+$('yaw').value,pitch:+$('pitch').value};
 };
 canvas.onpointermove=e=>{
  if(!drag||!canvas.hasPointerCapture(e.pointerId))return;
  $('yaw').value=((drag.yaw+(e.clientX-drag.x)*.75+540)%360)-180;
  $('pitch').value=drag.pitch+(e.clientY-drag.y)*.55;
  schedule();
 };
 canvas.onlostpointercapture=()=>{drag=null};
 if(id==='roller'){
  figure.className='selected';
  const menu=document.createElement('select');menu.id='legs';menu.setAttribute('aria-label','롤러 대시형');
  figure.querySelector('footer').replaceChildren(menu);
  const link=document.createElement('a');link.id='roller';link.textContent='대시 재생 ↗';
  figure.querySelector('footer').append(link);
 }
 $('grid').append(figure);
 return {canvas,save};
});

function draw(){
 raf=null;
 const yaw=+$('yaw').value,pitch=+$('pitch').value;
 $('angle').textContent=yaw+'°';$('tilt').textContent=pitch+'°';
 for(const b of document.querySelectorAll('[data-yaw]'))b.setAttribute('aria-pressed',+b.dataset.yaw===yaw);
 models.forEach(({view,floor},i)=>{
  const span=close?(floor?109:80):132;
  const cy=close?(floor?36:28):51+floor;
  view.draw(cards[i].canvas,'rest',0,rad(yaw),rad(pitch),span,{focus:'Hull',offset:[0,cy,0]});
 });
}
function schedule(){raf??=requestAnimationFrame(draw)}
async function build(){
 $('frame').disabled=$('plate').disabled=$('legs').disabled=true;
 const frame=$('frame').value,plate=$('plate').value;
 try{
  const roller=lib.rollers.find(r=>r.id===$('legs').value);
  const next=await Promise.all(buildStudies(lib,frame,plate,roller.key).map(async s=>({
   ...s,view:await preview(renderer,s.bytes,s.palette,{jetsOn:()=>false,resolution:360})
  })));
  models.forEach(({view})=>view.dispose());
  models=next;
  next.forEach(({id,bytes},i)=>{
   const {save}=cards[i];
   if(save.href)URL.revokeObjectURL(save.href);
   save.href=URL.createObjectURL(new Blob([bytes],{type:'model/gltf-binary'}));
   save.download='heron-'+frame+'-'+plate+'-'+(id==='roller'?roller.id:id)+'.glb';
  });
  $('studio').href='../index.html?kit=heron-d&frame='+frame+'&plate='+plate;
  $('roller').href=$('studio').href+'&legs='+roller.id;
  $('dash').href='index.html?kit=heron-d&legs='+roller.id+'&pose=dash&yaw=90';
  $('status').textContent='A · B 제작실 부품　 /　 C – F 정적 설계 시안　 /　 드래그로 동시 회전';
  draw();
 }catch(e){fail(e)}
 finally{$('frame').disabled=$('plate').disabled=$('legs').disabled=false}
}
function fail(e){console.error(e);$('status').textContent=e.message;$('status').classList.add('error')}
try{
 lib=await loadStudio();
 renderer=new WebGLRenderer({alpha:true});
 for(const {id,label} of lib.shoulders)$('plate').add(new Option('국장판 '+label,id));
 for(const {id,label} of lib.rollers)$('legs').add(new Option(label,id));
 for(const name of ['frame','plate','legs']){
  if([...$(name).options].some(o=>o.value===params.get(name)))$(name).value=params.get(name);
  $(name).onchange=build;
 }
 $('yaw').oninput=$('pitch').oninput=schedule;
 for(const b of document.querySelectorAll('[data-yaw]'))b.onclick=()=>{$('yaw').value=b.dataset.yaw;schedule()};
 $('focus').onclick=()=>{
  close=!close;$('focus').setAttribute('aria-pressed',close);$('grid').classList.toggle('close',close);schedule();
 };
 await build();
}catch(e){fail(e)}
