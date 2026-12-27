import {previewFrame} from '../../../web/src/preview-frames.mjs';
import {WebGLRenderer,Vector3,MathUtils} from '../../../assets/three/three.module.min.js';
import {fieldFrame} from '../../../web/src/mechs/humanoid.mjs';
import {loadStudio} from '../design.mjs';
import {preview,framing} from '../preview.mjs';
import {recipeFor,lineup} from '../examples/lineup.mjs';
import {patternRecipe,defaultPattern} from '../examples/patterns.mjs';

const $=id=>document.getElementById(id);
const query=new URLSearchParams(location.search);
const units=[...lineup,{id:'all',name:'전체'}];
let current=units.find(u=>u.id===query.get('unit'))?.id??'all';
let clip='hover',focus='full',playing=true,spin=false,phase=.25,rows=[],last=0,studio,renderer,rotation=0;
const rad=MathUtils.degToRad,field=()=>focus==='field';
const recipes=new Map();
function button(group,label,value,color){
 const el=document.createElement('button');
 el.textContent=label;el.value=value;
 if(color)el.style.setProperty('--accent',color);
 $(group).append(el);
}
function select(group,value){
 for(const el of $(group).children)el.setAttribute('aria-pressed',el.value===String(value));
}
function bind(group,fn){
 $(group).onclick=e=>{if(e.target.tagName==='BUTTON')fn(e.target.value)};
}
function playback(on){
 playing=on;last=0;
 $('play').textContent=on?'일시 정지':'재생';
}
function rotate(on){
 spin=on;
 rotation=+$('yaw').value;
 $('spin').setAttribute('aria-pressed',on);
}
function camera(yaw,pitch){
 rotate(false);
 $('yaw').value=yaw;$('pitch').value=pitch;
 draw();
}
function mode(id,reset=false){
 const wasField=field();
 focus=id;
 $('stages').classList.toggle('field',field());
 select('focus',focus);
 $('zoom').disabled=field();
 $('zoom').value=100;
 if(reset)camera(35,9);
 else if(field()!==wasField)camera(+$('yaw').value,field()?29:9);
 else draw();
}
function motion(id){
 clip=id;
 select('clips',clip);
 const rest=id==='rest';
 for(const k of ['play','peak','time','speed'])$(k).disabled=rest;
 phase=id==='hover' ? .25 : 0;
 playback(!rest);
 draw();
}
function drag(canvas){
 let start;
 canvas.onpointerdown=e=>{
  if(!e.isPrimary)return;
  canvas.setPointerCapture(e.pointerId);rotate(false);
  start=[e.clientX,e.clientY,+$('yaw').value,+$('pitch').value];
 };
 canvas.onlostpointercapture=()=>{start=null};
 canvas.onpointermove=e=>{
  if(!start||!canvas.hasPointerCapture(e.pointerId))return;
  const [x,y,a,p]=start;
  camera(((a+(e.clientX-x)*.72)%360+360)%360,p+(e.clientY-y)*.42);
 };
}
function busy(message){
 $('controls').disabled=Boolean(message);
 $('status').hidden=!message;$('status').textContent=message;
}
async function refresh(){
 busy('기체 조립 중…');
 select('units',current);
 $('controls').classList.toggle('fleet',current==='all');
 const variants=$('variants').value;
 $('controls').classList.toggle('pair',variants==='CD');
 $('studio').href='../index.html'+(current==='all'?'':'?example='+current);
 const bare=$('bare').checked;
 $('clips').querySelector('[value=attack]').disabled=bare;
 if(bare&&clip==='attack')motion('hover');
 for(const row of rows)for(const card of row){
  card.model.dispose();
  URL.revokeObjectURL(card.url);
 }
 rows=[];$('stages').replaceChildren();
 for(const item of lineup){
  if(current!=='all'&&current!==item.id)continue;
  const strip=document.createElement('div'),row=[];
  strip.className='strip';strip.style.setProperty('--accent',item.accent);
  if(!recipes.has(item.id))recipes.set(item.id,patternRecipe(defaultPattern,await recipeFor(item.id)));
  const recipe=structuredClone(recipes.get(item.id));
  if(bare)recipe.parts.weapon='none';
  for(const flight of variants){
   const {bytes,palette,clips}=studio.build(recipe,{flight});
   const model=await preview(renderer,bytes,palette,{jetsOn:()=>$('jets').checked,mini:field,resolution:current==='all'?300:400});
   const figure=document.createElement('figure'),canvas=document.createElement('canvas');
   const footer=document.createElement('footer'),link=document.createElement('a');
   const label=item.name+' '+flight;
   canvas.setAttribute('aria-label',label);drag(canvas);
   const url=URL.createObjectURL(new Blob([bytes],{type:'model/gltf-binary'}));
   link.href=url;link.download=item.id+'-'+recipe.parts.weapon+'-'+flight+'.glb';
   link.setAttribute('aria-label',label+' GLB 저장');link.textContent='GLB ↓';
   footer.append(label,link);figure.append(canvas,footer);strip.append(figure);
   row.push({model,canvas,url,clips});
  }
  $('stages').append(strip);rows.push(row);
 }
 last=0;busy('');draw();
}
function draw(){
 if($('controls').disabled)return;
 const angle=+$('yaw').value,pitch=rad(+$('pitch').value),yaw=rad(angle);
 select('views',angle%360);
 for(const id of ['yaw','pitch','zoom'])document.querySelector('output[for='+id+']').value=$(id).value+(id==='zoom'?'%':'°');
 $('progress').value=Math.round(phase*100)+'%';$('time').value=Math.round(phase*1000);
 const legs=focus==='legs';
 for(const row of rows){
  const samples=row.map(c=>[c.model,clip,phase]);
  let pan;
  const base=legs?94:['rest','hover'].includes(clip)?186:208;
  if(legs){
   // Use one shared target per row so no individual camera masks a stance change.
   const center=new Vector3();
   for(const {model} of row){
    for(const side of ['L','R']){
     const ankle=model.jointPosition(clip,phase,'ankle'+side);
     center.add(ankle.lerp(model.jointPosition(clip,phase,'hip'+side),.22));
    }
   }
   pan=center.divideScalar(row.length*2);pan.y-=fieldFrame.centerY;
  }else if(!field())pan=framing(samples,yaw,pitch,base);
  const span=field()?fieldFrame.span:base*100/+$('zoom').value;
  for(const {model,canvas} of row)model.draw(canvas,clip,phase,yaw,pitch,span,{},pan);
 }
}
function tick(now){
 const elapsed=last?Math.min(100,now-last):0;
 last=now;
 if(!$('controls').disabled&&!document.hidden&&(playing||spin)){
  if(playing){
   const duration=rows[0][0].model.animations.find(a=>a.name===clip).duration;
   phase+=elapsed*.001*+$('speed').value/duration;
   if(phase>=1&&(clip==='accelerate'||clip==='brake')){
    phase=1;playback(false);
   }else phase%=1;
  }
  if(spin){
   rotation=(rotation+elapsed*.04)%360;
   $('yaw').value=rotation;
  }
  draw();
 }
 previewFrame(tick);
}
function failure(error){busy('조립 오류 · '+error.message);console.error(error)}
for(const item of units)button('units',item.name,item.id,item.accent);
for(const [n,title] of ['정면','45°','측면','135°','후면','225°','270°','315°'].entries())button('views',title,n*45);
bind('units',id=>{
 if(current===id)return;
 current=id;
 const url=new URL(location.href);url.searchParams.set('unit',id);history.replaceState(null,'',url);
 refresh().catch(failure);
});
bind('clips',motion);bind('focus',mode);
bind('views',v=>camera(v,field()?29:0));
$('spin').onclick=()=>rotate(!spin);
$('reset').onclick=()=>mode('full',true);
$('time').oninput=()=>{playback(false);phase=+$('time').value/1000;draw()};
$('play').onclick=()=>{if(phase===1)phase=0;playback(!playing)};
$('peak').onclick=()=>{playback(false);phase=rows[0][0].clips[clip]?.peak??.5;draw()};
$('jets').onchange=draw;
$('bare').onchange=()=>refresh().catch(failure);
$('variants').onchange=()=>{
 const url=new URL(location.href);
 url.searchParams.set('compare',$('variants').value);history.replaceState(null,'',url);
 refresh().catch(failure);
};
for(const id of ['yaw','pitch','zoom'])$(id).oninput=()=>{rotate(false);draw()};
try{
 renderer=new WebGLRenderer();
 $('stages').style.setProperty('--pixels',fieldFrame.size+'px');
 studio=await loadStudio();
 $('variants').value=query.get('compare')??(matchMedia('(max-width:650px)').matches?'CD':'ABCD');
 if(!$('variants').value)$('variants').value='ABCD';
 const initial=(id,key,fallback)=>Array.from($(id).children).find(b=>b.value===query.get(key))?.value??fallback;
 mode(initial('focus','view','full'));
 motion(initial('clips','clip','hover'));
 if(query.has('yaw')&&Number.isFinite(+query.get('yaw')))camera(+query.get('yaw'),field()?29:0);
 await refresh();previewFrame(tick);
}catch(e){failure(e)}
