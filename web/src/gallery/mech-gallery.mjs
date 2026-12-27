import {GalleryMotion} from './gallery-motion.mjs';
const motion=new GalleryMotion(document.querySelector('#motion-preview'));
const labels={all:'전체',base:'단일 기본 이미지',concept:'디자인 시안',legacy:'이전 제작본',lineup:'부대 시안'};
const gallery=document.querySelector('#gallery'),filters=document.querySelector('#filters'),search=document.querySelector('#search');
const count=document.querySelector('#count'),viewer=document.querySelector('#viewer');
const initialQuery=new URLSearchParams(location.search).get('q')||'';
search.value=initialQuery;
let data,category='all',opener;
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;};
function showVariant(entry,variant){
 const image=document.querySelector('#detail-image');image.src=variant.file;image.alt=`${entry.name} · ${variant.label}`;
 image.parentElement.classList.toggle('transparent',variant.transparent||['base','legacy'].includes(variant.kind));
 document.querySelector('#detail-note').textContent=`${variant.label} · ${variant.width} × ${variant.height} · ${(variant.bytes/1024/1024).toFixed(2)} MB${variant.kind==='legacy'?' · 이전 방식의 제작 자료입니다. 현재 단일 이미지 공격에는 별도 자세를 사용하지 않습니다.':''}`;
 for(const id of ['original','download'])document.querySelector('#'+id).href=variant.file;
 const metadata=document.querySelector('#metadata');metadata.hidden=!variant.metadata;if(variant.metadata)metadata.href=variant.metadata;else metadata.removeAttribute('href');
 document.querySelectorAll('#variants button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.file===variant.file)));
}
function open(entry,button){
 opener=button;document.querySelector('#detail-title').textContent=`${entry.number?String(entry.number).padStart(2,'0')+' · ':''}${entry.name}`;
 document.querySelector('#detail-role').textContent=entry.role;
 const variants=document.querySelector('#variants');variants.replaceChildren();
 for(const v of entry.variants){const b=node('button',v.label);b.type='button';b.dataset.file=v.file;b.addEventListener('click',()=>showVariant(entry,v));variants.append(b);}
 if(entry.number===11)variants.append(tempestLink());
 showVariant(entry,entry.variants[0]);viewer.showModal();void motion.load(entry);
}
function tempestLink(){
 const link=node('a','3D 보기 ↗','tempest-link');
 link.href='tempest-3d.html';
 return link;
}
function detailControl(entry,text,cls,description){
 const control=node(entry.detailPage?'a':'button',text,cls);
 if(entry.detailPage){
  control.href=entry.detailPage;
  control.setAttribute('aria-label',entry.name+' 일러스트와 3D 모션 보기');
 }else{
  control.type='button';
  control.setAttribute('aria-label',entry.name+' '+description);
  control.addEventListener('click',()=>open(entry,control));
 }
 return control;
}
function card(entry){
 const article=node('article',null,'card'),header=node('div',null,'card-header'),title=node('h2');
 if(entry.number)title.append(node('small',String(entry.number).padStart(2,'0')));
 title.append(document.createTextNode(entry.name));header.append(title,node('p',entry.role));
 const primary=entry.galleryCover?{file:entry.preview,label:'메인 일러스트',transparent:true}:entry.variants[0];
 const art=detailControl(entry,null,'art-button','이미지 크게 보기');
 art.classList.toggle('transparent',primary.transparent||['base','legacy'].includes(primary.kind));
 const img=node('img');img.src=primary.file;img.alt=`${entry.name} · ${primary.label}`;img.loading='lazy';img.decoding='async';
 img.addEventListener('error',()=>{img.hidden=true;art.append(node('span','이미지를 불러오지 못했습니다. 상세 보기에서 원본 경로를 확인해 주세요.','broken'));},{once:true});
 art.append(img);
 const bottom=node('div',null,'card-bottom'),badge=node('span',labels[entry.category],`badge ${entry.category}`);
 const countLabel=`이미지 ${entry.variants.length}장 보기`;
 const actionLabel=entry.detailPage?'일러스트 · 3D 모션':entry.category==='lineup'?countLabel:'이미지·동작 보기';
 bottom.append(badge,detailControl(entry,actionLabel,entry.detailPage?'tempest-link':null,countLabel));
 if(entry.number===11)bottom.prepend(tempestLink());
 article.append(header,art,bottom);return article;
}
function render(){
 const query=search.value.trim().toLocaleLowerCase();
 const found=data.entries.filter(e=>(category==='all'||e.category===category)&&`${e.number??''} ${e.id} ${e.name} ${e.role} ${e.faction??''}`.toLocaleLowerCase().includes(query));
 gallery.replaceChildren(...found.map(card));document.querySelector('#empty').hidden=found.length>0;
 count.textContent=`${found.length}개 항목 표시 · 전체 ${data.entries.length}개 항목 / 원본 이미지 ${data.imageCount}장`;
 filters.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.category===category)));
}
async function load(){
 try{
  const response=await fetch('assets/special-mechs/gallery.json');if(!response.ok)throw Error('Gallery unavailable');data=await response.json();
  // Preserve old links without navigating away while typing in the gallery.
  const direct=data.entries.find(e=>e.detailPage&&e.name===initialQuery);
  if(direct){location.replace(direct.detailPage);return;}
  filters.replaceChildren();for(const [key,label] of Object.entries(labels)){
   const number=key==='all'?data.entries.length:data.entries.filter(e=>e.category===key).length;
   if(!number)continue;
   const b=node('button',`${label} ${number}`);b.type='button';b.dataset.category=key;b.addEventListener('click',()=>{category=key;render();});filters.append(b);
  }
  document.querySelector('#error').hidden=true;render();
 }catch{document.querySelector('#error').hidden=false;count.textContent='이미지 목록을 불러오지 못했습니다.';}
}
search.addEventListener('input',()=>{if(data)render();});
document.querySelector('#compact').addEventListener('change',event=>gallery.classList.toggle('compact',event.target.checked));
document.querySelector('#retry').addEventListener('click',load);
document.querySelector('#close').addEventListener('click',()=>viewer.close());
viewer.addEventListener('close',()=>{motion.close();opener?.focus({preventScroll:true});});
viewer.addEventListener('click',event=>{if(event.target!==viewer)return;const r=viewer.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)viewer.close();});
await load();
