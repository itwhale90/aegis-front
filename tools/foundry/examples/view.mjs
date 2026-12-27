import {previewFrame,previewTime} from '../../../web/src/preview-frames.mjs';
import * as T from '../../../assets/three/three.module.min.js';
import {loadStudio} from '../design.mjs';
import {preview,framing} from '../preview.mjs';
import {repaint} from '../paint-schemes.mjs';
import {patternRecipe,defaultPattern} from './patterns.mjs';
import {lineup,recipeFor} from './lineup.mjs';

const $=id=>document.getElementById(id),rad=T.MathUtils.degToRad;
const modes=['compare','paintCompare','fleet','unarmed'];
const active=id=>$(id).getAttribute('aria-pressed')==='true';
const cards=[];
let lib,renderer,playing=true,last=0,peak=false;
function busy(value,message=''){
 $('controls').disabled=value;
 for(const id of modes)$(id).disabled=value;
 $('status').textContent=message;$('status').hidden=!message;
}
function failure(e){
 console.error(e);busy(true,e.message);
}
async function reference(item){
 const folder=new URL('../../../mechs/'+item.reference+'/',import.meta.url);
 const meta=await fetch(new URL('mech.json',folder)).then(r=>r.json());
 const res=await fetch(new URL(meta.model,folder));
 if(!res.ok)throw Error(meta.name+' 원본 로드 실패');
 const palette=item.reference==='05-regulus'?undefined:(await import(new URL('05-motion/palette.mjs',folder).href)).palette;
 const model=await preview(renderer,await res.arrayBuffer(),palette,{resolution:360});
 return {name:meta.name+' '+meta.version,model};
}
function card(item,recipe){
 const root=$('card').content.firstElementChild.cloneNode(true);
 const get=s=>root.querySelector(s);
 const body=lib.units.find(u=>u.id===recipe.frame);
 root.style.setProperty('--tone',item.accent);
 get('small').textContent=body.name+' / '+item.id.toUpperCase();
 get('h2').textContent=item.name;
 get('b').textContent=item.role;
 get('.old-edit').href='../index.html?example='+item.id+'&paint=original';
 get('.old-file').href=item.id+'.json';
 setSwatch(get('.old-accent'),recipe.colors,recipe.mark.color);
 const [before,after]=root.querySelectorAll('canvas');
 before.setAttribute('aria-label',item.name+' 비교 원본');
 after.setAttribute('aria-label',item.name);
 get('figure:last-child figcaption').textContent=item.name+' · '+lib.options(recipe,'weapon').find(o=>o.id===recipe.parts.weapon).label.split(' · ')[0];
 for(const [title,slots] of [['투구 · 흉갑',['head','chest']],['견갑 · 등',['shoulderL','shoulderR','back']],['전완 · 정강이',['forearmL','shin']]]){
  const dt=document.createElement('dt'),dd=document.createElement('dd');
  const names=slots.map(id=>lib.options(recipe,id).find(c=>c.id===recipe.parts[id]).label.replace(' 개량',''));
  dt.textContent=title;dd.textContent=names.length===3?[...new Set(names.slice(0,2))].join(' + ')+' / '+names[2]:names.join(' / ');
  get('dl').append(dt,dd);
 }
 $('cards').append(root);
 return {root,recipe,item,before,after,caption:get('figure:last-child figcaption').textContent};
}
function setSwatch(el,colors,mark){
 const {crimson,steel,ivory,ion,joint,mask,core}=colors;
 const values=[crimson,steel,ivory,ion];
 if(mark)values.push(joint,mask,core,mark);
 const labels=['주 장갑','보조 장갑','강조','발광','프레임','관절','부스터','문양'];
 const step=100/values.length;
 el.style.background='linear-gradient(100deg,'+values.map((c,i)=>c+' '+i*step+'% '+(i+1)*step+'%').join(',')+')';
 el.title=values.map((c,i)=>labels[i]+' '+c).join(' · ');
 el.setAttribute('role','img');el.setAttribute('aria-label',el.title);
}
async function assemble(r){
 const {bytes,palette,clips}=lib.build(r);
 const model=await preview(renderer,bytes,palette,{resolution:360});
 return {model,clips};
}
async function refresh(){
 busy(true,'기체 조립 중…');
 const compare=active('compare'),paint=active('paintCompare'),bare=active('unarmed'),fleet=active('fleet');
 $('cards').classList.toggle('painting',paint);
 $('motion').querySelector('[value=attack]').disabled=bare;
 if(bare&&$('motion').value==='attack'){$('motion').value='hover';peak=false}
 await Promise.all(cards.map(async row=>{
  const {root,recipe,item}=row;
  if(compare&&!row.original)row.original=await reference(item);
  if(paint&&row.original){row.original.model.dispose();row.original=null}
  root.querySelector('figure').hidden=!(compare||paint);
  root.querySelector('figcaption').textContent=paint?'기존 도색':row.original?.name??'';
  const key=[bare,fleet,paint].join('-');
  if(row.key===key)return;
  const r=paint?repaint(item.id,recipe):patternRecipe(defaultPattern,recipe);
  if(bare)r.parts.weapon='none';
  if(fleet){r.colors={...lib.liveries[0].colors};r.mark.color=r.colors.ivory}
  // The left model in paint mode is the unmodified example, not its donor.
  if(paint&&!row.baseline)row.baseline=await assemble(recipe);
  const next=await assemble(r);
  row.model?.dispose();
  if(!paint&&row.baseline){row.baseline.model.dispose();row.baseline=null}
  Object.assign(row,next,{key});
  const get=s=>root.querySelector(s);
  get('figure:last-child figcaption').textContent=paint?'신규 도색':bare?item.name+' · 비무장':row.caption;
  get('.old-accent').hidden=get('.old-links').hidden=!paint;
  get('.edit').href='../index.html?example='+item.id+(paint?'&paint=new':'');
  get('.edit').textContent=paint?'신규 도색 열기 ↗':'제작실에서 열기 ↗';
  const file=get('.file');
  file.textContent=paint?'신규 JSON ↓':'설계 JSON ↓';
  file.href='data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(r,null,2));
  file.download=item.id+(paint?'-new':'')+(fleet?'-velka':'')+(bare?'-unarmed':'')+'.json';
  setSwatch(get('.accent'),r.colors);
 }));
 busy(false);draw();
}
function draw(){
 if($('controls').disabled)return;
 const yaw=rad(+$('yaw').value),pitch=rad(8),key=$('motion').value;
 const base=key==='hover'||key==='rest'?182:205;
 const span=base*100/+$('zoom').value;
 for(const row of cards){
  const t=peak?row.clips[key]?.peak??0:+$('time').value/1000;
  const samples=[[row.model,key,t]];
  if(active('paintCompare'))samples.push([row.baseline.model,key,t]);
  if(active('compare'))samples.push([row.original.model,key==='attack'?row.item.attack:key,t]);
  const pan=framing(samples,yaw,pitch,base);
  samples.forEach(([model,clip,phase],i)=>model.draw(i?row.before:row.after,clip,phase,yaw,pitch,span,{},pan));
 }
 $('angle').value=$('yaw').value+'°';$('scale').value=$('zoom').value+'%';
 $('phase').value=peak?'핵심':Math.round($('time').value/10)+'%';
}
function play(on){
 playing=on;last=previewTime();
 $('play').textContent=on?'정지':'재생';
}
function tick(now){
 if(playing&&!$('controls').disabled&&now-last>40){
  const duration=Math.max(...cards.map(r=>r.clips[$('motion').value].duration));
  $('time').value=(+$('time').value+Math.min(now-last,120)/duration)%1000;
  last=now;draw();
 }
 previewFrame(tick);
}
for(const id of modes)$(id).onclick=()=>{
 $(id).setAttribute('aria-pressed',String(!active(id)));
 if(active(id)){
  if(id==='paintCompare'){
   for(const other of ['compare','fleet','unarmed'])$(other).setAttribute('aria-pressed','false');
  }else{
   $('paintCompare').setAttribute('aria-pressed','false');
   if(id!=='fleet')$(id==='unarmed'?'compare':'unarmed').setAttribute('aria-pressed','false');
  }
 }
 const url=new URL(location.href);
 if(active('paintCompare'))url.searchParams.set('paint','compare');
 else url.searchParams.delete('paint');
 history.replaceState(history.state,'',url);
 refresh().catch(failure);
};
$('play').onclick=()=>{peak=false;play(!playing)};
$('motion').onchange=()=>{
 const rest=$('motion').value==='rest';
 $('play').disabled=$('time').disabled=$('peak').disabled=rest;
 peak=false;$('time').value=0;play(!rest);draw();
};
$('peak').onclick=()=>{
 play(false);peak=true;
 $('time').value=1000*cards[0].clips[$('motion').value].peak;draw();
};
$('time').oninput=()=>{play(false);peak=false;draw()};
$('yaw').oninput=$('zoom').oninput=draw;
for(const b of document.querySelectorAll('[data-yaw]'))b.onclick=()=>{$('yaw').value=b.dataset.yaw;draw()};
async function start(){
 $('paintCompare').setAttribute('aria-pressed',String(new URLSearchParams(location.search).get('paint')==='compare'));
 busy(true,'기체 조립 중…');
 const [studio,recipes]=await Promise.all([loadStudio(),Promise.all(lineup.map(item=>recipeFor(item.id)))]);
 lib=studio;renderer=new T.WebGLRenderer({alpha:true});
 lineup.forEach((item,i)=>cards.push(card(item,recipes[i])));
 for(const canvas of document.querySelectorAll('canvas')){
  canvas.onpointerdown=e=>{
   canvas.setPointerCapture(e.pointerId);
   let x=e.clientX;
   canvas.onpointermove=event=>{
    $('yaw').value=(+$('yaw').value+event.clientX-x+540)%360-180;x=event.clientX;draw();
   };
  };
  canvas.onlostpointercapture=()=>canvas.onpointermove=null;
 }
 await refresh();previewFrame(tick);
}
start().catch(failure);
