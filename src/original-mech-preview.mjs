import {boostSpriteSource} from './sprites.mjs';
import {mechs,splitMech} from './original-mech-parts.mjs';

const requested=new URLSearchParams(location.search).get('mech');
const selected=Object.hasOwn(mechs,requested)?requested:'aegis';
const title=document.getElementById('mech-title');
const note=document.getElementById('mech-note');
const variants=document.getElementById('variants');
const partsList=document.getElementById('parts');
const comparison=document.getElementById('comparison-list');
const atlas=new Image();

function add(parent,tag,value='',className=''){
 const element=document.createElement(tag);
 element.textContent=value;
 element.className=className;
 parent.append(element);
 return element;
}

function show(canvas,parent,label){
 canvas.setAttribute('role','img');
 canvas.setAttribute('aria-label',label);
 add(parent,'div','','unit').append(canvas);
}

for(const [id,mech] of Object.entries(mechs)){
 const link=add(document.getElementById('mechs'),'a',mech.label);
 link.href=`?mech=${id}`;
 if(id===selected) link.setAttribute('aria-current','page');
}

title.textContent=mechs[selected].label;
note.textContent='PNG는 모두 원본 프레임과 같은 크기입니다. 같은 좌표에 겹치면 원래 자세가 복원됩니다. 분리 상태에는 원본에 보이는 면만 표시합니다.';
atlas.src=boostSpriteSource(mechs[selected].type).url;
try{
 await atlas.decode();
 for(const [id,mech] of Object.entries(mechs)){
  const {source,parts,assemble}=splitMech(atlas,mech);
  const article=add(comparison,'article');
  add(article,'h2',mech.label);
  const pair=add(article,'div','','comparison-pair');
  pair.dataset.mech=id;
  for(const [label,canvas] of [['기존 스프라이트',source],['원본 부품 조립',assemble()]]){
   const figure=add(pair,'figure');
   show(canvas,figure,`${mech.label} ${label}`);
   add(figure,'figcaption',label);
  }
  if(id!==selected) continue;

  const gear=parts.find(({id})=>id==='gear');
  const views=[['전체 조립',[]],gear?[`${gear.label} 분리`,['gear']]:['뒤팔 분리',['far']],['양팔 분리',['near','far','gear']]];
  for(const [label,hidden] of views){
   const card=add(variants,'article');
   add(card,'h2',label);
   show(assemble(hidden),card,`${mech.label} ${label}`);
  }
  for(const part of [...parts].reverse()){
   const card=add(partsList,'article','','part');
   add(card,'h2',part.label);
   const img=add(card,'img');
   img.src=part.canvas.toDataURL();
   img.alt=part.label;
   const link=add(card,'a','PNG 저장');
   link.href=img.src;
   link.download=`${id}-${part.id}.png`;
   link.setAttribute('aria-label',`${part.label} PNG 저장`);
  }
 }
 if(location.hash==='#comparison') comparison.parentElement.scrollIntoView();
}catch(error){
 note.textContent='원본 스프라이트를 불러오지 못했습니다.';
 console.error(error);
}
