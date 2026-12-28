import {gameSkin} from './game-skin.mjs';
import {assembleIssue,issueRoles} from './issue.mjs';
import {propulsionChoices} from './propulsion.mjs';
import {footChoices} from './feet.mjs';
import {shinChoices} from './shins.mjs';
import {thighChoices} from './thighs.mjs';
import {waistChoices} from './waists.mjs';
import {handChoices as handCatalogue} from './hand-choices.mjs';
import {armChoices} from './arms.mjs';
import {shoulderChoices} from './shoulders.mjs';
import {chestChoices} from './chests.mjs';
import {headChoices} from './heads.mjs';
import {previewFrame,cancelPreviewFrame,previewTime,previewActive} from '../../web/src/preview-frames.mjs';
import * as T from '../../assets/three/three.module.min.js';
import {preview,framing} from './preview.mjs';
import {fieldFrame} from '../../web/src/mechs/humanoid.mjs';
import {loadLibrary} from './core.mjs';
import {lineup,recipeFor} from './examples/lineup.mjs';
import {patterns,duos,patternRecipe,defaultPattern,patternOf} from './examples/patterns.mjs';
import {paintPanel} from './paint-panel.mjs';
import {repaint} from './paint-schemes.mjs';
import {markFor,editMark} from './paint.mjs';
import {bladeCenter,bladeSpan,cannonCenter,cannonSpan,requestedPose} from './roller-fx.mjs';
import {spectra} from './weapons/beam-blades.mjs';
import {addPartPicker} from './part-picker.mjs';
import {playBladeSound,stopBladeSound,bladeSoundPhase} from './blade-sound.mjs';

const $=id=>document.getElementById(id),rad=T.MathUtils.degToRad;
const search=new URLSearchParams(location.search),legacy=search.get('legacy')==='1';
const item=!legacy&&lineup.find(s=>s.id===search.get('example'));
const example=item&&{...item};
const pattern=example&&[...patterns,...duos].find(p=>p.id===search.get('pattern'));
const newPaint=example&&(pattern||search.get('paint')==='new');
const rawPaint=example&&search.get('paint')==='original';
const variant=pattern?':pattern:'+pattern.id:newPaint?':paint':rawPaint?':original':'';
const issue=!legacy&&!example&&search.get('issue');
const storage='aegis-foundry:recipe:'+(issue?'issue:'+issue:legacy?'v1':example?'v2:'+example.id+variant:'v2'),history=[];
const panel=paintPanel({modify,swatch,editor,notice,example});
let lib,renderer,original,assembled,unit,recipe,built,reference;
let playing=false,last=0,revision=0,animation;
const set=(id,value)=>$(id).textContent=value;
const pressed=(button,on)=>button.setAttribute('aria-pressed',String(on));
function notice(message,warn=false){
 set('status',message);$('status').classList.toggle('warn',warn);
}
const model=(bytes,palette,clips)=>preview(renderer,bytes,palette,{clips,jetsOn:()=>$('jets').checked,mini:()=>$('mini').checked});
function draw(){
 if(!assembled)return;
 const yaw=+$('yaw').value,pitch=+$('pitch').value,zoom=+$('zoom').value;
 const key=$('motion').value,t=+$('time').value/1000;
 const frame=unit.frames[$('focus').value];
 const cutting=!frame.focus&&built.clips?.[key]?.cuts;
 const air=!frame.focus&&built.clips?.airSpecial&&['boost','airSpecial','accelerate','brake'].includes(key);
 const flightSpan=recipe.parts?.weapon==='cannon'?236:recipe.parts?.weapon==='lance'?209:187;
 const base=air?flightSpan*(recipe.frame==='heavy'?1.12:1):cutting?bladeSpan:!frame.focus&&built.clips?.[key]?.muzzle?cannonSpan:frame.clipSpan?.[key]??frame.span;
 // SD comparisons always use the same scale, including weapon swaps.
 const size=!legacy||frame.focus?base:Math.max(base,original.fit(key,rad(pitch)),assembled.fit(key,rad(pitch)));
 const span=$('mini').checked?fieldFrame.span:size*100/zoom;
 const comparison=original.animations.some(a=>a.name===key)?key:({dash:'boost',rollingShot:'attack'})[key]??key;
 let pan;
 if(!legacy&&!frame.focus&&!$('mini').checked){
  // Same aim point for both shots. Per-frame bounds would follow the
  // barrel on recoil and leave the flash outside the side view.
  const burst=built.clips?.rollingShot&&['attack','rollingShot'].includes(key);
  pan=air?new T.Vector3(0,-3,recipe.parts.weapon==='cannon'?14:recipe.parts.weapon==='lance'?6:0):
   cutting?new T.Vector3(0,0,bladeCenter):
   built.clips?.beam?.muzzle?new T.Vector3(0,0,cannonCenter(key,built.clips.dash)):
   recipe.parts.weapon==='shield'&&key==='attack'?new T.Vector3(0,0,recipe.frame==='heavy'?40:34):
   burst?new T.Vector3(0,0,recipe.frame==='heavy'?38:30):
   framing([[original,comparison,t],[assembled,key,t]],rad(yaw),rad(pitch),built.clips?.dash?span:base);
 }
 const args=[key,t,rad(yaw),rad(pitch),span,frame,pan];
 if(!$('before').hidden)original.draw($('before'),comparison,...args.slice(1));
 assembled.draw($('after'),...args);
 set('angle',yaw+'°');set('tilt',pitch+'°');set('scale',zoom+'%');set('phase',Math.round(t*100)+'%');
}
function animate(now){
 if(!playing)return;
 if(now-last>(built.clips?.[$('motion').value]?.cuts?14:35)){
  const length=assembled.animations.find(a=>a.name===$('motion').value)?.duration??1;
  const phase=bladeSoundPhase();
  $('time').value=phase===null?(+$('time').value+Math.min(now-last,120)/length)%1000:phase*1000;
  last=now;draw();
 }
 animation=previewFrame(animate);
}
function syncSound(){
 const active=!!built?.clips?.[$('motion').value]?.cuts;
 $('bladeSfx').parentElement.hidden=!active;
 if(previewActive()&&active&&playing&&$('bladeSfx').checked)playBladeSound(+$('time').value/1000);
 else stopBladeSound();
}
$('bladeSfx').onchange=syncSound;
window.addEventListener('previewvisibilitychange',syncSound);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncSound()});
function play(on){
 if(on===playing)return;
 playing=on;set('play',playing?'정지':'재생');
 syncSound();
 if(playing){last=previewTime();animation=previewFrame(animate)}
 else cancelPreviewFrame(animation);
}
function home(){
 const pass=built?.clips?.[$('motion').value]?.cuts;
 $('yaw').value=pass?89:unit.frames.full.yaw;$('pitch').value=pass?5:unit.frames.full.pitch;$('zoom').value=100;
 $('focus').value='full';
 $('mini').checked=false;$('zoom').disabled=false;draw();
}
function selectClip(){
 play(false);$('time').value=0;
 syncSound();
 for(const id of ['play','time','peak'])$(id).disabled=$('motion').value==='rest';
 draw();
}
$('play').onclick=()=>play(!playing);
$('motion').onchange=()=>{selectClip();showKit()};
$('peak').onclick=()=>{
 play(false);$('time').value=1000*(unit.clips[$('motion').value]?.peak??.5);draw();
};
$('time').oninput=()=>{play(false);draw()};
$('home').onclick=home;
$('mini').onchange=()=>{
 $('zoom').disabled=$('mini').checked;
 if($('mini').checked)$('focus').value='full';
 draw();
};
$('focus').onchange=()=>{
 $('mini').checked=false;$('zoom').disabled=false;$('zoom').value=100;draw();
};
$('jets').onchange=$('yaw').oninput=$('pitch').oninput=$('zoom').oninput=draw;
for(const button of document.querySelectorAll('[data-yaw]')){
 button.onclick=()=>{$('yaw').value=button.dataset.yaw;$('pitch').value=6;draw()};
}
for(const canvas of document.querySelectorAll('canvas')){
 canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);
  let x=e.clientX,y=e.clientY;
  canvas.onpointermove=e=>{
   $('yaw').value=((+$('yaw').value+e.clientX-x+540)%360)-180;
   $('pitch').value=+$('pitch').value+e.clientY-y;
   x=e.clientX;y=e.clientY;draw();
  };
 };
 canvas.onlostpointercapture=()=>canvas.onpointermove=null;
}
$('art').onclick=()=>{
 $('drawing').hidden=!$('drawing').hidden;$('before').hidden=!$('drawing').hidden;
 pressed($('art'),$('before').hidden);draw();
};

const tabs=['parts','colors','mark'];
for(const tab of $('tabs').children)tab.onclick=()=>{
 for(const id of tabs)$(id).hidden=id!==tab.dataset.tab;
 for(const b of $('tabs').children)pressed(b,b===tab);
 $('editScroll').scrollTop=0;
};
function entry(section,label,control){
 const row=document.createElement('label'),name=document.createElement('span');
 row.className='entry';name.textContent=label;
 row.append(name,control);$(section).append(row);return row;
}
function select(section,id,label,list,value,onChange){
 if(!legacy&&/^(common-grips|part-hand[LR])$/.test(id))list=handCatalogue(list,value);
 if(!legacy&&/^part-(arms|upper[LR]|forearm[LR])$/.test(id))list=armChoices(list,value,id.slice(5));
 if(!legacy&&/^part-shoulder[sLR]$/.test(id))list=shoulderChoices(list,value);
 if(!legacy&&/^part-(back|jets)$/.test(id))list=propulsionChoices(id.slice(5),list,value);
 if(!legacy&&id==='part-feet')list=footChoices(list,value);
 if(!legacy&&id==='part-shin')list=shinChoices(list,value);
 if(!legacy&&id==='part-thigh')list=thighChoices(list,value);
 if(!legacy&&id==='part-waist')list=waistChoices(list,value);
 if(!legacy&&id==='part-chest')list=chestChoices(list,value);
 if(!legacy&&id==='part-head')list=headChoices(list,value);
 const input=document.createElement('select');input.id=id;
 for(const choice of list){
  const option=new Option(choice.label,choice.id,false,choice.id===value);
  if(choice.disabled){option.disabled=true;option.title=choice.disabled;if(choice.id)option.text+=' · 호환 불가'}
  input.add(option);
 }
 input.onchange=()=>modify(r=>onChange(r,input.value));
 const row=entry(section,label,input);
 if(!legacy&&(id.startsWith('part-')||id==='common-grips')){
  const key=id==='common-grips'?'handL':id.slice(5);
  const members=lib.groups.find(g=>g.id===key)?.members??[key];
  addPartPicker({input,label,list,members,renderer,build:value=>{
   const r=structuredClone(recipe);
   const next=onChange(r,value)??r;
   if(members.some(s=>s.startsWith('hand'))&&next.parts.weapon==='claws')next.parts.weapon='none';
   return lib.build(next,{merge:false});
  }});
 }
 return row;
}
function swatch(section,id,label,value,onChange){
 const picker=document.createElement('input');picker.type='color';picker.value=value;picker.id=id;
 const hex=document.createElement('code');hex.textContent=value.toUpperCase();
 entry(section,label,picker).append(hex);
 picker.oninput=()=>hex.textContent=picker.value.toUpperCase();
 picker.onchange=()=>modify(r=>onChange(r,picker.value));
}
async function modify(change){
 try{
  const r=structuredClone(recipe);
  await apply(change(r)??r);
 }catch(error){editor();notice(error.message,true)}
}
$('mirror').onchange=editor;
$('detail').onchange=editor;
function slotLabels(ids){
 const labels=ids.map(id=>{
  const {label}=lib.slots.find(s=>s.id===id);
  const opposite=id.slice(0,-1)+(id.endsWith('L')?'R':'L');
  return ids.includes(opposite)?label.replace(/ [LR]$/,''):label;
 });
 return [...new Set(labels)].join(', ');
}
let kitChoices=[];
function setupKits(){
 $('kits').replaceChildren();
 if(!legacy){
  $('general').hidden=false;
  $('plain').hidden=false;
  $('plain').onclick=()=>modify(r=>lib.equip(patternRecipe(defaultPattern,unit.recipe),'weapon',r.parts.weapon));
  $('roenFinish').onclick=()=>modify(lib.roenFinish);
  $('roenFinish').title='장착한 부품은 유지하고 D06 도색과 양쪽 국장판 적용';
  $('shoulderPlates').replaceChildren(...lib.shoulders.map(({key,label})=>{
   const b=document.createElement('button');
   b.textContent=label;b.dataset.plate=key;
   b.onclick=()=>modify(r=>{
    editMark(r.mark,'both',{mode:'plate'});
    return lib.equipGroup(r,'shoulders',key);
   });
   return b;
  }));
  for(const {id,key,label} of lib.rollers){
   $(id).title=label;
   $(id).onclick=()=>modify(r=>lib.equipGroup(r,'legs',key));
  }
  $('sections').replaceChildren(...lib.generalSections.map(({id,label})=>{
   const button=document.createElement('button');
   button.dataset.section=id;
   button.textContent=label;
   button.title='헤론 D06 · '+label+' 장착';
   button.onclick=()=>modify(r=>lib.generalPart(r,id));
   return button;
  }));
 }
 kitChoices=lib.kits.map(({id,name,key})=>{
  // Only the legacy workshop limits sockets by equipped weapon.
  const {parts}=lib.applyKit(unit.recipe,id);
  const slots=Object.keys(parts).filter(s=>parts[s]===key);
  const button=document.createElement('button');
  button.dataset.kit=id;
  if(id==='falcon')button.id='falcon';
  button.textContent=name;
  button.disabled=!slots.length;
  button.title=name+' · '+(slots.length?slotLabels(slots):'호환 부품 없음');
  button.onclick=()=>{
   if(button.getAttribute('aria-pressed')!=='true')modify(r=>lib.applyKit(r,id));
  };
  $('kits').append(button);
  return {button,id,name,key,slots};
 });
}
function showKit(){
 if(!legacy){
  const plate=lib.shoulders.find(({key})=>['L','R'].every(s=>recipe.parts['shoulder'+s]===key));
  const mounted=['L','R'].every(side=>markFor(recipe.mark,side).mode==='plate');
  for(const b of $('shoulderPlates').children)pressed(b,mounted&&b.dataset.plate===plate?.key);
  const lower=lib.groupChoices(recipe,'legs').current;
  for(const {id,key} of lib.rollers)pressed($(id),lower===key);
  for(const [i,{members}] of lib.generalSections.entries()){
   const button=$('sections').children[i];
   button.disabled=members.every(id=>recipe.parts[id]===lib.generalKey);
   pressed(button,button.disabled);
  }
 }
 let active,partial=false;
 for(const kit of kitChoices){
  const {button,key,slots}=kit;
  const count=slots.filter(s=>recipe.parts[s]===key).length;
  const complete=count>0&&count===slots.length;
  pressed(button,complete);
  if(complete)active=kit;
  if(count)partial=true;
 }
 set('kitName',active?active.name+' · '+active.slots.length+'개 장착':partial?'개별 조합':'호환 부품 일괄 장착');
 // Carry coherent regional kit choices over to the SD-02 comparison.
 // A one-sided combination still belongs to this recipe only.
 const query=new URLSearchParams();
 if(!legacy){
  query.set('frame',recipe.frame);
  query.set('weapon',recipe.parts.weapon);
  const pose=$('motion').value;
  if(recipe.parts.weapon==='blades')query.set('spectrum',recipe.spectrum??'roen');
  if(["sniper","missiles"].includes(recipe.parts.weapon)||recipe.parts.weapon==='shield'||recipe.parts.weapon==='blades'||(built.clips?.rollingShot&&['attack','rollingShot'].includes(pose))||built.clips?.[pose]?.muzzle)query.set('pose',pose);
 }
 const family=members=>kitChoices.find(k=>members.every(m=>recipe.parts[m]===k.key));
 const upper=active??family(['head','chest','shoulderL','shoulderR']);
 if(upper)query.set('kit',upper.id);
 if(!active)for(const group of lib.groups.filter(g=>['arms','legs'].includes(g.id))){
  const part=family(group.members);
  if(part!==upper)query.set(group.id,part?.id??'');
 }
 // A D06 section spans several old controls. Preserve even asymmetric
 // assemblies and custom paint in the local fragment, not on the server.
 const mixed=!legacy&&Object.values(recipe.parts).some(key=>key.startsWith('heron-d@'))&&
  JSON.stringify(recipe)!==JSON.stringify(lib.general(recipe.frame,recipe.parts.weapon));
 $('frames').href='frames/index.html'+(query.size?'?'+query:'')+
  (mixed?'#design='+encodeURIComponent(JSON.stringify(recipe)):'');
}
function groupedSlots(){
 const fixed=[];
 for(const {id} of lib.groups){
  if(!legacy&&id==='weapon')continue;
  const group=lib.groupChoices(recipe,id);
  const {members,choices,current,label}=group;
  if(!current)choices.unshift({id:'',label:'개별 조합'});
  const row=select('slots','part-'+id,label,choices,current,(r,value)=>lib.equipGroup(r,id,value));
  if(!current)row.querySelector('option').disabled=true;
  row.classList.toggle('changed',members.some(s=>recipe.parts[s]!==reference.parts[s]));
  fixed.push(...group.fixed);
 }
 if(fixed.length){
  $('locks').hidden=false;
  set('locks','무장 전용 부품 유지 · '+slotLabels(fixed));
 }
}
function editor(){
 showKit();
 for(const id of ['slots','colors','mark'])$(id).replaceChildren();
 const detail=$('detail').checked;
 $('pairing').hidden=!detail;
 $('locks').hidden=true;
 if(!legacy){
  $('armory').replaceChildren();
  select('armory','part-weapon','무장 · 동작',lib.options(recipe,'weapon'),recipe.parts.weapon,(r,v)=>lib.equip(r,'weapon',v));
  const grades=[{id:'regular',label:recipe.frame==='heavy'?'일반기 · C':'일반기 · A'},{id:'elite',label:recipe.frame==='heavy'?'정예기 · C':'정예기 · B'},{id:'heavy',label:'중장갑기 · C'}];
  if(!recipe.handGrade)grades.unshift({id:'',label:'직접 지정',disabled:'양손 · 파지에서 변경'});
  select('armory','hand-grade',recipe.frame==='heavy'&&recipe.handGrade?'기체 등급 · 중장 C 우선':'기체 등급',grades,recipe.handGrade??'',(r,v)=>lib.autoHands(r,v));
  const handChoices=lib.options(recipe,'handL').filter(o=>lib.options(recipe,'handR').some(v=>v.id===o.id));
  const paired=recipe.parts.handL===recipe.parts.handR?recipe.parts.handL:'';
  if(recipe.handGrade)handChoices.unshift({id:'auto',label:'자동 · '+handChoices.find(c=>c.id===paired).label});
  if(!paired)handChoices.unshift({id:'',label:'좌우 개별 조합',disabled:'상세 부품에서 변경'});
  select('armory','common-grips','양손 · 파지',handChoices,recipe.handGrade?'auto':paired,
   (r,v)=>lib.equip(lib.equip(r,'handL',v),'handR',v));
  if(recipe.parts.weapon==='blades')select('armory','bladeSpectrum','광선 발광색',spectra,recipe.spectrum??'roen',(r,v)=>{r.spectrum=v});
  if(built.hide.length){
   $('locks').hidden=false;
   set('locks','클로 착용 중에는 전용 손이 보입니다. 선택한 손은 무장 변경 시 복원됩니다.');
  }
 }
 const linked=$('mirror').checked;
 if(!detail)groupedSlots();
 else for(const slot of lib.slots){
  const id=slot.id;
  if(!legacy&&id==='weapon')continue;
  const opposite=id.slice(0,-1)+(id.endsWith('L')?'R':'L');
  const pair=linked&&/[LR]$/.test(id)&&lib.slots.some(s=>s.id===opposite);
  const same=pair&&recipe.parts[id]===recipe.parts[opposite];
  if(same&&id.endsWith('R'))continue;
  const otherOptions=pair&&lib.options(recipe,opposite);
  const options=lib.options(recipe,id).map(choice=>{
   if(!pair)return choice;
   const other=otherOptions.find(o=>o.id===choice.id);
   return {...choice,disabled:choice.disabled||(!other?'반대편 부품 없음':other.disabled)};
  });
  const row=select('slots','part-'+id,same?slot.label.replace(/ L$/,''):slot.label,options,recipe.parts[id],(r,value)=>{
   let next=lib.equip(r,id,value);
   if(pair)next=lib.equip(next,opposite,value);
   return next;
  });
  row.classList.toggle('changed',reference.parts[id]!==recipe.parts[id]);
 }
 if(legacy)manualPaint();
 else panel.render(recipe,lib,built.regions,manualPaint);
 markEditor();
}
function manualPaint(){
 const swatches=document.createElement('div');swatches.className='swatches';$('colors').append(swatches);
 for(const preset of lib.liveries){
  const button=document.createElement('button'),chip=document.createElement('i');
  button.textContent=preset.label;
  const colors=Object.values(preset.colors);
  chip.style.background='linear-gradient(105deg,'+colors.map((c,i)=>c+' '+100*i/colors.length+'% '+100*(i+1)/colors.length+'%').join(',')+')';
  button.append(chip);swatches.append(button);
  pressed(button,lib.paints.every(({id})=>recipe.colors[id]===preset.colors[id]));
  button.onclick=()=>modify(r=>{r.colors={...preset.colors}});
 }
 for(const {id,label} of lib.paints)swatch('colors','tone-'+id,label,recipe.colors[id],(r,v)=>{r.colors[id]=v});
}
function markEditor(){
 if(!legacy)return armorMarkEditor();
 select('mark','markId','어깨 문양',lib.marks,recipe.mark.id,(r,v)=>{r.mark.id=v});
 select('mark','side','위치',[{id:'both',label:'양쪽'},{id:'L',label:'왼쪽 · L'},{id:'R',label:'오른쪽 · R'}],recipe.mark.side,(r,v)=>{r.mark.side=v});
 swatch('mark','markColor','색상',recipe.mark.color,(r,v)=>{r.mark.color=v});
 const size=document.createElement('input'),percent=document.createElement('output');
 size.id='markScale';size.type='range';size.min=60;size.max=115;size.step=5;size.value=recipe.mark.scale*100;
 entry('mark','크기',size).append(percent);
 size.oninput=()=>percent.textContent=size.value+'%';size.oninput();
 size.onchange=()=>modify(r=>{r.mark.scale=size.value/100});
 for(const id of ['side','markColor','markScale'])$(id).disabled=recipe.mark.id==='none';
}

// Navigation never changes the model or the undo stack. Each pair remembers
// its own side, even when a single shield temporarily replaces both shields.
let markTarget='shoulder';
const markSides={shoulder:'both',shield:'both'};
function markNavigation(id,label,items,value,onSwitch){
 const input=document.createElement('select');
 input.id=id;
 for(const [key,text] of items)input.add(new Option(text,key,false,key===value));
 entry('mark',label,input);
 input.onchange=()=>{
  onSwitch(input.value);
  $('mark').replaceChildren();armorMarkEditor();$(id).focus({preventScroll:true});
 };
}
function nationGallery(selected,choose){
 const symbols=lib.marks.filter(m=>m.nation&&m.paths);
 if(!symbols.length)return;
 const gallery=document.createElement('div');
 gallery.className='nation-gallery';
 gallery.setAttribute('role','group');gallery.setAttribute('aria-label','국가별 문양');
 for(const [nation,items] of Object.entries(Object.groupBy(symbols,m=>m.nation))){
  const group=document.createElement('div'),heading=document.createElement('span');
  group.className='nation-group';heading.textContent=nation;group.append(heading);
  if(items.length>2)group.classList.add('wide');
  for(const {id,label,paths,code,short} of items){
   const button=document.createElement('button');
   button.type='button';button.dataset.emblem=id;
   if(code)button.dataset.code=code;
   button.title=nation+' · '+label;button.setAttribute('aria-label',button.title);
   pressed(button,selected===id);
   const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
   svg.setAttribute('viewBox','0 0 32 32');svg.setAttribute('aria-hidden','true');
   const path=document.createElementNS(svg.namespaceURI,'path');
   path.setAttribute('fill-rule','evenodd');
   path.setAttribute('d',paths.map(points=>'M'+points.map(pt=>pt.join(',')).join('L')+'Z').join(''));
   svg.append(path);
   button.append(svg,short??label);
   button.onclick=()=>{if(selected!==id)choose(id)};
   group.append(button);
  }
  gallery.append(group);
 }
 $('mark').append(gallery);
}
function armorMarkEditor(){
 const section=$('mark'),weapon=recipe.parts.weapon;
 const targets={shoulder:'어깨',chest:'가슴',shield:'방패'};
 markNavigation('markTarget','적용 부위',Object.entries(targets),markTarget,v=>markTarget=v);
 if(markTarget==='shield'&&weapon!=='shield'&&weapon!=='twinShields'){
  const note=document.createElement('div'),actions=document.createElement('div');
  note.className='paint-note';note.textContent='방패를 장착하면 문양을 넣을 수 있습니다.';
  actions.className='paint-modes';
  for(const [id,label] of [['shield','공용 돌격 방패 장착'],['twinShields','램파트 쌍방패 장착']]){
   const button=document.createElement('button');
   button.type='button';button.dataset.equip=id;button.textContent=label;
   button.onclick=()=>modify(r=>lib.equip(r,'weapon',id));
   actions.append(button);
  }
  section.append(note,actions);return;
 }
 const paired=markTarget==='shoulder'||(markTarget==='shield'&&weapon==='twinShields');
 if(paired)markNavigation('side','정면 기준',[['both','좌우 함께'],['L','왼쪽 · L'],['R','오른쪽 · R']],
  markSides[markTarget],v=>markSides[markTarget]=v);
 const side=paired?markSides[markTarget]:null;
 const keyFor=s=>markTarget==='shield'?'shield'+(s==='both'?'Both':s):s;
 const markSide=paired?keyFor(side):markTarget;
 const active=markFor(recipe.mark,side==='both'?keyFor('L'):markSide);
 const other=side==='both'?markFor(recipe.mark,keyFor('R')):null;
 const mixed=key=>other&&active[key]!==other[key];
 const empty=active.id==='none'&&!mixed('id');
 function choice(id,label,key,items){
  const row=select('mark',id,label,items,active[key],(r,v)=>editMark(r.mark,markSide,{[key]:v}));
  const input=$(id);
  if(mixed(key)){
   const option=new Option('좌우 다름','',false,true);
   option.disabled=true;input.add(option,0);input.value='';
   row.classList.add('changed');
  }
 }
 choice('markId',targets[markTarget]+' 문양','id',lib.marks.map(m=>m.nation?{...m,label:m.nation+' · '+m.label}:m));
 nationGallery(mixed('id')?null:active.id,id=>modify(r=>editMark(r.mark,markSide,{id})));
 choice('markMode','적용 방식','mode',[
  {id:'surface',label:'장갑에 직접 도색'},{id:'plate',label:'문양판'}
 ]);
 const mesh='Insignia_'+(side==='both'?keyFor('L'):markSide);
 const ink=built.palette.badge[built.palette.badgeMeshes.indexOf(mesh)];
 const color=active.color??(ink==null?recipe.mark.color:'#'+ink.toString(16).padStart(6,'0'));
 swatch('mark','markColor','문양색',color,(r,v)=>editMark(r.mark,markSide,{color:v}));
 const picker=$('markColor'),hex=picker.nextElementSibling;
 if(mixed('color'))hex.textContent='좌우 다름';
 const link=document.createElement('button'),colorRow=document.createElement('div');
 link.type='button';link.id='markLink';
 link.textContent=markTarget!=='shoulder'?'자동 대비':markSide==='both'?'강조색 복원':'공용색 복원';
 if(markTarget!=='shoulder')pressed(link,!active.color&&!mixed('color'));
 link.onclick=()=>modify(r=>{
  if(markSide==='both')r.mark.color=r.colors.ivory;
  editMark(r.mark,markSide,{color:null});
 });
 colorRow.className='mark-color-row';
 colorRow.append(picker.parentElement,link);section.append(colorRow);
 const controls=document.createElement('div');controls.className='paint-heading';
 const reset=document.createElement('button');
 reset.type='button';reset.id='markReset';reset.textContent='위치 초기화';
 reset.onclick=()=>modify(r=>editMark(r.mark,markSide,{x:0,y:0,rotation:0,scale:1}));
 controls.append('문양 배치',reset);section.append(controls);
 function slider(id,label,key,min,max,step,factor,suffix){
  const input=document.createElement('input'),value=document.createElement('output');
  Object.assign(input,{id,type:'range',min,max,step,value:Math.round(active[key]*factor)});
  value.htmlFor.add(id);
  entry('mark',label,input).append(value);
  input.oninput=()=>value.textContent=input.value+suffix;
  if(mixed(key))value.textContent='다름';
  else input.oninput();
  input.onchange=()=>modify(r=>editMark(r.mark,markSide,{[key]:input.valueAsNumber/factor}));
 }
 slider('markX',paired?'안쪽 ↔ 바깥':'왼쪽 ↔ 오른쪽','x',-100,100,1,100,'%');
 slider('markY','아래 ↔ 위','y',-100,100,1,100,'%');
 slider('markRotation','각도','rotation',-180,180,1,1,'°');
 slider('markScale','크기','scale',60,115,5,100,'%');
 for(const control of section.querySelectorAll('input,#markLink,#markReset,#markMode'))control.disabled=empty;
}

function busy(yes){
 $('labOpen').disabled=yes||legacy||!recipe;
 $('armory').disabled=yes;
 for(const id of ['open','save','export','reset','edit'])$(id).disabled=yes;
 for(const button of $('units').children)button.disabled=yes;
 $('undo').disabled=yes||!history.length;
}
async function apply(next,record=true){
 const migrated=!legacy&&next?.schema===1;
 if(migrated)next=lib.fromLegacy(next);
 const ref=lib.units.find(x=>x.id===(legacy?next?.base:next?.frame));
 if(!ref)throw Error('등록된 기체의 설계 파일을 선택하세요.');
 const ticket=++revision;
 busy(true);
 let fresh,base;
 try{
  const result=lib.build(next);
  const startDash=!!result.clips?.dash&&!built?.clips?.dash;
  const switchUnit=unit!==ref||!!result.clips?.dash!==!!built?.clips?.dash||(!legacy&&next.parts.weapon!==recipe?.parts.weapon)||
   (newPaint&&JSON.stringify(next.parts)!==JSON.stringify(recipe.parts));
  const first=!unit,previous=$('motion').value;
  const bareDash=built?.clips?.dash&&recipe.parts.weapon==='none'&&+$('zoom').value===137;
  fresh=await model(result.bytes,result.palette,result.clips);
  if(switchUnit){
   if(legacy)base=await model(ref.bytes,lib.basePalette);
   else{
    const source=lib.build(issue?assembleIssue(lib,issue):newPaint?{...example.original,frame:next.frame,parts:next.parts}:
     lib.general(ref.id,next.parts.weapon));
    base=await model(source.bytes,source.palette,source.clips);
    ref.clips=result.clips;
   }
  }
  if(ticket!==revision){fresh.dispose();base?.dispose();return}
  if(record&&recipe){
   history.push(recipe);
   if(history.length>40)history.shift();
  }
  recipe=structuredClone(next);
  built=result;
  assembled?.dispose();assembled=fresh;
  if(switchUnit){
   original?.dispose();original=base;unit=ref;
   setupKits();
   for(const button of $('units').children)pressed(button,button.dataset.base===unit.id);
   set('origin',issue?'표준 사양':newPaint?'기존 도색':unit.name+(legacy?' '+unit.version:' · D06 일반형'));
   if(legacy)$('drawing').src=unit.art;
   set('role',issue?issueRoles.find(r=>r.id===issue.split('/')[1]).label:legacy?unit.role:lib.options(next,'weapon').find(w=>w.id===next.parts.weapon).label);
   set('sourceCount',original.count+' meshes');
   const rifle=!legacy&&next.parts.weapon==='rifle';
   const roller=!!result.clips?.dash;
   const heavy=!!unit.clips.beam?.muzzle;
   $('jets').parentElement.lastChild.textContent=roller||heavy||result.clips?.attack?.cuts||unit.clips.rollingShot||next.parts.weapon==='shield'?'효과':'분사';
   const grip=heavy?' · 양손 중포':unit.clips.rollingShot?' · 정지 B / 이동 C':rifle?' · 소총 B → C':'';
   set('chassis',issue?unit.name+' · '+(roller?'롤러 대시':'부유'):unit.frame+' 프레임'+(legacy?'':' · C 중장갑 대기'+(roller?' · 롤러 대시':' · B+D+B 부유 / C 도약'))+grip);
   const motions=fresh.animations.map(a=>a.name).filter(name=>name!=='rollingShot');
   if(unit.clips.rollingShot)motions.splice(motions.indexOf('attack')+1,0,'rollingShot');
   $('motion').replaceChildren(new Option('중립','rest'),...motions.map(name=>new Option(unit.clips[name]?.label??name,name)));
   $('view').disabled=false;
   const pose=first&&!legacy&&requestedPose(search,unit.clips);
   if(startDash||pose){
    $('motion').value=pose||'dash';selectClip();home();
    if(roller){
     if(!built.clips[$('motion').value]?.cuts)$('yaw').value=$('motion').value==='dash'?62:44;
     $('zoom').value=({none:137,missiles:86,sniper:88,lance:76,cannon:94,spire:90})[next.parts.weapon]??100;
    }
    if(search.has('yaw')&&Number.isFinite(+search.get('yaw')))$('yaw').value=search.get('yaw');
    play($('motion').value!=='rest');
   }else if(legacy||first){
    $('motion').value='hover';selectClip();home();
   }else if(previous==='rest'||Object.hasOwn(unit.clips,previous)){
    $('motion').value=previous;
    if(heavy&&bareDash)$('zoom').value=94;
   }else{
    $('motion').value='hover';selectClip();
   }
  }
  syncSound();
  set('stats',result.parts+' → '+result.meshes+' meshes');
  if(newPaint){
   const choices=[...duos,...patterns];
   const id=patternOf(recipe,choices);
   const current=choices.find(p=>p.id===id);
   set('resultLabel',current?current.id+' · '+current.name:'편집 도색');
  }
  reference=legacy?unit.recipe:lib.general(unit.id,next.parts.weapon);
  const modified=lib.slots.filter(s=>reference.parts[s.id]!==recipe.parts[s.id]).length;
  set('modelTag',modified?'+'+modified+' PARTS':'GLB');
  const scroll=$('editScroll').scrollTop;
  editor();$('editScroll').scrollTop=scroll;draw();
  try{
   localStorage.setItem(storage,JSON.stringify(recipe));
   notice(migrated?'SD-02로 변환됨':'로컬 저장됨');
  }catch{notice('로컬 저장 불가',true)}
 }finally{if(ticket===revision)busy(false)}
}
function error(e){
 notice(e.message||'설계 파일을 확인하세요.',true);
}
function download(content,type,extension){
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([content],{type}));
 a.download=unit.id+'-'+(legacy?'':recipe.parts.weapon+'-')+'assembly.'+extension;
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
$('export').onclick=()=>{
 if($('format').value==='game'){
  const bytes=gameSkin(built.bytes);
  download(bytes,'model/gltf-binary','game.glb');
  return;
 }
 const alpha=$('format').value==='alpha';
 const output=alpha?lib.build(recipe,{merge:false}):built;
 download(output.bytes,'model/gltf-binary',alpha?'alpha.glb':'glb');
};
$('save').onclick=()=>download(JSON.stringify(recipe,null,2)+'\n','application/json','json');
$('reset').onclick=()=>apply(legacy?unit.recipe:lib.autoHands(lib.general(unit.id,recipe.parts.weapon))).catch(error);
$('undo').onclick=()=>{
 const last=history.pop();
 apply(last,false).catch(e=>{history.push(last);busy(false);error(e)});
};
$('open').onclick=()=>$('upload').click();
$('upload').onchange=async e=>{
 const file=e.target.files[0];
 if(!file)return;
 try{
  if(file.size>65536)throw Error('설계 파일 최대 64 KB');
  await apply(JSON.parse(await file.text()));
 }catch(e){error(e instanceof SyntaxError?new Error('JSON 형식 오류'):e)}
 finally{$('upload').value=''}
};
async function start(){
 if(!legacy){
  document.body.classList.add('modular');
  $('art').hidden=true;$('standard').hidden=$('armory').hidden=false;
  $('units').setAttribute('aria-label','체형 선택');
  $('focus').add(new Option('손 · L','handL'));
  $('focus').add(new Option('손 · R','handR'));
  $('focus').add(new Option('발 · L','lower'));
  $('before').setAttribute('aria-label',newPaint?'기존 도색':'기본 체형과 선택 무장');
  if(newPaint){
   document.querySelector('[data-tab="colors"]').click();
  }
  $('studies').hidden=false;
  for(const item of lineup){
   const link=document.createElement('a');
   link.textContent=item.name;link.href='?example='+item.id+(pattern?'&pattern='+pattern.id:newPaint?'&paint=new':rawPaint?'&paint=original':'');
   link.style.setProperty('--tone',item.accent);
   if(item.id===example?.id)link.setAttribute('aria-current','page');
   $('studies').append(link);
  }
  if(example){
   set('mode','내 제작실');$('mode').href='index.html';
   document.title=example.name+' · 기체 제작실';
  }
  set('reset',example?'시안 복원':'D06 복원');
 }else{
  $('mode').href='index.html';set('mode','SD-02 제작실');
 }
 lib=legacy?await loadLibrary():await (await import('./design.mjs')).loadStudio();
 renderer=new T.WebGLRenderer({alpha:true});
 if(legacy)await Promise.all(lib.units.map(async u=>{
  const root=new URL('../../mechs/'+u.id+'/',import.meta.url);
  const [m,motion]=await Promise.all([
   fetch(new URL('mech.json',root)).then(r=>r.json()),
   import(new URL('05-motion/motion.mjs',root))
  ]);
  u.frames=Object.fromEntries(m.frames.map(f=>[f.id==='card'?'upper':f.id,f]));
  u.clips=motion.clips;
 }));
 for(const u of lib.units){
  const button=document.createElement('button'),title=document.createElement('div');
  button.dataset.base=u.id;
  const image=new Image();image.alt='';
  if(legacy)image.src=u.art;
  else{
   button.dataset.frame=u.id;
   const {bytes,palette}=lib.build(lib.general(u.id)),preview=await model(bytes,palette);
   const icon=document.createElement('canvas');
   preview.draw(icon,'hover',.25,rad(28),rad(9),149,u.frames.full);
   image.src=icon.toDataURL();preview.dispose();
  }
  const name=document.createElement('b'),details=document.createElement('small');
  name.textContent=u.name;details.textContent=legacy?u.id.split('-')[0]+' / '+u.frame:u.id.toUpperCase();
  title.append(name,details);button.append(image,title);
  button.disabled=true;
  button.onclick=()=>legacy?apply(u.recipe).catch(error):modify(r=>lib.changeFrame(r,u.id));
  $('units').append(button);
 }
 if(example){
  example.original=await recipeFor(example.id);
  const initial=pattern?patternRecipe(pattern.id,example.original):newPaint?repaint(example.id,example.original):
   rawPaint?example.original:patternRecipe(defaultPattern,example.original);
  $('reset').onclick=()=>apply(initial).catch(error);
  try{
   const draft=localStorage.getItem(storage);
   if(draft){await apply(JSON.parse(draft));return}
  }catch(e){console.warn(e)}
  await apply(initial);
  return;
 }
 if(issue){
  const initial=assembleIssue(lib,issue);
  set('reset','표준기 복원');
  $('reset').onclick=()=>apply(initial).catch(error);
  const [nation,role]=issue.split('/');
  const name=nation+'-01 '+issueRoles.find(r=>r.id===role).name;
  document.title=name+' · 기체 제작실';
  document.querySelector('h1').textContent=name;

  const draft=localStorage.getItem(storage);
  if(draft)try{await apply(JSON.parse(draft));return}catch(e){console.warn(e)}
  await apply(initial);
  return;
 }
 if(search.get('example')==='fleet'){
  const res=await fetch(new URL('./examples/fleet.json',import.meta.url));
  await apply(await res.json());
  return;
 }
 if(!legacy&&(search.has('imperial')||search.has('grade')||search.has('hands')))search.set('kit','heron-d');
 if(!legacy&&!search.has('kit')&&lib.rollers.some(r=>r.id===search.get('legs')))search.set('kit','heron-d');
 const requested=search.get('base'),kit=lib.kits.find(k=>k.id===search.get('kit'));
 const preset=lib.units.find(u=>u.id===requested)??lib.units[0];
 if(!requested&&!kit&&!search.has('frame')&&!search.has('weapon')){
  try{
   const last=localStorage.getItem(storage);
   if(last){await apply(JSON.parse(last));return}
  }catch(e){console.warn(e)}
 }
 if(!legacy&&!requested&&!kit&&!example)await apply(lib.autoHands(lib.general(search.get('frame')??'standard',search.get('weapon')??'none')));
 else if(!legacy&&kit?.id==='heron-d'&&!requested&&!search.has('hands'))await apply(lib.preset(new URLSearchParams([...search,['hands','auto']])));
 else if(!legacy)await apply(lib.preset(search));
 else await apply(kit?lib.applyKit(preset.recipe,kit.id):preset.recipe);
}
start().then(()=>{if(search.get("inspect")==="parts") $("labOpen").click()}).catch(e=>{console.error(e);error(e)});


$('labOpen').hidden=legacy;
$('labOpen').onclick=async()=>{
 const resume=playing;
 play(false);
 try{
  const {inspect}=await import('./lab.mjs');
  await inspect(lib,renderer,structuredClone(recipe),apply);
 }catch(e){error(e)}
 finally{if(resume)play(true)}
};
