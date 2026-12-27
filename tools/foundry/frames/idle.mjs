import {previewFrame,previewTime} from '../../../web/src/preview-frames.mjs';
import {WebGLRenderer,Vector3} from '../../../assets/three/three.module.min.js';
import {loadStudio} from '../design.mjs';
import {preview,framing} from '../preview.mjs';
import {stances} from './idle-motion.mjs';

const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
const versions={original:{name:'기존 자세',note:'변경 전 대기'},...stances,C:{...stances.C,note:'제작실 기본 · 낮은 골반과 넓은 보폭'}};
const weapons={none:'비무장',shield:'방패',rifle:'소총',cannon:'중포',blades:'쌍날',lance:'창',claws:'클로',twinShields:'쌍방패',spire:'어깨포'};
const select=(id,key)=>{if([...$(id).options].some(o=>o.value===key))$(id).value=key};
for(const [id,v] of Object.entries(stances))$('focus').add(new Option('기존 + '+id+' '+v.name,id));
for(const key of ['frame','mode','legs','focus'])select(key,params.get(key));
for(const key of ['yaw','pitch','zoom'])if(params.has(key))$(key).value=params.get(key);
let weapon=Object.hasOwn(weapons,params.get('weapon'))?params.get('weapon'):'none';
let playing=params.get('play')!=='0',auto=false,drag,models=[],renderer,studio,revision=0;
let phase=0,last=0,dirty=true,ready=false,angleKey,pan;
const rad=Math.PI/180;
const tick=()=>new Promise(r=>requestAnimationFrame(r));
const press=(el,on)=>el.setAttribute('aria-pressed',on);
function state(){
 const data={weapon};
 for(const key of ['frame','legs','mode','focus','yaw','pitch','zoom'])data[key]=$(key).value;
 history.replaceState(null,'','?'+new URLSearchParams(data));
 $('studio').href='../index.html?'+new URLSearchParams({kit:'heron-d',frame:data.frame,weapon,legs:data.mode==='air'?'base':data.legs,pose:'hover'});
}
function play(on){
 playing=on;$('play').textContent=playing?'일시 정지':'재생';
}
function rotate(on){auto=on;press($('auto'),auto)}
function draw(){
 const yaw=+$('yaw').value,pitch=+$('pitch').value,zoom=+$('zoom').value;
 $('angle').textContent=yaw+'°';$('tilt').textContent=pitch+'°';$('size').textContent=zoom+'%';
 $('time').value=phase*1000;$('secs').textContent=(phase*2.4).toFixed(2)+'s';
 for(const b of document.querySelectorAll('[data-yaw]'))press(b,+b.dataset.yaw===yaw);
 const scale=$('frame').value==='heavy'?1.08:1;
 const base=({lance:189,cannon:194,spire:196,twinShields:168,claws:166,shield:163}[weapon]??146)*scale;
 const span=base*100/zoom;
 // One offset across both rows and the whole cycle. Keep the long barrel
 // in frame at default zoom without following each motion of the wrist.
 const key=yaw+','+pitch;
 if(angleKey!==key){
  angleKey=key;
  pan=['lance','cannon','spire','shield'].includes(weapon)
   ?framing(models.flatMap(({view})=>[0,.25,.75].map(t=>[view,'hover',t])),yaw*rad,pitch*rad,base-6)
   :new Vector3(0,-5,2);
 }
 for(const {view,canvas} of models)view.draw(canvas,'hover',phase,yaw*rad,pitch*rad,span,{},pan);
}
function loop(now){
 if(ready&&!document.hidden&&(dirty||((auto||playing)&&now-last>=1000/24))){
  const dt=Math.min(.12,(now-last)/1000);
  if(playing)phase=(phase+dt/2.4)%1;
  if(auto)$('yaw').value=((+$('yaw').value+dt*32+540)%360)-180;
  draw();dirty=false;last=now;
 }
 previewFrame(loop);
}
function interact(canvas){
 canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);
  drag={x:e.clientX,y:e.clientY,yaw:+$('yaw').value,pitch:+$('pitch').value};rotate(false);
 };
 canvas.onpointermove=e=>{
  if(!drag||!canvas.hasPointerCapture(e.pointerId))return;
  $('yaw').value=((drag.yaw+(e.clientX-drag.x)*.72+540)%360)-180;
  $('pitch').value=drag.pitch+(e.clientY-drag.y)*.45;dirty=true;
 };
 canvas.onlostpointercapture=()=>{drag=null;state()};
}
function fail(e){$('status').className='error';$('status').textContent=e.message;console.error(e)}
function dispose(list){for(const {view} of list)view.dispose()}
async function rebuild(){
 const ticket=++revision;
 const mode=$('mode').value,focus=$('focus').value,frame=$('frame').value;
 const legs=mode==='air'?['base']:mode==='ground'?[$('legs').value]:[$('legs').value,'base'];
 const ids=focus==='all'?Object.keys(versions):['original',focus];
 const grid=$('grid'),batch=[],fragment=document.createDocumentFragment();
 const recipes=legs.map(leg=>studio.preset(new URLSearchParams({kit:'heron-d',frame,weapon,legs:leg})));
 ready=false;grid.setAttribute('aria-busy','true');
 $('status').textContent='자세 조립 중…';$('status').className='';
 $('legs').disabled=mode==='air';
 for(const b of $('weapons').children)press(b,b.dataset.id===weapon);
 state();
 try{
  for(const id of ids){
   const column=document.createElement('article'),title=document.createElement('button');
   column.dataset.id=id;column.classList.toggle('selected',id===focus);
   title.className='title';
   title.innerHTML='<i>'+(id==='original'?'00':id)+'</i>'+versions[id].name+'<span>'+versions[id].note+'</span>';
   title.title=id==='original'||id===focus?'전체 비교':'기존 자세와 확대 비교';
   title.onclick=()=>{$('focus').value=id==='original'||id===focus?'all':id;rebuild()};
   column.append(title);fragment.append(column);
   for(const [index,recipe] of recipes.entries()){
    await tick();
    if(ticket!==revision){dispose(batch);return}
    const {bytes,palette,clips}=studio.build(recipe,{idle:id});
    const view=await preview(renderer,bytes,palette,{resolution:focus==='all'?300:416,
     jetsOn:()=>$('jets').checked,clips,lines:{outer:2,inner:1}});
    const fig=document.createElement('figure'),caption=document.createElement('figcaption'),canvas=document.createElement('canvas');
    caption.textContent=legs[index]==='base'?'부유':legs[index]==='roller'?'롤러 · 01':'후륜 · 02';
    canvas.setAttribute('aria-label',versions[id].name+' · '+caption.textContent+' · '+weapons[weapon]);
    interact(canvas);fig.append(caption,canvas);column.append(fig);
    batch.push({canvas,view});
   }
  }
  if(ticket!==revision){dispose(batch);return}
  dispose(models);models=batch;angleKey=null;
  grid.classList.toggle('single',legs.length===1);grid.classList.toggle('pair',focus!=='all');
  grid.replaceChildren(fragment);$('viewport').scrollLeft=0;
  $('status').textContent='동일 배율　·　'+batch.length+'대 동기화';
  dirty=false;last=previewTime();draw();ready=true;grid.setAttribute('aria-busy','false');
 }catch(e){
  dispose(batch);
  if(ticket===revision){grid.setAttribute('aria-busy','false');fail(e)}
 }
}

try{
 studio=await loadStudio();
 renderer=new WebGLRenderer({alpha:true});
 for(const [id,name] of Object.entries(weapons)){
  const b=document.createElement('button');b.dataset.id=id;b.textContent=name;
  b.onclick=()=>{if(weapon!==id){weapon=id;rebuild()}};
  $('weapons').append(b);
 }
 for(const k of ['frame','legs','mode','focus'])$(k).onchange=rebuild;
 for(const k of ['yaw','pitch','zoom']){
  $(k).oninput=()=>{rotate(false);dirty=true};
  $(k).onchange=state;
 }
 $('jets').onchange=()=>{dirty=true};
 $('time').oninput=()=>{play(false);phase=+$('time').value/1000;dirty=true};
 $('play').onclick=()=>play(!playing);
 $('auto').onclick=()=>rotate(!auto);
 for(const b of document.querySelectorAll('[data-yaw]'))b.onclick=()=>{
  rotate(false);$('yaw').value=b.dataset.yaw;$('pitch').value=3;dirty=true;state();
 };
 $('reset').onclick=()=>{
  rotate(false);$('yaw').value=36;$('pitch').value=6;$('zoom').value=100;dirty=true;state();
 };
 play(playing);previewFrame(loop);
 await rebuild();
}catch(e){fail(e)}
