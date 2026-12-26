import {armorTones,finishes,ceramic,simpleTones,applyBasic,basicColors,assign,repaint} from './paint-schemes.mjs';
import {paints,liveries} from './paint.mjs';
import {duos,patternRecipe,patternOf,defaultPattern} from './examples/patterns.mjs';

const labels={crimson:'주 장갑',steel:'보조 장갑',ivory:'강조',ion:'발광',ceramic:'공통 백색'};
const chosen=(button,yes)=>button.setAttribute('aria-pressed',String(yes));
function el(tag,parent,text,cls){
 const item=document.createElement(tag);
 if(text)item.textContent=text;
 if(cls)item.className=cls;
 parent.append(item);
 return item;
}
function button(parent,id,title,click){
 const b=el('button',parent,title);
 b.type='button';b.id=id;b.onclick=click;
 return b;
}
function strip(parent,colors){
 const row=el('span',parent,'','paint-strip');
 for(const key of simpleTones)el('i',row).style.background=colors[key];
}
function readPalettes(storeKey,special){
 const list=JSON.parse(localStorage.getItem(storeKey)??'[]');
 const valid=c=>typeof c==='string'&&/^#[a-f0-9]{6}$/i.test(c);
 if(!Array.isArray(list)||!list.every(p=>typeof p?.name==='string'&&p.name.length<=32&&
    typeof p.advanced==='boolean'&&paints.every(({id})=>valid(p.colors?.[id]))&&valid(special?p.mark?.color:p.mark)))
  throw Error('팔레트 데이터 오류');
 return list;
}
export function paintPanel({modify,swatch,editor,notice,example}){
 let advanced=false,region='chest',mirror=true;
 const drafts={Country:{},Special:{}};
 const panel=document.getElementById('colors');
 function palettes(recipe,custom,type){
  const state=drafts[type],special=type==='Special';
  const storeKey=special?'aegis-foundry:special:v1':'aegis-foundry:palettes:v1';
  const prefix=type.toLowerCase(),label=special?'기체 전용 도색':'국가별 팔레트';
  const box=el('div',panel,'','paint-block');
  const title=el('div',box,'','paint-heading');
  el('strong',title,label);
  el('span',title,'이 브라우저에 저장');
  if(special)el('span',box,'색상과 장갑별 배색, 문양을 함께 저장합니다.','paint-note');
  let saved;
  try{saved=readPalettes(storeKey,special)}catch{el('span',box,'저장한 도색을 읽을 수 없습니다.','paint-note');return}
  const line=el('div',box,'','country-row');
  const input=el('input',line);
  input.id=prefix+'Name';input.type='text';input.maxLength=32;input.placeholder=special?'기체명 또는 도색 이름':'국가명 또는 팔레트 이름';
  input.setAttribute('aria-label',input.placeholder);
  input.value=state.name??'';
  function persist(list,message,key=''){
   try{localStorage.setItem(storeKey,JSON.stringify(list))}
   catch{notice('브라우저 저장 공간을 확인하세요.',true);return}
   state.name='';state.selected=key;editor();notice(message);
  }
  const save=button(line,'save'+type,'저장',()=>{
   const key=input.value.trim();
   if(!key){input.focus();return}
   const list=latest();
   if(!list)return;
   const entry={name:key,advanced:advanced||custom,colors:recipe.colors,mark:special?recipe.mark:recipe.mark.color};
   if(special){entry.assignments=recipe.assignments;entry.panelStyle=recipe.panelStyle}
   const i=list.findIndex(p=>p.name===key);
   if(i!==-1&&!confirm('“'+key+'” 저장 내용을 현재 도색으로 바꿀까요?'))return;
   if(i===-1)list.push(entry);
   else list[i]=entry;
   persist(list,label+' 저장됨 · '+key,key);
  });
  function latest(){
   try{return readPalettes(storeKey,special)}catch{notice('저장한 도색을 읽을 수 없습니다.',true)}
  }
  input.oninput=()=>{
   state.name=input.value;save.disabled=!state.name.trim();
   save.textContent=saved.some(p=>p.name===state.name.trim())?'갱신':'저장';
  };
  input.oninput();
  input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();save.click()}};
  if(saved.length){
   const actions=el('div',box,'','country-row');
   const menu=el('select',actions);menu.id=prefix+'List';menu.setAttribute('aria-label','저장한 '+label);
   for(const p of saved)menu.add(new Option(p.name+(p.advanced?' · 고급':''),p.name,false,p.name===state.selected));
   const chip=el('div',box);
   menu.onchange=()=>{
    state.selected=menu.value;input.value=state.selected;input.oninput();
    chip.replaceChildren();strip(chip,saved[menu.selectedIndex].colors);
   };
   strip(chip,saved[menu.selectedIndex].colors);
   button(actions,'load'+type,'적용',()=>{
    const p=saved[menu.selectedIndex];
    state.selected=state.name=p.name;
    advanced=p.advanced;
    modify(r=>{
     r.colors={...p.colors};
     if(!special){r.mark.color=p.mark;return}
     r.mark={...p.mark};
     for(const key of ['assignments','panelStyle']){
      if(p[key]===undefined)delete r[key];
      else r[key]=structuredClone(p[key]);
     }
    });
   });
   button(actions,'delete'+type,'삭제',()=>{
    const list=latest();
    if(list&&confirm('“'+menu.value+'” 저장 내용을 삭제할까요?'))
     persist(list.filter(p=>p.name!==menu.value),label+' 삭제됨');
   });
  }
 }
 function armor(recipe,lib,regions){
  const box=el('div',panel,'','paint-block');
  const heading=el('div',box,'','paint-heading');
  el('strong',heading,'장갑별 색상 배정');
  const count=Object.keys(recipe.assignments??{}).length;
  button(heading,'clearPaint','배정 해제'+(count?' · '+count:''),()=>modify(r=>patternRecipe('01',r))).disabled=!count&&!recipe.panelStyle;
  const line=el('div',box,'','country-row');
  const menu=el('select',line);
  menu.id='paintRegion';menu.setAttribute('aria-label','도색 부위');
  for(const {id,label} of lib.slots){
   if(!regions[id])continue;
   const title=id==='weapon'?'무장':label;
   menu.add(new Option(title+(recipe.assignments?.[id]?'  •':''),id,false,id===region));
  }
  region=menu.value;
  menu.onchange=()=>{region=menu.value;editor()};
  const pair=/[LR]$/.test(region)?region.slice(0,-1)+(region.endsWith('L')?'R':'L'):null;
  if(regions[pair]){
   const label=el('label',line);
   const input=el('input',label);
   input.id='paintMirror';input.type='checkbox';input.checked=mirror;
   input.onchange=()=>{mirror=input.checked};
   label.append('좌우 함께');
  }
  for(const from of armorTones){
   if(!regions[region].has(from))continue;
   const row=el('div',box,'','paint-mapping');
   el('span',row,labels[from]+' 면');
   for(const to of finishes){
    const b=button(row,'map-'+from+'-'+to,'',()=>modify(r=>{
     assign(r,region,from,to);
     if(mirror&&regions[pair]?.has(from))assign(r,pair,from,to);
    }));
    b.title=labels[from]+' 면 → '+labels[to];b.setAttribute('aria-label',b.title);
    el('i',b).style.background=to==='ceramic'?ceramic:recipe.colors[to];
    chosen(b,(recipe.assignments?.[region]?.[from]??from)===to);
   }
  }
 }
 function render(recipe,lib,regions,manual){
  const row=el('label',panel,'','entry');
  el('span',row,'배색 패턴');
  const menu=el('select',row);menu.id='paintPattern';
  const current=patternOf(recipe);
  if(!current){
   menu.add(new Option(recipe.panelStyle?'F · 개별 배색':'개별 배색',''));
   menu.options[0].disabled=true;
  }
  for(const {id,name} of duos)menu.add(new Option(id+' · '+name+(id===defaultPattern?' (기본)':''),id,false,current===id));
  menu.add(new Option('기존 배치','01',false,current==='01'));
  menu.onchange=()=>modify(r=>patternRecipe(menu.value,r));
  const top=el('div',panel,'','paint-modes');
  for(const [on,label] of [[false,'기본 · 3색 + 발광'],[true,'고급 · 개별 도색']]){
   const b=button(top,on?'advancedPaint':'basicPaint',label,()=>{advanced=on;editor()});
   chosen(b,on===advanced);
  }
  const auto=basicColors(recipe.colors);
  const custom=recipe.mark.color!==auto.ivory||paints.some(({id})=>recipe.colors[id]!==auto[id]);
  if(advanced)manual();
  else{
   for(const key of simpleTones)swatch('colors','tone-'+key,labels[key],recipe.colors[key],
    (r,value)=>applyBasic(r,{...r.colors,[key]:value}));
   const info=el('div',panel,'','paint-note');
   el('span',info,custom?'기존 세부색 유지 중 · 색 변경 시 자동 배색':'프레임·관절은 짙은 회색, 부스터는 발광색, 문양은 강조색을 따릅니다.');
   if(custom)button(info,'syncPaint','자동 적용',()=>modify(r=>applyBasic(r,r.colors)));
  }
  if(example){
   const buttons=el('div',panel,'','paint-modes');
   button(buttons,'oldPaint','기존 도색',()=>modify(r=>{
    const base=example.original;
    r.colors={...base.colors};r.mark.color=base.mark.color;delete r.assignments;delete r.panelStyle;
   }));
   button(buttons,'newPaint','추천 도색',()=>modify(r=>repaint(example.id,r)));
  }
  armor(recipe,lib,regions);
  palettes(recipe,custom,'Special');
  palettes(recipe,custom,'Country');
  if(!advanced){
   const options=el('div',panel,'','swatches');
   for(const {id,label,colors} of liveries){
    const b=button(options,'preset-'+id,label,()=>modify(r=>applyBasic(r,colors)));
    strip(b,colors);
    chosen(b,simpleTones.every(k=>recipe.colors[k]===colors[k]));
   }
  }
  el('a',panel,'투톤 A–F 비교 ↗','paint-link').href='examples/patterns.html?set=duo';
  el('a',panel,'배색 패턴 8종 비교 ↗','paint-link').href='examples/patterns.html';
  el('a',panel,'시안 3종 도색 비교 ↗','paint-link').href='examples/index.html?paint=compare';
 }
 return {render,get advanced(){return advanced}};
}
