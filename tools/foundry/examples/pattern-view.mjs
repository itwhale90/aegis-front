import * as T from '../../../assets/three/three.module.min.js';
import {loadStudio} from '../design.mjs';
import {preview,framing} from '../preview.mjs';
import {lineup,recipeFor} from './lineup.mjs';
import {patterns as classic,duos,patternRecipe} from './patterns.mjs';

const $=id=>document.getElementById(id);
const query=new URLSearchParams(location.search);
const duo=query.get('set')==='duo',patterns=duo?duos:classic;
const units=lineup.map(item=>({...item}));
const entries=[],grid=$('grid'),detail=$('detail');
const angleButtons=[...$('angles').children];
let filter=lineup.find(r=>r.id===query.get('unit'))?.id??'all';
let compact=query.get('layout')==='compact',yaw=32,focus,revision=0;
let studio,renderer;
const pressed=(el,on)=>el.setAttribute('aria-pressed',String(on));
const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
function elem(tag,parent,cls,text){
 const el=document.createElement(tag);
 if(cls)el.className=cls;
 if(text)el.textContent=text;
 parent.append(el);return el;
}
function setup(){
 document.body.classList.toggle('duo',duo);
 $(duo?'duo':'classic').setAttribute('aria-current','page');
 if(duo){
  document.querySelector('h1').textContent='투톤 배색 비교';
  document.title='투톤 A–F · AEGIS FRONT';
  $('reference').add(new Option('02　균형 투톤형','02'));
  for(const item of units)item.references=classic.slice(0,2).map(p=>({item,p,canvas:document.createElement('canvas')}));
 }
 $('filter').firstElementChild.textContent='전체 '+patterns.length*units.length;
 for(const item of units){
  const b=elem('button',$('filter'),'',item.name);
  b.dataset.filter=item.id;b.style.setProperty('--tone',item.accent);
 }
 for(const [i,p] of patterns.entries()){
  const card=elem('article',grid);
  const label=elem('div',card,'label');
  elem('b',label,'',p.id);
  elem('h3',label,'',p.name);
  elem('span',label,'note',p.note);
  const row=elem('div',card,'units');
  $('choice').add(new Option(p.id+' '+p.name,p.id));
  if(p.id!=='01')$('reference').add(new Option(p.id+' '+p.name,p.id));
  for(const item of units){
   const button=elem('button',row,'unit');
   button.style.setProperty('--tone',item.accent);
   button.setAttribute('aria-label',item.name+' '+p.name+' 확대 비교');
   const canvas=elem('canvas',button);
   canvas.width=canvas.height=360;
   elem('span',button,'chip',item.name);
   const entry={item,p,canvas,button,i};
   entries.push(entry);
   button.disabled=true;
   button.onclick=()=>openDetail(entry);
  }
 }
 for(const b of $('filter').children)b.onclick=()=>{filter=b.dataset.filter;update()};
 for(const b of angleButtons)b.onclick=()=>{yaw=Number(b.dataset.yaw);update()};
 $('layout').onclick=()=>{compact=!compact;update()};
 $('pose').onchange=update;
 $('close').onclick=()=>detail.close();
 detail.onclick=e=>{
  if(e.target!==detail)return;
  const {left,right,top,bottom}=detail.getBoundingClientRect();
  if(e.clientX<left||e.clientX>right||e.clientY<top||e.clientY>bottom)detail.close();
 };
 $('choice').onchange=()=>openDetail(entries.find(row=>row.item===focus.item&&row.p.id===$('choice').value));
 $('reference').onchange=()=>openDetail(focus);
 const step=dir=>openDetail(entries.find(row=>row.item===focus.item&&row.i===(focus.i+dir+patterns.length)%patterns.length));
 $('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1);
 detail.onkeydown=e=>{
  if(e.target.tagName==='SELECT')return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();step(e.key==='ArrowLeft'?-1:1)}
 };
}
// One WebGL context for the contact sheet. Retain only canvas pixels between
// views. The same baked assembly and pixel shader are used in the workshop.
async function render(row,pose,angle){
 const key=pose+'-'+angle;
 if(row.view===key)return;
 const build=studio.build(patternRecipe(row.p.id,row.item.original));
 const model=await preview(renderer,build.bytes,build.palette,{resolution:360});
 try{
  const pitch=T.MathUtils.degToRad(9),a=T.MathUtils.degToRad(angle);
  const t=pose==='rest'?0:pose==='hover'?.25:build.clips[pose].peak??.5;
  const base=pose==='hover'||pose==='rest'?185:210;
  const pan=framing([[model,pose,t]],a,pitch,base);
  model.draw(row.canvas,pose,t,a,pitch,base,{},pan);
  row.view=key;
 }finally{model.dispose()}
}
function openDetail(row){
 focus=row;
 $('choice').value=row.p.id;
 $('title').textContent=row.item.name+' · '+row.item.role;
 $('chosen').textContent=row.p.id+'　'+row.p.name;
 $('edit').href='../index.html?example='+row.item.id+'&pattern='+row.p.id;
 const ref=$('reference').value;
 const original=entries.find(e=>e.item===row.item&&e.p.id===ref)??row.item.references.find(e=>e.p.id===ref);
 const pair=$('pair').querySelectorAll('canvas');
 [original,row].forEach((source,i)=>{
  const canvas=pair[i];canvas.width=canvas.height=source.canvas.width;
  canvas.getContext('2d').drawImage(source.canvas,0,0);
 });
 if(!detail.open)detail.showModal();
}
function update(){
 const single=filter!=='all';
 const url=new URL(location.href);
 if(single)url.searchParams.set('unit',filter);else url.searchParams.delete('unit');
 if(compact)url.searchParams.set('layout','compact');else url.searchParams.delete('layout');
 history.replaceState(null,'',url);
 url.searchParams.delete('set');$('classic').href=url.href;
 url.searchParams.set('set','duo');$('duo').href=url.href;
 grid.classList.toggle('single',single);
 grid.classList.toggle('compact',compact&&!single);
 $('layout').hidden=single;pressed($('layout'),compact);
 for(const b of $('filter').children)pressed(b,b.dataset.filter===filter);
 for(const b of angleButtons)pressed(b,Number(b.dataset.yaw)===yaw);
 for(const row of entries)row.button.hidden=single&&row.item.id!==filter;
 if(studio)draw().catch(fail);
}
async function draw(){
 const current=++revision,pose=$('pose').value,angle=yaw,single=filter!=='all';
 const visible=entries.filter(row=>!row.button.hidden);
 const queue=duo?visible.concat(units.filter(item=>!single||item.id===filter).flatMap(item=>item.references)):visible;
 grid.setAttribute('aria-busy','true');
 for(const row of visible)row.button.disabled=true;
 let n=0;
 for(const row of queue){
  if(row.view!==pose+'-'+angle){
   $('status').textContent=n<visible.length?'배색 불러오는 중　'+n+' / '+visible.length:'비교 원본 불러오는 중…';
   await frame();
   if(current!==revision)return;
   await render(row,pose,angle);
   if(current!==revision)return;
  }
  n++;
 }
 for(const row of visible)row.button.disabled=false;
 grid.setAttribute('aria-busy','false');
 $('status').textContent=patterns.length+'개 패턴　 /　 '+(single?visible[0].item.name:'제피르 · 베스퍼 · 매머드');
}
function fail(error){
 console.error(error);$('status').textContent='도색을 불러오지 못했습니다. '+error.message;
}
async function start(){
 setup();update();
 const [lib,recipes]=await Promise.all([loadStudio(),Promise.all(lineup.map(item=>recipeFor(item.id)))]);
 units.forEach((item,i)=>item.original=recipes[i]);
 renderer=new T.WebGLRenderer({alpha:true});studio=lib;
 await draw();
}
start().catch(fail);
