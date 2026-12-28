import {loadStudio} from './design.mjs';
import {preview,framing} from './preview.mjs';
import {WebGLRenderer} from '../../assets/three/three.module.min.js';
import {legion} from '../../production/parts/kits/imperial.mjs';

const find=s=>document.querySelector(s),yaw=find('[type=range]'),base=find('#focus'),motion=find('#motion'),line=find('#line');
const models=[];
const search=new URLSearchParams(location.search);
for(const [key,field] of Object.entries({role:line,grade:find('#grade'),hands:find('#hands'),weapon:find('#gear'),focus:base})){
 if([...field.options].some(o=>o.value===search.get(key)))field.value=search.get(key);
 field.onchange=()=>{
  search.set(key,field.value);
  if(key==='grade')search.set('hands','auto');
  if(field===base)history.replaceState(null,'','?'+search);
  else location.search=search.toString();
 };
}
let playing=true,time=0,last=0,dirty=true;
find('button').onclick=e=>{playing=!playing;e.target.textContent=playing?'일시 정지':'재생'};
const seek=find('#seek');
motion.onchange=()=>{time=0;dirty=true;seek.value=0};
seek.oninput=()=>{
 playing=false;find('button').textContent='재생';
 time=+seek.value/1000*(models[0]?.clips[motion.value]?.duration??1);
 dirty=true;
};
find('nav').oninput=()=>dirty=true;
try{
 const lib=await loadStudio(),renderer=new WebGLRenderer({alpha:true});
 const target=legion.find(u=>u.id===line.value);
 for(const [i,{id,role,frame,weapon}] of (target?[target,target,target]:legion).entries()){
  const variant=target?i:2;
  const query=['kit=heron-d&legs=roller2&frame='+frame,'imperial='+id+'&rev=1','imperial='+id][variant]+
   '&grade='+find('#grade').value+'&hands='+find('#hands').value+'&weapon='+(find('#gear').value||weapon);
  const title=['헤론 D06','제국군 I','제국군 II'][variant];
  const recipe=lib.preset(new URLSearchParams(query));
  const style=recipe.parts.handL.split('H3-')[1]??'II';
  const el=document.createElement('article');
  const ref='/art/mechs/empire-roller/'+id+'.png';
  el.innerHTML=`<h2><small>${id}</small>　${target?title:role+" · II"} · 손 ${style}</h2><canvas></canvas><details><summary>확정 원화</summary><a href="${ref}"><img src="${ref}" alt="${role} 원화"></a></details><footer><a href="./index.html?${query}">제작실에서 열기</a><a download="RD-${id}-${variant}.glb">GLB ↓</a></footer>`;
  find('main').append(el);
  const canvas=el.querySelector('canvas');
  let start;
  canvas.onpointerdown=e=>{start=+yaw.value-e.clientX;canvas.setPointerCapture(e.pointerId)};
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)){yaw.value=((start+e.clientX+540)%360)-180;dirty=true}};
  const {bytes,palette,clips}=lib.build(recipe);
  el.querySelector('[download]').href=URL.createObjectURL(new Blob([bytes]));
  const view=await preview(renderer,bytes,palette,{resolution:420,clips,lines:{outer:2,inner:1}});
  models.push({canvas,view,clips});
 }
 find('p').textContent=target?'헤론 · 제국군 I · 제국군 II 모두 RD-02 후륜 대시형입니다. 드래그하면 함께 회전합니다.':'병종을 선택하면 헤론과 이전 모델을 나란히 비교합니다. 드래그로 회전할 수 있습니다.';
 function loop(now){
  if(dirty||playing&&now-last>=40){
   if(playing)time+=Math.min(.1,(now-last)/1000);
   for(const model of models){
    const {canvas,view,clips}=model,key=clips[motion.value]?motion.value:'hover';
    const angle=+yaw.value*Math.PI/180,span=key==='attack'?205:167;
    const tag=key+':'+yaw.value;
    if(model.tag!==tag){
     model.tag=tag;
     model.pan=framing([0,.25,.5,.75].map(t=>[view,key,t]),angle,.11,span);
    }
    const zoom=base.value,hand=zoom.startsWith('grip');
    const phase=playing?(time/clips[key].duration)%1:+seek.value/1000;
    if(playing&&model===models[0])seek.value=phase*1000;
    view.draw(canvas,key,phase,angle,.11,zoom?(hand?32:80):span,zoom?{focus:zoom,offset:[0,hand?0:zoom==='neck'?-5:6,0]}:{},zoom?undefined:model.pan);
   }
   last=now;dirty=false;
  }
  requestAnimationFrame(loop);
 }
 loop(0);
}catch(e){find('p').textContent=e.message;throw e}
