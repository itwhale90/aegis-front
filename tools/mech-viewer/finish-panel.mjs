import {channels,emblems,finishDefaults} from '../../web/src/mechs/finish.mjs';
import {liveries} from '../../web/src/mechs/liveries.mjs';

const $=id=>document.getElementById('finish-'+id);
const controls=[
 ['scale','크기',.5,1.3,.01],['x','바깥쪽',-1,1,.01],['y','위쪽',-1,1,.01],['rotation','회전',-180,180,1]
];
const hex=c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c);
const pressed=(el,value)=>el.setAttribute('aria-pressed',String(value));

// Keep only one bit per pixel. A custom symbol uses the same shader as the
// built-in motifs, with independent paint and handedness on each shoulder.
async function readSymbol(file){
 if(file.type!=='image/png'||file.size>4*1024*1024)throw Error('4 MB 이하의 투명 PNG를 선택하세요.');
 const bitmap=await createImageBitmap(file);
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=32;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 const scale=32/Math.max(bitmap.width,bitmap.height);
 const w=bitmap.width*scale,h=bitmap.height*scale;
 ctx.imageSmoothingQuality='high';
 ctx.drawImage(bitmap,(32-w)/2,(32-h)/2,w,h);
 bitmap.close();
 const rgba=ctx.getImageData(0,0,32,32).data;
 const rows=Array(32).fill(0);
 let ink=0;
 for(let i=0;i<1024;i++)if(rgba[4*i+3]>=128){
  rows[i>>5]|=1<<(i&31);ink++;
 }
 if(!ink||ink>=Math.round(w)*Math.round(h))throw Error('문양과 투명한 여백이 모두 필요합니다.');
 return rows;
}
const validRows=rows=>Array.isArray(rows)&&rows.length===32&&rows.every(n=>n===(n|0));
function valid(data,base){
 return Object.keys(base.colors).every(k=>hex(data?.colors?.[k]))&&['L','R'].every(side=>{
  const mark=data?.marks?.[side];
  const custom=validRows(mark?.rows);
  return hex(mark?.color)&&(mark.rows===undefined||custom)&&
   (mark.id==='custom'?custom:emblems.some(e=>e.id===mark.id))&&controls.every(([k,,min,max])=>
   Number.isFinite(mark[k])&&mark[k]>=min&&mark[k]<=max);
 });
}

// The published gallery runs without the development workshop. Read its
// local colour swatches when available, without replacing insignia.
function palettes(base){
 const presets=liveries.map(({label,colors})=>({name:label,colors}));
 try{
  const saved=JSON.parse(localStorage.getItem('aegis-foundry:palettes:v1')??'[]');
  if(Array.isArray(saved))for(const p of saved){
   if(typeof p?.name==='string'&&Object.keys(presets[0].colors).every(k=>hex(p.colors?.[k])))presets.push(p);
  }
 }catch{/* Local storage may be disabled. */}
 const map=base.colors.crimson&&base.colors.steel?{}:{
  steel:'crimson',ivory:'steel',gold:'ivory',amber:'ion'
 };
 return presets.map(({name,colors})=>({name,colors:Object.fromEntries(
  Object.keys(base.colors).map(k=>[k,colors[map[k]??k]??base.colors[k]])
 )}));
}

export function finishPanel(id,update){
 const base=finishDefaults(id);
 if(!base)return;
 const key='aegis-front:finish:v1:'+id;
 const presets=palettes(base);
 const panel=$('panel'),toggle=$('toggle'),palette=$('palette'),side=$('side');
 let current=structuredClone(base),saved='',comparing=false;
 try{
  const data=JSON.parse(localStorage.getItem(key));
  if(valid(data,base)){
   current=data;
   saved=JSON.stringify(data);
  }
 }catch{/* Keep the original when stored data cannot be read. */}
 const status=message=>{$('status').textContent=message};
 function preview(original=false){
  comparing=original;
  pressed($('compare'),original);
  $('compare').textContent=original?'편집 보기':'원본 보기';
  $('save').disabled=original;
  const dirty=JSON.stringify(current)!==(saved||JSON.stringify(base));
  status(original?'원본을 보고 있습니다.':dirty?'저장 전 변경 사항':saved?'이 브라우저에 저장됨':'기체별로 이 브라우저에 저장');
  update(original?base:structuredClone(current));
 }
 function show(open){
  panel.hidden=!open;
  panel.closest('.compare').classList.toggle('editing',open);
  toggle.setAttribute('aria-expanded',String(open));
  toggle.textContent=open?'닫기':'도색';
  if(!open&&comparing)preview();
 }
 toggle.hidden=false;
 toggle.onclick=()=>show(panel.hidden);
 function tab(marks){
  pressed($('paint'),!marks);pressed($('emblems'),marks);
  $('colors').hidden=marks;$('marks').hidden=!marks;
  panel.querySelector('.finish-edit').scrollTop=0;
 }
 $('paint').onclick=()=>tab(false);
 $('emblems').onclick=()=>tab(true);
 $('compare').onclick=()=>preview(!comparing);
 $('save').onclick=()=>{
  try{
   const value=JSON.stringify(current);
   localStorage.setItem(key,value);
   saved=value;status('이 브라우저에 저장됨');
  }catch{status('브라우저 저장 공간을 확인하세요.')}
 };
 $('reset').onclick=()=>{
  current=structuredClone(base);
  side.value='both';syncMarks();syncColors();preview();
 };
 for(const [i,item] of presets.entries())palette.add(new Option(item.name,String(i)));
 palette.options[0].disabled=true;
 function syncColors(){
  const same=colors=>Object.keys(base.colors).every(k=>colors[k]===current.colors[k]);
  const index=presets.findIndex(item=>same(item.colors));
  palette.value=same(base.colors)?'base':index<0?'':String(index);
  for(const [k,c] of Object.entries(current.colors))if(Object.hasOwn(base.colors,k))$(k).value=c;
 }
 palette.onchange=()=>{
  current.colors={...(palette.value==='base'?base.colors:presets[palette.value].colors)};
  syncColors();preview();
 };
 for(const k of Object.keys(base.colors)){
  const label=document.createElement('label'),input=document.createElement('input');
  input.type='color';input.id='finish-'+k;
  input.oninput=()=>{current.colors[k]=input.value;palette.value='';preview()};
  const names=base.colors.crimson&&base.colors.steel?{steel:'보조 장갑',ivory:'장식 · 날'}:id==='18-rampart'?{amber:'열광'}:{};
  label.append(names[k]??channels[k]??k,input);$('swatches').append(label);
 }
 for(const {id:key,label} of emblems)$('mark').add(new Option(label,key));
 const customOption=new Option('내 문양','custom');
 $('mark').add(customOption);
 const mixedOption=new Option('좌우 다름','');
 mixedOption.disabled=true;mixedOption.hidden=true;$('mark').add(mixedOption);
 function changeMark(patch){
  for(const k of side.value==='both'?['L','R']:[side.value])Object.assign(current.marks[k],patch);
  syncMarks();preview();
 }
 for(const [key,label,min,max,step] of controls){
  const row=document.createElement('label'),input=document.createElement('input'),out=document.createElement('output');
  Object.assign(input,{type:'range',id:'finish-'+key,min,max,step});
  out.id=input.id+'-value';out.htmlFor.add(input.id);
  input.oninput=()=>changeMark({[key]:input.valueAsNumber});
  row.append(label,input,out);$('placement').append(row);
 }
 function syncMarks(){
  const mark=current.marks[side.value==='R'?'R':'L'];
  const mixed=k=>side.value==='both'&&current.marks.L[k]!==current.marks.R[k];
  customOption.hidden=customOption.disabled=side.value==='both'?
   !current.marks.L.rows||!current.marks.R.rows:!mark.rows;
  $('mark').value=mixed('id')?'':mark.id;
  $('mark-color').value=mark.color;
  $('mark-color').title=mixed('color')?'좌우 색상이 다릅니다. 변경하면 양쪽에 적용됩니다.':'문양 색상';
  const empty=mark.id==='none'&&!mixed('id');
  $('mark-color').disabled=$('center').disabled=empty;
  for(const [k] of controls){
   $(k).disabled=empty;$(k).value=mark[k];
   $(k+'-value').value=mixed(k)?'—':k==='rotation'?mark[k]+'°':Math.round(mark[k]*100)+'%';
  }
 }
 if(JSON.stringify(current.marks.L)!==JSON.stringify(current.marks.R))side.value='L';
 side.onchange=()=>syncMarks();
 $('import').onclick=()=>$('file').click();
 $('file').onchange=async e=>{
  const file=e.target.files[0];
  if(!file)return;
  e.target.value='';
  const target=side.value,atStart=current;
  try{
   const rows=await readSymbol(file);
   if(target===side.value&&atStart===current)changeMark({id:'custom',rows});
  }catch(err){status(err.name==='Error'?err.message:'PNG를 읽을 수 없습니다.')}
 };
 $('mark').onchange=()=>changeMark({id:$('mark').value});
 $('mark-color').oninput=()=>changeMark({color:$('mark-color').value});
 $('center').onclick=()=>changeMark({scale:1,x:0,y:0,rotation:0});
 syncColors();syncMarks();preview();
}
