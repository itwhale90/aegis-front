import {previewFrame,cancelPreviewFrame,previewTime} from '../../web/src/preview-frames.mjs';
import {WebGLRenderer,Box3,Matrix4,Euler,Vector3} from '../../assets/three/three.module.min.js';
import {gameSkin} from './game-skin.mjs';
import {preview} from './preview.mjs';
import {loadStudio} from './design.mjs';
import {issueRoles,nations,assembleIssue} from './issue.mjs';

const q=s=>document.querySelector(s),status=q('output'),angle=q('input'),pose=q('select');
const models=[],special=new URLSearchParams(location.search).get('focus')==='special';
const play=q('#play'),time=q('#time');
if(special){q('#filter').href='issue.html';q('#filter').textContent='전체 보기'}
let running=false,start=0,phase=null;
function stop(){running=false;play.textContent='공격 재생'}
function tick(now){
 if(!running)return;
 phase=Math.min(1,(now-start)/2100);
 time.value=Math.round(phase*1000);
 draw();
 if(phase===1)stop();else previewFrame(tick);
}
play.onclick=()=>{
 if(running)return stop();
 if(pose.value!=='attack'||phase===1||phase===null)phase=0;
 pose.value='attack';running=true;play.textContent='일시 정지';
 start=previewTime()-phase*2100;previewFrame(tick);
};
time.oninput=()=>{stop();pose.value='attack';phase=time.value/1000;queue()};
function draw(){
 const yaw=Number(angle.value)*Math.PI/180;
 for(const b of document.querySelectorAll('[data-angle]'))b.setAttribute('aria-pressed',b.dataset.angle===angle.value);
 const basis=new Matrix4().makeRotationFromEuler(new Euler(-.14,-yaw,0,'YXZ'));
 const inverse=basis.clone().invert(),key=pose.value;
 let span=164;
 const shots=models.map(model=>{
  const {view,clips,canvas}=model;
  const t=key==='attack'?(phase===null?clips.attack.peak??.45:Math.min(1,phase*2.1/clips.attack.duration)):.38;
  const cache=key+':'+yaw;
  if(model.cache!==cache){
   model.bounds=new Box3();
   for(const sample of key==='attack'?[0,.25,.5,.6,.8,1]:[t])view.measure(model.bounds,key,sample,inverse);
   model.cache=cache;
  }
  const bounds=model.bounds;
  const size=bounds.getSize(new Vector3());
  span=Math.max(span,size.x+9,size.y+9);
  return {view,canvas,t,bounds};
 });
 // Same scale for all twelve. Centre each pair together, including long barrels.
 for(let i=0;i<shots.length;i+=2){
  const extent=shots[i].bounds.clone().union(shots[i+1].bounds).getSize(new Vector3());
  span=Math.max(span,extent.x+30,extent.y+18);
 }
 for(let i=0;i<shots.length;i+=2){
  const box=shots[i].bounds.clone().union(shots[i+1].bounds);
  const center=box.getCenter(new Vector3()).applyMatrix4(basis);
  center.y-=58;

  for(const {view,canvas,t} of shots.slice(i,i+2))if(canvas.getClientRects().length)view.draw(canvas,key,t,yaw,.14,span,{focus:true},center);
 }
 status.textContent=angle.value+'°';
}
let pending=0;
function queue(){cancelPreviewFrame(pending);pending=previewFrame(draw)}
angle.oninput=queue;pose.onchange=()=>{stop();phase=null;time.value=500;queue()};
for(const b of document.querySelectorAll('[data-angle]'))b.onclick=()=>{angle.value=b.dataset.angle;queue()};
q('#ink').onclick=e=>e.target.setAttribute('aria-pressed',document.body.classList.toggle('ink'));
const country=q('#nation'),job=q('#role');
function filter(){
 for(const card of document.querySelectorAll('main article')){
  card.hidden=!!job.value&&card.dataset.role!==job.value;
  for(const unit of card.querySelectorAll('[data-country]'))unit.hidden=!!country.value&&country.value!==unit.dataset.country;
 }
 queue();
}
country.onchange=job.onchange=filter;
async function init(){
 const lib=await loadStudio(),renderer=new WebGLRenderer({alpha:true});
 for(const role of issueRoles){
  if(special&&!role.specialist)continue;
  const card=document.createElement('article');
  job.add(new Option(role.name,role.id));
  card.dataset.role=role.id;
  const frame={light:'경량',standard:'표준',heavy:'중장'}[role.frame];
  card.innerHTML='<h2>'+role.name+'<span>'+frame+' · '+role.label+'</span></h2><section></section>';
  q('main').append(card);
  for(const nation of nations){
   const code=nation+'/'+role.id,r=assembleIssue(lib,code);
   const {bytes,palette,clips}=lib.build(r);
   const view=await preview(renderer,bytes,palette,{resolution:special?380:248,road:role.specialist,weaponFx:role.specialist,clips,lines:{outer:2,inner:1}});
   const link=document.createElement('a'),canvas=document.createElement('canvas');
   link.setAttribute('aria-label',nation+'-01 '+role.name+' 편집');
   link.href='index.html?issue='+encodeURIComponent(code);
   link.append(canvas,nation+'-01 '+(nation==='RN'?'로엔':'발테르')+' ↗');
   const unit=document.createElement('div'),parts=document.createElement('a'),save=document.createElement('button');
   unit.dataset.country=nation;
   parts.href=link.href+'&inspect=parts';
   parts.textContent='부품 검수';
   save.textContent='GLB ↓';
   save.setAttribute('aria-label',nation+'-01 '+role.name+' 게임용 GLB 저장');
   save.onclick=()=>{
    const file=document.createElement('a');
    file.download=nation+'-01-'+role.id+'.glb';
    file.href=URL.createObjectURL(new Blob([gameSkin(bytes)],{type:'model/gltf-binary'}));
    file.click();
    setTimeout(()=>URL.revokeObjectURL(file.href),30000);
   };
   unit.append(link,parts,save);
   card.querySelector('section').append(unit);
   models.push({canvas,view,clips,weapon:role.weapon});
  }
  filter();
  await new Promise(requestAnimationFrame);
 }
 play.disabled=false;
}
init().catch(e=>{status.textContent=e.message;console.error(e)});
